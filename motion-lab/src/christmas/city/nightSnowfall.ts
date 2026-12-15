// One deterministic particle field, sampled by the town's existing clock.
// Far flakes are fine and slow; a few soft foreground flakes drift faster.
const span=(t:number,d:number)=>((t%d)+d)%d;
let seed=0x5ef167;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const flakes=Array.from({length:112},(_,i)=>({
  depth:i%11===0?2:i%3===0?1:0,
  x:random(),y:random(),size:random(),phase:Math.PI*2*random(),
  velocity:.79+.46*random(),tone:random(),
}));
const layers=[
  {size:.42,spread:.49,fall:10,drift:4,sway:2.1,opacity:.44},
  {size:.6,spread:.83,fall:18,drift:7,sway:4.7,opacity:.58},
  {size:1.04,spread:1.17,fall:29,drift:10,sway:7.5,opacity:.44},
] as const;

export function paintNightSnow(c:CanvasRenderingContext2D,w:number,h:number,t:number,low:boolean,reduced:boolean){
  c.clearRect(0,0,w,h);
  if(reduced)return;
  const count=Math.max(22,Math.min(low?48:112,Math.round((low?43:87)*Math.sqrt(w*h/900000))));
  const edge=18, fieldW=w+edge*2, fieldH=h+edge*2;
  const gust=7*Math.sin(t*.43)+3.6*Math.sin(t*.77);
  c.save();
  for(let i=0;i<count;i++){
    const flake=flakes[i],d=layers[flake.depth];
    const x=span(flake.x*fieldW+d.drift*t*flake.velocity+gust*(.85+flake.depth*.39)
      +d.sway*Math.sin(t*(.95+flake.tone*.33)+flake.phase),fieldW)-edge;
    const y=span(flake.y*fieldH+t*d.fall*flake.velocity+1.6*Math.sin(t*.75+flake.phase),fieldH)-edge;
    if(x<-4||x>w+4||y<-4||y>h+4)continue; // respawn happens safely offscreen
    const radius=d.size+flake.size*d.spread;
    c.globalAlpha=d.opacity*(.62+flake.tone*.38)*(.87+.13*Math.sin(t*1.6+flake.phase));
    c.fillStyle=flake.tone>.72?'#fff4dd':'#e7f2ff';
    const slant=-.24-.24*Math.cos(t*.43+flake.phase*.3);
    if(flake.depth===2&&!low){
      c.globalAlpha*=.25;
      c.beginPath();c.ellipse(x,y,radius*1.55,radius*1.3,slant,0,Math.PI*2);c.fill();
      c.globalAlpha*=3;
    }
    c.beginPath();c.ellipse(x,y,radius*.79,radius*1.02,slant,0,Math.PI*2);c.fill();
  }
  c.restore();
}
