type Context=CanvasRenderingContext2D;
type Point=[number,number,number];
type Project=(x:number,z:number,y:number)=>[number,number];
export type WindowLight={axis:'x'|'z';x:number;z:number;y:number;width:number;height:number};

function pool(c:Context,at:Project,x:number,z:number,rx:number,rz:number,tint:string,opacity:number){
  const [u,v]=at(x,z,.032),[a,b]=at(x+rx,z,.032),[d,e]=at(x,z+rz,.032);
  c.save();
  c.transform(a-u,b-v,d-u,e-v,u,v);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,tint);g.addColorStop(.42,tint.slice(0,7)+'57');g.addColorStop(1,tint.slice(0,7)+'00');
  c.globalAlpha=opacity;c.fillStyle=g;c.fillRect(-1,-1,2,2);
  c.restore();
}

/** Reflect the actual window geometry onto the ground in the direction its glass faces. */
export function windowSpill(c:Context,at:Project,light:WindowLight,brightness:number) {
  const {axis,x,z,y,width,height}=light;
  const reach=.65+y*.36+height*.19, side=width*.74+.15;
  const vec=axis==='x'?[reach*.51,0]:[0,reach*.51];
  const extent=axis==='x'?[reach,side]:[side,reach];
  const shadowWarm='#f8b050a1';
  pool(c,at,x+vec[0],z+vec[1],extent[0],extent[1],shadowWarm,brightness);
  // A shorter, creamy patch near the sill keeps the amber fringe from looking like paths.
  pool(c,at,x+vec[0]*.63,z+vec[1]*.63,extent[0]*.53,extent[1]*.68,'#ffe4a8dd',brightness*.72);
}
const TRAIL=['#ffbe53','#ffe799','#ffd271','#ffb573','#fff4ba'] as const;
const FESTIVE=['#ffbe53','#fff2a1','#ff795f','#ffca62','#8bdcce'] as const;

export function garland(c:Context,a:Point,b:Point,at:Project,sz:number,stage:number,lot:number,low:boolean){
  const span=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const sag=Math.min(.57,.16+span*.046),count=Math.round(span*(low?1.35:1.75))+2;
  const stem=(t:number):Point=>[
    a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t-4*sag*t*(1-t),
  ];
  c.save();
  c.beginPath();c.moveTo(...at(...stem(0)));
  for(let i=1;i<=24;i++)c.lineTo(...at(...stem(i/24)));
  c.strokeStyle='#514636';c.lineWidth=Math.max(.56,sz*.93);c.lineCap='round';c.stroke();
  for(const end of [a,b]){
    const [x,y]=at(...end);c.beginPath();c.arc(x,y,Math.max(.7,sz*1.35),0,Math.PI*2);c.fillStyle='#755b37';c.fill();
  }
  for(let i=1;i<=count;i++){
    const t=i/(count+1),[x,y]=at(...stem(t)), drop=Math.max(1.1,sz*2.85);
    const color=(stage>=3?FESTIVE:TRAIL)[(i+lot*2)%TRAIL.length],r=Math.max(.81,sz*1.97);
    // Each bulb has a socket, coloured glass, a white-hot core and a small halo.
    const halo=c.createRadialGradient(x,y+drop,0,x,y+drop,r*3.2);
    halo.addColorStop(0,color+'c4');halo.addColorStop(1,color+'00');
    c.fillStyle=halo;c.fillRect(x-r*3.2,y+drop-r*3.2,r*6.4,r*6.4);
    c.fillStyle='#6b6140';c.fillRect(x-r*.43,y,r*.86,drop);
    c.beginPath();c.ellipse(x,y+drop,r,r*1.25,0,0,Math.PI*2);
    c.fillStyle=color;c.fill();
    c.beginPath();c.ellipse(x-r*.19,y+drop-r*.17,r*.48,r*.66,0,0,Math.PI*2);
    c.fillStyle='#fff9de';c.fill();
  }
  c.restore();
}
