import { nightProject, worldPixel, type NightFrame, type XYZ } from './nightProjection';
import { paintHoofLogo, sceneGeometry } from './easterArt';
import { paintSnowPlay, type SnowPlayAtlases } from './snowPlay';
import { snowFamilyLayout, type SnowFamily } from './snowFamily';
import { intersects, noActorBoxes, projectPath, roadWalkBoxes, sweep, type ActorBox } from './actorSpace';
import { animalLanes, marketLots } from './actorClearings';
import { flybyDrops, giftSweep } from './nightFlyby';

export type Market = { cocoa: boolean; gifts: boolean };
export const stalls = ['cocoa', 'gifts'] as const;
type Pen = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const clamp = (lo: number, x: number, hi: number) => Math.max(lo, Math.min(x, hi));
const smooth = (n: number) => {
  const x = clamp(0, n, 1);
  return x*x*(3-2*x);
};

// The two atlas cells share an opaque silhouette of about 140 × 149
// pixels, centered 34.58 px above the projected ground (192 px cells).
// Keep the tap area anchored to the model, with a 44 px minimum.
export function marketTarget({x,y}: Point, unit: number) {
  return {left:x, top:y-.66*unit, width:Math.max(44,unit*2.7), height:Math.max(44,unit*2.88)};
}

// Offsets are measured in units of vertical world scale from the centre of
// the plaza. On portrait screens the side lots are cropped out, so the fair
// moves to the snowy field on the other side of the tracks.
function fallbackLayout(f: NightFrame) {
  const [x,y] = nightProject(f,0,0,0), u = worldPixel(f);
  const small = f.h < 305;
  const booth = small ? clamp(9,u,(f.h-190)/2.15) : Math.max(15,u);
  const pinHalf = small ? 73 : f.w>680 ? 98 : Math.min(86,f.w*.20);
  const pinEdge = Math.min(small ? f.w*.29 : f.w, Math.min(x,f.w-x)-7.795*u)-pinHalf;
  const margin = Math.max(small ? 42 : 47,marketTarget({x,y},booth).width/2)+3;
  const portraitLane=f.h>f.w*1.04&&f.h>=435;
  // On a square tablet the top lane crosses the tracks. Anchor both
  // counters to the same snow clearings as the wide scene instead.
  const projectedMarket=f.plate.width===750&&f.w>=470&&f.h<=f.w*1.39&&!small;
  const wide = projectedMarket||(!portraitLane && pinEdge >= 2*margin && Math.min(x,f.w-x)>u*17.27);
  const beyondRail = !wide && y >= u*17.75 + 8;
  const inset = f.plate.width===750 && !small;
  const offset = Math.min(f.w/2-57, (beyondRail ? 6.84 : 8.6)*u);
  const minFloor = marketTarget({x,y},booth).height/2+.66*booth+2;
  const topField = Math.max(minFloor, Math.min(y - 8.45*u, y - 4.5*u - 54));
  const row = portraitLane?Math.max(103, f.h*.196):beyondRail ? y - 15.54*u : small ? Math.max(minFloor, Math.min(topField, f.h-188)) : topField;
  // At a 320×256 window, all six 44px stalls share the handful of pixels
  // above the destination rows. Seat the existing stalls at the ends of that band.
  const tight= f.w<=370 && f.h<=231;
  const cocoa = {
    x:tight ? 25 : projectedMarket?x-14.2*u:inset&&!wide ? f.w*.157 : wide ? clamp(margin,x-14.2*u,pinEdge-margin) : x-offset,
    y:wide ? Math.max(minFloor, y-3.18*u) : row
  };
  const gifts = {
    x:tight ? f.w-25 : projectedMarket?Math.min(f.w-booth*1.52-2,x+14.2*u):inset&&!wide ? f.w*.874 : wide ? clamp(f.w-pinEdge+margin,x+14.2*u,f.w-margin) : x+offset,
    y:wide ? y+1.65*u : row
  };
  const gameY = y + (small ? 1.65 : 1.15)*u;
  const openLawns = wide && Math.min(x,f.w-x)>u*18.1;
  const [tx,ty]=nightProject(f,-8.98,-9.37,0);
  const toss = {x:tx,y:ty};
  const build = {x:x+(openLawns ? 14.3 : 5.76)*u, y:openLawns ? y-1.98*u : gameY};
  return {x,y,u,wide,beyondRail,openLawns,booth,cocoa,gifts,toss,build,worldMarket:false,cocoaUnit:booth,cocoaNearSanta:false};
}

// Middle of the open snow to Santa's left, between the upper firs and
// the foreground props. The first point is the source-scene ground sample
// closest to the centre of the requested crop, adjusted for the booth height.
const cocoaForecourt:readonly XYZ[]=[
  [-11.4683,-4.1202,-.1741],[-10.9833,-4.6052,-.189],[-11.6613,-3.3498,-.1557],
  [-12.7472,-3.4186,-.1643],[-11.8565,-2.5772,-.1397],[-12.6831,-2.328,-.1775],
];
const targetBox=(spot:Point,scale:number)=>{
  const t=marketTarget(spot,scale);
  return sweep([[t.left,t.top]],t.width/2,t.height/2,t.width/2,t.height/2);
};
export const marketUnit=(layout:{booth:number;cocoaUnit:number},id:keyof Market)=>id==='cocoa'?layout.cocoaUnit:layout.booth;

const marketLayouts=new WeakMap<NightFrame,{bounds:readonly ActorBox[];layout:ReturnType<typeof fallbackLayout>}>();
export function festivalLayout(f:NightFrame,bounds:readonly ActorBox[]=noActorBoxes) {
  const cached=marketLayouts.get(f);
  if(cached?.bounds===bounds)return cached.layout;
  const layout=fallbackLayout(f), {u,x,y}=layout;
  const asPair=(p:Point)=>[p.x,p.y] as const;
  const noise=roadWalkBoxes(f), {points,radius}=sceneGeometry(f).hoof;
  // Do not relocate the authored snow regions or cut off the resident tracing
  // PAIT in the snow. The market footprint includes the whole service visit.
  const pad=Math.max(10,u);
  noise.push(sweep([asPair(layout.toss)],2.83*pad,1.35*pad,2.25*pad,.95*pad));
  noise.push(sweep([asPair(layout.build)],2.33*pad,1.68*pad,2.45*pad,.95*pad));
  noise.push(sweep(points.map(p=>[f.left+p[0]*f.s,f.top+p[1]*f.s]),u*.96,u*1.41,u*.96,radius*f.s*9.15));
  const plots=marketLots.flatMap(([side,at])=>{
    const point=nightProject(f,...at),spot={x:point[0],y:point[1]};
    if(spot.x<6||spot.x>f.w-6)return [];
    const target=marketTarget(spot,u);
    const touch=sweep([[target.left,target.top]],target.width/2,target.height/2,target.width/2,target.height/2);
    const hull=sweep([point],(side<0?2.45:1.35)*u,2.12*u,(side<0?1.35:2.45)*u,.76*u);
    if(touch.left<2||touch.right>f.w-2||touch.top<2||touch.bottom>f.h-2||
      hull.left<0||hull.right>f.w||hull.top<0||hull.bottom>f.h)return [];
    if(noise.some(n=>intersects(n,hull,.09*u))||bounds.some(n=>intersects(n,touch,2)||intersects(n,hull,1)))return [];
    const goal=x+side*(-9.1*u),r=Math.hypot((spot.x-goal)/u,(spot.y-y+.6*u)/u);
    return [{side,spot,touch,hull,cost:r}];
  });
  let cost=Infinity;
  for(const a of plots){
    if(a.side!==1)continue;
    for(const b of plots){
      if(b.side!==-1||a.spot.x>=b.spot.x||intersects(a.touch,b.touch,3)||intersects(a.hull,b.hull,.11*u))continue;
      if(a.cost+b.cost<cost){
        cost=a.cost+b.cost;
        layout.cocoa=a.spot;layout.gifts=b.spot;layout.booth=u;layout.cocoaUnit=u;layout.worldMarket=true;
      }
    }
  }
  const within=(a:ActorBox)=>a.left>=2&&a.top>=2&&a.right<=f.w-2&&a.bottom<=f.h-2;
  const giftBox=targetBox(layout.gifts,layout.booth);
  const giftHull=sweep([asPair(layout.gifts)],2.50*layout.booth,2.1*layout.booth,1.35*layout.booth,.77*layout.booth);
  for(const p of cocoaForecourt){
    const [x,y]=nightProject(f,...p),spot={x,y};
    const unit=u;
    const touch=targetBox(spot,unit);
    const hull=sweep([[x,y]],2.50*unit,2.1*unit,1.35*unit,.77*unit);
    if(!within(touch)||!within(hull)||bounds.some(b=>intersects(b,touch,2)||intersects(b,hull,1)))continue;
    if(noise.some(b=>intersects(b,hull,.09*u))||intersects(touch,giftBox,3)||intersects(hull,giftHull,1))continue;
    layout.cocoa=spot;layout.cocoaUnit=unit;layout.cocoaNearSanta=true;
    break;
  }
  // With the full-rail camera and very short landscape controls, preserve the
  // ordinary gift plot. Only when covered, re-seat its fallback in the outer
  // snowy band, where the model and its matching 44px target remain reachable.
  if(f.h<325&&bounds.some(b=>intersects(b,giftBox,2))){
    const size=layout.booth, cocoaTouch=targetBox(layout.cocoa,layout.cocoaUnit);
    const inset=marketTarget(layout.gifts,size).width/2+3;
    find:for(const y of [layout.gifts.y, f.h*.58, f.h*.43, f.h*.29, f.h*.74, f.h*.16]){
      for(const x of [layout.gifts.x, f.w-inset, f.w-inset-12, f.w-inset-24]){
        const spot={x,y},touch=targetBox(spot,size);
        if(within(touch)&&!intersects(touch,cocoaTouch,3)&&!bounds.some(b=>intersects(b,touch,2))){
          layout.gifts=spot;break find;
        }
      }
    }
  }
  marketLayouts.set(f,{bounds,layout});return layout;
}

// The transparent Cycles strip has 8 × 5 cells, 3 m in camera space, with
// each actor's feet at 74% of the cell. Mirroring keeps their gaze on play.
const CELL = 192;
const frameSize = 3/Math.sqrt(2/3);
export function art(c: Pen, sheet: HTMLImageElement, index: number, x: number, y: number, u: number, facing = 1, lean = 0) {
  const size = frameSize*u;
  c.save();
  c.translate(x,y);
  c.scale(facing,1);
  if (lean) c.rotate(lean);
  c.drawImage(sheet,(index%8)*CELL,Math.floor(index/8)*CELL,CELL,CELL,-size*.5,-size*.74,size,size);
  c.restore();
}
export function halo(c: Pen, x: number, y: number, w: number, h: number, color = '#10234791') {
  c.save();
  c.translate(x,y);
  c.scale(w,h);
  const g = c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);
  c.restore();
}
function dot(c: Pen, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
export function shoe(c: Pen, x: number, y: number, u: number) {
  halo(c,x-u*.1,y,u*.51,u*.217);
}
type AnimalRun={a:readonly [number,number];b:readonly [number,number];box:ActorBox;hare:boolean};
const spaces=new WeakMap<NightFrame,{bounds:readonly ActorBox[];occupied:ActorBox[];fixed:ActorBox[];delivery:ActorBox[];runs:AnimalRun[];family:SnowFamily}>();
export function festivalSpace(f:NightFrame,bounds:readonly ActorBox[]=noActorBoxes) {
  const prior=spaces.get(f);if(prior?.bounds===bounds)return prior;
  const l=festivalLayout(f,bounds), {u}=l,toXY=(a:Point)=>[a.x,a.y] as const;
  const boxAt=(p:Point,a:number,b:number,c:number,d:number,unit=u)=>sweep([toXY(p)],a*unit,b*unit,c*unit,d*unit);
  // Whole-loop envelopes of the actual opaque atlas ranges, including the
  // snowball at peak travel, walking customers, and the hoof trail's return.
  const occupied=[
    ...roadWalkBoxes(f),boxAt(l.cocoa,l.cocoaNearSanta?2.50:1.35,2.1,l.cocoaNearSanta?1.35:2.50,.77,l.cocoaUnit),
    boxAt(l.gifts,2.50,2.1,1.35,.77,l.booth),
    boxAt(l.toss,2.83,1.35,2.25,.95,Math.max(10,u)),
    boxAt({x:l.x,y:l.y},2.07,-.12,2.07,1.43),
  ];
  const {points,radius}=sceneGeometry(f).hoof;
  // Thin swept path, not a single box spanning the whole neighborhood.
  const track=points.filter((_,i)=>i%5===0);
  const a=points.at(-1)!,b=points[0], rx=radius*f.s;
  const normal=(pt:readonly[number,number])=>[f.left+pt[0]*f.s,f.top+pt[1]*f.s] as const;
  const end=normal(a),home=normal(b);
  const caribou=[...track.map(normal),end,
    [end[0]+3.7*rx,end[1]+6*rx],[end[0]+5.1*rx,end[1]+8.75*rx]] as readonly (readonly [number,number])[];
  const stop=caribou.at(-1)!;
  const loop=[...caribou,...Array.from({length:12},(_,i)=>{
    const t=i/11;
    return [stop[0]+(home[0]-stop[0])*t,stop[1]+(home[1]-stop[1])*t-5.42*rx*Math.sin(Math.PI*t)] as const;
  })];
  for(let i=1;i<loop.length;i++)occupied.push(sweep([loop[i-1],loop[i]],.78*u,1.43*u,.78*u,.25*u));
  const family=snowFamilyLayout(f,l.build,Math.max(10,u),l.openLawns,[...bounds,...occupied]);
  occupied.push(...family.boxes);
  const fixed=occupied.slice();
  const delivery=flybyDrops(f,6,fixed).flatMap(d=>giftSweep(f,d));
  const runs:AnimalRun[]=[];
  for(const hare of [false,true] as const){
    const screen={left:0,top:0,right:f.w,bottom:f.h};
    let best:AnimalRun|undefined, score=Infinity;
    for(const lane of animalLanes){
      const [a,b]=projectPath(f,lane);
      const box=sweep([a,b],(hare?.43:.77)*u,(hare?1.22:1.28)*u,(hare?.43:.77)*u,.21*u);
      if(occupied.some(o=>intersects(box,o,.13*u))||delivery.some(o=>intersects(box,o,.10*u)))continue;
      const hidden=bounds.reduce((sum,o)=>sum+intersectionArea(box,o),0);
      const outside=(box.right-box.left)*(box.bottom-box.top)-intersectionArea(box,screen);
      // Prefer near-center clearings, then visible unlabelled snow.
      const cost=.08*Math.hypot((a[0]+b[0])/2-l.x,(a[1]+b[1])/2-l.y)/u+(hidden+2*outside)/(u*u);
      if(cost<score){score=cost;best={a,b,box,hare};}
    }
    if(!best)continue;
    runs.push(best);occupied.push(best.box);
  }
  const plan={bounds,occupied,fixed,delivery,runs,family};
  spaces.set(f,plan);return plan;
}
function intersectionArea(a:ActorBox,b:ActorBox){
  return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*
    Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
}

function animals(c:Pen,sheet:HTMLImageElement,f:NightFrame,time:number,bounds:readonly ActorBox[]) {
  const u=worldPixel(f),{runs}=festivalSpace(f,bounds);
  function point(a:AnimalRun['a'],b:AnimalRun['b'],n:number){
    const t=.5+.5*Math.cos(n);
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t] as const;
  }
  for(const {a,b,hare} of runs){
    const phase=time+(hare?1.66:0),angle=phase*(2*Math.PI/12),turn=Math.abs(Math.sin(angle));
    const [x,y]=point(a,b,angle);
    const face=Math.sin(angle)*(b[0]-a[0])>0?-1:1;
    const hop=Math.max(0,Math.sin(phase*7))*turn;
    const pose=hare ? hop>.17 ? 32:31 : turn<.26?30:24+Math.floor(phase*8)%6;
    if(hare){
      const [bx,by]=point(a,b,angle+.48);
      halo(c,bx,by,u*.16,u*.06);
      dot(c,bx,by-u*(.09+.18*hop),.124*u,'#c22a31');
      dot(c,bx-.025*u,by-u*(.129+.18*hop),.051*u,'#ffd978');
    }
    shoe(c,x,y,u*(hare?.74:1.09));
    art(c,sheet,pose,x,y-u*(hare?hop*.36:.042*turn*Math.abs(Math.sin(phase*8))),u*(hare?1.06:.91),face);
  }
}
function market(c: Pen, sheet: HTMLImageElement, position: Point, u: number, time: number, cocoa: boolean, open: boolean, frontCourt=false) {
  const {x,y}=position, d=cocoa&&!frontCourt?1:-1;
  halo(c,x-u*.21,y,u*1.69,u*.66,'#192749aa');
  if (open) halo(c,x,y,u*2.19,u*1.2,'#ffb152cd');
  art(c,sheet,cocoa?33:34,x,y,u,-d);
  halo(c,x+d*u*.25,y-u*.74,u*1.09,u*.53,open?'#ffbf637a':'#ffe09435');
  if(!open)return;
  // Visitors approach the counter empty-handed and leave carrying the item.
  const phase=time%7, served=phase>=3, lift=smooth((phase-2.84)/.52);
  const progress=smooth(phase/2.5)-smooth((phase-4.65)/2.35);
  const at=x+d*u*(1.9-.59*progress), ground=y+u*(.14+.09*progress);
  const face=phase>4.65?d:-d;
  const gait=progress===1 ? 0 : Math.sin(time*10);
  c.save();
  c.globalAlpha *= smooth(phase/.37)*(1-smooth((phase-6.64)/.36));
  shoe(c,at,ground,u);
  const visitor=ground-u*.04*Math.abs(gait);
  art(c,sheet,(cocoa?8:16)+(served?6:gait>0?4:5),at,visitor,u*.92,face);
  const itemX=(x+d*u*.64)*(1-lift)+(at+face*u*.31)*lift;
  const itemY=(y-u*.36)*(1-lift)+(visitor-u*.37)*lift-.29*u*Math.sin(lift*Math.PI);
  art(c,sheet,cocoa?36:35,itemX,itemY,u*1.26);
  if(cocoa)for(let i=0;i<4;i++){
    const p=(time*.77+i/4)%1;
    halo(c,itemX+u*.098*Math.sin(p*8), itemY-u*(.33+p*.67),u*(.12+p*.14),u*.22,'#fff7e393');
  }
  c.restore();
}

export function paintFestival(c: Pen, f: NightFrame, sheet: HTMLImageElement, time: number, shops: Market, _stage: number, still=false, relief?:HTMLImageElement, snow: SnowPlayAtlases={}, bounds:readonly ActorBox[]=noActorBoxes) {
  const layout=festivalLayout(f,bounds);
  const {x,y,u}=layout;
  for(const name of stalls)market(c,sheet,layout[name],marketUnit(layout,name),time+(name==='cocoa'?3.45:4.08),name==='cocoa',shops[name],name==='cocoa'&&layout.cocoaNearSanta);
  const playUnit = Math.max(10,u);
  paintSnowPlay(c,f,snow,layout.build,layout.toss,playUnit,time,still,layout.openLawns,festivalSpace(f,bounds).family);
  animals(c,sheet,f,time,bounds);
  paintHoofLogo(c,f,relief,time,still&&time<=.0001,(x,y,face,step)=>{
    shoe(c,x,y,u*.71);
    art(c,sheet,24+Math.floor(step),x,y,Math.max(10,u)*.95,face);
  });
  if(shops.gifts){
    for(let i=0;i<6;i++) {
      const px=x+(i<3?-1:1)*u*(1.15+.286*(i%3));
      const py=y+u*(1.13-.19*(i%3));
      shoe(c,px,py,u);
      art(c,sheet,[35,38,39][i%3],px,py,u*1.18,1,Math.cos(i+.3)*.07);
    }
  }
}
