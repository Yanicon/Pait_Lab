import { type Assets, type Metric, dotShade, orbit, project, sprite, star } from './model';
const TAU=Math.PI*2;
const ribbons=['#ac5655','#dde5cf','#e6b570','#6f9297'];
const rad=(v:number)=>v*TAU;
const clamp=(v:number,min=0,max=1)=>Math.max(min,Math.min(max,v));

type Walker={x:number; z:number; dx:number; dz:number; art:string; speed:number; phase:number; unlock:number};
const walkers:Walker[]=[
  {x:-4.7,z:.45,dx:1.75,dz:.08,art:'elf',speed:2.7,phase:0,unlock:0},
  {x:4.10,z:-.49,dx:2.1,dz:0,art:'courier',speed:3.0,phase:1.2,unlock:1},
  {x:-2.1,z:-4.7,dx:.96,dz:1.4,art:'designer',speed:3.1,phase:1.73,unlock:1},
  {x:-5.5,z:5.7,dx:.9,dz:-.8,art:'reindeer',speed:3.2,phase:2.22,unlock:2},
  {x:4.1,z:5.7,dx:.7,dz:1.6,art:'courier',speed:4.4,phase:3.74,unlock:2},
  {x:5.04,z:-4.0,dx:.84,dz:-.86,art:'conductor',speed:3.1,phase:4.9,unlock:3},
  {x:3.54,z:2.77,dx:.6,dz:1.29,art:'developer',speed:3.6,phase:1.72,unlock:3},
  {x:-5.0,z:2.50,dx:1.11,dz:.85,art:'test-elf',speed:4.0,phase:3.45,unlock:4},
  {x:2.52,z:-4.5,dx:.33,dz:-1.25,art:'support',speed:4.2,phase:5.1,unlock:4},
  {x:2.12,z:2.87,dx:.88,dz:.68,art:'reindeer',speed:3.45,phase:2.3,unlock:5},
  {x:-6.6,z:-5.0,dx:1.1,dz:.66,art:'courier',speed:3.3,phase:4.62,unlock:5},
  {x:5.56,z:4.45,dx:.7,dz:1.09,art:'analyst',speed:3.7,phase:3.91,unlock:6},
];
const phases=[1,12,30,60,90,120];
const minifigure=(m:Metric)=>Math.max(14,32*m.sz);
function walk(c:CanvasRenderingContext2D,m:Metric,a:Assets,w:Walker,t:number,still:boolean) {
  const way=(t/w.speed + w.phase)/(TAU*.57),u=(Math.sin(rad(way))+1)*.5;
  const [x,y]=project(m,w.x+w.dx*u,w.z+w.dz*u,.01);
  const h=minifigure(m)*(w.art==='reindeer'?.90:1);
  dotShade(c,x,y-1,h*.31,h*.091,.20);
  sprite(c,a,w.art,x,y-(still?0:Math.abs(Math.sin(t*7+w.phase))*1.6*m.sz),h, Math.cos(rad(way))<0,still?0:Math.sin(t*5+w.phase)*.045);
}
function whirl(c:CanvasRenderingContext2D,x:number,y:number,t:number,amount:number,scale:number){
  for(let i=0;i<amount;i++){
    const angle=i/amount*TAU+t*2,r=scale*(.48+i%3*.23);
    c.globalAlpha=.35+(1+Math.sin(t*3+i))*.30;
    star(c,x+Math.cos(angle)*r,y+Math.sin(angle)*r,Math.max(1.5,scale*.17), '#ffe3a2');
  }
  c.globalAlpha=1;
}
function snowball(c:CanvasRenderingContext2D,m:Metric,a:Assets,t:number,stage:number,still:boolean) {
  const [x0,y0]=project(m,-4.32,2.1,.10),[x1,y1]=project(m,-3.22,3.83,.10);
  const s=minifigure(m),cycle=(t+2.3)%(stage>=5?5.8:7.6);
  const d=cycle>2.9&&stage>=3, p=d?cycle-3.1:cycle, u=clamp((p-.35)/.8);
  const thrower=p>.15&&p<1.17, reacts=p>1.0&&p<1.52;
  dotShade(c,x0,y0-1,s*.30,s*.092,.24);dotShade(c,x1,y1-1,s*.28,s*.091,.24);
  sprite(c,a,'elf',x0,y0-(!d&&thrower?3:0)*m.sz,s,false,!still&&thrower&&!d?-.17:0);
  sprite(c,a,stage>=5?'test-elf':'snowman',x1,y1-(reacts?3:0)*m.sz,s,true,!still&&reacts?.15:0);
  if(!still&&p>=.35&&p<=1.15){
    const fromX=d?x1:x0,fromY=d?y1:y0, toX=d?x0:x1,toY=d?y0:y1;
    const px=fromX+(toX-fromX)*u,py=fromY+(toY-fromY)*u-s*(.47+2.47*u*(1-u));
    const r=Math.max(2,3.4*m.sz);
    c.beginPath();c.arc(px,py,r,0,TAU);c.fillStyle='#feffff';c.fill();
    c.strokeStyle='#7fa6b6';c.lineWidth=Math.max(.4,m.sz*.78);c.stroke();
  }
  if(!still&&p>1.15&&p<1.49){
    const q=(p-1.15)/.34, a0=d?x0:x1,b0=(d?y0:y1)-s*.48;
    c.globalAlpha=1-q;
    for(let i=0;i<5;i++){
      const v=i/5*TAU;
      c.beginPath();c.arc(a0+Math.cos(v)*q*s*.52,b0+Math.sin(v)*q*s*.40,Math.max(.7,1.8*m.sz),0,TAU);c.fillStyle='#fff';c.fill();
    }
    c.globalAlpha=1;
  }
}
function gifting(c:CanvasRenderingContext2D,m:Metric,a:Assets,t:number,stage:number,still:boolean) {
  const [x0,y0]=project(m,4.35,.95,.03),[x1,y1]=project(m,3.48,2.08,.03);
  const s=minifigure(m),phase=(t+2.1)%8.9, v=still?0:clamp((phase-1.57)/.80);
  const bounce=!still&&phase>2.1&&phase<3.12?Math.sin((phase-2.1)*Math.PI)*6*m.sz:0;
  dotShade(c,x0,y0,s*.30,s*.078);dotShade(c,x1,y1,s*.30,s*.078);
  sprite(c,a,'elf',x0,y0,s,true,phase>1.4&&phase<2.1&&!still?.16:0);
  sprite(c,a,stage>=5?'designer':'support',x1,y1-bounce,s,false);
  const gx=x0+(x1-x0)*v,gy=y0+(y1-y0)*v-s*(.32+.25*Math.sin(v*Math.PI));
  sprite(c,a,'gift',gx,gy,s*.48,false,still?0:Math.sin(v*Math.PI)*.17);
  if(phase>2.25&&phase<3.95&&!still)whirl(c,x1,y1-s*1.08,t,4,14*m.sz);
}
function jubilee(c:CanvasRenderingContext2D,m:Metric,a:Assets,t:number,stage:number,still:boolean){
  for(let i=0;i<stage-1;i++){
    const angle=(.03+i*.105)*TAU+.02*(still?0:Math.sin(t*.8));
    const [x,y]=project(m,Math.cos(angle)*3.47,Math.sin(angle)*3.47,.05), h=minifigure(m);
    dotShade(c,x,y,h*.28,h*.10,.21);
    const beat=still?0:Math.max(0,Math.sin(t*3.1+i*.7));
    sprite(c,a,['conductor','designer','elf','reindeer','courier'][i%5],x,y-beat*h*.15,h,i%2===0,beat*.10*(i%2?1:-1));
    if(beat>.62)whirl(c,x,y-h*1.11,t,2,12*m.sz);
  }
}
function smoke(c:CanvasRenderingContext2D,m:Metric,t:number,x:number,z:number,y:number,n:number){
  const [px,py]=project(m,x,z,y);
  for(let i=0;i<n;i++){
    const u=((t*.38+i/n)%1),d=Math.max(1,m.sz*(2+u*7.7));c.globalAlpha=.30*(1-u);
    c.beginPath();c.ellipse(px+u*21*m.sx,py-u*31*m.sz,d*1.29,d*.81,0,0,TAU);c.fillStyle='#f0f8f5';c.fill();
  }
  c.globalAlpha=1;
}
function drawTrain(c:CanvasRenderingContext2D,m:Metric,a:Assets,t:number,still:boolean,low:boolean){
  const angle=(still?1.52:t*.170+1.52), cars=low?2:3;
  const h=Math.max(15,35*m.sz);
  const load=(i:number)=>{const u=angle-i*.140,p=orbit(u), [x,y]=project(m,...p);return {x,y,u,i};};
  const vehicles=Array.from({length:cars+1},(_,i)=>load(i)).sort((a,b)=>a.y-b.y);
  for(const a0 of vehicles) {
    const {x,y,u,i}=a0;
    const [v]=project(m,...orbit(u+.08)), [w]=project(m,...orbit(u-.08));const flip=v<w;
    if(i>0){
      const lead=load(i-1);c.beginPath();c.moveTo(x,y-h*.20);c.lineTo(lead.x,lead.y-h*.18);
      c.lineWidth=Math.max(.7,2*m.sz);c.strokeStyle='#425b63';c.stroke();
    }
    dotShade(c,x,y+1,h*.57,h*.084,.20);
    const name=i?'wagon':'train';
    if(!sprite(c,a,name,x,y,h*(i?.84:1),flip)) {
      c.fillStyle=i?'#698e77':'#a8524d';c.fillRect(x-h*.44,y-h*.48,h*.88,h*.42);
      c.fillStyle='#284756';c.fillRect(x-h*.45,y-h*.13,h*.90,h*.13);
    }
    if(i===0&&!still){
      c.globalAlpha=.55;const x1=x+(flip?-1:1)*h*.41;
      c.fillStyle='#fff2b6';c.beginPath();c.arc(x1,y-h*.36,Math.max(1.5,2.2*m.sz),0,TAU);c.fill();c.globalAlpha=1;
      if(!low)smoke(c,m,t,...orbit(u).slice(0,2) as [number,number],.84,4);
    }
  }
}
function fly(c:CanvasRenderingContext2D,m:Metric,a:Assets,t:number,stage:number,still:boolean){
  const every=stage>=4?30:36, local=still?every*.19:((t+3.1)%every);
  const distance=local/10.7,s=Math.max(12,m.sz*30);
  const flying=local<10.7;
  const head=m.w*(-.29+distance*1.60), h=m.h*(.111+Math.sin(distance*Math.PI)*.021);
  const count=stage>=3?4:3;
  if(flying){
    const x0=head-count*s*.73-s*.46,b=still?0:Math.sin(t*4.2)*s*.04;
    const y=h+b;
    // The sleigh’s handrail, Santa and all deer share the same world clock.
    sprite(c,a,'santa',x0-.17*s,y-.12*s,s*.78,false);
    sprite(c,a,'sleigh',x0,y+.34*s,s*.66,false);
    c.lineWidth=Math.max(.68,m.sz*1.8);c.strokeStyle='#865b39';c.beginPath();c.moveTo(x0+.32*s,y+s*.006);c.quadraticCurveTo(x0+s*.89,y+s*.29,head+.05*s,y+.047*s);c.stroke();
    for(let i=0;i<count;i++){
      const u=x0+(i+1)*s*.74,d=still?0:Math.sin(t*5.2+i*.9)*s*.08;
      sprite(c,a,'reindeer',u,y+s*.235+d,s*.65,false,still?0:d*.051);
    }
    if(!still)whirl(c,x0-s*.62,y+s*.08,t,3,s*.39);
  }
  if(still)return;
  for(let i=0;i<1+Math.floor(stage/2);i++){
    const launch=4.4+i*.91,age=local-launch;
    if(age<0||age>(every-6.2))continue;
    const d=launch/10.7, start=m.w*(-.29+d*1.60)-count*s*.73-s*.36, span=s*(1.12+i*.22);
    const floor=m.h*(.374+i*.065),w=clamp(age/1.26), ground=m.h*.134+(floor-m.h*.134)*w*w;
    const bump=w===1?Math.max(0,1-(age-1.26)*7.4)*Math.sin((age-1.26)*Math.PI*5.3)*s*.32:0;
    if(w===1)dotShade(c,start+span,ground,s*.19,s*.07,.17);
    sprite(c,a,i%2?'decor-3':'gift',start+span*w,ground-bump,s*.56,false,Math.sin(age*3.1)*.24*(1-w));
    if(age>1.25&&age<1.92)whirl(c,start+span,floor-s*.13,t,4,s*.51*(2-age));
  }
}
function snowfall(c:CanvasRenderingContext2D,m:Metric,t:number,low:boolean){
  const n=low?15:35;c.fillStyle='#fffdf8';
  for(let i=0;i<n;i++){
    const f=i*.1289,r0=(i*117.99)%13/13;
    const x=((f*m.w+t*(7+i%4*1.11))%m.w+yOsc(t,i)+m.w)%m.w,y=((i*43.77+t*(8+i%6*2.7))%m.h+m.h)%m.h;
    c.globalAlpha=.18+(i%6)*.055;c.beginPath();c.arc(x,y,.51+r0*1.36,0,TAU);c.fill();
  }
  c.globalAlpha=1;
}
const yOsc=(t:number,i:number)=>Math.sin(t*.82+i)*6.7;
export const actorCount=(stage:number)=>walkers.filter(x=>x.unlock<=stage).length+(stage>=1?2:0)+(stage>=2?2:0)+(stage>=4?stage-1:0)+(stage>=3?5:4);
export const lifeStage=(stars:number)=>phases.filter(x=>stars>=x).length;
export function paintLife(c:CanvasRenderingContext2D,m:Metric,a:Assets,stars:number,t:number,still:boolean,low:boolean) {
  c.clearRect(0,0,m.w,m.h);
  const stage=lifeStage(stars);
  drawTrain(c,m,a,t,still,low);
  for(const w of walkers)if(w.unlock<=stage)walk(c,m,a,w,t,still);
  if(stage>=1)snowball(c,m,a,t,stage,still);
  if(stage>=2)gifting(c,m,a,t,stage,still);
  if(stage>=4)jubilee(c,m,a,t,stage,still);
  if(!still){
    smoke(c,m,t,-8.51,-.14,2.43,low?2:5);
    smoke(c,m,t,.45,-9.10,2.12,low?2:4);
    if(stage>=3){const [x,y]=project(m,0,0,4.83);whirl(c,x,y,t,stage,Math.max(8,18*m.sz));}
    snowfall(c,m,t,low);
  }
  fly(c,m,a,t,stage,still);
}
