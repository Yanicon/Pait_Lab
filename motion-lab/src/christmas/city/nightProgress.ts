import { art, shoe, halo, festivalSpace } from './festivalLife';
import { intersects, noActorBoxes, projectPath, sweep, type ActorBox } from './actorSpace';
import { animalLanes } from './actorClearings';
import { type NightFrame, type XYZ, nightProject, worldPixel } from './nightProjection';

// The score comes from townSummary. Never increment a separate counter for visits.
export const milestones = [1, 12, 30, 60, 90, 120] as const;
export const nightStage = (stars: number) => milestones.filter(mark => stars >= mark).length;
export function nightPlate(frame: NightFrame, stage: number) {
  return stage < 3 ? frame.plate.file :
    frame.plate.width === 750 ? 'night-village-53-stage3-tall-full.webp' : 'night-village-53-stage3-wide-full.webp';
}

// Visible spruce crowns measured on the very same Blender 5.3.1 terrain as the
// plate. Seven other trees, garlands, baubles and parcels are baked at 30★.
// [unlock stage, base X Y Z, height, crown radius]. Model scale is metres.
const spruces = [
  [1, 4.77,-7.35,-.192,1.612,.890], [1,-8.58,9,-.180,2.110,1.048],
  [2,-.898,14.807,-.187,1.815,1.005], [2,14.839,-2.043,-.159,1.775,.695],
  [2,-2.37,-13.392,-.211,1.901,.790],
  [4,-3.564,14.975,-.139,1.730,.704], [4,14.763,-6.711,-.186,1.488,.608],
  [4,-15.169,-1.196,-.188,1.591,.806], [4,12.478,3.604,-.207,2.162,1.183],
  [5,10.806,-12.722,-.156,1.835,1.003], [5,17.349,-5.678,-.038,1.488,.766],
  [5,-16.542,2.486,-.126,3.089,1.710], [5,9.206,11.933,-.155,2.526,1.314],
  [5,2.96,14.359,-.158,1.782,.841],
  [6,12.356,-11.509,-.146,1.463,.794], [6,-6.733,-13.5,-.211,1.659,.921],
  [6,15.146,5.938,-.162,3.128,1.639], [6,-17.361,-.521,-.112,2.399,1.246],
  [6,-2.093,19.595,.175,2.341,1.001], [6,-3.05,-18.446,-.103,2.153,.855],
] as const;

const tau=Math.PI*2;
const clamp=(v:number)=>Math.max(0, Math.min(1,v));
const ease=(v:number)=>{const t=clamp(v);return t*t*(3-2*t);};
const bulbs=spruces.flatMap(([stage,x,y,z,height,radius],tree) => {
  // Visible semi-arcs only: the viewer is at (+X,-Y,+Z).
  return [6,4,3].flatMap((n,row)=>Array.from({length:n},(_,i)=>{
    const turn=i/(n-1), angle=(turn-.5)*2.34-Math.PI/4;
    const r=radius*(.54-row*.137), h=height*(.465+row*.16+.055*(turn-.5));
    const at: XYZ = [x+Math.cos(angle)*r,y+Math.sin(angle)*r,z+h];
    return {stage,at,phase:tree*2.78+row*2.02+i*.64, shade:(tree+row+i)%6};
  }));
});

// A soft, precomputed luminous lens, not hundreds of gradients per frame.
let lenses: HTMLCanvasElement[] | undefined;
function lens(color:string){
  const disc=document.createElement('canvas');disc.width=disc.height=32;
  const c=disc.getContext('2d')!;
  const g=c.createRadialGradient(16,16,0,16,16,16);
  g.addColorStop(0,'#fffdf2');g.addColorStop(.21,'#fff1c8');
  g.addColorStop(.30,color+'bf');g.addColorStop(.54,color+'40');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,32,32);return disc;
}
export function paintFirLights(c:CanvasRenderingContext2D,f:NightFrame,time:number,stage:number) {
  if(stage===0)return;
  lenses??=['#ffbf6a','#ffd086','#ffa978','#ffdf99','#e9877b','#8adbbb'].map(lens);
  const px=worldPixel(f), size=Math.max(4,px*.292);
  c.save();
  for(const light of bulbs){
    if(light.stage>stage)break;
    const [x,y]=nightProject(f,...light.at);
    if(x < -size || x > f.w+size || y < -size || y > f.h+size)continue;
    c.globalAlpha=.78+.20*Math.sin(time*1.52+light.phase);
    c.drawImage(lenses[light.shade],x-size*.5,y-size*.5,size,size);
  }
  c.restore();
}

type Point = readonly [number,number];
type Pen = CanvasRenderingContext2D;
type Meeting = {
  stage: number; left: XYZ; right: XYZ; action:'walk'|'gift'|'pack'|'cocoa'|'wave'|'cheer';
  period: number; offset: number; colors: readonly [number, number]; size: number;
};
// The first three pairs and deer use the raycast clearings from the two
// Blender comparison frames. Shared ground points survive portrait cropping.
const groups: readonly Meeting[] = [
  {stage:2,left:[-3.54,5.08,-.213],right:[-2.63,5.79,-.241],action:'walk',period:10,offset:.06,colors:[8,0],size:.78},
  {stage:3,left:[8.36,-5.08,-.191],right:[9.08,-4.36,-.201],action:'gift',period:8.6,offset:.284,colors:[16,0],size:.86},
  {stage:3,left:[-3,-3.45,-.193],right:[-2.08,-3.25,-.215],action:'pack',period:6.4,offset:.57,colors:[0,8],size:.72},
  {stage:4,left:[6.194,-9.133,-.227],right:[6.939,-8.507,-.195],action:'cocoa',period:10,offset:.19,colors:[8,16],size:.82},
  {stage:5,left:[-10.314,7.47,-.175],right:[-9.72,8.184,-.181],action:'wave',period:9.9,offset:.38,colors:[16,8],size:.8},
  {stage:6,left:[-6.295,9.864,-.165],right:[-5.662,10.476,-.154],action:'cheer',period:7.7,offset:.12,colors:[0,16],size:.84},
];

export function progressDetails(stage:number) {
  const gatherings=groups.filter(g=>g.stage<=stage);
  return {
    extraFirs:spruces.filter(([level])=>level<=stage).length+(stage>=3?7:0),
    extraPeople:gatherings.length*2,
    gatherings:gatherings.map(g=>g.action),
  };
}
function meeting(c:Pen,sheet:HTMLImageElement,f:NightFrame,u:number,t:number,g:Meeting) {
  const a=nightProject(f,...g.left), b=nightProject(f,...g.right);
  const phase=(t/g.period+g.offset)%1, cycle=phase*tau;
  const {action,size}=g;
  const pass=action==='gift'||action==='pack'||action==='cocoa';
  // Approach, pause face-to-face, transfer, step back and return the parcel.
  const approach = ease(phase/.20)-ease((phase-.39)/.17)+ease((phase-.56)/.15)-ease((phase-.83)/.17);
  const outgoing=ease((phase-.205)/.16), incoming=ease((phase-.71)/.12);
  const ownership=outgoing-incoming;
  const walk=action==='walk', sway=Math.sin(cycle);
  const p: Point[]=[];
  for(const [i,base] of [a,b].entries()){
    const toward=i===0?1:-1;
    const step=walk ? .305*(1+sway) : toward*((approach-.52)*(action==='pack'?.124:.145));
    const x=base[0]+u*step, y=base[1]+u*(walk ? -.126*sway : step*.137);
    const stride=walk ? Math.cos(cycle) : approach*(1-approach)*4;
    const moving=Math.abs(stride)>.2;
    const face=walk&&moving ? Math.sign(stride) : toward;
    const gait=Math.sin(t*8.15+i*2);
    const greeting=action==='wave'||action==='cheer'||walk;
    const lean=(moving?-.032*gait:greeting?.056*Math.sin(cycle*3+i):-.075*Math.sin(cycle*2));
    const held=pass&&((i===0?1-ownership:ownership)>.45||approach>.85);
    const pose=moving ? (gait>0?4:5) : held?6 : greeting ? (Math.sin(cycle*4+i)>.2?7:2) : action==='pack'?1:0;
    const lift=moving ? Math.abs(gait)*.05 : action==='cheer' ? Math.max(0,Math.sin(cycle*3+i))*.16 : 0;
    shoe(c,x,y,u*size*.85);
    art(c,sheet,g.colors[i]+pose,x,y-u*lift,u*size,face,lean);
    p.push([x+toward*u*.293*size,y-u*(.405*size+lift)]);
  }
  if(!pass)return;
  const arc=Math.sin(ownership*Math.PI);
  const x=p[0][0]+(p[1][0]-p[0][0])*ownership;
  const y=p[0][1]+(p[1][1]-p[0][1])*ownership-u*.14*arc;
  art(c,sheet,action==='cocoa'?36:action==='pack'?39:35,x,y,u*.875,1,.08*arc);
  if(action==='cocoa')for(let j=0;j<3;j++){
    const q=(t*.68+j/3)%1;
    halo(c,x+u*.039*Math.sin(q*7),y-u*(.23+q*.5),u*(.068+q*.11),u*.106,'#fff0d892');
  }
}
type Lane = Pick<Meeting,'left'|'right'>;
export type VisitorBounds = ActorBox;
const meadow: Lane = {left:[9.93,-6.648,-.182],right:[10.909,-5.521,-.228]};
const outer: Lane = {left:[8.67,8.172,-.181],right:[9.599,9.157,-.209]};
const walk: Lane = {left:[3.721,8.495,-.192],right:[4.646,9.325,-.227]};
// Secondary clearings for very short viewports. Each lane was tested on
// the revised winter terrain (ground + camera rays, ten samples at 0.47 m).
const sideStreets: readonly Lane[] = [
  {left:[-13.838,-3.555,-.211],right:[-13.086,-2.871,-.177]},
  {left:[9.838,2.441,-.213],right:[10.548,3.167,-.221]},
  {left:[-11.711,-4.342,-.191],right:[-10.983,-3.634,-.181]},
  {left:[11.543,5.331,-.198],right:[12.254,6.056,-.205]},
  {left:[14.917,1.797,-.198],right:[15.654,2.496,-.178]},
  {left:[.265,-12.074,-.174],right:[.987,-11.361,-.169]},
  {left:[-10.234,-7.542,-.201],right:[-9.549,-6.792,-.233]},
  {left:[14.511,-.509,-.187],right:[15.016,.008,-.193]},
];
const routes = new WeakMap<NightFrame,{bounds:readonly VisitorBounds[]; residents:Meeting[]; deer:Lane; occupied:ActorBox[]; zones:ActorBox[]}>();
const reserveLanes=animalLanes.map(([left,right])=>({left,right}));
function meetingBounds(f:NightFrame,lane:Lane,animal:boolean,action:Meeting['action']){
  const u=worldPixel(f),p=projectPath(f,[lane.left,lane.right]);
  return sweep(p,(animal?.68:.51)*u,(animal?1.12:1.32)*u,
    (animal?.72:action==='walk'?1.06:.51)*u,.21*u);
}

// Reserve complete movement envelopes rather than comparing just the
// center of a lane. Earlier arrivals stay put while new places unlock.
export function routePlan(f:NightFrame,bounds:readonly VisitorBounds[]=noActorBoxes) {
  const cached=routes.get(f);
  if(cached?.bounds===bounds)return cached;
  const u=worldPixel(f), used=new Set<Lane>();
  const own=festivalSpace(f,bounds),occupied=own.occupied.slice(),zones:ActorBox[]=[];
  function seat(home:Lane,animal=false,action:Meeting['action']='wave') {
    const order=animal?[home,outer,walk,...sideStreets,...groups,...reserveLanes]:
      [home,walk,outer,...sideStreets,...groups,meadow,...reserveLanes];
    let best=home, penalty=Infinity;
    for(const lane of order){
      if(used.has(lane))continue;
      const r=meetingBounds(f,lane,animal,action);
      const overlap=(o:VisitorBounds)=>Math.max(0,Math.min(r.right,o.right)-Math.max(r.left,o.left))*
        Math.max(0,Math.min(r.bottom,o.bottom)-Math.max(r.top,o.top));
      const outside=(r.right-r.left)*(r.bottom-r.top)-overlap({left:0,top:0,right:f.w,bottom:f.h});
      const blocked=occupied.some(o=>intersects(r,o,.11*u))||own.delivery.some(o=>intersects(r,o,.1*u));
      const risk=(blocked?100+occupied.reduce((sum,o)=>sum+overlap(o)/(u*u),0):0)
        +(outside+bounds.reduce((sum,o)=>sum+overlap(o),0))/((r.right-r.left)*(r.bottom-r.top));
      if(risk<penalty-.00001){best=lane;penalty=risk;}
      if(penalty<.00001)break;
    }
    const zone=meetingBounds(f,best,animal,action);
    occupied.push(zone);zones.push(zone);used.add(best);return best;
  }
  const first=seat(groups[0],false,groups[0].action),deer=seat(meadow,true);
  const residents=groups.map((g,i)=>{
    const lane=i===0?first:seat(g,false,g.action);
    return {...g,left:lane.left,right:lane.right};
  });
  const result={bounds,residents,deer,occupied,zones};routes.set(f,result);return result;
}
export function paintProgressVisitors(c:Pen,f:NightFrame,sheet:HTMLImageElement,t:number,stage:number,bounds:readonly VisitorBounds[]=noActorBoxes) {
  if(stage<2)return;
  const u=worldPixel(f),plan=routePlan(f,bounds);
  for(const group of plan.residents)if(stage>=group.stage)meeting(c,sheet,f,u,t,group);
  const a=nightProject(f,...plan.deer.left),b=nightProject(f,...plan.deer.right);
  const phase=t*tau/10.5, pace=Math.sin(phase), walk=Math.abs(Math.cos(phase))>.26;
  const q=(pace+1)/2,ax=a[0]+(b[0]-a[0])*q,ay=a[1]+(b[1]-a[1])*q;
  shoe(c,ax,ay,u*.88);
  art(c,sheet,walk?24+Math.floor(t*8)%6:30,ax,ay,u*.82,Math.cos(phase)>0?1:-1);
}
