import type { NightFrame } from './nightProjection';

const TILE=8, FAR=65535;
const cameras={
  wide:{w:820,h:512,z:154.94610595703125,dx:-.5773468017578125,dy:.5773468017578125,dz:-.5773468017578125},
  tall:{w:375,h:845,z:154.94610595703125,dx:-.5773468017578125,dy:.5773468017578125,dz:-.5773468017578125},
} as const;
type Aspect=keyof typeof cameras;
type Key=`${0|3}-${Aspect}`;
export type TrainDepth={key:Key;camera:(typeof cameras)[Aspect];data:Uint16Array;tiles:Uint16Array;cols:number;rows:number};

export function trainDepthKey(plate:string):Key|undefined{
  const match=plate.match(/^night-village-53-(stage3-)?(wide|tall)\.webp$/);
  return match?`${match[1]?3:0}-${match[2] as Aspect}`:undefined;
}
export async function fetchTrainDepth(key:Key,url:string,signal:AbortSignal):Promise<TrainDepth|undefined>{
  const r=await fetch(url,{signal,credentials:'same-origin'});
  if(!r.ok)return;
  const camera=cameras[key.endsWith('tall')?'tall':'wide'];
  let buffer=await r.arrayBuffer();
  const expected=camera.w*camera.h*2;
  // Some static hosts use Content-Encoding for .gz. Fetch then already
  // presents raw depths, so accept both transport representations.
  const signature=new Uint8Array(buffer,0,Math.min(2,buffer.byteLength));
  if(buffer.byteLength!==expected){
    if(typeof DecompressionStream==='undefined'||signature[0]!==31||signature[1]!==139)return;
    buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  if(buffer.byteLength!==expected||signal.aborted)return;
  const data=new Uint16Array(buffer);
  const cols=Math.ceil(camera.w/TILE),rows=Math.ceil(camera.h/TILE);
  const tiles=new Uint16Array(cols*rows);tiles.fill(FAR);
  for(let y=0;y<camera.h;y++)for(let x=0;x<camera.w;x++){
    const v=data[y*camera.w+x],t=(y>>3)*cols+(x>>3);
    if(v<tiles[t])tiles[t]=v;
  }
  return {key,camera,data,tiles,cols,rows};
}

let mask:CanvasRenderingContext2D|undefined;
let pixels:ImageData|undefined;

// Blended train atlas pixels never leave the GPU. The tiny scratch upload is
// the eraser alone, from Blender's sparse registered Z, only during overlap.
export function eraseTrainDepth(target:CanvasRenderingContext2D,depth:TrainDepth,f:NightFrame,
  x:number,y:number,size:number,cell:number,wx:number,wy:number,z:number){
  const {camera:{w,h,z:origin,dx,dy,dz},data,tiles,cols,rows,key}=depth;
  if((f.plate.width===750)!==key.endsWith('tall'))return;
  const sx=w/(f.plate.width*f.s),sy=h/(f.plate.height*f.s);
  const ax=(x-size*.5-f.left)*sx-.5,ay=(y-size*.5-f.top)*sy-.5;
  const stepX=size*sx/cell,stepY=size*sy/cell;
  // Billboard at the baked train pivot. A small allowance for the fore half
  // of a car prevents it from cutting itself on neighbouring geometry.
  const gate=(origin+dx*wx+dy*wy+dz*z)*100-38;
  const l=Math.max(0,Math.floor(ax/TILE)),r=Math.min(cols-1,Math.floor((ax+stepX*cell+1)/TILE));
  const top=Math.max(0,Math.floor(ay/TILE)),bot=Math.min(rows-1,Math.floor((ay+stepY*cell+1)/TILE));
  let minX=cols,minY=rows,maxX=-1,maxY=-1;
  for(let j=top;j<=bot;j++)for(let i=l;i<=r;i++){
    if(tiles[j*cols+i]>=gate)continue;
    if(i<minX)minX=i;if(i>maxX)maxX=i;
    if(j<minY)minY=j;if(j>maxY)maxY=j;
  }
  if(maxX<0)return;
  if(!mask){
    const c=target.canvas.ownerDocument.createElement('canvas');
    mask=c.getContext('2d')??undefined;
    if(!mask)return;
  }
  if(!pixels||pixels.width!==cell){
    mask.canvas.width=mask.canvas.height=cell;
    pixels=mask.createImageData(cell,cell);
  }
  const bytes=pixels.data;bytes.fill(0);
  // Only process the bounding tile rectangle that could actually occlude.
  const firstX=Math.max(0,Math.floor((minX*TILE-1-ax)/stepX-.5));
  const lastX=Math.min(cell-1,Math.ceil(((maxX+1)*TILE-ax)/stepX-.5));
  const firstY=Math.max(0,Math.floor((minY*TILE-1-ay)/stepY-.5));
  const lastY=Math.min(cell-1,Math.ceil(((maxY+1)*TILE-ay)/stepY-.5));
  let any=false;
  for(let j=firstY;j<=lastY;j++){
    const v=ay+(j+.5)*stepY,b=Math.floor(v);
    if(b<0||b>=h-1)continue;
    const fy=v-b,yy=b*w;
    for(let i=firstX;i<=lastX;i++){
      const u=ax+(i+.5)*stepX,a=Math.floor(u);
      if(a<0||a>=w-1)continue;
      const k=yy+a,tl=data[k]<gate,tr=data[k+1]<gate,bl=data[k+w]<gate,br=data[k+w+1]<gate;
      if(!tl&&!tr&&!bl&&!br)continue;
      const fx=u-a;
      bytes[(j*cell+i)*4+3]=((Number(tl)*(1-fx)+Number(tr)*fx)*(1-fy)+(Number(bl)*(1-fx)+Number(br)*fx)*fy)*255;
      any=true;
    }
  }
  if(!any)return;
  mask.putImageData(pixels,0,0);
  target.globalCompositeOperation='destination-out';target.globalAlpha=1;
  target.drawImage(mask.canvas,0,0);
}
