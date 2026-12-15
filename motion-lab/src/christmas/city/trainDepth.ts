import type { NightFrame, XYZ } from './nightProjection';

const TILE=8, FAR=65535;
const cameras={
  wide:{w:1040,h:658,width:2080,height:1315,insetX:220,insetY:145,z:154.94610595703125,dx:-.5773468017578125,dy:.5773468017578125,dz:-.5773468017578125},
  tall:{w:585,h:1350,width:1170,height:2700,insetX:210,insetY:505,z:154.94610595703125,dx:-.5773468017578125,dy:.5773468017578125,dz:-.5773468017578125},
} as const;
type Aspect=keyof typeof cameras;
type Key=`${0|3}-${Aspect}`;
export type TrainDepth={key:Key;camera:(typeof cameras)[Aspect];data:Uint16Array;tiles:Uint16Array;cols:number;rows:number};
export type VehicleDepth=Uint8Array;
export const VEHICLE_CELL=96;

export function trainDepthKey(plate:string):Key|undefined{
  const match=plate.match(/^night-village-53-(stage3-)?(wide|tall)(?:-full)?\.webp$/);
  return match?`${match[1]?3:0}-${match[2] as Aspect}`:undefined;
}
async function fetchPayload(url:string,signal:AbortSignal,expected:number){
  const r=await fetch(url,{signal,credentials:'same-origin',priority:'low'});
  if(!r.ok)return;
  let buffer=await r.arrayBuffer();
  const signature=new Uint8Array(buffer,0,Math.min(2,buffer.byteLength));
  if(buffer.byteLength!==expected){
    if(typeof DecompressionStream==='undefined'||signature[0]!==31||signature[1]!==139)return;
    buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  return buffer.byteLength===expected&&!signal.aborted?buffer:undefined;
}
export async function fetchVehicleDepth(url:string,signal:AbortSignal):Promise<VehicleDepth|undefined>{
  const bytes=await fetchPayload(url,signal,3*64*VEHICLE_CELL*VEHICLE_CELL);
  return bytes&&new Uint8Array(bytes);
}
export async function fetchTrainDepth(key:Key,url:string,signal:AbortSignal):Promise<TrainDepth|undefined>{
  const camera=cameras[key.endsWith('tall')?'tall':'wide'];
  const buffer=await fetchPayload(url,signal,camera.w*camera.h*2);
  if(!buffer)return;
  const data=new Uint16Array(buffer);
  const cols=Math.ceil(camera.w/TILE),rows=Math.ceil(camera.h/TILE);
  const tiles=new Uint16Array(cols*rows);tiles.fill(FAR);
  for(let y=0;y<camera.h;y++)for(let x=0;x<camera.w;x++){
    const v=data[y*camera.w+x],t=(y>>3)*cols+(x>>3);
    if(v<tiles[t])tiles[t]=v;
  }
  return {key,camera,data,tiles,cols,rows};
}
export function cameraDepth(depth:TrainDepth,[x,y,z]:XYZ){
  const d=depth.camera;
  return (d.z+d.dx*x+d.dy*y+d.dz*z)*100;
}
type Box={x:number;y:number;w:number;h:number};
type Clip={depth:TrainDepth;ax:number;ay:number;stepX:number;stepY:number;
  firstX:number;firstY:number;lastX:number;lastY:number;w:number;h:number;box:Box};
function clipWindow(depth:TrainDepth,f:NightFrame,box:Box,w:number,h:number,maxDepth:number):Clip|undefined{
  const {camera:d,tiles,cols,rows,key}=depth;
  if((f.plate.width===750)!==key.endsWith('tall'))return;
  const sx=d.w/(d.width*f.s),sy=d.h/(d.height*f.s);
  const ax=(box.x-f.left+d.insetX*f.s)*sx-.5,ay=(box.y-f.top+d.insetY*f.s)*sy-.5;
  const stepX=box.w*sx/w,stepY=box.h*sy/h;
  const l=Math.max(0,Math.floor(ax/TILE)),r=Math.min(cols-1,Math.floor((ax+stepX*w+1)/TILE));
  const top=Math.max(0,Math.floor(ay/TILE)),bot=Math.min(rows-1,Math.floor((ay+stepY*h+1)/TILE));
  let minX=cols,minY=rows,maxX=-1,maxY=-1;
  for(let j=top;j<=bot;j++)for(let i=l;i<=r;i++){
    if(tiles[j*cols+i]>=maxDepth)continue;
    if(i<minX)minX=i;if(i>maxX)maxX=i;
    if(j<minY)minY=j;if(j>maxY)maxY=j;
  }
  if(maxX<0)return;
  return {depth,ax,ay,stepX,stepY,w,h,box,
    firstX:Math.max(0,Math.floor((minX*TILE-1-ax)/stepX-.5)),
    lastX:Math.min(w-1,Math.ceil(((maxX+1)*TILE-ax)/stepX-.5)),
    firstY:Math.max(0,Math.floor((minY*TILE-1-ay)/stepY-.5)),
    lastY:Math.min(h-1,Math.ceil(((maxY+1)*TILE-ay)/stepY-.5))};
}

const masks=new Map<number,{ctx:CanvasRenderingContext2D;pixels:ImageData}>();
function eraser(dest:CanvasRenderingContext2D,q:Clip,at:(i:number,j:number)=>number){
  const {depth,ax,ay,stepX,stepY,firstX,firstY,lastX,lastY,w,h}=q;
  const {camera:d,data}=depth;
  const key=w*512+h;
  let workspace=masks.get(key);
  if(!workspace){
    const c=dest.canvas.ownerDocument.createElement('canvas');
    c.width=w;c.height=h;
    const ctx=c.getContext('2d');
    if(!ctx)return;
    workspace={ctx,pixels:ctx.createImageData(w,h)};
    masks.set(key,workspace);
  }
  const {ctx:mask,pixels}=workspace;
  const bytes=pixels.data;bytes.fill(0);
  let any=false;
  for(let j=firstY;j<=lastY;j++){
    const v=ay+(j+.5)*stepY,b=Math.floor(v);
    if(b<0||b>=d.h-1)continue;
    const fy=v-b,yy=b*d.w;
    for(let i=firstX;i<=lastX;i++){
      const u=ax+(i+.5)*stepX,a=Math.floor(u);
      if(a<0||a>=d.w-1)continue;
      const k=yy+a,v00=data[k],v10=data[k+1],v01=data[k+d.w],v11=data[k+d.w+1];
      if(v00===FAR&&v10===FAR&&v01===FAR&&v11===FAR)continue;
      const gate=at(i,j);
      const tl=v00<gate,tr=v10<gate,bl=v01<gate,br=v11<gate;
      if(!tl&&!tr&&!bl&&!br)continue;
      const fx=u-a;
      bytes[(j*w+i)*4+3]=((Number(tl)*(1-fx)+Number(tr)*fx)*(1-fy)+(Number(bl)*(1-fx)+Number(br)*fx)*fy)*255;
      any=true;
    }
  }
  if(!any)return;
  mask.putImageData(pixels,0,0);
  dest.globalCompositeOperation='destination-out';dest.globalAlpha=1;
  dest.drawImage(mask.canvas,0,0);
}
export function spriteClip(depth:TrainDepth,f:NightFrame,x:number,y:number,size:number,cell:number,
  here:XYZ,vehicle:VehicleDepth|undefined){
  const center=cameraDepth(depth,here);
  return clipWindow(depth,f,{x:x-size*.5,y:y-size*.5,w:size,h:size},cell,cell,center+(vehicle?178:-38));
}
export function clipSprite(dest:CanvasRenderingContext2D,q:Clip,here:XYZ,vehicle:VehicleDepth|undefined,variant:number,heading:number){
  const middle=cameraDepth(q.depth,here);
  if(!vehicle){eraser(dest,q,()=>middle-38);return;}
  const grid=VEHICLE_CELL,offset=(variant*64+heading)*grid*grid;
  eraser(dest,q,(i,j)=>{
    const x=Math.min(grid-1,Math.floor((i+.5)*grid/q.w)),y=Math.min(grid-1,Math.floor((j+.5)*grid/q.h));
    const k=offset+y*grid+x;
    let v=vehicle[k];
    if(v===255){
      // A hard-edged ray and anti-aliased Cycles color differ by one
      // texel at rims/wheels. Use the closest neighbouring ray; do not
      // punch a hole through previously transparent pixels.
      if(x>0)v=Math.min(v,vehicle[k-1]);
      if(x<grid-1)v=Math.min(v,vehicle[k+1]);
      if(y>0)v=Math.min(v,vehicle[k-grid]);
      if(y<grid-1)v=Math.min(v,vehicle[k+grid]);
    }
    return v===255?middle-38:middle+(v-127)*100/72-2.8;
  });
}

const effects=new Map<number,CanvasRenderingContext2D>();
const bucket=(n:number)=>n<=16?16:n<=32?32:n<=64?64:128;
// Draw a small projected world effect into a scratch buffer only near scene
// geometry; leave foreground air, or a headlamp visible between branches.
export function paintTrainEffect(c:CanvasRenderingContext2D,f:NightFrame,depth:TrainDepth|undefined,box:Box,
  maxDepth:number,at:(x:number,y:number)=>number,paint:(c:CanvasRenderingContext2D)=>void){
  if(!depth||box.w<=0||box.h<=0){paint(c);return;}
  const w=bucket(box.w),h=bucket(box.h);
  const q=clipWindow(depth,f,box,w,h,maxDepth);
  if(!q){paint(c);return;}
  const key=w*512+h;
  let effect=effects.get(key);
  if(!effect){
    const canvas=c.canvas.ownerDocument.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d');
    if(!ctx){paint(c);return;}
    effects.set(key,effect=ctx);
  }
  effect.setTransform(1,0,0,1,0,0);
  effect.globalCompositeOperation='source-over';effect.globalAlpha=1;
  effect.clearRect(0,0,w,h);
  effect.save();
  effect.setTransform(w/box.w,0,0,h/box.h,-box.x*w/box.w,-box.y*h/box.h);
  paint(effect);
  effect.restore();
  eraser(effect,q,(i,j)=>at(box.x+(i+.5)*box.w/w,box.y+(j+.5)*box.h/h));
  c.drawImage(effect.canvas,box.x,box.y,box.w,box.h);
}
