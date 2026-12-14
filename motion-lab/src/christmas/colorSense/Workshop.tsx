import { useEffect, useRef } from 'react';
import { bauble, contact, garland, glow, spruce } from '../winterMaterials';

type Vec = [number, number, number];
type Face = { points: Vec[]; color: string; layer: number };
const PAPER = '#e0e6f8', SNOW = '#f6f9ff', ICE = '#058e80', GOLD = '#ffc24c', NIGHT = '#713722';
const trees = [[-8.1,-3.3],[6.8,-2.2],[8.5,2.7],[-8,2.3]];
const windows = [-7,-2.4,2.2,6.8];
const mesh: Face[] = [];
let layer = 0;
function block(x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
  const a: Vec = [x,y,z], c: Vec = [x+w,y,z+d], e: Vec = [x,y,z+d];
  const f: Vec = [x,y+h,z], g: Vec = [x+w,y+h,z], i: Vec = [x+w,y+h,z+d], j: Vec = [x,y+h,z+d];
  for (const [points,tone] of [[[f,g,i,j],1.12],[[c,e,j,i],.9],[[e,a,f,j],1]] as [Vec[],number][]) {
    mesh.push({points,color:shade(color,tone),layer});
  }
}
function shade(hex: string, factor: number) {
  const n = parseInt(hex.slice(1),16);
  return 'rgb('+[16,8,0].map(shift=>Math.round(Math.min(255,((n>>shift)&255)*factor))).join(',')+')';
}
block(-10,-.88,-7,20,.49,14,'#45acce');
layer=1;
block(-10,-.39,-7,20,.4,14,PAPER);
layer=2;
block(-7.3,0,-5.95,14.6,.04,10.7,'#dca473');
layer=3;
block(-9.6,0,-6.9,19.2,4.35,.35,'#c78150');
block(-9.7,0,-6.9,.35,4.35,8.2,'#b56745');
block(-9.72,4.32,-6.95,19.45,.32,.55,SNOW);
// Put trim after the wall rather than sorting it against the wall midpoint.
for (const x of windows) {
  layer=4;
  block(x,1.75,-6.55,2.05,1.55,.11,NIGHT);
  layer=5;
  block(x+.15,1.88,-6.43,.8,1.3,.06,GOLD);
  block(x+1.08,1.88,-6.43,.81,1.3,.06,'#ffe18c');
  layer=6;
  block(x-.13,1.65,-6.38,2.33,.12,.17,SNOW);
}
for (const [x,z] of trees) {
  layer=14;
  block(x+.72,0,z+.55,.67,.48,.66,iColor(x));
  layer=15;
  block(x+.99,.48,z+.48,.12,.05,.79,GOLD);
}
function iColor(n:number){return n>0?'#db3447':ICE}
for(const x of [-5.9,4.3]) {
  layer=16;
  for(const z of [-2.4,.57])for(const offset of [.14,1.42])block(x+offset,0,z,.14,.6,.14,NIGHT);
  layer=17;
  block(x,.58,-2.6,1.7,.12,3.4,'#7e5141');
  layer=18;
  for(let p=0;p<6;p++) block(x+.14,.71,-2.37+p*.47,1.39,.075,.36,['#df3a43','#ffb33e','#05aa91','#8bca65','#fd8143','#9c78e2'][p]);
}
layer=19;
block(-2.87,.05,2.61,5.74,.22,1.34,'#c7af86');
layer=20;
for(let i=0;i<8;i++) block(-2.57+i*.65,.27,2.83,.5,.13,.86,['#a7584c','#be8557','#d7ad75','#9ca06b','#5d8981','#587891','#8b7594','#b6778e'][i]);

export default function Workshop({ still, low, paused }: { still?: boolean; low?: boolean; paused?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas=ref.current, ctx=canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let id=0, previous=-Infinity;
    const paint = (time:number) => {
      const w=canvas.width, h=canvas.height, portrait=w/h<.85;
      const scale=portrait ? Math.min(w/21,h/18) : Math.min(w/22,h/16.5);
      const yaw=-.13+(still||low||paused?0:Math.sin(time/4600)*.09), rise=.62;
      const cy=Math.cos(yaw), sy=Math.sin(yaw);
      const points=(v:Vec) => {const xx=v[0]*cy-v[2]*sy, zz=v[0]*sy+v[2]*cy;return [w*.5+xx*scale,h*(portrait?.31:.55)+(zz*rise-v[1]*.83)*scale,zz+v[1]*rise*.72]};
      const grade=ctx.createLinearGradient(0,0,w,h);
      grade.addColorStop(0,'#918cb5');grade.addColorStop(.47,'#e4e6f4');grade.addColorStop(1,'#a4a4ca');
      ctx.fillStyle=grade;ctx.fillRect(0,0,w,h);
      const faces=mesh.map(({points:p,color,layer})=>{const out=p.map(points);return {out,color,layer,depth:out.reduce((sum,v)=>sum+v[2],0)/out.length};});
      faces.sort((a,b)=>(a.layer-b.layer)||(a.depth-b.depth));
      const stroke=(a:number[],b:number[],thickness:number,color:string)=>{
        ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
        ctx.strokeStyle=color;ctx.lineWidth=thickness*scale;ctx.stroke();
      };
      ctx.lineJoin='round';ctx.lineCap='round';
      contact(ctx,w*.5,h*(portrait?.42:.75),scale*14,scale*5);
      let previousLayer=-1;
      for(const {out,color,layer} of faces){
        if(layer!==previousLayer) {
          if(layer===3) {
            // Lightly bevel each plank, then anchor furniture with soft shadows.
            for(let n=0;n<11;n++){
              const z=-5.95+n*.97;
              stroke(points([-7.25,.04,z]),points([7.25,.04,z]),.048,'#99513980');
              stroke(points([-7.25,.04,z+.05]),points([7.25,.04,z+.05]),.038,'#ffe7bba8');
              if(!low) for(let j=0;j<5;j++){
                const x=-6.93+j*2.7+.2*Math.cos(n*4+j), zz=z+.2+Math.abs(Math.sin(n+j))*.52;
                stroke(points([x,.04,zz]),points([x+.7+(j%3)*.65,.04,zz-.025]),.018,'#a6562f55');
              }
            }
            for(const x of [-5,5]){
              const [tx,ty]=points([x,0,-.8]);contact(ctx,tx,ty+scale*.15,scale*1.95,scale*1.64);
            }
          }
          if(layer===4) {
            for(let i=1;i<9;i++){
              const y=i*.48;
              stroke(points([-9.27,y,-6.55]),points([9.5,y,-6.55]),.047,'#75352277');
              stroke(points([-9.27,y+.05,-6.55]),points([9.5,y+.05,-6.55]),.04,'#fecd8888');
            }
            stroke(points([-9.58,4.53,-6.68]),points([9.54,4.53,-6.68]),.44,'#e5e9ff');
            stroke(points([-9.58,4.62,-6.68]),points([9.54,4.62,-6.68]),.31,'#fbfcff');
          }
          if(layer===14) {
            for(const x of windows) {
              const [wx,wy]=points([x+1,2.49,-6.32]);
              glow(ctx,wx,wy,scale*2,.68);
              stroke(points([x+.07,2.53,-6.37]),points([x+1.98,2.53,-6.37]),.067,'#934b2d');
              stroke(points([x+1.01,1.88,-6.37]),points([x+1.01,3.2,-6.37]),.073,'#934b2d');
              stroke(points([x-.05,1.73,-6.38]),points([x+2.10,1.73,-6.38]),.19,'#fffafa');
            }
            for(let i=0;i<4;i++){
              const x=-9.2+4.65*i;
              garland(ctx,points([x,4.25,-6.34]),points([x+4.65,4.25,-6.34]),8,scale*.37,scale*.087,still||low||paused?0:time/800);
            }
            for(const [x,z] of trees) {
              const [tx,ty]=points([x,.02,z]);spruce(ctx,tx,ty,scale*(z>0?3.5:3.88),z>0?1:2);
            }
          }
          previousLayer=layer;
        }
        ctx.beginPath();out.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
        ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=layer<2?scale*.19:layer<4?scale*.06:scale*.028;ctx.stroke();
      }
      for(const [x,z] of trees){
        const [tx,ty]=points([x+1,.53,z+.85]);bauble(ctx,tx,ty,scale*.118,true);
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
