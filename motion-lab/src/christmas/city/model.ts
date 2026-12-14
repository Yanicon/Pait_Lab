import { HALF_GAUGE, TRACK_LENGTH, distanceToTrack, railAt } from './railPath';
import { paintValley } from './landscape';
import { garland, windowSpill, type WindowLight } from './lighting';
export type Destination='santa'|'first'|'second'|'flight';
type Point=[number,number,number];
type P2=[number,number];
type Color=string;
export const lots:Record<Destination,{x:number;z:number;roof:number}> = {
  santa:{x:-9.0,z:0,roof:3.74}, first:{x:0,z:-9.0,roof:3.08},
  second:{x:0,z:9.0,roof:3.22}, flight:{x:9.0,z:0,roof:2.88},
};
const RGB={
  snow:'#fffcf3',cream:'#fffbee',frost:'#adcce3',ice:'#7ec9db',thin:'#dcedfd',pine:'#4caf29',fir:'#087949',
  roof:'#a8512b',brass:'#ffc54b',light:'#ffe199',warm:'#edb176',dark:'#2f3744',red:'#bd4839',
  sage:'#34947c',paper:'#f4c38b',blue:'#397da9',steel:'#3b4e6d',brick:'#bc743f',violet:'#a06551',
  road:'#bbc0cc',roadLine:'#f3f5f6',foot:'#d0cfc8'
};
const T=Math.PI*2;
type Fill=string|CanvasGradient;
function blend(c:CanvasRenderingContext2D,x:number,y:number,u:number,v:number,colors:string[]) {
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((value,i)=>g.addColorStop(i/(colors.length-1),value));return g;
}
function haze(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string) {
  c.save();c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,.03,0,0,1);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  ellipse(c,0,0,1,1,g);c.restore();
}
function contact(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,w:number,d:number) {
  const [u,v]=project(m,x,z);
  haze(c,u+w*3*m.sx,v+1.6*d*m.sy,44*w*m.sx,21*d*m.sy,'#69609b54');
  haze(c,u,v,28*w*m.sx,14*d*m.sy,'#41345776');
}
function bead(c:CanvasRenderingContext2D,u:number,v:number,r:number,color:string) {
  const g=c.createRadialGradient(u-.33*r,v-.40*r,.03*r,u,v,r);
  g.addColorStop(0,'#ffffee');g.addColorStop(.24,shade(color,1.15));g.addColorStop(.77,color);g.addColorStop(1,shade(color,.74));
  ellipse(c,u,v,r,r,g);
}
const toneCache=new Map<string,string>();
function shade(c:Color,scale:number):Color {
  const key=c+scale,k=toneCache.get(key);
  if(k)return k;
  const p=[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*scale))));
  const q=`rgb(${p.join(',')})`;toneCache.set(key,q);return q;
}
function ellipse(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,col:Fill) {c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,T);c.fillStyle=col;c.fill();}

export type Metric={w:number;h:number; sx:number;sy:number;sz:number;ox:number;oy:number;portrait:boolean};
export const metric=(w:number,h:number):Metric=>{
  const portrait=w/h<.8;
  return {w,h,sx:w/(portrait?887:1035),sy:h/(portrait?805:660),sz:Math.min(w/940,h/670)*(portrait?1.16:.904),ox:w*.5,oy:h*(portrait?.474:.465)-Math.max(0,Math.min(12,(450-h)*.16)),portrait};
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
function poly(c:CanvasRenderingContext2D,m:Metric,pts:Point[],col:Fill,stroke?:Color,lw=.7){
  c.beginPath();pts.forEach(([x,z,y],i)=>{const [a,b]=project(m,x,z,y);i?c.lineTo(a,b):c.moveTo(a,b);});c.closePath();
  c.fillStyle=col;c.fill();
  if(stroke){c.lineJoin='round';c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
}
function line(c:CanvasRenderingContext2D,m:Metric,pts:Point[],col:Fill,lw:number) {
  c.beginPath();pts.forEach(([x,z,y],i)=>{const [a,b]=project(m,x,z,y);i?c.lineTo(a,b):c.moveTo(a,b);});
  c.strokeStyle=col;c.lineWidth=lw;c.lineCap='round';c.lineJoin='round';c.stroke();
}
function oval(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,rx:number,rz:number,col:Fill,y=0) {
  poly(c,m,Array.from({length:48},(_,i)=>[x+Math.cos(i/48*T)*rx,z+Math.sin(i/48*T)*rz,y]),col);
}
function box(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,y:number,w:number,d:number,h:number,color:Color,tops?:Color){
  const a=x-w/2,b=x+w/2,p=z-d/2,q=z+d/2,t=y+h;
  const [u,v]=project(m,a,q,t),[r,s]=project(m,b,q,y);
  const deep=blend(c,r,v,r,s,[shade(color,.96),shade(color,.72)]);
  const lit=blend(c,u,v,r,s,[shade(color,1.12),color,shade(color,.82)]);
  poly(c,m,[[b,p,y],[b,q,y],[b,q,t],[b,p,t]],deep);
  poly(c,m,[[a,q,y],[b,q,y],[b,q,t],[a,q,t]],lit);
  poly(c,m,[[a,p,t],[b,p,t],[b,q,t],[a,q,t]],tops||shade(color,1.10));
}
function roof(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,y:number,w:number,d:number,h:number,color:Color,orientation:0|1=0) {
  const f=(xx:number,zz:number,yy:number):Point=>orientation?[x+zz,z+xx,yy]:[x+xx,z+zz,yy]; const a=w/2,b=d/2;
  // The roof is snow over a wooden gable, not a second solid white pyramid.
  const top=f(0,b,y+h),left=f(-a,b,y),right=f(a,b,y),back=f(0,-b,y+h);
  if(color!==RGB.snow) {
    poly(c,m,[left,right,top],shade(color,.96));
    return;
  }
  const [u,v]=project(m,...back),[r,s]=project(m,...right);
  const frosting=blend(c,u,v,r,s,['#fffffd','#fffcf4','#c5c6e2']);
  const thick=Math.max(2,m.sz*w*1.78);
  const edge=[f(-a,b,y-.072),f(0,b,y+h-.072),f(a,b,y-.072),f(a,-b,y-.072)];
  line(c,m,edge,'#8a6e69',thick*1.13);
  poly(c,m,[left,top,back,f(-a,-b,y)],'#fffffb');
  poly(c,m,[top,right,f(a,-b,y),back],frosting);
  line(c,m,[right,f(a,-b,y)],'#dce0f1',thick);
  line(c,m,[left,top,right],RGB.snow,thick);
  line(c,m,[top,back],'#fffffd',thick*.84);

}
function strips(c:CanvasRenderingContext2D,m:Metric,axis:'x'|'z',x:number,z:number,y:number,width:number,height:number,color:Color,frame=true){
  const xz=(u:number,v:number):Point=>axis==='x'?[x,z+u,y+v]:[x+u,z,y+v];
  const a=width/2,b=height/2;
  if(frame)poly(c,m,[xz(-a-.045,-b-.035),xz(a+.045,-b-.035),xz(a+.045,b+.035),xz(-a-.045,b+.035)],RGB.dark);
  const [cx,cy]=project(m,x,z,y);
  if(frame)haze(c,cx,cy,32*width*m.sx,30*height*m.sz,'#ffb9439f');
  const fill=frame?blend(c,cx,cy-12*height*m.sz,cx,cy+12*height*m.sz,['#ffaf1b','#fff49b','#fff2c7']):color;
  poly(c,m,[xz(-a,-b),xz(a,-b),xz(a,b),xz(-a,b)],fill);
  if(frame) {
    poly(c,m,[xz(-a,b),xz(-a*.16,b),xz(-a*.61,-b),xz(-a,-b)],'#fffefa66');
    line(c,m,[xz(-a-.03,-b),xz(a+.03,-b)],RGB.cream,Math.max(.7,m.sz*1.6));
    line(c,m,[xz(0,-b),xz(0,b)],RGB.brick,Math.max(.5,m.sz*1.16));
    line(c,m,[xz(-a,0),xz(a,0)],RGB.brick,Math.max(.5,m.sz*1.16));
  }
}
function lamp(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,h=.83) {
  m=modelAt(m,x,z);
  contact(c,m,x,z,.30,.21);
  box(c,m,x,z,0,.117,.117,h,RGB.steel);
  box(c,m,x,z,h,.28,.28,.34,RGB.light,RGB.cream);
  box(c,m,x,z,h+.34,.33,.32,.073,RGB.steel);
  box(c,m,x,z,h-.03,.29,.29,.046,RGB.dark);
  const [u,v]=project(m,x,z,h+.17);
  haze(c,u,v,m.sz*16,m.sz*16,'#ffbc2ba3');
  bead(c,u,v,Math.max(1,m.sz*2.9),RGB.light);
  roof(c,m,x,z,h+.42,.41,.38,.14,RGB.snow);
}
function path(c:CanvasRenderingContext2D,m:Metric,p:Point[],w:number,col:Color) {
  for(let i=1;i<p.length;i++){
    const [xa,za,ya]=p[i-1],[xb,zb,yb]=p[i];
    const a=xb-xa,b=zb-za,l=Math.hypot(a,b)||1,ux=-b/l*w/2,uz=a/l*w/2;
    poly(c,m,[[xa+ux,za+uz,ya],[xb+ux,zb+uz,yb],[xb-ux,zb-uz,yb],[xa-ux,za-uz,ya]],col);
  }
}
function pine(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,h:number,festive=0,mist=false){
  m=modelAt(m,x,z);
  contact(c,m,x,z,h*.46,h*.36);
  box(c,m,x,z,0,h*.125,h*.125,h*.25,RGB.brick);
  const tier=(y:number,r:number,rise:number,frost:boolean)=>{
    const [u,v]=project(m,x,z,y),bottom=v+11*m.sy*r,top=project(m,x,z,y+rise)[1],w=28*m.sx*r,h=bottom-top;
    c.beginPath();c.moveTo(u-w,v);
    c.bezierCurveTo(u-w*.32,v-.46*h,u-w*.27,top,u,top);
    c.bezierCurveTo(u+w*.25,top,u+w*.31,v-.46*h,u+w,v);
    c.bezierCurveTo(u+w*1.06,bottom+h*.035,u-w*1.06,bottom+h*.035,u-w,v);
    c.closePath();
    c.fillStyle=blend(c,u-w,v,u+w,v,frost?mist?['#d7e5f5','#e7eff9','#cbdeed','#96b2ce']:['#dcebf7','#ffffff','#fffef7','#afb9d6']:mist?['#526d8c','#68938d','#48737b','#385668']:['#154e42','#3e9c69','#087254','#0b463e']);c.fill();
  };
  for(let j=0;j<4;j++){
    const y=h*(.16+j*.166),r=h*(.325-j*.058),rise=h*(.408-j*.036);
    tier(y,r,rise,false);
    tier(y+rise*.28,r*.76,rise*.77,true);
    if(festive)for(let i=0;i<3+festive;i++){
      const a=.1+i/(3+festive)*Math.PI*1.01,rr=r*.90;
      const [u,v]=project(m,x+rr*Math.cos(a),z+rr*Math.sin(a),y+.1);
      const gold=i%4===0;bead(c,u,v,Math.max(.92,1.8*m.sz*h*.49),gold?RGB.light:i%2?RGB.red:RGB.brass);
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
type HouseKind='home'|'atelier'|'santa'|'games'|'flight';
type House={x:number;z:number;k:number;palette:Color;style:HouseKind};
function dimensions(k:number,style:HouseKind) {
  const long=style==='santa'?1.28:style==='atelier'?1.16:style==='flight'?1.38:1.03;
  return {w:k*1.70*long,d:k*1.47,wall:k*(style==='santa'?1.60:style==='flight'?1.21:1.32)};
}
function panes({x,z,k,palette,style}:House):WindowLight[] {
  const {w,d,wall}=dimensions(k,style);
  const front=(u:number,y:number,width:number,height:number):WindowLight=>({axis:'z',x:x+u,z:z+d*.5+.013,y,width,height});
  const right=(v:number,y:number,width:number,height:number):WindowLight=>({axis:'x',x:x+w*.5+.013,z:z+v,y,width,height});
  if(style==='flight') {
    // Tall control-cabin window: the spill starts from the tower and fans toward
    // the apron rather than applying a glow to the opaque hangar shutters.
    return [{axis:'z',x:x+.59*k,z:z+.16*k,y:wall+1.014*k,width:.29*k,height:.24*k}];
  }
  if(style==='games'&&palette===RGB.blue)return [
    front(-w*.266,.26+wall*.54,w*.395,wall*.58),front(w*.266,.26+wall*.54,w*.395,wall*.58),
    right(0,.27+wall*.54,d*.62,wall*.58),
  ];
  return [-1,1].flatMap(sign=>[
    front(sign*w*.315,.27+wall*.58,w*.20,wall*.40),right(sign*d*.242,.24+wall*.59,d*.26,wall*.41),
  ]);
}
function home(c:CanvasRenderingContext2D,m:Metric,building:House,decor=0) {
  const {x,z,k,palette,style}=building;
  m=modelAt(m,x,z);
  const {w,d,wall}=dimensions(k,style);
  const drawPanes=()=>panes(building).forEach(({axis,x,z,y,width,height})=>strips(c,m,axis,x,z,y,width,height,RGB.light));
  contact(c,m,x,z,w,d);
  box(c,m,x,z,0,w+.30,d+.34,.19,RGB.frost,RGB.snow);
  box(c,m,x,z,.19,w,d,wall,palette);
  // Santa and homes use timber, the studios glazed panels and painted metal.
  const glassStudio=style==='games'&&palette===RGB.blue, pigmentStudio=style==='games'&&!glassStudio;
  if(style!=='flight'&&!glassStudio){
    // Rounded horizontal logs: highlight at the crown, narrow cool seam below.
    const timber=style==='home'||style==='atelier';
    const logs=timber?7:9;
    for(let i=0;i<logs;i++){
      const y=.19+(i+.5)*wall/logs,radius=Math.max(.56,23*m.sz*wall/logs);
      const a:Point=[x-w/2,z+d/2,y],b:Point=[x+w/2,z+d/2,y],p:Point=[x+w/2,z-d/2,y];
      line(c,m,[a,b,p],shade(palette,.73),radius);
      line(c,m,[a,b],shade(palette,1.09),radius*.72);
      line(c,m,[b,p],shade(palette,.90),radius*.72);
      if(timber){
        const [u,v]=project(m,...b);ellipse(c,u,v,radius*.57,radius*.49,'#edb573');
      }
    }
  }
  if(style==='flight'){
    box(c,m,x,z,.24+wall,w*1.09,d*1.06,.21*k,RGB.snow);
    box(c,m,x+.59*k,z-.14*k,.42+wall,.52*k,.57*k,.76*k,RGB.blue);
    box(c,m,x+.59*k,z-.14*k,1.19*k+wall,.66*k,.70*k,.11*k,RGB.snow);
    strips(c,m,'z',x,z+d/2+.014,.21+wall*.41,w*.73,wall*.68,RGB.steel,false);
    for(let i=0;i<7;i++)line(c,m,[[x-w*.365,z+d/2+.028,.27+wall*(.10+i*.092)],[x+w*.365,z+d/2+.028,.27+wall*(.10+i*.092)]],RGB.frost,Math.max(.35,m.sz*.66));
    drawPanes();
    const [u,v]=project(m,x-.96*k,z-d*.03,wall+.65*k);star(c,u,v,Math.max(3,k*3.1*m.sz),RGB.light,RGB.brass);
  }else{
    roof(c,m,x,z,.185+wall,w+.24,d+.24,k*.56,palette);
    roof(c,m,x,z,.259+wall,w+.27,d+.29,k*(style==='santa'?.82:style==='home'?.70:.58),RGB.snow);
    const [wx,wy]=project(m,x,z+d/2+.033,.19+wall+.203*k);
    haze(c,wx,wy,9*m.sz*k,9*m.sz*k,'#ffd12a93');
    bead(c,wx,wy,Math.max(1.7,m.sz*k*3.35),RGB.light);
    const chim=k*(style==='santa'?.73:glassStudio?.29:.51);
    box(c,m,x+.49*k,z-.13*k,.48+wall,.255*k,.27*k,chim,glassStudio?'#586277':pigmentStudio?'#346753':RGB.red);
    box(c,m,x+.49*k,z-.13*k,.48+wall+chim,.34*k,.35*k,.10*k,RGB.snow);
    if(style==='atelier'||pigmentStudio) {
      box(c,m,x,z+d/2+.14*k,.39+wall*.61,w*.78,.24*k,.12*k,style==='atelier'?RGB.red:RGB.blue);
      for(let j=0;j<5;j++)if(j%2===0)box(c,m,x+(j-2)*w*.14,z+d/2+.26*k,.39+wall*.62,w*.105,.028*k,.12*k,RGB.snow);
    }
    drawPanes();
    if(glassStudio){
      box(c,m,x,z+d/2+.087,.14+wall*.91,w*.94,.165*k,.092*k,'#7ebfde','#b3def0');
      box(c,m,x+.5*k,z+d/2+.23,.08,.28,.21,.23,'#534d8b');
    }
    strips(c,m,'z',x,z+d/2+.019,.21+wall*.33,w*.16,wall*.61,style==='santa'?RGB.fir:RGB.dark,false);
    if(pigmentStudio){
      for(const [i,pigment] of ['#f4b24f','#dc7057','#4c8eb5'].entries()){
        box(c,m,x+(.86+i*.17)*k,z+d/2+.25,.055,.15,.25,.18+.07*i,pigment);
      }
    }
    line(c,m,[[x+.08*k,z+d/2+.022,.2+wall*.31],[x+.11*k,z+d/2+.022,.2+wall*.31]],RGB.brass,Math.max(.8,2*m.sz));
    if(decor)for(let j=0;j<8;j++){
      const [u,v]=project(m,x-w*.47+j*w*.133,z+d/2+.07*k,.322+wall+Math.abs(j-3.5)*.021*k);
      haze(c,u,v,m.sz*6*k,m.sz*6*k,'#ffb0259c');
      bead(c,u,v,Math.max(.9,m.sz*1.67*k),j%3===0?RGB.brass:RGB.light);
    }
  }
}
function splitFence(c:CanvasRenderingContext2D,m:Metric,ends:[number,number][]) {
  for(const [x,z] of ends) {
    contact(c,m,x,z,.17,.16);box(c,m,x,z,.01,.115,.115,.41,'#74504b');
    box(c,m,x,z,.42,.16,.16,.049,RGB.snow);
  }
  for(const y of [.14,.27])line(c,m,ends.map(([x,z])=>[x,z+.025,y]),'#b88461',Math.max(.7,m.sz*1.88));
}
function kiosk(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,k:number,blue:boolean) {
  const local=modelAt(m,x,z),cup=blue?'#3480b0':'#bc6438',poster=blue?'#7cd0da':'#ffce65';
  contact(c,local,x,z,1.07*k,.69*k);
  box(c,local,x,z,0,1.11*k,.83*k,.11*k,RGB.frost,RGB.snow);
  box(c,local,x,z,.11*k,.92*k,.57*k,.83*k,cup);
  roof(c,local,x,z,.98*k,1.01*k,.77*k,.30*k,RGB.snow);
  strips(c,local,'z',x,z+.296*k,.58*k,.57*k,.49*k,RGB.light);
  strips(c,local,'z',x,z+.309*k,.30*k,.55*k,.091*k,poster,false);
  box(c,local,x-.72*k,z+.18*k,.05*k,.19*k,.16*k,.30*k,poster);
}
const homes=[
  [-4.3,-4.5,.74,RGB.brick,'atelier'],[-7.4,-5.7,.74,RGB.violet,'home'],[-10.6,-4.2,.72,RGB.brick,'home'],
  [4.5,-4.5,.69,RGB.sage,'atelier'],[7.1,-7.2,.73,RGB.violet,'home'],[6.1,-2.5,.60,RGB.brick,'home'],
  [-4.2,4.2,.72,RGB.blue,'atelier'],[-7.0,6.8,.69,RGB.brick,'home'],[-2.8,6.9,.63,RGB.violet,'home'],
  [4.1,4.4,.74,RGB.brick,'atelier'],[5.9,6.8,.68,RGB.brick,'home'],[9.3,4.4,.69,RGB.violet,'home'],
  [-4.3,-10.0,.62,RGB.violet,'home'],[3.5,9.3,.62,RGB.brick,'home'],
] as const;
const neighborhood=homes.map(([x,z,k,palette,style]):House=>({x,z,k,palette,style}));
const venues=Object.fromEntries((Object.keys(lots) as Destination[]).map((id)=>{
  const {x,z}=lots[id];
  const palette=id==='santa'?RGB.red:id==='first'?RGB.blue:id==='second'?RGB.sage:RGB.brick;
  return [id,{x,z,k:id==='santa'?1.34:1.28,palette,style:id==='santa'?'santa':id==='flight'?'flight':'games'} satisfies House];
})) as Record<Destination,House>;
/** Attach only to structural eaves, not to the house centre or a free-floating screen point. */
function eave(h:House,other:House):Point {
  const {w,d,wall}=dimensions(h.k,h.style);
  const dx=other.x-h.x,dz=other.z-h.z;
  if(h.style==='flight')return [h.x+Math.sign(dx)*w*.51,h.z+Math.sign(dz)*d*.32,wall+.33];
  return [h.x+Math.sign(dx)*w*.48,h.z+Math.sign(dz)*(d*.5+.15),wall+.27];
}
const spans:readonly [a:House,b:House,stage:number][]=[
  [venues.santa,neighborhood[1],0],
  [neighborhood[1],neighborhood[12],0],
  [venues.second,neighborhood[8],0],
  [neighborhood[3],neighborhood[4],0],
  [neighborhood[8],neighborhood[13],2],
  [venues.first,neighborhood[12],2],
  [neighborhood[9],venues.flight,3],
  [neighborhood[6],neighborhood[7],4],
];
const littleLanes:Point[][]=[
  [[-4.1,.9,.03],[-4.2,-4.1,.03],[-6.6,-5.5,.03],[-10.6,-4.8,.03]],
  [[.85,-4.1,.03],[4.5,-4.1,.03],[6.3,-3.3,.03],[6.7,-6.9,.03]],
  [[-4.95,.85,.03],[-4.6,4,.03],[-6.4,6.9,.03],[-3.2,7.1,.03]],
  [[.84,4.45,.03],[4.0,4.5,.03],[5.6,6.6,.03],[9.1,4.7,.03]],
  [[-5,-4.16,.03],[-5.7,-7.3,.03],[-4.6,-9.6,.03]],
  [[4.5,4.68,.03],[3.3,7.1,.03],[3.7,9.0,.03]]
];
function drift(c:CanvasRenderingContext2D,m:Metric,x:number,z:number,r:number,d:number,rise:number,mist:boolean) {
  const local=modelAt(m,x,z);
  const [u,v]=project(local,x,z,0),width=24.5*r*m.sx,depth=11*d*m.sy,h=24.5*rise*m.sz;
  c.beginPath();c.moveTo(u-width,v);
  c.bezierCurveTo(u-width*.63,v-depth-h,u+width*.29,v-depth-h,u+width,v-depth*.4);
  c.bezierCurveTo(u+width*.75,v+depth*.83,u+.01*width,v+depth*.9,u-width,v);
  c.closePath();
  c.fillStyle=blend(c,u,v-depth-h,u,v+depth,mist?['#e1e9f4','#c5d6e8','#9bb6d7']:['#fdfdfa','#e9f1fb','#bdcfe5']);
  c.fill();
}
function frostyRail(c:CanvasRenderingContext2D,m:Metric,detail:boolean) {
  const railLine=(offset:number,height?:number)=>Array.from({length:513},(_,i)=>railAt(i/512*TRACK_LENGTH).at(offset,height));
  const ballast=(w:number)=>poly(c,m,[...railLine(-w,.03),...railLine(w,.03).reverse()],'#7e8ba754');
  ballast(.65);
  // Partially buried sleepers and higher, narrower running faces.
  for(let i=0;i<186;i++) {
    const tie=railAt(i/186*TRACK_LENGTH);
    const foot=[tie.at(-.51,.045),tie.at(.51,.045)];
    line(c,m,foot,'#674b43',Math.max(.8,m.sz*3.43));
    if(detail)line(c,m,foot,'#9b795a',Math.max(.41,m.sz*1.62));
  }
  for(const d of [-HALF_GAUGE,HALF_GAUGE]){
    const rail=railLine(d);
    line(c,m,rail,'#2d3747',Math.max(1.05,m.sz*2.7));
    line(c,m,rail,'#8098ac',Math.max(.58,m.sz*1.43));
    if(detail)line(c,m,rail,'#f8f2d6',Math.max(.39,m.sz*.54));
  }
}
function pond(c:CanvasRenderingContext2D,m:Metric,x:number,z:number){
  oval(c,m,x,z,1.66,1.18,RGB.thin);
  oval(c,m,x+.015,z,1.52,1.01,RGB.frost,.025);
  const [u,v]=project(m,x,z);
  oval(c,m,x+.04,z-.04,1.43,.93,blend(c,u-18*m.sx,v-18*m.sy,u+18*m.sx,v+18*m.sy,['#387ab0','#8cdbed','#cff7ff',RGB.ice]),.037);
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
export function paintBase(c:CanvasRenderingContext2D,m:Metric,stars:number,low:boolean,plaza3d=false,snow?: HTMLImageElement) {
  paintValley(c,m,low,snow);
  let seed=127;
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
  for(let i=0;i<196;i++){
    const u=(rng()-.5)*62,v=(rng()-.45)*53, x=(u+v)/2,z=(v-u)/2;
    if(v < -19 || (Math.abs(u)<16&&Math.abs(v)<15) || distanceToTrack(x,z)<.85)continue;
    drift(c,m,x,z,.4+rng()*1.22,.19+rng()*.49,.04+rng()*.18,v<-12);
  }
  for(const [x,z,r,d] of [[6.5,9.7,1.3,.5],[-5.9,-8.6,1.4,.46],[-9.2,7.8,1.1,.42],[8.8,-6.0,1.1,.5]]){
    drift(c,m,x,z,r,d,.14,false);
  }
  // Railway-side snowy hillsides remain outside the track's wheel clearance.
  for(const [u,v,r,d,height] of [
    [-21,-16,3.8,1.7,.35],[19,-16.9,3.6,1.83,.48],[-25.4,11.4,3.8,2.1,.31],
    [-17.2,20,3.9,1.65,.43],[15.4,19,3.8,1.75,.41],[29,3.2,4,2.05,.51],
    [-27.7,.2,3.4,1.5,.36],[26.5,-13.1,3.15,1.65,.47],
  ])drift(c,m,(u+v)/2,(v-u)/2,r,d,height,v<0);
  for(const axis of ['x','z'] as const)for(const d of [-1,1]){
    const xy=(t:number):Point=>axis==='x'?[t*d,0,.026]:[0,t*d,.026];
    path(c,m,[xy(2.35),xy(8.67),xy(10.47)],1.86,RGB.road);
    path(c,m,[xy(2.40),xy(10.47)],1.38,'#eedcc0');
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
  oval(c,m,0,0,2.48,2.48,'#eac574',.021);
  oval(c,m,0,0,2.36,2.36,'#fffaf1',.027);
  for(let i=0;i<28;i++){
    const a=i/28*T;const [x,v]=project(m,Math.cos(a)*2.6,Math.sin(a)*2.6,.04);
    ellipse(c,x,v,Math.max(.55,m.sz*1.56),Math.max(.55,m.sz*1.39),i%4!==0?'#ead9b4':RGB.brass);
  }
  frostyRail(c,m,!low);
  pond(c,m,-1.4,-6.1);pond(c,m,1.53,7.62);
  const decorate=treeStage(stars);
  const buildings: { x:number; z:number; draw:()=>void }[]=[];
  const place=(x:number,z:number,draw:()=>void)=>buildings.push({x,z,draw});
  const at=(x:number,z:number,y:number)=>project(m,x,z,y);
  for(const home of [...neighborhood,...Object.values(venues)]){
    // A window facing the ground plane emits regardless of progress or animation.
    const lit=home.style==='home'||home.style==='atelier'?.66:.86;
    panes(home).forEach(pane=>windowSpill(c,at,pane,pane.axis==='x'?lit*.76:lit));
  }
  for(const building of neighborhood)place(building.x,building.z,()=>home(c,m,building,decorate>=2?1:0));
  for(const [type,building] of Object.entries(venues)){
    const {x,z}=building;
    place(x,z,()=>{home(c,m,building,Math.max(decorate,1)); if(type==='flight')pad(c,m,x-1.6,z+.21,2.25);});
  }
  for(let i=0;i<(low?67:104);i++){
    const a=rng()*T,r=4.4+rng()*9.7,x=Math.cos(a)*r,z=Math.sin(a)*r,h=.84+rng()*1.27;
    if(Math.min(Math.abs(x),Math.abs(z))<1.38 || distanceToTrack(x,z)<1.02+h*.72 || buildings.some(p=>Math.hypot(p.x-x,p.z-z)<1.50))continue;
    place(x,z,()=>pine(c,m,x,z,h,i%11===0&&decorate>=3?1:0));
  }
  // These wind-sheltered clusters frame the settlement instead of outlining it.
  for(const [u,v,n] of [[-21,-16,8],[21,-16,7],[-24,-6,9],[22,-3,8],[-19.5,21,6],[20,20.8,7],[-27,15,7],[27.5,12,8],[-1.5,-22,13],[15,-24,8]]){
    for(let i=0;i<n;i++){
      const uu=u+(rng()-.5)*7.5,vv=v+(rng()-.5)*6.9;
      const x=(uu+vv)*.5,z=(vv-uu)*.5, h=1.25+rng()*2.2;
      if(distanceToTrack(x,z)<1.05+h*.81||vv<-25)continue;
      const mist=vv<-17, edge=vv>17;
      place(x,z,()=>pine(c,m,x,z,h*(mist?.80:edge?1.06:1),0,mist));
    }
  }
  // Accent objects differ by venue but share the same glass/satin metal/wood finish.
  kiosk(c,m,-5.75,-1.84,.79,false);
  kiosk(c,m,4.75,2.18,.82,true);
  splitFence(c,m,[[7.9,6.8],[8.7,6.4],[9.6,6.0],[10.5,5.6]]);
  splitFence(c,m,[[-9.3,-1.75],[-9.8,-2.36],[-10.3,-2.97]]);
  for(const d of [-1,1]) for(const r of [3.4,6.6,10.8]){
    const pts=[[r*d,1.05*d],[1.04*d,r*d]];
    for(const [x,z] of pts)place(x,z,()=>lamp(c,m,x,z,.78));
  }
  if(decorate)for(let i=0;i<decorate*3;i++){
    const a=.27+i*2.4,r=i%3===0?2.12:2.73,x=Math.cos(a)*r,z=Math.sin(a)*r;
    place(x,z,()=>parcel(c,m,x,z,.27+(i%4)*.078,[RGB.red,RGB.sage,RGB.blue,RGB.brass][i%4]));
  }
  for(const [i,[start,end,minimum]] of spans.entries()){
    if(decorate<minimum)continue;
    const a=eave(start,end),b=eave(end,start);
    // Apply each building's compressed portrait projection exactly at its mount.
    // Interpolate the offset along the string rather than letting it detach at either end.
    const mountedA=project(modelAt(m,start.x,start.z),...a),mountedB=project(modelAt(m,end.x,end.z),...b);
    const originalA=at(...a),originalB=at(...b);
    const spanX=b[0]-a[0],spanZ=b[1]-a[1],square=spanX*spanX+spanZ*spanZ;
    const wireAt=(x:number,z:number,y:number):P2=>{
      const t=((x-a[0])*spanX+(z-a[1])*spanZ)/square;
      const [u,v]=at(x,z,y);
      return [u,v+(mountedA[1]-originalA[1])*(1-t)+(mountedB[1]-originalB[1])*t];
    };
    place((a[0]+b[0])*.5,(a[1]+b[1])*.5,()=>garland(c,a,b,wireAt,m.sz,decorate,i,low));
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
