import { useEffect, useRef } from 'react';

type Vec = [number, number, number];
type Face = { points: Vec[]; color: string; layer: number };
const PAPER = '#ebe5d5', SNOW = '#fcf2dc', PINE = '#28473f', ICE = '#83aaa7', GOLD = '#d9aa6d', NIGHT = '#253e3c';
const mesh: Face[] = [];
let layer = 0;
function block(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
  const a: Vec = [x,y,z], b: Vec = [x+w,y,z], c: Vec = [x+w,y,z+d], e: Vec = [x,y,z+d];
  const f: Vec = [x,y+h,z], g: Vec = [x+w,y+h,z], i: Vec = [x+w,y+h,z+d], j: Vec = [x,y+h,z+d];
  for (const [points,tone] of [[[a,b,c,e],.6],[[f,g,i,j],1.12],[[a,b,g,f],.87],[[b,c,i,g],.72],[[c,e,j,i],.9],[[e,a,f,j],1]] as [Vec[],number][]) {
    mesh.push({points,color:shade(color,tone),layer});
  }
}
function shade(hex: string, factor: number) {
  const n = parseInt(hex.slice(1),16);
  return 'rgb('+[16,8,0].map(shift=>Math.round(Math.min(255,((n>>shift)&255)*factor))).join(',')+')';
}
function pyramid(x: number,y: number,z: number,w: number,h: number,color: string) {
  const peak: Vec=[x,y+h,z];
  const points: Vec[]=[[x-w,y,z-w],[x+w,y,z-w],[x+w,y,z+w],[x-w,y,z+w]];
  points.forEach((v,i)=>mesh.push({points:[v,points[(i+1)%4],peak],color:shade(color,[.72,1.08,.91,.8][i]),layer}));
}
block(-10,-.8,-7,20,.65,14,'#566c62');
block(-10,-.15,-7,20,.16,14,PAPER);
for (let i=0;i<15;i++) block(-9.7,-.015,-6.8 + i*.94,19.4,.025,.02,'#a5a798');
layer=1;
block(-9.6,0,-6.9,19.2,4.35,.35,'#698477');
block(-9.7,0,-6.9,.35,4.35,8.2,'#59756d');
block(-9.72,4.32,-6.95,19.45,.17,.48,SNOW);
for (const x of [-7,-2.4,2.2,6.8]) {
  block(x,1.75,-6.55,2.05,1.55,.11,NIGHT);
  block(x+.15,1.88,-6.43,.8,1.3,.06,GOLD);
  block(x+1.08,1.88,-6.43,.81,1.3,.06,'#e3c08e');
  block(x-.13,1.65,-6.38,2.33,.12,.17,SNOW);
}
layer=2;
for (const [x,z] of [[-8.1,-3.3],[6.8,-2.2],[8.5,2.7],[-8,2.3]]) {
  block(x-.1,0,z-.1,.22,.79,.22,'#745643');
  for(let i=0;i<3;i++) {
    pyramid(x,.52 + i*.61,z,1.05 - i*.23,1.34,PINE);
    pyramid(x,.84 + i*.61,z,.78 - i*.19,1.03,SNOW);
  }
  block(x+.72,0,z+.55,.67,.48,.66,iColor(x));
  block(x+.99,.48,z+.48,.12,.05,.79,GOLD);
}
function iColor(n:number){return n>0?'#ab6254':ICE}
for(const x of [-5.9,4.3]) {
  block(x,.58,-2.6,1.7,.12,3.4,'#7e5141');
  for(const z of [-2.4,.57]) block(x+.14,0,z,.14,.6,.14,NIGHT);
  for(let p=0;p<6;p++) block(x+.14,.71,-2.37+p*.47,1.39,.075,.36,['#a95f56','#d2ae72','#789a97','#a5ac6f','#b67b69','#b0a7b6'][p]);
}
block(-2.87,.05,2.61,5.74,.22,1.34,'#c7af86');
for(let i=0;i<8;i++) block(-2.57+i*.65,.27,2.83,.5,.13,.86,['#a7584c','#be8557','#d7ad75','#9ca06b','#5d8981','#587891','#8b7594','#b6778e'][i]);

export default function Workshop({ still, low, paused }: { still?: boolean; low?: boolean; paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas=ref.current, ctx=canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let id=0, previous=-Infinity;
    const paint = (time:number) => {
      const w=canvas.width, h=canvas.height, portrait=w/h<.79;
      const scale=portrait ? Math.min(w/13.8,h/12.3) : Math.min(w/24,h/13.7);
      const yaw=-.13+(still||low||paused?0:Math.sin(time/4600)*.09), rise=.62;
      const cy=Math.cos(yaw), sy=Math.sin(yaw);
      const points=(v:Vec) => {const xx=v[0]*cy-v[2]*sy, zz=v[0]*sy+v[2]*cy;return [w*.5+xx*scale,h*(portrait?.38:.57)+(zz*rise-v[1]*.83)*scale,zz+v[1]*rise*.72]};
      const grade=ctx.createLinearGradient(0,0,w,h);
      grade.addColorStop(0,'#2d4d47');grade.addColorStop(1,'#839c8d');
      ctx.fillStyle=grade;ctx.fillRect(0,0,w,h);
      const faces=mesh.map(({points:p,color,layer})=>{const out=p.map(points);return {out,color,layer,depth:out.reduce((sum,v)=>sum+v[2],0)/out.length};});
      faces.sort((a,b)=>(a.layer-b.layer)||(a.depth-b.depth));
      for(const {out,color} of faces){
        ctx.beginPath();out.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
        ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();
      }
      if (!low) {
        ctx.fillStyle='#fffae7bc';
        const clock=still||paused?0:time/27;
        for(let i=0;i<45;i++){const x=((i+1)*379%(w+10));const y=((i*43)+clock*(.45+i%5*.2))%h;ctx.beginPath();ctx.arc(x,y,1+i%3*.42,0,Math.PI*2);ctx.fill();}
      }
    };
    const resize=()=>{const r=canvas.getBoundingClientRect();const d=low?1:Math.min(1.7,window.devicePixelRatio || 1);canvas.width=Math.max(1,Math.round(r.width*d)); canvas.height=Math.max(1,Math.round(r.height*d));paint(performance.now());};
    function tick(time:number){if(time-previous>30){paint(time);previous=time;} id=requestAnimationFrame(tick);}
    const ro=new ResizeObserver(resize); ro.observe(canvas); resize();
    if (!still && !low && !paused) id=requestAnimationFrame(tick);
    return ()=>{ro.disconnect();cancelAnimationFrame(id)};
  },[still,low,paused]);
  return <canvas className="x-csense-workshop" ref={ref} aria-hidden="true"/>;
}
