// Shared town clock and a deterministic three-plane field. Loop the snow
// behind all controls; keep a readable far/mid/near distinction in motion.
const span=(t:number,d:number)=>((t%d)+d)%d;
let seed=0x5ef167;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const flakes=Array.from({length:156},(_,i)=>({
  depth:i%11===0?2:i%3===0?1:0,
  x:random(),y:random(),size:random(),phase:Math.PI*2*random(),
  velocity:.79+.46*random(),tone:random(),
}));
const layers=[
  {size:.51,spread:.52,fall:12.5,drift:4.7,sway:2.1,fill:'rgba(224,238,255,.52)',edge:'rgba(52,69,96,.18)'},
  {size:.69,spread:.70,fall:22,drift:8.1,sway:4.7,fill:'rgba(231,243,255,.67)',edge:'rgba(47,64,92,.24)'},
  {size:1.03,spread:1.04,fall:35,drift:11.5,sway:7.5,fill:'rgba(247,249,255,.72)',edge:'rgba(48,64,91,.19)'},
] as const;
const px=new Float64Array(flakes.length),py=new Float64Array(flakes.length),radii=new Float64Array(flakes.length);

// The soft cool relief keeps flakes legible over pale snow as well as against
// dark trees. Two fill calls per plane replace one fill per individual flake.
export function paintNightSnow(c:CanvasRenderingContext2D,w:number,h:number,t:number,low:boolean,reduced:boolean){
  c.clearRect(0,0,w,h);
  if(reduced)return;
  const count=Math.max(29,Math.min(low?70:156,Math.round((low?65:125)*Math.sqrt(w*h/900000))));
  const edge=18, fieldW=w+edge*2, fieldH=h+edge*2;
  const gust=7*Math.sin(t*.43)+3.6*Math.sin(t*.77);
  for(let i=0;i<count;i++){
    const flake=flakes[i],d=layers[flake.depth];
    const x=span(flake.x*fieldW+d.drift*t*flake.velocity+gust*(.85+flake.depth*.39)
      +d.sway*Math.sin(t*(.95+flake.tone*.33)+flake.phase),fieldW)-edge;
    const y=span(flake.y*fieldH+t*d.fall*flake.velocity+1.6*Math.sin(t*.75+flake.phase),fieldH)-edge;
    px[i]=x;py[i]=y;
    radii[i]=x>=-4&&x<=w+4&&y>=-4&&y<=h+4?d.size+flake.size*d.spread:0;
  }
  c.save();
  for(let depth=0;depth<layers.length;depth++){
    const d=layers[depth];
    c.beginPath();
    for(let i=0;i<count;i++)if(flakes[i].depth===depth&&radii[i]>0){
      const x=px[i]+.23,y=py[i]+.28,r=radii[i]*1.18;
      c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2);
    }
    c.fillStyle=d.edge;c.fill();
    c.beginPath();
    for(let i=0;i<count;i++)if(flakes[i].depth===depth&&radii[i]>0){
      const x=px[i],y=py[i],r=radii[i];
      c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2);
    }
    c.fillStyle=d.fill;c.fill();
  }
  c.restore();
}
