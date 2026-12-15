import type { Eggs, EggId } from './easterLayout';
import { easterGeometry } from './easter53Geometry';
import type { NightFrame } from './nightProjection';

type Pen=CanvasRenderingContext2D;
export const sceneGeometry=(f:NightFrame)=>f.plate.width===750?easterGeometry.tall:easterGeometry.wide;
const ready=(im:HTMLImageElement|undefined):im is HTMLImageElement=>!!im?.complete&&im.naturalWidth>0;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const smooth=(v:number)=>{const a=clamp(v);return a*a*(3-2*a);};

export function paintEggs(c:Pen,f:NightFrame,atlas:HTMLImageElement|undefined,eggs:Eggs,t:number,still:boolean){
  if(!ready(atlas))return;
  for(const [id,p] of Object.entries(sceneGeometry(f).sites)){
    const state=eggs[id as EggId], blend=still?1:smooth((t-state.at)/.35);
    const alpha=state.on?blend:state.at!==0&&!still?1-blend:0;
    if(alpha<=0)continue;
    const [x,y,w,h]=p.box,[sx,sy]=p.atlas;
    c.save();c.globalAlpha*=alpha;
    c.drawImage(atlas,sx,sy,w,h,f.left+x*f.s,f.top+y*f.s,w*f.s,h*f.s);
    c.restore();
  }
}

const walk=10.25, wait=.85, hold=15, burial=4.2, loop=32.4;
const buriedAt=walk+hold;
export function hoofClock(time:number){
  const phase=((time%loop)+loop)%loop;
  return {trail:phase-wait,progress:clamp((phase-wait)/walk),snow:clamp((phase-wait-buriedAt)/burial)};
}

type TrailLayer={arrival:Float32Array;snow:Float32Array;visible:Uint8Array;tile:Pen;mask:Pen;alpha:ImageData;last:number};
const layers=new WeakMap<HTMLImageElement,TrailLayer>();
function hoofLayer(c:Pen,im:HTMLImageElement,f:NightFrame){
  const old=layers.get(im);if(old)return old;
  const {box:[left,top,right,bottom],radius,points}=sceneGeometry(f).hoof;
  const w=right-left,h=bottom-top,n=w*h;
  function scratch(){
    const a=c.canvas.ownerDocument.createElement('canvas');a.width=w;a.height=h;
    return a.getContext('2d');
  }
  const tile=scratch(),mask=scratch();if(!tile||!mask)return;
  const arrival=new Float32Array(n).fill(Infinity),snow=new Float32Array(n),visible=new Uint8Array(n);
  const reach=radius*1.72;
  // Each pixel belongs to its nearest trodden section, not a directional wipe.
  // Advancing the same path coordinate as the stag keeps untouched letters dark.
  const best=new Float32Array(n).fill(Infinity);
  for(let i=1;i<points.length;i++){
    const [xa,ya]=points[i-1],[xb,yb]=points[i],dx=xb-xa,dy=yb-ya,len=dx*dx+dy*dy||1;
    const minX=Math.max(0,Math.floor(Math.min(xa,xb)-left-reach)),maxX=Math.min(w-1,Math.ceil(Math.max(xa,xb)-left+reach));
    const minY=Math.max(0,Math.floor(Math.min(ya,yb)-top-reach)),maxY=Math.min(h-1,Math.ceil(Math.max(ya,yb)-top+reach));
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){
      const ux=x+left+.5-xa,uy=y+top+.5-ya,at=clamp((dx*ux+dy*uy)/len);
      const d=(ux-dx*at)**2+(uy-dy*at)**2,j=y*w+x;
      if(d<best[j]&&d<reach*reach){
        best[j]=d;arrival[j]=(i-1+at)/(points.length-1)*walk;
      }
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x;
    visible[j]=Number.isFinite(arrival[j])?Math.round(255*(1-smooth((Math.sqrt(best[j])-radius*.9)/(reach-radius*.9)))):0;
    // Uneven small drifts travel downwind and leave tiny recesses until later.
    const shaped=.58*x/w+.34*y/h+.13*Math.sin(x/w*15+y/h*9)+.067*Math.sin(x/w*29-y/h*19);
    snow[j]=.12+.67*clamp(shaped);
  }
  const layer={arrival,snow,visible,tile,mask,alpha:mask.createImageData(w,h),last:Infinity};
  layers.set(im,layer);return layer;
}
function paintRelief(c:Pen,im:HTMLImageElement,f:NightFrame,trail:number,snow:number){
  if(trail<=0||snow>=1)return;
  const layer=hoofLayer(c,im,f);if(!layer)return;
  const {tile,mask,alpha,arrival,visible}=layer;
  const {box:[left,top,right,bottom]}=sceneGeometry(f).hoof;
  const w=right-left,h=bottom-top;
  // Entire settled phase shares the same texture. While writing/burying,
  // reuse it for frames in the same 30 Hz bucket.
  const clock=trail>=walk+.18&&snow===0?walk+.18:Math.floor(trail*30)/30;
  if(layer.last!==clock){
    const rgba=alpha.data;
    const cover=clamp((clock-buriedAt)/burial);
    for(let i=0;i<visible.length;i++){
      const reveal=smooth((clock-arrival[i])/.14);
      const remain=1-smooth((cover-layer.snow[i]+.16)/.32);
      rgba[i*4+3]=Math.round(visible[i]*reveal*(cover>0?remain:1));
    }
    mask.putImageData(alpha,0,0);
    tile.globalCompositeOperation='copy';tile.drawImage(im,0,0,w,h);
    tile.globalCompositeOperation='destination-in';tile.drawImage(mask.canvas,0,0);
    layer.last=clock;
  }
  c.drawImage(tile.canvas,f.left+left*f.s,f.top+top*f.s,w*f.s,h*f.s);
}

const hoofStarts=new WeakMap<HTMLCanvasElement,number>();
export function paintHoofLogo(c:Pen,f:NightFrame,relief:HTMLImageElement|undefined,time:number,still:boolean,
  deer:(x:number,y:number,face:1|-1,step:number)=>void){
  let start=hoofStarts.get(c.canvas);
  if(start===undefined&&ready(relief)){start=time;hoofStarts.set(c.canvas,start);}
  const elapsed=start===undefined?0:Math.max(0,time-start);
  const {radius,points}=sceneGeometry(f).hoof,{trail:tick,progress,snow}=hoofClock(elapsed);
  if(ready(relief))paintRelief(c,relief,f,tick,snow);
  const pd=progress*(points.length-1),index=Math.floor(pd),r=radius*f.s;
  const a=points[index],b=points[Math.min(index+1,points.length-1)],phase=pd-index;
  let x=(a[0]+(b[0]-a[0])*phase)*f.s+f.left,y=(a[1]+(b[1]-a[1])*phase)*f.s+f.top;
  let face:1|-1=b[0]>=a[0]?1:-1;
  let gait=still?0:(Math.max(0,tick)*8.6)%6;
  if(tick>walk){
    const relax=smooth((tick-walk)/2.65);
    const graze=clamp((tick-12.9)/9);
    x+=r*(4.41+.67*Math.sin(2*Math.PI*graze))*relax;
    y+=r*(8.28+.47*Math.sin(4*Math.PI*graze))*relax;
    if(relax===1)gait=6;
    face=graze>.28?-1:1;
    if(tick>=21.9){
      const p=points[0],back=smooth((tick-21.9)/7.1);
      x+=(f.left+p[0]*f.s-x)*back;
      y+=(f.top+p[1]*f.s-y)*back-r*5.42*Math.sin(back*Math.PI);
      gait=tick>=29||still?0:(tick*8.6)%6;
      face=tick>=29?(points[1][0]>=p[0]?1:-1):-1;
    }
  }
  deer(x,y,face,gait);
}
