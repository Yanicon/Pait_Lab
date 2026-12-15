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

export function paintHoofLogo(c:Pen,f:NightFrame,relief:HTMLImageElement|undefined,time:number,still:boolean,
  deer:(x:number,y:number,face:1|-1,step:number)=>void){
  const {box,radius,points,reveal}=sceneGeometry(f).hoof;
  // The resident keeps walking, but already compacted snow never dissolves
  // with the animation loop. A lighter first impression remains visible.
  const walkTime=10.25, tick=(time+1.4)%29;
  const progress=still?1:clamp(tick/walkTime);
  const pd=progress*(points.length-1),index=Math.floor(pd);
  const sweep=still?1:clamp((time+1.4)/walkTime);
  const r=radius*f.s;
  if(ready(relief)){
    const draw=()=>c.drawImage(relief,f.left+box[0]*f.s,f.top+box[1]*f.s,(box[2]-box[0])*f.s,(box[3]-box[1])*f.s);
    if(sweep===1)draw();
    else {
      const [tl,tr,br,bl]=reveal;
      const mixt=(a:readonly [number,number],b:readonly [number,number])=>[a[0]+(b[0]-a[0])*sweep,a[1]+(b[1]-a[1])*sweep] as const;
      const clip=(points:readonly (readonly [number,number])[],opacity:number)=>{
        c.save();c.beginPath();
        points.forEach(([x,y],i)=>{
          const dx=f.left+x*f.s,dy=f.top+y*f.s;
          if(i===0)c.moveTo(dx,dy);else c.lineTo(dx,dy);
        });
        c.closePath();c.clip();c.globalAlpha*=opacity;draw();c.restore();
      };
      const a=mixt(tl,tr),b=mixt(bl,br);
      clip([tl,a,b,bl],1);
      clip([a,tr,br,b],.62);
    }
  }
  // Continue around the snowfield after the final impression instead of
  // disappearing and popping back in. The return curve clears the small fir.
  const a=points[index],b=points[Math.min(index+1,points.length-1)],phase=pd-index;
  let x=(a[0]+(b[0]-a[0])*phase)*f.s+f.left,y=(a[1]+(b[1]-a[1])*phase)*f.s+f.top;
  let face:1|-1=b[0]>=a[0]?1:-1;
  let gait=still?0:(tick*8.6)%6;
  if(still||tick>10.25){
    const relax=still?1:smooth((tick-10.25)/2.65);
    const graze=still?0:Math.min(1,Math.max(0,(tick-12.9)/9));
    x+=r*(4.41+.67*Math.sin(2*Math.PI*graze))*relax;
    y+=r*(8.28+.47*Math.sin(4*Math.PI*graze))*relax;
    if(relax===1)gait=6; // Grazing pose in the authored atlas.
    face=graze>.28?-1:1;
    if(!still&&tick>=21.9){
      const p=points[0],back=smooth((tick-21.9)/7.1);
      x+=(f.left+p[0]*f.s-x)*back;
      y+=(f.top+p[1]*f.s-y)*back-r*5.42*Math.sin(back*Math.PI);
      gait=(tick*8.6)%6;face=-1;
    }
  }
  deer(x,y,face,gait);
}
