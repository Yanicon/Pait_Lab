/**
 * Decorative canvas materials used by the three games.
 * No global color filter: target/guess swatches and the Color Sense board
 * stay in their exact sRGB colors on top of the opaque UI surfaces.
 */
type Paint = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;
const tau = 2 * Math.PI;

export function ellipse(c:Paint, x:number, y:number, rx:number, ry:number, fill:Fill) {
  c.beginPath(); c.ellipse(x,y,rx,ry,0,0,tau); c.fillStyle=fill; c.fill();
}

export function contact(c:Paint, x:number, y:number, w:number, h:number) {
  c.save();
  c.translate(x,y); c.scale(w,h);
  const a=c.createRadialGradient(0,0,0,0,0,1);
  a.addColorStop(0,'#2d285870'); a.addColorStop(.52,'#54498935'); a.addColorStop(1,'#655ba900');
  ellipse(c,0,0,1,1,a);
  c.restore();
}

export function glow(c:Paint, x:number, y:number, r:number, opacity=1) {
  c.save(); c.globalAlpha*=opacity;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fffadaec'); g.addColorStop(.15,'#ffde87c2'); g.addColorStop(.5,'#ffad3b42'); g.addColorStop(1,'#ffab3100');
  ellipse(c,x,y,r,r,g);
  c.restore();
}

export function bulb(c:Paint, x:number, y:number, r:number, strength=1) {
  glow(c,x,y,r*5.2,.7*strength);
  ellipse(c,x,y,r,r*1.1,'#ffa752');
  ellipse(c,x-r*.1,y-r*.17,r*.82,r*.92,'#ffec9e');
  ellipse(c,x-r*.18,y-r*.27,r*.53,r*.53,'#fffdeb');
}

export function bauble(c:Paint, x:number, y:number, r:number, gold=false) {
  const g=c.createRadialGradient(x-r*.42,y-r*.44,0,x,y,r);
  g.addColorStop(0,'#ffffed'); g.addColorStop(.22,gold?'#ffeb98':'#ff9193');
  g.addColorStop(.65,gold?'#ffb22b':'#e2274c'); g.addColorStop(1,gold?'#a3591e':'#8c1934');
  ellipse(c,x,y,r,r,g);
  ellipse(c,x-r*.36,y-r*.47,r*.21,r*.14,'#fff5cd');
}

// Cache the expensive tier shading once, rather than producing a new set of
// per-frame gradients for every tree on the scrolling flight route.
const treeSprites = new Map<number, HTMLCanvasElement>();
function pineSprite(kind:number):HTMLCanvasElement {
  const ready=treeSprites.get(kind); if(ready)return ready;
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=380;
  const c=canvas.getContext('2d')!;
  c.translate(128,347);
  contact(c,11,-4,115,31);
  c.fillStyle='#8c583f';c.beginPath();c.roundRect(-14,-63,28,64,7);c.fill();
  const wood=c.createLinearGradient(-14,0,14,0);wood.addColorStop(0,'#e3a16b');wood.addColorStop(1,'#784a36');
  c.fillStyle=wood;c.fillRect(-13,-55,25,48);
  for(let i=0;i<3;i++){
    const r=96-i*18, bottom=-44-65*i, apex=bottom-144;
    const cone=(w:number,base:number,top:number,fill:CanvasGradient)=>{
      c.beginPath();c.moveTo(-w,base);
      c.bezierCurveTo(-w*1.06,base-17,-14,top,0,top);
      c.bezierCurveTo(14,top,w*1.06,base-17,w,base);
      c.bezierCurveTo(w*.95,base+w*.34,-w*.95,base+w*.34,-w,base);
      c.fillStyle=fill;c.fill();
    };
    ellipse(c,0,bottom+1,r,r*.23,'#0e4544');
    const needles=c.createLinearGradient(-r,0,r,0);
    needles.addColorStop(0,kind===0?'#276c47':'#23720b');
    needles.addColorStop(.27,kind===0?'#7dbb64':'#8ecf1f');
    needles.addColorStop(.65,kind===0?'#35774a':'#258410');
    needles.addColorStop(1,'#12421f');
    cone(r,bottom,apex,needles);
    const snow=c.createLinearGradient(-r,-10,r,4);
    snow.addColorStop(0,'#cad7f6');snow.addColorStop(.31,'#fffefa');snow.addColorStop(.58,'#fafcff');snow.addColorStop(1,'#a8bde6');
    if(kind!==2)cone(r*.83,bottom-31,apex-4,snow);
    else garland(c,[-r*.72,bottom-31],[r*.83,bottom-49],9,15,2.4,i);
    if(kind===1||kind===2) {
      for(let j=0;j<4;j++) {
        const f=(j-1.5)*.44;
        const y=bottom+3-10*f*f;
        if(j===0||j===2) bauble(c,r*f,y,9,(i+j)%3===0);
        else bulb(c,r*f,y-3,5);
      }
    }
  }
  if(kind===2) {
    glow(c,0,-317,28);
    c.beginPath();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5-Math.PI/2,r=i%2?12:24;
      const x=Math.cos(a)*r,y=-316+Math.sin(a)*r;
      if(i)c.lineTo(x,y);else c.moveTo(x,y);
    }
    c.closePath(); c.lineJoin='round';
    c.fillStyle='#ffcf39';c.fill(); c.strokeStyle='#e99a00';c.lineWidth=7;c.stroke();
    c.strokeStyle='#fffcc5';c.lineWidth=3;c.stroke();
  }
  treeSprites.set(kind,canvas);return canvas;
}

export function spruce(c:Paint,x:number,y:number,height:number,kind=1) {
  const s=height/320;
  c.drawImage(pineSprite(kind),x-128*s,y-347*s,256*s,380*s);
}

/** A continuous garland between two projected posts, not screen-fixed dots. */
export function garland(c:Paint, a:number[], b:number[], count:number, sag:number, radius:number, phase:number) {
  const point=(t:number)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+4*t*(1-t)*sag];
  c.save();
  c.beginPath(); c.moveTo(a[0],a[1]);
  c.quadraticCurveTo((a[0]+b[0])/2,(a[1]+b[1])/2+2*sag,b[0],b[1]);
  c.lineCap='round'; c.lineWidth=Math.max(.65,radius*.57);c.strokeStyle='#4b4339'; c.stroke();
  for(let i=0;i<count;i++){
    const [x,y]=point((i+.5)/count);
    bulb(c,x,y+radius,radius,.82+.18*Math.sin(phase+i*1.8));
  }
  c.restore();
}
