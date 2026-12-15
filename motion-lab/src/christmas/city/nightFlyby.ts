import { nightProject, worldPixel, type NightFrame, type XYZ } from './nightProjection';

/** Frames baked together in one Cycles scene, not separately positioned character art. */
import { intersects, noActorBoxes, sweep, type ActorBox } from './actorSpace';
import { parcelClearings } from './actorClearings';

export type FlybyAssets={flybyTeam?:HTMLImageElement;flybyGifts?:HTMLImageElement};

export const FLYBY_PERIOD=34;
const start=10.5, duration=10.7, end=12, heading=Math.atan(.48), tau=Math.PI*2;
const team={w:512,h:206,columns:4,rows:6,span:9.5};
const gift={w:112,h:112,columns:8,rows:3,span:1.14};
const clip=(n:number)=>Math.max(0,Math.min(1,n));
export function nightFlight(age:number){
  const u=age/duration, x=-33+66*u;
  // Same world coordinates at either aspect ratio. Altitude drifts
  // gently; position and speed are never snapped to animation frames.
  return [x,-2.35+.48*x,6.58+.58*Math.sin(Math.PI*u)**2+.13*Math.sin(tau*u)] as const;
}
type Drop = readonly [release:number, landing:XYZ];
const landingHeight=.21;
export function flyingGift(age:number,[release,landing]:Drop){
  const [x,y,z]=nightFlight(release);
  const sourceX=x-.69*Math.cos(heading)+.34*Math.sin(heading);
  const sourceY=y-.69*Math.sin(heading)-.34*Math.cos(heading);
  const lift=z+.90;
  const fall=Math.sqrt(2*(lift-landing[2]-landingHeight)/9.81);
  const elapsed=Math.min(fall,Math.max(0,age));
  const q=elapsed/fall;
  // Same trajectory swept by the Blender clearance probe. Initial velocity
  // is inherited from the sleigh, then reduced by the air.
  const drag=(1-Math.exp(-2.39*q))/(1-Math.exp(-2.39));
  return {x:sourceX+(landing[0]-sourceX)*drag,y:sourceY+(landing[1]-sourceY)*drag,
    z:lift+(landing[2]+landingHeight-lift)*q*q,fall,groundZ:landing[2],
    fade:age<fall?1:1-clip((age-fall)/.58)};
}
const plans=new WeakMap<NightFrame,{occupied:readonly ActorBox[];drops:Drop[]}>();
export function giftSweep(f:NightFrame,drop:Drop){
  const u=worldPixel(f),fall=flyingGift(0,drop).fall;
  const samples=Array.from({length:19},(_,i)=>{
    const p=flyingGift(fall*i/18,drop);
    return nightProject(f,p.x,p.y,p.z);
  });
  return samples.slice(1).map((p,i)=>sweep([samples[i],p],u*.31,u*.43,u*.31,u*.37));
}
export function flybyDrops(f:NightFrame,stage:number,occupied:readonly ActorBox[]=noActorBoxes){
  const budget=(s:number)=>f.h<340&&f.w>f.h*1.35?2:flybyGiftCount(s);
  const prior=plans.get(f);
  if(prior?.occupied===occupied)return prior.drops.slice(0,budget(stage));
  const u=worldPixel(f),drops:Drop[]=[];
  // Test each entire flight against occupied screen-space sweep envelopes.
  // This is additional visual clearance, not a substitute for the audited
  // world-space collision tests of the paths and the physical landing sites.
  const viable=parcelClearings.filter(drop=>{
    const ground=nightProject(f,...drop[1]);
    if(ground[0]<u*.45||ground[0]>f.w-u*.45||ground[1]<u*.55||ground[1]>f.h-u*.55)return false;
    return giftSweep(f,drop).every(box=>!occupied.some(o=>intersects(box,o,.07*u)));
  });
  const distances=([,target]:Drop)=>Math.abs(nightProject(f,...target)[0]-f.w*.5)/u;
  while(drops.length<budget(6)){
    let chosen:Drop|undefined,rank=Infinity;
    for(const drop of viable){
      if(drops.some(w=>Math.abs(w[0]-drop[0])<.52||
        Math.hypot(w[1][0]-drop[1][0],w[1][1]-drop[1][1])<1.10))continue;
      const n=distances(drop)+.7*Math.abs(drop[0]-5.4);
      if(n<rank){rank=n;chosen=drop;}
    }
    if(!chosen)break;
    drops.push(chosen);
  }
  plans.set(f,{occupied,drops});return drops.slice(0,budget(stage));
}
const tiles=new Map<number,CanvasRenderingContext2D|null>();
type Atlas=typeof team;
function ready(image:HTMLImageElement|undefined,spec:Atlas):image is HTMLImageElement{
  return Boolean(image?.complete&&image.naturalWidth===spec.w*spec.columns&&image.naturalHeight===spec.h*spec.rows);
}
function composite(c:CanvasRenderingContext2D,image:HTMLImageElement,spec:Atlas,a:number,b:number,mix:number,x:number,y:number,width:number){
  const {w,h,columns}=spec,height=width*h/w;
  if(x+width/2<0||x-width/2>c.canvas.width||y+height/2<0)return;
  if(!tiles.has(w)){
    const surface=c.canvas.ownerDocument.createElement('canvas');
    surface.width=w;surface.height=h;tiles.set(w,surface.getContext('2d'));
  }
  const tile=tiles.get(w);
  const draw=(dest:CanvasRenderingContext2D,id:number,tx:number,ty:number,tw:number,th:number)=>
    dest.drawImage(image,id%columns*w,Math.floor(id/columns)*h,w,h,tx,ty,tw,th);
  if(!tile){draw(c,mix<.5?a:b,x-width/2,y-height/2,width,height);return;}
  // Use premultiplied interpolation: rails and snowy rooftops never
  // show through an opaque coat, even halfway between gait frames.
  tile.globalCompositeOperation='copy';tile.globalAlpha=1-mix;draw(tile,a,0,0,w,h);
  tile.globalCompositeOperation='lighter';tile.globalAlpha=mix;draw(tile,b,0,0,w,h);
  c.drawImage(tile.canvas,x-width/2,y-height/2,width,height);
}
function light(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string){
  if(rx<.7||ry<.35)return;
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');c.fillStyle=g;c.fillRect(-1,-1,2,2);
  c.restore();
}
export const flybyGiftCount=(stage:number)=>2+Math.floor(stage/2);
export function paintNightFlyby(c:CanvasRenderingContext2D,f:NightFrame,assets:FlybyAssets,t:number,stage:number,occupied:readonly ActorBox[]=noActorBoxes){
  const age=t%FLYBY_PERIOD-start;
  if(age<0||age>end||!ready(assets.flybyTeam,team))return;
  const pixel=worldPixel(f),scale=pixel/Math.sqrt(2/3);
  if(ready(assets.flybyGifts,gift))for(const [j,drop] of flybyDrops(f,stage,occupied).entries()){
    const lived=age-drop[0];
    if(lived<0||lived>2.12)continue;
    const p=flyingGift(lived,drop);if(p.fade<=0)continue;
    const [x,y]=nightProject(f,p.x,p.y,p.z),[gX,gY]=nightProject(f,drop[1][0],drop[1][1],p.groundZ+.012);
    c.save();c.globalAlpha=.78*p.fade*clip((lived-p.fall+.3)/.3);
    light(c,gX,gY,pixel*.22,pixel*.1,'#1c25487a');
    c.globalAlpha=p.fade;
    const spin=(j*1.77+lived*5.2)%8, k=Math.floor(spin),offset=j%3*8;
    composite(c,assets.flybyGifts,gift,offset+k,offset+(k+1)%8,spin-k,x,y,gift.span*scale);
    if(lived>p.fall){
      const pop=clip((lived-p.fall)/.45);
      c.fillStyle='#ffdf98';
      c.globalAlpha=.66*(1-pop);
      for(let sp=0;sp<6;sp++){
        const a=sp*tau/6+j;
        c.beginPath();c.arc(x+Math.cos(a)*pop*pixel*.44,y+Math.sin(a)*pop*pixel*.28,Math.max(.43,pixel*.023*(1-pop)),0,tau);c.fill();
      }
    }
    c.restore();
  }
  if(age>=duration)return;
  const [x,y,z]=nightFlight(age),center=2.26,tx=x+center*Math.cos(heading),ty=y+center*Math.sin(heading);
  const [cx,cy]=nightProject(f,tx,ty,z+1.04),width=team.span*scale;
  if(cx+width/2<0||cx-width/2>f.w||cy+width*team.h/team.w*.5<0||cy-width*team.h/team.w*.5>f.h)return;
  const [sx,sy]=nightProject(f,tx,ty,.05);
  light(c,sx,sy,pixel*2.85,pixel*.66,'#131d381f');
  const phase=age/1.18*24%24, a=Math.floor(phase);
  composite(c,assets.flybyTeam,team,a,(a+1)%24,phase-a,cx,cy,width);
}
