import { nightStage, paintFirLights, paintProgressVisitors, type VisitorBounds } from './nightProgress';
export { nightStage };
import { paintEggs } from './easterArt';
import { type Eggs, type Spot, initialEggs } from './easterLayout';
import { paintFestival, type Market } from './festivalLife';
import type { SnowPlayAtlases } from './snowPlay';
import { initialPhase, rail } from './nightSceneData';
import { type NightFrame, type XY, nightProject, worldPixel } from './nightProjection';

export const NIGHT_LAP=40;
const TAU=Math.PI*2;
const railSteps=rail.map(()=>0);
for(let i=1;i<rail.length;i++)railSteps[i]=railSteps[i-1]+Math.hypot(rail[i][0]-rail[i-1][0],rail[i][1]-rail[i-1][1]);
const last=rail.length-1, length=last>0?railSteps[last]+Math.hypot(rail[last][0]-rail[0][0],rail[last][1]-rail[0][1]):1;
// Unit tangents at the actual Blender knots, including the wrap from 449 to 0.
// Both segments sharing a knot must agree on position AND velocity.
const tangent=rail.map((_,i)=>{
  const a=rail[(i+last)%rail.length],b=rail[(i+1)%rail.length];
  const x=b[0]-a[0],y=b[1]-a[1],q=Math.hypot(x,y)||1;
  return [x/q,y/q] as const;
});
export function nightRail(distance:number){
  const n=rail.length;
  if(n<2)return {x:0,y:0,dx:1,dy:0};
  const d=((distance%length)+length)%length;
  let lower=0,upper=n;
  while(upper-lower>1){const mid=(lower+upper)>>1;if(railSteps[mid]<=d)lower=mid;else upper=mid;}
  const a=rail[lower],b=rail[upper%n],span=(upper===n?length:railSteps[upper])-railSteps[lower],t=(d-railSteps[lower])/span;
  // Cubic Hermite in travelled metres, not clocked by the sample index.
  const u=tangent[lower],v=tangent[upper%n],smooth=t*t*(3-2*t);
  const h0=t*(1-t)*(1-t)*span,h1=t*t*(t-1)*span;
  const ds=6*t*(1-t)/span,du=(1-t)*(1-3*t),dv=t*(3*t-2);
  const px=b[0]-a[0],py=b[1]-a[1];
  const tx=ds*px+du*u[0]+dv*v[0],ty=ds*py+du*u[1]+dv*v[1],q=Math.hypot(tx,ty);
  return {x:a[0]+smooth*px+h0*u[0]+h1*v[0],y:a[1]+smooth*py+h0*u[1]+h1*v[1],dx:tx/q,dy:ty/q};
}
// Orient the rigid body from its Blender axle pair. A tangent at the
// midpoint alone can put both wheels outside a tight bend.
export function nightCar(distance:number){
  const rear=nightRail(distance-.58),front=nightRail(distance+.59);
  const x=front.x-rear.x,y=front.y-rear.y,span=Math.hypot(x,y)||1,dx=x/span,dy=y/span;
  return {x:(front.x+rear.x)/2-.005*dx,y:(front.y+rear.y)/2-.005*dy,dx,dy};
}
const wrapper=(frame:NightFrame,x:number,y:number,dx:number,dy:number)=>{
  return (along:number,side:number,z:number)=>nightProject(frame,x+dx*along-dy*side,y+dy*along+dx*side,z);
};
function polygon(c:CanvasRenderingContext2D,p:readonly XY[],color:string|CanvasGradient){
  c.beginPath();for(const [i,[x,y]] of p.entries())i?c.lineTo(x,y):c.moveTo(x,y);
  c.closePath();c.fillStyle=color;c.fill();
}
function glow(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,tint:string,opacity:number){
  if(rx<=.3||ry<=.3)return;
  c.save();c.globalAlpha*=opacity;c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,.03,0,0,1);g.addColorStop(0,tint);g.addColorStop(1,tint.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
export type NightSprites=SnowPlayAtlases & {
  train?:HTMLImageElement;
  hoofWide?:HTMLImageElement;
  hoofTall?:HTMLImageElement;
  stationWide?:HTMLImageElement;
  stationTall?:HTMLImageElement;
  festival?:HTMLImageElement;
  elf?:HTMLImageElement;
  courier?:HTMLImageElement;
  santa?:HTMLImageElement;
  reindeer?:HTMLImageElement;
  sleigh?:HTMLImageElement;
};
export type TrainSpriteSpec={angles:number;cell:number;worldWidth:number;originZ:number;variants:number;angleOffset?:number;clockwise?:boolean};
let spriteSpec:TrainSpriteSpec={angles:16,cell:128,worldWidth:3.75,originZ:.45,variants:3};
export function configureNightTrain(s:TrainSpriteSpec){spriteSpec=s;}
function artReady(im:HTMLImageElement|undefined):im is HTMLImageElement{return !!im?.complete&&im.naturalWidth>0;}
function boxes(c:CanvasRenderingContext2D,p:(u:number,v:number,z:number)=>XY,dx:number,dy:number,index:number){
  const forward=dx-dy>0?1:-1,near=dx+dy<0?1:-1;
  const box=(u:number,v:number,z:number,l:number,w:number,h:number,fill:string[])=>{
    const a=u-forward*l/2,b=u+forward*l/2,s=v-near*w/2,t=v+near*w/2,z1=z+h;
    polygon(c,[p(a,t,z),p(b,t,z),p(b,t,z1),p(a,t,z1)],fill[1]);
    polygon(c,[p(b,s,z),p(b,t,z),p(b,t,z1),p(b,s,z1)],fill[2]);
    polygon(c,[p(a,s,z1),p(b,s,z1),p(b,t,z1),p(a,t,z1)],fill[0]);
  };
  const metal=['#6b6967','#2d303c','#403d40'],gold=['#ffd677','#b57830','#dc9a49'];
  const enamel=index===0||index===2?['#a64c38','#84292b','#612530']:['#559660','#275846','#214c43'];
  for(const z of [-.245,.245])for(const x of [-.58,.59]){
    const circle=(r:number,tint:string)=>polygon(c,Array.from({length:12},(_,i)=>p(x+r*Math.cos(i*TAU/12),z,.277+r*Math.sin(i*TAU/12))),tint);
    circle(.159,'#211d26');circle(.119,'#946145');circle(.047,'#df8a3d');
  }
  box(0,0,.35,1.68,.74,.18,metal);box(0,0,.505,1.76,.81,.069,gold);
  if(index===0){
    box(-.48,0,.57,.61,.67,.87,enamel);
    box(-.43,near*.352,.92,.28,.027,.24,['#fff3b4','#ffd878','#ffbb77']);
    box(-.48,0,1.387,.78,.83,.14,metal);
    box(-.47,0,1.54,.66,.62,.053,['#e7ebf5','#a6b0c5','#aab9cf']);
    box(.32,0,.57,1.10,.55,.49,enamel);
    box(.79,0,.64,.20,.43,.38,metal);
    box(.95,0,.80,.125,.18,.18,gold);
    box(.54,0,1.04,.205,.211,.44,metal);
    box(.54,0,1.458,.29,.28,.059,gold);
  }else{
    box(0,0,.56,1.55,.72,.24,enamel);box(0,0,.803,1.64,.77,.061,gold);
    for(const [i,a] of [-.48,0,.46].entries()){
      const z=.85,h=i===1?.44:.30;
      box(a,.03,z,.41,.42,h,[['#b95d56','#7c2536','#9a362d'],['#749556','#406b51','#42583a'],['#80a1b9','#52738e','#40627f']][(i+index)%3]);
      box(a,.03,z+h+.008,.435,.075,.016,gold);
    }
    for(let i=0;i<7;i++){
      const [x,y]=p(-.63+i*.207,near*.375,.73-.067*Math.sin(Math.PI*i/6));
      glow(c,x,y,2.1,2.0,i%3===0?'#ffd89c':'#fff3bb',.86);
    }
  }
}
const hiRes:TrainSpriteSpec={angles:64,cell:160,worldWidth:3.75,originZ:.45,variants:3};
let blend:CanvasRenderingContext2D|null|undefined;
function trainSprite(c:CanvasRenderingContext2D,image:HTMLImageElement,index:number,heading:number,x:number,y:number,size:number,spec:TrainSpriteSpec){
  const {angles,cell,variants,angleOffset=0,clockwise=false}=spec;
  const columns=image.naturalWidth/cell,variant=index===0?0:variants===2?1:index%2===0?2:1;
  const theta=(clockwise?-heading:heading)+angleOffset;
  const position=((theta/TAU*angles)%angles+angles)%angles;
  const first=Math.floor(position),second=(first+1)%angles,mix=position-first;
  const row=variant*Math.ceil(angles/columns);
  const sy=(frame:number)=>(row+Math.floor(frame/columns))*cell;
  // Premultiplied dissolve on one small transparent tile. Drawing two alpha
  // layers directly onto the map exposes the rails through the train body.
  if(blend===undefined){
    const tile=c.canvas.ownerDocument.createElement('canvas');
    tile.width=tile.height=cell;blend=tile.getContext('2d');
  }
  if(!blend){
    const frame=mix<.5?first:second;
    c.drawImage(image,frame%columns*cell,sy(frame),cell,cell,x-size/2,y-size/2,size,size);
    return;
  }
  if(blend.canvas.width!==cell)blend.canvas.width=blend.canvas.height=cell;
  blend.globalCompositeOperation='copy';blend.globalAlpha=1-mix;
  blend.drawImage(image,first%columns*cell,sy(first),cell,cell,0,0,cell,cell);
  blend.globalCompositeOperation='lighter';blend.globalAlpha=mix;
  blend.drawImage(image,second%columns*cell,sy(second),cell,cell,0,0,cell,cell);
  c.drawImage(blend.canvas,x-size/2,y-size/2,size,size);
}
function drawTrain(c:CanvasRenderingContext2D,f:NightFrame,a:NightSprites,railTime:number,low:boolean){
  if(rail.length<2)return;
  const phase=length*(initialPhase+railTime/NIGHT_LAP),unit=worldPixel(f),rows=[];
  for(let i=0;i<4;i++){
    const p=nightCar(phase-i*1.91),places=wrapper(f,p.x,p.y,p.dx,p.dy);
    const [u,v]=places(0,0,.013);
    glow(c,u,v,unit*1.02,unit*.38,'#101524',.48);
    rows.push({p,places,index:i});
  }
  c.save();
  c.strokeStyle='#49392f';c.lineWidth=Math.max(.6,unit*.082);
  c.beginPath();
  for(let i=1;i<rows.length;i++){
    c.moveTo(...rows[i-1].places(-.78,0,.36));
    c.lineTo(...rows[i].places(.78,0,.36));
  }
  c.stroke();c.restore();
  const engine=rows[0].places;
  const from=engine(1.01,0,.87),tip=engine(3.43,0,.02);
  const beam=c.createLinearGradient(...from,...tip);
  beam.addColorStop(0,'#ffe7bba3');beam.addColorStop(.64,'#ffd38252');beam.addColorStop(1,'#ffd38204');
  polygon(c,[engine(.94,-.081,.85),engine(3.45,-.58,.024),engine(3.45,.58,.024),engine(.94,.081,.85)],beam);
  glow(c,...tip,unit*1.1,unit*.52,'#ffb96a',.48);
  for(const {p,places,index} of rows.sort((a,b)=>(a.p.x-a.p.y)-(b.p.x-b.p.y))){
    if(artReady(a.train)){
      const spec=a.train.naturalWidth===2560&&a.train.naturalHeight===1920?hiRes:spriteSpec;
      const [x,y]=places(0,0,spec.originZ);
      // A square orthographic Blender sprite is measured horizontally in camera world units.
      trainSprite(c,a.train,index,Math.atan2(p.dy,p.dx),x,y,spec.worldWidth*unit/Math.sqrt(2/3),spec);
    }else boxes(c,places,p.dx,p.dy,index);
  }
  glow(c,...from,unit*.43,unit*.38,'#ffdc9b',.86);
  // Reconstruct each puff's actual stack position at emission. Once released
  // the steam rises and drifts with the wind, instead of turning with the train.
  const count=low?5:10,lifetime=1.5;
  for(let i=0;i<count;i++){
    const q=(railTime/lifetime+i/count)%1,age=lifetime*q,born=railTime-age;
    const p=nightCar(phase-age*length/NIGHT_LAP);
    const drift=.32*Math.sin(born*4.3)+.2*Math.sin(born*7.9);
    const [x,y]=nightProject(f,p.x+.54*p.dx+(.49+drift)*q,p.y+.54*p.dy+.37*q,
      1.53+q*(2.37+.16*Math.cos(born*5)-.59*q));
    const r=unit*(.14+.52*q),opacity=Math.min(1,q*20)*(1-q)*(.60+.15*Math.sin(born*8.6));
    glow(c,x,y,r,r*.89,'#ecf5ff',opacity);
    if(!low)glow(c,x+r*.29,y-r*.24,r*.76,r*.65,'#ffffff',opacity*.56);
  }
}
const lamps=[[-8.58,-1.47,1.12],[-6.72,-2.14,1.12],[-5.55,3.55,1.12],[-3.52,-4.04,1.12],[3.75,-3.42,1.12],[6.37,-2.62,1.12],[5.15,4.52,1.12],[-2.1,7.98,1.12],[1.05,-6.8,1.12]] as const;
function haloTree(c:CanvasRenderingContext2D,f:NightFrame,t:number,still:boolean,stage:number){
  const k=worldPixel(f);
  for(let row=0;row<5;row++){
    const r=1.714*(1-row*.167), z=.14+5.04*(.22+row*.131);
    for(let j=0;j<13;j++){
      const a=(j*2+.22*row)*TAU/26;
      if(Math.cos(a)-Math.sin(a)<.14)continue;
      const [x,y]=nightProject(f,r*Math.cos(a),r*Math.sin(a),z+.095*Math.cos(4*a+row)-.04);
      const power=still?.20:.13+.22*(.5+.5*Math.sin(t*2.7+j*3+row));
      glow(c,x,y,k*(.09+stage*.009),k*(.082+stage*.009),j%3===0?'#ffd7af':'#ffeea8',power);
      if(stage>row&&j%3===0){
        const [u,v]=nightProject(f,r*.97*Math.cos(a+.11),r*.97*Math.sin(a+.11),z-.16);
        glow(c,u,v,k*.18,k*.16,['#ff7292','#ffde75','#8befcb','#9dd2ff'][(j+row)%4],.61+power*.4);
        c.beginPath();c.arc(u,v,Math.max(1,k*.044),0,TAU);c.fillStyle=['#ffc2ce','#fff0ad','#b4ffe5','#bfe6ff'][(j+row)%4];c.fill();
      }
    }
  }
}
function sprite(c:CanvasRenderingContext2D,a:HTMLImageElement|undefined,x:number,y:number,h:number){
  if(!artReady(a))return;
  const w=h*a.naturalWidth/a.naturalHeight;c.drawImage(a,x-w*.5,y-h,w,h);
}
const walks=[
  {icon:'courier',phase:.31,pace:18,from:[-8.1,-.38],via:[-8.2,-1.34],to:[-8.97,-1.46],height:1.04},
  {icon:'elf',phase:.69,pace:22,from:[.45,3.8],via:[.49,4.92],to:[.46,6.03],height:.89},
  {icon:'courier',phase:.93,pace:26,from:[4.8,-.25],via:[5.44,-.38],to:[6.05,-.36],height:1.01},
] as const;
function villagers(c:CanvasRenderingContext2D,f:NightFrame,a:NightSprites,t:number,still:boolean){
  const px=worldPixel(f);
  for(const w of walks){
    const cycle=(t/w.pace+w.phase)%1,route=(1-Math.cos(cycle*TAU))*.5;
    const before=route<.5?w.from:w.via,after=route<.5?w.via:w.to,k=route<.5?route*2:(route-.5)*2;
    const wx=before[0]+(after[0]-before[0])*k,wy=before[1]+(after[1]-before[1])*k;
    const [x,y]=nightProject(f,wx,wy,-.052);
    const pulse=still?0:Math.pow(Math.sin(t*7.9+w.phase*9),2);
    glow(c,x,y,px*.32,px*.18,'#15223b',.37);
    c.save();c.globalAlpha=.92;c.translate(x,y-px*pulse*.039);
    if((after[0]+after[1]<before[0]+before[1])!==(cycle>.5))c.scale(-1,1);
    c.rotate((still?0:Math.sin(t*7.9+w.phase))*.028);
    sprite(c,a[w.icon],0,0,px*w.height);c.restore();
  }
}
function flyby(c:CanvasRenderingContext2D,f:NightFrame,a:NightSprites,t:number,stage:number){
  const period=34,phase=t%period,shot=phase-10.5;
  if(shot<0||shot>12)return;
  const k=worldPixel(f), p=shot/10.7, path=(shift:number)=>nightProject(f,-26+p*51-shift,1.0+.12*(p*51-shift),6.3+Math.sin(p*Math.PI)*.74);
  if(shot<10.7){
    const base=path(3.4),lead=path(.1);
    c.strokeStyle='#d5b292a8';c.lineWidth=Math.max(.56,k*.029);c.beginPath();c.moveTo(...base);c.lineTo(...lead);c.stroke();
    sprite(c,a.sleigh,base[0],base[1]+k*.19,k*.64);
    sprite(c,a.santa,base[0]-k*.08,base[1]-k*.08,k*.58);
    for(let i=0;i<3;i++){const [x,y]=path(i*.83);sprite(c,a.reindeer,x,y+k*.09+Math.sin(t*4.8+i)*k*.049,k*.57);}
  }
  for(let j=0;j<2+Math.floor(stage/2);j++){
    const age=shot-(4.8+j*.56);if(age<0||age>1.92)continue;
    const u=Math.min(1,age/1.26),x=-26+(4.8+j*.56)/10.7*51-3.1+u*.48;
    const [sx,sy]=nightProject(f,x,-.16+u*.57,6.8*(1-u*u));
    glow(c,sx,sy,k*.16,k*.16,j%2?'#ff8b95':'#fbe18f',.68);
    c.fillStyle=j%2?'#d85c71':'#db934b';c.fillRect(sx-k*.07,sy-k*.078,k*.14,k*.13);
    c.fillStyle='#ffebae';c.fillRect(sx-k*.018,sy-k*.078,k*.036,k*.13);
  }
}
export function paintNight(c:CanvasRenderingContext2D,f:NightFrame,assets:NightSprites,t:number,stars:number,still:boolean,low:boolean,shops:Market,spots:Spot[]=[],eggs:Eggs=initialEggs(),bounds?:readonly VisitorBounds[],trainOffset=0){
  c.clearRect(0,0,f.w,f.h);
  const k=worldPixel(f),stage=nightStage(stars);
  paintFirLights(c,f,t,stage);
  // The southern arc of the railway is in front of the visitors.
  if(artReady(assets.festival))paintProgressVisitors(c,f,assets.festival,t,stage,bounds);
  drawTrain(c,f,assets,t+trainOffset,low);
  for(const [i,v] of lamps.entries()){
    const [xx,yy]=nightProject(f,v[0],v[1],v[2]);
    glow(c,xx,yy,k*.32,k*.31,'#ffbe74',still?.22:.18+.12*(Math.sin(t*2.5+i*2.1)*.5+.5));
  }
  haloTree(c,f,t,still,stage);
  villagers(c,f,assets,t,still);
  const compact=f.plate.width===750;
  const relief=compact?assets.hoofTall:assets.hoofWide, stations=compact?assets.stationTall:assets.stationWide;
  paintEggs(c,f,stations,eggs,t,still);
  if(artReady(assets.festival))paintFestival(c,f,assets.festival,t,shops,stage,still,relief,assets);
  const [wx,wy]=nightProject(f,-8.3,-1.9,.85);
  glow(c,wx,wy,k*.9,k*.71,'#ffc177',still?.14:.18+.08*Math.sin(t*3));
  if(!still){
    flyby(c,f,assets,t,stage);
    for(let i=0;i<(low?24:48);i++){
      const x=((f.w*(i*.618033%1)+t*(6+i%4)+Math.sin(t*.91+i)*7)%f.w+f.w)%f.w;
      const y=(f.h*(i*.786061%1)+t*(11+i%6*2.2))%f.h;
      c.globalAlpha=.17+i%8*.062;c.fillStyle='#e7f2ff';c.beginPath();c.arc(x,y,.42+.14*(i%9),0,TAU);c.fill();
    }
    c.globalAlpha=1;
  }
}
