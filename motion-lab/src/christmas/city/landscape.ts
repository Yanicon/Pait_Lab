import { project, type Metric } from './isometric';

type Canvas=CanvasRenderingContext2D;
type XY=[number,number];
const tau=Math.PI*2;
const mix=(from:number,to:number,t:number)=>from+(to-from)*t;
const moonAt=.76;
const SKY=['#555792','#8386bb','#c1bee0','#e3d6e5'];

function glow(c:Canvas,x:number,y:number,rx:number,ry:number,center:string) {
  c.save();
  c.translate(x,y);c.scale(rx,ry);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,center);g.addColorStop(1,center.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);
  c.restore();
}
function polygon(c:Canvas,points:readonly XY[],fill:string|CanvasGradient) {
  c.beginPath();c.moveTo(...points[0]);points.slice(1).forEach(([x,y])=>c.lineTo(x,y));
  c.closePath();c.fillStyle=fill;c.fill();
}
function palette(c:Canvas,y:number,to:number,colors:string[]){
  const g=c.createLinearGradient(0,y,0,to);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
  return g;
}
function snowRidge(c:Canvas,m:Metric,baseline:number,peaks:number[],edge:number,colors:string[],face:string) {
  const shape=peaks.map((y,i):XY=>[m.w*(i/(peaks.length-1)*1.12-.06),baseline-y*edge]);
  polygon(c,[...shape,[m.w,m.h+10],[0,m.h+10]],palette(c,baseline-edge,baseline+edge,colors));
  for(let i=1;i<shape.length-1;i+=2){
    const l=shape[i-1],s=shape[i],r=shape[i+1];
    if(s[1]>=l[1]||s[1]>=r[1])continue;
    polygon(c,[s,[mix(s[0],l[0],.49),mix(s[1],l[1],.49)],[s[0]-(r[0]-s[0])*.13,mix(s[1],r[1],.68)],r],face);
  }
}
function forest(c:Canvas,m:Metric,y:number,count:number,scale:number,colors:[string,string]) {
  const {w,h}=m;
  for(let i=0;i<count;i++){
    const u=i/(count-1), jitter=(i*8.789%1)-.5;
    const nx=u*w+jitter*w/count*.9;
    const base= y+h*(Math.sin(u*11)*.006+Math.cos(u*23)*.004+jitter*.010);
    const tall=scale*(.48+i*.61821%1), wide=tall*(.21+i*.3828%1*.16);
    c.beginPath();c.moveTo(nx,base-tall);
    for(let j=0;j<3;j++){
      const s=.45+j*.24,r=(.47+j*.275)*wide;
      c.lineTo(nx+r,base-tall*(1-s));c.lineTo(nx+r*.67,base-tall*(.89-s));
    }
    for(let j=2;j>=0;j--){
      const s=.45+j*.24,r=(.47+j*.275)*wide;
      c.lineTo(nx-r*.67,base-tall*(.89-s));c.lineTo(nx-r,base-tall*(1-s));
    }
    c.closePath();c.fillStyle=colors[i%2];c.fill();
  }
}
function wave(c:Canvas,m:Metric,y:number,profile:number[],amplitude:number,colors:string[]){
  const step=m.w/(profile.length-2);
  c.beginPath();c.moveTo(-step,y+profile[0]*amplitude);
  for(let i=1;i<profile.length;i++){
    const x=(i-1)*step,prev=y+profile[i-1]*amplitude,goal=y+profile[i]*amplitude;
    c.bezierCurveTo(x-step*.66,prev,x-step*.34,goal,x,goal);
  }
  c.lineTo(m.w+step,m.h+25);c.lineTo(-step,m.h+25);c.closePath();
  c.fillStyle=palette(c,y-amplitude*1.1,m.h,colors);c.fill();
}

/** Complete ground to the horizon. No snow silhouette encloses the village. */
export function paintValley(c:Canvas,m:Metric,low:boolean,snow?: HTMLImageElement) {
  const {w,h}=m, base=h*(m.portrait?.175:Math.max(.075,.112-Math.max(0,320-h)*.00024));
  c.fillStyle=palette(c,0,h*.36,SKY);c.fillRect(0,0,w,h);
  glow(c,w*moonAt,h*.064,w*.16,h*.16,'#ffe9c16c');
  const moon=Math.min(w,h)*.022;
  c.beginPath();c.arc(w*moonAt,h*.061,moon,0,tau);
  c.fillStyle=palette(c,h*.061-moon,h*.061+moon,['#fffef8','#ffe6ab']);c.fill();
  c.fillStyle='#ffeef5c0';
  for(let i=0;i<36;i++){
    const x=w*(.16+i*.69231)%w,y=h*(.007+(i*.31789%1)*.142);
    const r=(.4+(i%6)*.18)*Math.max(.7,m.sz);
    c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  // Three receding alpine ridges plus paired, overlapping forest silhouettes.
  snowRidge(c,m,base*.69,[.14,.42,.25,.82,.22,.59,.16,.42,.22,.95,.20,.63,.36,.19],base*.73,['#e7e1fb','#aeb6d9','#adb4d6'],'#d7e6fb');
  snowRidge(c,m,base*.92,[.55,.20,.49,.25,.95,.25,.42,.06,.36,.65,.14,.59,.18,.55],base*.57,['#d5e0f6','#8b9cc9','#9eb1d3'],'#dce7fa');
  snowRidge(c,m,base*1.07,[.33,.81,.56,.27,.11,.44,.28,.09,.16,.37,.11,.28,.66,.36],base*.41,['#b7c8e8','#8595c4','#b0bddb'],'#c9d6ef');
  forest(c,m,base*1.08,low?49:85,Math.min(w,h)*.044,['#8095ba','#94aaca']);
  wave(c,m,base*1.08,[.2,-.75,-.10,.22,.60,.40,-.18,.08,-.2],h*.024,['#b4bfdc','#c9d7ea','#e2edf7']);
  forest(c,m,base*1.17,low?39:73,Math.min(w,h)*.036,['#819abb','#7392b4']);
  wave(c,m,base*1.155,[-.30,-.31,.45,.16,.32,.5,.31,-.23,-.42],h*.018,['#c7d7e9','#edf3f8','#fbfcf9','#c8dff1']);
  // The last wave is also the snow mask. Keep texture out of the sky and
  // distant silhouettes and compress its repeats along the projected z axis.
  if(snow?.complete && snow.naturalWidth && typeof DOMMatrix!=='undefined'){
    const pattern=c.createPattern(snow,'repeat');
    if(pattern){
      const a=project(m,0,0), x=project(m,12,0), z=project(m,0,12);
      pattern.setTransform(new DOMMatrix([
        (x[0]-a[0])/snow.naturalWidth,(x[1]-a[1])/snow.naturalWidth,
        (z[0]-a[0])/snow.naturalHeight,(z[1]-a[1])/snow.naturalHeight,a[0],a[1],
      ]));
      c.save();c.clip();c.globalCompositeOperation='multiply';c.globalAlpha=.30;
      c.fillStyle=pattern;c.fillRect(0,base*.94,w,h-base*.94);
      c.restore();
    }
  }
  glow(c,w*.48,h*.49,w*.50,h*.34,'#fff7dd8f');

  // Long sweeps of reflected light descend from the shoulders of the valley.
  // They continue beyond the viewport and are never drawn as an island edge.
  const drifts:[number,number,number,number,string][]=[
    [-.06,.25,.37,.09,'#adc6e387'],[.99,.29,.30,.095,'#95c3db63'],
    [0,.45,.22,.073,'#b3cde278'],[.96,.48,.23,.10,'#c7d7ed7f'],
    [-.003,.76,.35,.095,'#a4bfdc84'],[1.05,.72,.36,.115,'#9cc9e086'],
    [.56,.89,.53,.065,'#f8f6e8df'],[.13,1.015,.40,.113,'#88acd4a9'],
    [.91,1.03,.44,.154,'#a5badbda'],
  ];
  for(const [x,y,rx,ry,col] of drifts)glow(c,x*w,y*h,rx*w,ry*h,col);
}
