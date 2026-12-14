import { project, type Metric } from './model';
import { HALF_GAUGE, RAIL_HEIGHT, WHEEL_RADIUS, railAt, trainAt, travelDistance } from './railPath';

type Canvas=CanvasRenderingContext2D;
type XY=[number,number];
type Car=ReturnType<typeof trainAt>[number];
type Pigment=string|CanvasGradient;
const tau=Math.PI*2;
const brass=['#ffdc71','#fff6bd','#eb941b','#9c460e'];
const enamel=['#ff7052','#ef3824','#be1e22','#770d25'];
const iron=['#76919f','#263949','#253148','#142034'];
const spruce=['#7bdf97','#1aa869','#087358','#004c45'];
const glass=['#fffef1','#ffef96','#ffb627','#ff7a0a'];
const snow=['#ffffff','#fffefa','#e3edf8','#a6bfe0'];
const parcelColors=[enamel,spruce,['#ffe968','#ffbc22','#f28c0f','#a8440c'],['#80eef5','#09afd4','#2873cb','#234487']];

function gradient(c:Canvas,x:XY,y:XY,colors:string[]) {
  const gradient=c.createLinearGradient(...x,...y);
  colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));
  return gradient;
}
function polygon(c:Canvas,points:XY[],fill:Pigment,round=0){
  c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
  c.closePath();c.fillStyle=fill;c.fill();
  if(round){c.strokeStyle=fill;c.lineWidth=round;c.lineJoin='round';c.stroke();}
}
function rod(c:Canvas,a:XY,b:XY,color:Pigment,width:number){
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke();
}
function glow(c:Canvas,[x,y]:XY,r:number,color:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=g;c.fill();
}

// Lamps share the train's world-space frame. Keep the beam independent of
// the visible-face tests below: the direction shouldn't snap on bends.
function lamp(c:Canvas,at:XY,r:number,tone='#fff0bb') {
  glow(c,at,r*3.1,'#ffb840b8');
  c.beginPath();c.arc(...at,r,0,tau);c.fillStyle=tone;c.fill();
}
function snowLight(c:Canvas,m:Metric,car:Car,offset:number,along:number,wide:number,brightness:number) {
  const h=-RAIL_HEIGHT+.018;
  const [x,y]=project(m,...car.at(offset,0,h));
  const [ux,uy]=project(m,...car.at(offset+along,0,h));
  const [vx,vy]=project(m,...car.at(offset,wide,h));
  c.save();
  // Both axes lie on the ground, so the snow pool foreshortens on a turn
  // rather than floating upright as a screen-space oval.
  c.transform(ux-x,uy-y,vx-x,vy-y,x,y);
  c.globalAlpha*=brightness;
  const reflection=c.createRadialGradient(0,0,.03,0,0,1);
  reflection.addColorStop(0,'#fff2bfe0');reflection.addColorStop(.36,'#ffcc6db0');
  reflection.addColorStop(.72,'#ffc47149');reflection.addColorStop(1,'#ffd48800');
  c.beginPath();c.arc(0,0,1,0,tau);c.fillStyle=reflection;c.fill();
  c.restore();
}
function headlight(c:Canvas,m:Metric,engine:Car) {
  const pt=(u:number,v:number,h:number)=>project(m,...engine.at(u,v,h));
  const lens=pt(.94,0,.86), reach=3.62, tip=-RAIL_HEIGHT+.06;
  const target=pt(reach,0,tip);
  snowLight(c,m,engine,2.52,1.62,.76,.62);
  // A short soft-edged beam slopes from the lamp to its patch on the snow.
  const beam=c.createLinearGradient(...lens,...target);
  beam.addColorStop(0,'#fff6cab8');beam.addColorStop(.37,'#ffdf946b');
  beam.addColorStop(.74,'#ffd38036');beam.addColorStop(1,'#ffd38000');
  c.beginPath();c.moveTo(...pt(.94,-.08,.86));
  c.quadraticCurveTo(...pt(2.2,-.33,.39),...pt(reach,-.67,tip));
  c.lineTo(...pt(reach,.67,tip));
  c.quadraticCurveTo(...pt(2.2,.33,.39),...pt(.94,.08,.86));
  c.closePath();c.fillStyle=beam;c.fill();
  const core=c.createLinearGradient(...lens,...target);
  core.addColorStop(0,'#fffbe9ce');core.addColorStop(.63,'#ffedb23e');core.addColorStop(1,'#ffedb200');
  polygon(c,[pt(.94,-.042,.86),pt(reach,-.29,tip),pt(reach,.29,tip),pt(.94,.042,.86)],core);
}

// Draw the wheel as a disc in the local tangent/vertical plane, not a billboard.
// Its lowest point is the very same rail sample painted by frostyRing.
function wheel(c:Canvas,m:Metric,axle:Car['front'],side:number,rotation:number) {
  const [x,z]=axle.at(side*HALF_GAUGE);
  const point=(along:number,up:number)=>project(m,x+along*axle.tx,z+along*axle.tz,RAIL_HEIGHT+WHEEL_RADIUS+up);
  const reflect=gradient(c,point(0,WHEEL_RADIUS),point(0,-WHEEL_RADIUS),iron);
  const disc=(r:number,fill:Pigment)=>polygon(c,Array.from({length:16},(_,i)=>
    point(r*Math.cos(i*tau/16),r*Math.sin(i*tau/16))),fill);
  disc(WHEEL_RADIUS,reflect);
  disc(WHEEL_RADIUS*.69,brass[2]);
  disc(WHEEL_RADIUS*.52,enamel[3]);
  const x1=.11*Math.cos(rotation),h1=-.11*Math.sin(rotation);
  rod(c,point(x1,h1),point(-x1,-h1),brass[1],Math.max(.58,m.sz*.93));
  disc(.052,brass[1]);
}

function vehicle(c:Canvas,m:Metric,car:Car,low:boolean) {
  const {tx,tz,s,index}=car;
  const near=tz-tx>=0?1:-1, front=tx+tz>=0?1:-1;
  const point=(u:number,v:number,h:number)=>project(m,...car.at(u,v,h));
  const hull=(u:number,v:number,h:number,l:number,w:number,rise:number,colors:string[],round=.72)=>{
    const a=u-front*l/2,b=u+front*l/2,left=v-near*w/2,right=v+near*w/2,top=h+rise;
    const rect=(start:number,end:number,i:number,j:number)=>[point(start,i,h),point(end,j,h),point(end,j,top),point(start,i,top)];
    const shade=gradient(c,point(u,v,top),point(u,v,h),colors.slice(1));
    polygon(c,rect(a,b,right,right),shade,round*m.sz);
    polygon(c,rect(b,b,left,right),colors[2],round*m.sz);
    polygon(c,[point(a,left,top),point(b,left,top),point(b,right,top),point(a,right,top)],gradient(c,point(a,left,top),point(b,right,top),colors.slice(0,2)),round*m.sz);
  };
  const rotation=s/WHEEL_RADIUS;
  for(const side of [-near,near])for(const axle of [car.rear,car.front])wheel(c,m,axle,side,rotation);
  hull(0,0,.32,1.88,.97,.15,iron);
  hull(0,0,.45,1.82,.91,.085,brass);
  if(index){
    hull(0,0,.53,1.72,.92,.35,index%2?spruce:enamel);
    hull(0,0,.85,1.77,.98,.066,brass);
    const packages=[-.53,0,.53].sort((a,b)=>(a-b)*front);
    for(const u of packages) {
      const central=u===0, high=central?.62:.39;
      const color=parcelColors[(index*2+(u<0?1:central?0:2))%4];
      hull(u,0,.91,.48,.68,high,color);
      hull(u,0,.91,.078,.702,high+.022,brass);
      hull(u,0,.91+high,.50,.092,.03,brass);
      hull(u,0,.94+high,.13,.14,.08,brass);
    }
    const count=low?3:5;
    let previous:XY|undefined;
    for(let i=0;i<count;i++){
      const u=-.66+i/(count-1)*1.32, h=.815-.16*(1-(u/.66)**2);
      const hook=point(u,near*.494,h);
      if(previous)rod(c,previous,hook,'#562e249c',Math.max(.45,m.sz*.65));
      lamp(c,point(u,near*.50,h-.036),Math.max(.95,1.68*m.sz),i%2?'#ffcd68':'#fff3c9');
      previous=hook;
    }
    return;
  }
  const cab=()=>{
    hull(-.53,0,.53,.73,.96,.96,enamel,1.35);
    hull(-.53,near*.483,1.01,.44,.03,.35,brass);
    hull(-.53,near*.504,1.034,.36,.025,.285,glass);
    glow(c,point(-.53,near*.518,1.175),Math.max(3.2,9.3*m.sz),'#ffbd497a');
    hull(-.53,near*.52,1.04,.033,.02,.28,iron);
    if(front<0){
      hull(-.916,0,1.026,.03,.52,.31,glass);
      glow(c,point(-.934,0,1.18),Math.max(3.2,9.5*m.sz),'#ffd56e79');
    }
    hull(-.53,0,1.47,.91,1.08,.12,iron,1.7);
    hull(-.53,0,1.57,.82,1.02,.08,snow,1.7);
  };
  const boiler=()=>{
    // Cylinder along the driving axis. Cap and polished brass hoops remain in
    // perspective as the locomotive turns through the rear half of the village.
    const ring=(u:number,r:number,i:number)=>point(u,r*Math.cos(i*tau/16),.86+r*Math.sin(i*tau/16));
    const cylinder=(a:number,b:number,r:number,colors:string[])=>{
      const paint=gradient(c,point(0,0,.86+r),point(0,0,.86-r),colors);
      const points=Array.from({length:16},(_,i)=>ring(b,r,i));
      for(let i=0;i<16;i++) {
        const angle=(i+.5)*tau/16;
        if(Math.cos(angle)*(tz-tx)+Math.sin(angle)<-.4)continue;
        polygon(c,[ring(a,r,i),ring(a,r,i+1),ring(b,r,i+1),ring(b,r,i)],paint,.46*m.sz);
      }
      if(front>0)polygon(c,points,gradient(c,ring(b,r,4),ring(b,r,12),colors));
    };
    cylinder(-.22,.81,.39,enamel);
    for(const j of [.08,.66])cylinder(j,j+.052,.407,brass);
    if(front>0){
      cylinder(.8,.87,.365,iron);cylinder(.87,.916,.227,brass);
      cylinder(.916,.937,.156,glass);
      glow(c,point(.95,0,.86),Math.max(3.4,11.8*m.sz),'#ffd457a0');
      lamp(c,point(.945,0,.86),Math.max(1.05,2.1*m.sz),'#ffffef');
    }
    hull(.5,0,1.18,.24,.24,.39,iron,1.4);
    hull(.5,0,1.47,.33,.32,.052,brass);
    hull(.5,0,1.55,.374,.37,.11,iron,1.3);
    hull(.04,0,1.2,.19,.19,.13,brass);
    hull(.87,0,.2,.17,1.05,.17,enamel);
  };
  if(front>0){cab();boiler();}else{boiler();cab();}
}

export function drawTrain(c:Canvas,m:Metric,t:number,still:boolean,low:boolean) {
  const distance=travelDistance(t), train=trainAt(distance,low?2:3);
  for(const row of train){
    const outline=[[-1,-.53],[1,-.53],[1,.53],[-1,.53]].map(([u,v])=>project(m,...row.at(u,v,-.04)));
    polygon(c,outline,'#2d225044',2*m.sz);
    if(row.index){
      const next=train[row.index-1];
      rod(c,project(m,...row.at(.76,0,.4)),project(m,...next.at(-.76,0,.4)),iron[2],Math.max(1.6,m.sz*3.2));
    }
  }
  for(const car of train)if(car.index)snowLight(c,m,car,0,1.17,.82,.22);
  headlight(c,m,train[0]);
  // Painter order depends on world depth, not sprite center or vehicle index.
  train.sort((a,b)=>(a.x+a.z)-(b.x+b.z)).forEach(row=>vehicle(c,m,row,low));
  if(still)return;
  // Each steam puff leaves from the chimney's past position; no screen-space
  // anchoring/teleporting when the locomotive rounds a corner.
  const count=low?3:7;
  for(let i=0;i<count;i++){
    const age=(t*.84+i/count)%1,then=railAt(travelDistance(t-age/.84)+.5);
    const [x,y]=project(m,then.x+age*.34,then.z,RAIL_HEIGHT+1.69+age*1.72);
    const size=(.125+age*.31)*25*m.sz;
    c.globalAlpha=.87*(1-age*age);
    c.beginPath();c.arc(x,y,size,0,tau);c.fillStyle=gradient(c,[x,y-size],[x,y+size],['#ffffff','#fbf7fb','#b5bde6']);c.fill();
  }
  c.globalAlpha=1;
}
