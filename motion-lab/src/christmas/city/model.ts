export type Destination='santa'|'first'|'second'|'flight';
type Point=[number,number,number];
type P2=[number,number];
type Color=string;
export const lots:Record<Destination,{x:number;z:number;roof:number}> = {
  santa:{x:-9.0,z:0,roof:3.74}, first:{x:0,z:-9.0,roof:3.08},
  second:{x:0,z:9.0,roof:3.22}, flight:{x:9.0,z:0,roof:2.88},
};
const RGB={
  snow:'#ecf2f1',cream:'#fff9e8',frost:'#bdd8e0',ice:'#a6c5d1',thin:'#dce9ec',pine:'#4f7d68',fir:'#326354',
  roof:'#a75a53',brass:'#dba256',light:'#ffdb9a',warm:'#edb176',dark:'#294652',red:'#a14e4a',
  sage:'#7fa992',paper:'#e1ccb0',blue:'#769faf',steel:'#6f8998',brick:'#ba8168',violet:'#818497',
  road:'#d7d4be',roadLine:'#f6f0dc',track:'#75929b',foot:'#e5d6b8',shadow:'#294957',
  backdrop:'#adccd6'
};
const T=Math.PI*2;
const railR=15.45;
export const orbit=(a:number,r=railR):Point=>[r*Math.cos(a),r*Math.sin(a),.04];
const toneCache=new Map<string,string>();
function shade(c:Color,scale:number):Color {
  const key=c+scale,k=toneCache.get(key);
  if(k)return k;
  const p=[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*scale))));
  const q=`rgb(${p.join(',')})`;toneCache.set(key,q);return q;
}
function ellipse(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,col:string) {c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,T);c.fillStyle=col;c.fill();}

export type Metric={w:number;h:number; sx:number;sy:number;sz:number;ox:number;oy:number;portrait:boolean};
export const metric=(w:number,h:number):Metric=>{
  const portrait=w/h<.8;
  return {w,h,sx:w/(portrait?887:1035),sy:h/(portrait?805:660),sz:Math.min(w/940,h/670)*(portrait?1.16:.904),ox:w*.5,oy:h*(portrait?.474:.465),portrait};
};
export function project(m:Metric,x:number,z:number,y=0):P2 {
  return [m.ox+(x-z)*20.3*m.sx, m.oy+(x+z)*10.33*m.sy-y*24.5*m.sz];
}
// Tall, narrow viewports distribute lots along more vertical streets. Local architecture keeps
// the same recognisable proportions rather than stretching façades with the town footprint.
function modelAt(m:Metric,x:number,z:number):Metric {
  if(!m.portrait)return m;
  const sy=Math.min(m.sy,m.sx*1.32);
  return {...m,sy,oy:m.oy+(x+z)*10.33*(m.sy-sy)};
}
function poly(c:CanvasRenderingContext2D,m:Metric,pts:Point[],col:Color,stroke?:Color,lw=.7){
  c.beginPath();pts.forEach(([x,z,y],i)=>{const [a,b]=project(m,x,z,y);i?c.lineTo(a,b):c.moveTo(a,b);});c.closePath();
  c.fillStyle=col;c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
}
function line(c:CanvasRenderingContext2D,m:Metric,pts:Point[],col:Color,lw:number) {
  c.beginPath();pts.forEach(([x,z,y],i)=>{const [a,b]=project(m,x,z,y);i?c.lineTo(a,b):c.moveTo(a,b);});
  c.strokeStyle=col;c.lineWidth=lw;c.lineCap='round';c.lineJoin='round';c.stroke();
}
function oval(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,rx:number,rz:number,col:Color,y=0) {
  poly(c,m,Array.from({length:48},(_,i)=>[x+Math.cos(i/48*T)*rx,z+Math.sin(i/48*T)*rz,y]),col);
}
function box(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,y:number,w:number,d:number,h:number,color:Color,tops?:Color){
  const a=x-w/2,b=x+w/2,p=z-d/2,q=z+d/2,t=y+h;
  poly(c,m,[[b,p,y],[b,q,y],[b,q,t],[b,p,t]],shade(color,.82));
  poly(c,m,[[a,q,y],[b,q,y],[b,q,t],[a,q,t]],shade(color,.94));
  poly(c,m,[[a,p,t],[b,p,t],[b,q,t],[a,q,t]],tops||shade(color,1.10));
}
function roof(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,y:number,w:number,d:number,h:number,color:Color,orientation:0|1=0) {
  const f=(xx:number,zz:number,yy:number):Point=>orientation?[x+zz,z+xx,yy]:[x+xx,z+zz,yy]; const a=w/2,b=d/2;
  poly(c,m,[f(a,-b,y),f(a,b,y),f(0,b,y+h),f(0,-b,y+h)],shade(color,.92));
  poly(c,m,[f(-a,b,y),f(a,b,y),f(0,b,y+h)],shade(color,.83));
  poly(c,m,[f(-a,-b,y),f(0,-b,y+h),f(0,b,y+h),f(-a,b,y)],shade(color,1.09));
  line(c,m,[f(.04,-b,y+h+.028),f(.04,b,y+h+.028)],RGB.cream,Math.max(.45,m.sz*1.35));
}
function strips(c:CanvasRenderingContext2D,m:Metric,axis:'x'|'z',x:number,z:number,y:number,width:number,height:number,color:Color,frame=true){
  const xz=(u:number,v:number):Point=>axis==='x'?[x,z+u,y+v]:[x+u,z,y+v];
  const a=width/2,b=height/2;
  if(frame)poly(c,m,[xz(-a-.045,-b-.035),xz(a+.045,-b-.035),xz(a+.045,b+.035),xz(-a-.045,b+.035)],RGB.dark);
  poly(c,m,[xz(-a,-b),xz(a,-b),xz(a,b),xz(-a,b)],color);
  if(frame) {
    line(c,m,[xz(0,-b),xz(0,b)],RGB.brick,Math.max(.5,m.sz*1.16));
    line(c,m,[xz(-a,0),xz(a,0)],RGB.brick,Math.max(.5,m.sz*1.16));
  }
}
function lamp(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,h=.83) {
  m=modelAt(m,x,z);
  oval(c,m,x+.10,z+.07,.29,.16,'#46606822');
  box(c,m,x,z,0,.117,.117,h,RGB.steel);
  box(c,m,x,z,h,.28,.28,.34,RGB.light,RGB.cream);
  box(c,m,x,z,h+.34,.33,.32,.073,RGB.steel);
  box(c,m,x,z,h-.03,.29,.29,.046,RGB.dark);
}
function path(c:CanvasRenderingContext2D,m:Metric,p:Point[],w:number,col:Color) {
  for(let i=1;i<p.length;i++){
    const [xa,za,ya]=p[i-1],[xb,zb,yb]=p[i];
    const a=xb-xa,b=zb-za,l=Math.hypot(a,b)||1,ux=-b/l*w/2,uz=a/l*w/2;
    poly(c,m,[[xa+ux,za+uz,ya],[xb+ux,zb+uz,yb],[xb-ux,zb-uz,yb],[xa-ux,za-uz,ya]],col);
  }
}
function pine(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,h:number,festive=0){
  m=modelAt(m,x,z);
  oval(c,m,x+.3,z+.22,h*.37,h*.265,'#46666725');
  box(c,m,x,z,0,h*.125,h*.125,h*.21,RGB.brick);
  for(let j=0;j<4;j++){
    const y=h*(.13+j*.18),r=h*(.312-j*.055),rise=h*(.42-j*.034),k=10;
    for(let i=0;i<k;i++){
      const a=i/k*T,b=(i+1)/k*T;
      const light=.90+Math.sin((a+b)*.5-1.6)*.124;
      poly(c,m,[[x+r*Math.cos(a),z+r*Math.sin(a),y],[x+r*Math.cos(b),z+r*Math.sin(b),y],[x,z,y+rise]],shade(j%2?RGB.pine:RGB.fir,light));
      const d=r*.60, t=y+rise*.33;
      poly(c,m,[[x+d*Math.cos(a),z+d*Math.sin(a),t],[x+d*Math.cos(b),z+d*Math.sin(b),t],[x,z,y+rise+.035]],shade(RGB.snow,light*1.08));
    }
    if(festive)for(let i=0;i<3+festive;i++){
      const a=.1+i/(3+festive)*Math.PI*1.01,rr=r*.90;
      const [u,v]=project(m,x+rr*Math.cos(a),z+rr*Math.sin(a),y+.1);
      const gold=i%4===0;ellipse(c,u,v,Math.max(.75,1.8*m.sz*h*.48),Math.max(.75,1.8*m.sz*h*.48),gold?RGB.light:i%2?RGB.red:RGB.brass);
    }
  }
  if(festive>=6){
    const [u,v]=project(m,x,z,h*1.044);
    star(c,u,v,Math.max(7,h*m.sz*2.7),RGB.light,RGB.brass);
  }
}
function star(c:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string,outline?:string){
  c.beginPath();
  for(let i=0;i<10;i++){const a=i/10*T-Math.PI*.5,v=i%2?r*.42:r;i?c.lineTo(x+Math.cos(a)*v,y+Math.sin(a)*v):c.moveTo(x+Math.cos(a)*v,y+Math.sin(a)*v);}
  c.closePath();c.fillStyle=fill;c.fill();
  if(outline){c.strokeStyle=outline;c.lineWidth=Math.max(.6,r*.064);c.stroke();}
}
function parcel(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,scale:number,col:Color,h=0){
  box(c,m,x,z,h,scale,.87*scale,scale*.54,col);
  box(c,m,x,z,h+.542*scale,1.04*scale,.92*scale,.11*scale,col);
  box(c,m,x,z,h+.654*scale,1.04*scale,.11*scale,.027*scale,RGB.light);
  box(c,m,x,z,h+.657*scale,.11*scale,.91*scale,.027*scale,RGB.light);
  strips(c,m,'z',x,z+.874*scale/2+.011,h+.307*scale,.110*scale,.54*scale,RGB.light,false);
}
function treeStage(stars:number){return [1,12,30,60,90,120].filter(v=>stars>=v).length;}
function home(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,k:number,palette:Color,style:'home'|'atelier'|'santa'|'games'|'flight',decor=0) {
  m=modelAt(m,x,z);
  const long=style==='santa'?1.25:style==='atelier'?1.22:style==='flight'?1.38:1.04;
  const w=k*1.70*long,d=k*1.47;
  const wall=k*(style==='santa'?1.60:style==='flight'?1.21:1.32);
  oval(c,m,x+.30,z+.24,w*.72,d*.61,'#41626c15'); 
  box(c,m,x,z,0,w+.30,d+.34,.19,RGB.frost,RGB.snow);
  box(c,m,x,z,.19,w,d,wall,palette);
  if(style==='flight'){
    box(c,m,x,z,.24+wall,w*1.09,d*1.06,.21*k,RGB.snow);
    box(c,m,x+.59*k,z-.14*k,.42+wall,.52*k,.57*k,.76*k,RGB.blue);
    box(c,m,x+.59*k,z-.14*k,1.19*k+wall,.66*k,.70*k,.11*k,RGB.snow);
    strips(c,m,'z',x,z+d/2+.014,.21+wall*.41,w*.73,wall*.68,RGB.steel,false);
    for(let i=0;i<7;i++)line(c,m,[[x-w*.365,z+d/2+.028,.27+wall*(.10+i*.092)],[x+w*.365,z+d/2+.028,.27+wall*(.10+i*.092)]],RGB.frost,Math.max(.35,m.sz*.66));
    strips(c,m,'z',x+.59*k,z+.16*k,1.014*k+wall,.29*k,.24*k,RGB.light);
    const [u,v]=project(m,x-.96*k,z-d*.03,wall+.65*k);star(c,u,v,Math.max(3,k*3.1*m.sz),RGB.light,RGB.brass);
  }else{
    roof(c,m,x,z,.185+wall,w+.24,d+.24,k*.56,style==='santa'?RGB.red:style==='games'?RGB.sage:RGB.roof);
    roof(c,m,x,z,.259+wall,w+.27,d+.29,k*.63,RGB.snow);
    const chim=k*(style==='santa'?.73:.51);
    box(c,m,x+.49*k,z-.13*k,.48+wall,.255*k,.27*k,chim,RGB.red);
    box(c,m,x+.49*k,z-.13*k,.48+wall+chim,.34*k,.35*k,.10*k,RGB.snow);
    if(style==='atelier'||style==='games') {
      box(c,m,x,z+d/2+.14*k,.39+wall*.61,w*.78,.24*k,.12*k,style==='atelier'?RGB.red:RGB.blue);
      for(let j=0;j<5;j++)if(j%2===0)box(c,m,x+(j-2)*w*.14,z+d/2+.26*k,.39+wall*.62,w*.105,.028*k,.12*k,RGB.snow);
    }
    for(const s of [-1,1]){
      strips(c,m,'z',x+s*w*.315,z+d*.500+.007,.27+wall*.58,w*.20,wall*.40,RGB.light);
      strips(c,m,'x',x+w*.5+.011,z+s*d*.242,.24+wall*.59,d*.26,wall*.41,RGB.light);
    }
    strips(c,m,'z',x,z+d/2+.012,.21+wall*.33,w*.16,wall*.61,style==='santa'?RGB.fir:RGB.dark,false);
    line(c,m,[[x+.08*k,z+d/2+.022,.2+wall*.31],[x+.11*k,z+d/2+.022,.2+wall*.31]],RGB.brass,Math.max(.8,2*m.sz));
    if(decor)for(let j=0;j<8;j++){
      const [u,v]=project(m,x-w*.47+j*w*.133,z+d/2+.07*k,.322+wall+Math.abs(j-3.5)*.021*k);
      ellipse(c,u,v,Math.max(.55,m.sz*1.6*k),Math.max(.55,m.sz*1.6*k),j%3===0?RGB.red:RGB.light);
    }
  }
}
const homes=[
  [-4.3,-4.5,.74,RGB.brick,'atelier'],[-7.4,-5.7,.74,RGB.violet,'home'],[-10.6,-4.2,.72,RGB.sage,'home'],
  [4.5,-4.5,.69,RGB.sage,'atelier'],[7.1,-7.2,.73,RGB.blue,'home'],[6.1,-2.5,.60,RGB.brick,'home'],
  [-4.2,4.2,.72,RGB.blue,'atelier'],[-7.0,6.8,.69,RGB.brick,'home'],[-2.8,6.9,.63,RGB.violet,'home'],
  [4.1,4.4,.74,RGB.brick,'atelier'],[5.9,6.8,.68,RGB.sage,'home'],[9.3,4.4,.69,RGB.violet,'home'],
  [-4.3,-10.0,.62,RGB.blue,'home'],[3.5,9.3,.62,RGB.sage,'home'],
] as const;
const littleLanes:Point[][]=[
  [[-4.1,.9,.03],[-4.2,-4.1,.03],[-6.6,-5.5,.03],[-10.6,-4.8,.03]],
  [[.85,-4.1,.03],[4.5,-4.1,.03],[6.3,-3.3,.03],[6.7,-6.9,.03]],
  [[-4.95,.85,.03],[-4.6,4,.03],[-6.4,6.9,.03],[-3.2,7.1,.03]],
  [[.84,4.45,.03],[4.0,4.5,.03],[5.6,6.6,.03],[9.1,4.7,.03]],
  [[-5,-4.16,.03],[-5.7,-7.3,.03],[-4.6,-9.6,.03]],
  [[4.5,4.68,.03],[3.3,7.1,.03],[3.7,9.0,.03]]
];
function frostyRing(c:CanvasRenderingContext2D,m:Metric,detail:boolean) {
  const scarf=Array.from({length:97},(_,i)=>orbit(i/96*T));
  line(c,m,scarf,RGB.foot,Math.max(4,m.sz*13.4));
  for(let i=0;i<116;i++){
    const a=i/116*T,u=orbit(a,railR-.405),v=orbit(a,railR+.405);
    line(c,m,[u,v],i%4?RGB.steel:RGB.dark,Math.max(.5,m.sz*2.7));
  }
  for(const d of [-.241,.241]){
    const rail=Array.from({length:97},(_,i)=>orbit(i/96*T,railR+d));
    line(c,m,rail,RGB.dark,Math.max(.8,m.sz*2.35));
    if(detail)line(c,m,rail,'#e1ecebd0',Math.max(.33,m.sz*.72));
  }
}
function pond(c:CanvasRenderingContext2D,m:Metric,x:number,z:number){
  oval(c,m,x,z,1.66,1.18,RGB.thin);
  oval(c,m,x+.015,z,1.52,1.01,RGB.frost,.025);
  oval(c,m,x+.04,z-.04,1.43,.93,RGB.ice,.037);
  for(let i=0;i<4;i++){
    const s=i*.21;
    line(c,m,[[x-.74+s,z-.37,.043],[x-.38+s,z-.30,.045],[x-.30+s,z-.07,.045]],'#effbfc9c',Math.max(.45,m.sz*.80));
  }
  for(let i=0;i<3;i++){box(c,m,x+.78+i*.24,z+.43,0,.29,.26,.12,RGB.snow);}
}
function pad(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,s:number){
  box(c,m,x,z,.025,s*.79,s*.56,.045,RGB.frost);
  for(let i=-1;i<=1;i++)box(c,m,x+s*.16*i,z,.079,s*.078,s*.037,.025,RGB.snow);
}
export function paintBase(c:CanvasRenderingContext2D,m:Metric,stars:number,low:boolean,plaza3d=false) {
  const [ww,hh]=[m.w,m.h];
  const grad=c.createLinearGradient(0,0,0,hh);
  grad.addColorStop(0,'#92b3c2');grad.addColorStop(.42,'#c8dce2');grad.addColorStop(1,'#e8ebdf');
  c.fillStyle=grad;c.fillRect(0,0,ww,hh);
  let seed=127;
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
  for(let j=0;j<3;j++){
    const y=hh*(.02+j*.042);
    c.beginPath();c.moveTo(0,y);
    for(let i=0;i<=ww+10;i+=8){
      const p=i/ww,v=Math.sin(p*8+j*4.1)*.52+Math.cos(p*17+j*.71)*.30+Math.sin(p*26+j*.7)*.18;
      c.lineTo(i,y+(v+1)*hh*(.074-j*.007));
    }
    c.lineTo(ww,hh*.31);c.lineTo(0,hh*.31);c.closePath();
    c.fillStyle=['#a3c0cd','#b2ccd5','#c6d9df'][j];c.fill();
  }
  // An oblong ceramic snow slab, beveled by successive visible contours, carries the whole connected town.
  for(let i=0;i<4;i++){const y=-.49+i*.13;oval(c,m,.40,.48,18.3,18.3,['#859fac','#aec7d2','#cadae0','#e8efef'][i],y);}
  oval(c,m,0,0,18,18,RGB.snow,.005);
  oval(c,m,0,0,16.9,16.9,'#eff3ee',.008);
  for(let i=0;i<60;i++){
    const a=rng()*T,r=5+rng()*12.2;
    oval(c,m,Math.cos(a)*r,Math.sin(a)*r,.13+rng()*.57,.10+rng()*.40,i%5?'#dde9e578':'#b8d2d850',.014);
  }
  for(const xz of [[8.9,7.2],[-8.3,-7.7],[-8.3,7.1],[8.3,-7.8]] as const) {
    oval(c,m,xz[0],xz[1],1.61,1.03,'#e6eeea',.013);
  }
  for(const axis of ['x','z'] as const)for(const d of [-1,1]){
    const xy=(t:number):Point=>axis==='x'?[t*d,0,.026]:[0,t*d,.026];
    path(c,m,[xy(2.35),xy(8.67),xy(10.47)],1.86,RGB.road);
    path(c,m,[xy(2.40),xy(10.47)],1.38,'#dfddd0');
    // Thin inlays on each street organize the scene without turning it into a diagram.
    for(const k of [-1,1]) {
      const o=(t:number):Point=>axis==='x'?[t*d,k*.82,.030]:[k*.82,t*d,.030];
      path(c,m,[o(2.6),o(10.4)],.064,RGB.roadLine);
    }
    for(let n=0;n<10;n++){
      const t=2.8+n*.77,q=xy(t);
      if(axis==='x')path(c,m,[[q[0],-.45,.031],[q[0],.45,.031]],.035,'#c1cbbf72');
      else path(c,m,[[q[0]-.45,q[1],.031],[q[0]+.45,q[1],.031]],.035,'#c1cbbf72');
    }
  }
  for(const p of littleLanes)path(c,m,p,.36,RGB.foot);
  oval(c,m,0,0,2.77,2.77,'#bbcfd9',.011);
  oval(c,m,0,0,2.61,2.61,RGB.snow,.019);
  oval(c,m,0,0,2.48,2.48,'#d9d4c2',.021);
  oval(c,m,0,0,2.36,2.36,'#eff1e8',.027);
  for(let i=0;i<28;i++){
    const a=i/28*T;const [x,v]=project(m,Math.cos(a)*2.6,Math.sin(a)*2.6,.04);
    ellipse(c,x,v,Math.max(.55,m.sz*1.56),Math.max(.55,m.sz*1.39),i%4!==0?'#ead9b4':RGB.brass);
  }
  frostyRing(c,m,!low);
  pond(c,m,-1.4,-6.1);pond(c,m,1.53,7.62);
  const decorate=treeStage(stars);
  const buildings: { x:number; z:number; draw:()=>void }[]=[];
  const place=(x:number,z:number,draw:()=>void)=>buildings.push({x,z,draw});
  for(const [x,z,k,color,style] of homes)place(x,z,()=>home(c,m,x,z,k,color,style,decorate>=2?1:0));
  for(const [type,loc] of Object.entries(lots)){
    const {x,z}=loc, palette=type==='santa'?RGB.red:type==='first'?RGB.blue:type==='second'?RGB.sage:RGB.brick;
    place(x,z,()=>{home(c,m,x,z,type==='santa'?1.34:1.28,palette,type==='santa'?'santa':type==='flight'?'flight':'games',Math.max(decorate,1)); if(type==='flight')pad(c,m,x-1.6,z+.21,2.25);});
  }
  for(let i=0;i<(low?38:64);i++){
    const a=rng()*T,r=5.1+rng()*11.3,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.46+rng()*1.08;
    if(Math.min(Math.abs(x),Math.abs(z))<1.38 || Math.abs(r-railR)<.65 || buildings.some(p=>Math.hypot(p.x-x,p.z-z)<1.50))continue;
    place(x,z,()=>pine(c,m,x,z,h,i%11===0&&decorate>=3?1:0));
  }
  for(const d of [-1,1]) for(const r of [3.4,6.6,10.8]){
    const pts=[[r*d,1.05*d],[1.04*d,r*d]];
    for(const [x,z] of pts)place(x,z,()=>lamp(c,m,x,z,.78));
  }
  if(decorate)for(let i=0;i<decorate*3;i++){
    const a=.27+i*2.4,r=i%3===0?2.12:2.73,x=Math.cos(a)*r,z=Math.sin(a)*r;
    place(x,z,()=>parcel(c,m,x,z,.27+(i%4)*.078,[RGB.red,RGB.sage,RGB.blue,RGB.brass][i%4]));
  }
  if(!plaza3d)place(0,0,()=>pine(c,m,0,0,5.25,decorate));
  buildings.sort((l,r)=>l.x+l.z-r.x-r.z).forEach(b=>b.draw());
}
export type Assets=Record<string,HTMLImageElement>;
export function sprite(c:CanvasRenderingContext2D, a:Assets,name:string,x:number,y:number,h:number,flip=false,twist=0) {
  const p=a[name];
  if(!p?.complete||!p.naturalWidth)return false;
  const w=h*p.naturalWidth/p.naturalHeight;
  c.save();c.translate(x,y);if(flip)c.scale(-1,1);if(twist)c.rotate(twist);
  c.drawImage(p,-w*.5,-h,w,h);c.restore();
  return true;
}
export { parcel, pine, star, dotShade };
function dotShade(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,a=.19){ellipse(c,x,y,w,h,`rgba(46,71,79,${a})`);}
