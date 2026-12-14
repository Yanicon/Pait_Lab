import { useEffect, useRef } from 'react'
import { bulb, contact, ellipse, garland, glow, spruce } from '../winterMaterials'

type Vec = [number, number, number]
type Face = {p: Vec[]; color: string; layer: number}
function observatory(ctx: CanvasRenderingContext2D, width: number, height: number, time: number) {
  // The viewing direction stays in one octant over the entire camera loop.
  // Keep the snow base behind buildings and windows in front of their walls.
  const scale = Math.min(width / 11.1, height / 9.2)
  const angle = .55 + Math.sin(time / 6500) * .075
  const ca = Math.cos(angle), sa = Math.sin(angle)
  const project = ([x,y,z]: Vec): [number, number] => {
    const px = x * ca + z * sa
    const pz = z * ca - x * sa
    return [width * .49 + px * scale, height * (width/height<.85?.28:.37) - (pz * .39 + y * .92) * scale]
  }
  const sky = ctx.createLinearGradient(0,0,0,height)
  sky.addColorStop(0,'#706c9c'); sky.addColorStop(.7,'#c8c3e2'); sky.addColorStop(1,'#eeeaf4')
  ctx.fillStyle = sky; ctx.fillRect(0,0,width,height)
  ctx.fillStyle='#fffffc'
  for(let i=0;i<54;i++) {
    const x = ((i * 73.87) % 103) / 103 * width
    const y = ((i * 42.39 + time / (130 + i%3*30)) % 100) / 100 * height
    ctx.globalAlpha=.22+i%5*.11; ctx.beginPath(); ctx.arc(x,y,i%7===0?1.7:.7,0,Math.PI*2); ctx.fill()
  }
  ctx.globalAlpha=1
  const mx=width*.81,my=height*(width/height<.85?.105:.19),mr=Math.min(width,height)*.062
  glow(ctx,mx,my,mr*2.7,.32)
  const moon=ctx.createLinearGradient(mx-mr,my,mx+mr,my)
  moon.addColorStop(0,'#fffffe');moon.addColorStop(1,'#fff09d')
  ellipse(ctx,mx,my,mr,mr,moon)
  const [cx,cy]=project([0,0,.1])
  contact(ctx,cx,cy+scale*.85,scale*5.7,scale*1.83)
  // Layer a translucent ice edge, thick bevel and smooth cap; the board
  // is a single projected pedestal, never a face sorted through the dome.
  const ice=ctx.createLinearGradient(cx-4.9*scale,0,cx+4.9*scale,0)
  ice.addColorStop(0,'#b3d2ee');ice.addColorStop(.18,'#e5f3f5');ice.addColorStop(.58,'#6dc8e6');ice.addColorStop(1,'#177ea9')
  const snow=ctx.createRadialGradient(cx-scale,cy-scale*.48,0,cx,cy,scale*5)
  snow.addColorStop(0,'#ede7e5');snow.addColorStop(.75,'#fefbf4');snow.addColorStop(1,'#deddf2')
  for(let j=12;j>0;j--)ellipse(ctx,cx,cy+scale*.03*j,scale*4.82,scale*1.89,ice)
  ellipse(ctx,cx,cy+scale*.08,scale*4.82,scale*1.89,'#dddff5')
  ellipse(ctx,cx,cy,scale*4.82,scale*1.89,snow)
  for(const [x,z,r] of [[-5,-.4,.51],[4.4,2.2,.6],[-.35,-4.95,.51],[.23,-5.7,.42]]){
    const [px,py]=project([x,0,z]);ellipse(ctx,px,py+scale*.1,scale*r,scale*r*.38,ice)
    ellipse(ctx,px,py,scale*r,scale*r*.38,snow)
  }
  for(const x of [-3.1,-2.15,2.6]) {
    const [px,py]=project([x,0,2.4])
    spruce(ctx,px,py,scale*(x===2.6?1.9:1.75),0)
  }
  contact(ctx,cx,cy+scale*.15,scale*2.4,scale*1.05)
  const faces: Face[]=[]
  let layer = 0
  const face = (color:string, ...p:Vec[]) => faces.push({color,p,layer})
  const box = (x:number,y:number,z:number,w:number,h:number,d:number, tone: string[]) => {
    const v:Vec[]=[[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d],[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]]
    face(tone[0],v[0],v[1],v[5],v[4]);face(tone[1],v[1],v[2],v[6],v[5]);face(tone[2],v[4],v[5],v[6],v[7])
  }
  const wall=['#d69457','#995c3a','#fffaf6'], plinth=['#91a7ca','#738eae','#e9edff']
  for(let i=0;i<13;i++) {
    const x=(i%7)*1.13-3.85,z=i<7?2.45:.61+(i%3)*.51
    if((i>6 && Math.abs(x)<1.9)||i===0||i===6||i===7) continue
    const h=.32+i%4*.18,w=.49+i%3*.065
    const [px,py]=project([x+w*.5,0,z+.19])
    contact(ctx,px,py,scale*.76,scale*.31)
    layer=1
    box(x,0,z,w,h,.51,wall)
    layer=2
    face('#fff0a5',[x+.1,h*.24,z-.01],[x+.2,h*.24,z-.01],[x+.2,h*.47,z-.01],[x+.1,h*.47,z-.01])
    face('#fffdf9',[x-.06,h,z-.04],[x+w+.07,h,z-.04],[x+w*.48,h+.33,z+.24])
    face('#dadaed',[x+w+.07,h,z-.04],[x+w+.07,h,z+.54],[x+w*.48,h+.33,z+.24])
  }
  layer=3
  box(-1.28,0,-.8,2.56,.16,2.02,plinth)
  layer=4
  box(-1.03,.16,-.58,2.06,1.08,1.61,wall)
  layer=5
  box(-.30,.16,-.59,.60,.69,.15,['#804319','#8f522b','#e8be85'])
  for(const x of [-.79,.58]) box(x,.66,-.601,.21,.33,.06,['#fff2bb','#cf761e','#ffe597'])
  for(let i=0;i<6;i++) {
    const y=.23+i*.16
    face('#ac6a3d',[-1.03,y,-.59],[1.03,y,-.59],[1.03,y+.016,-.59],[-1.03,y+.016,-.59])
  }
  const depth = ({p}:Face) => p.reduce((sum,[x,y,z])=>sum+z*ca-x*sa-y*.39,0)/p.length
  faces.sort((a,b)=>a.layer-b.layer || depth(b)-depth(a))
  for(const {p,color} of faces){
    const [[a,b],...rest]=p.map(project)
    ctx.beginPath();ctx.moveTo(a,b);rest.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath()
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=color;ctx.lineJoin='round'
    ctx.lineWidth=color==='#fffdf9'||color==='#dadaed'?scale*.085:Math.max(.5,scale*.02)
    ctx.stroke()
  }
  // Tinted glass and metal: use the dome silhouette as the clip so the
  // reflections cannot spill across the snow or over the target sample.
  const [dx,dy]=project([0,1.24,.19])
  ctx.save()
  ctx.translate(dx,dy);ctx.scale(scale,scale)
  const glass=ctx.createRadialGradient(-.47,-.74,.06,.02,-.25,1.18)
  glass.addColorStop(0,'#f8feff');glass.addColorStop(.28,'#9bdefb')
  glass.addColorStop(.64,'#4289b4');glass.addColorStop(.86,'#42679e');glass.addColorStop(1,'#beddf3')
  ctx.beginPath();ctx.arc(0,0,1.06,Math.PI,2*Math.PI)
  ctx.ellipse(0,0,1.06,.4,0,0,Math.PI);ctx.closePath()
  ctx.fillStyle=glass;ctx.fill()
  ctx.save();ctx.clip()
  for(let i=0;i<5;i++){
    ctx.beginPath();ctx.moveTo(-.07,-1.05)
    ctx.quadraticCurveTo(-1.6+i*.8,-.4,-1+i*.5,.53)
    ctx.strokeStyle='#32577d99';ctx.lineWidth=.026;ctx.stroke()
  }
  ctx.beginPath();ctx.ellipse(-.43,-.69,.35,.095,-.63,0,2*Math.PI)
  ctx.fillStyle='#fffefaac';ctx.fill();ctx.restore()
  ctx.beginPath();ctx.ellipse(0,0,1.06,.4,0,0,Math.PI);ctx.strokeStyle='#335476';ctx.lineWidth=.16;ctx.stroke()
  ctx.strokeStyle='#e6edff';ctx.lineWidth=.085;ctx.stroke()
  for(let i=0;i<15;i++){
    const a=(i+.5)*Math.PI/15
    bulb(ctx,Math.cos(a)*1.06,.4*Math.sin(a)+.045,.032)
  }
  ctx.save();ctx.translate(.08,-.64);ctx.rotate(-.53+Math.sin(time/4600)*.05)
  const tube=ctx.createLinearGradient(0,-.17,0,.16)
  tube.addColorStop(0,'#976032');tube.addColorStop(.35,'#fff3b3');tube.addColorStop(.76,'#de8737');tube.addColorStop(1,'#654028')
  ctx.fillStyle=tube;ctx.beginPath();ctx.roundRect(0,-.13,1.29,.26,.08);ctx.fill()
  ctx.fillStyle='#224267';ctx.beginPath();ctx.roundRect(1.09,-.22,.25,.44,.06);ctx.fill()
  ellipse(ctx,1.34,0,.087,.22,'#1b3550');ellipse(ctx,1.345,0,.062,.17,glass)
  ellipse(ctx,1.36,-.06,.025,.048,'#fffec7')
  ctx.restore();ctx.restore()
  for(const x of [-.69,.68]){
    const [px,py]=project([x,.82,-.63])
    glow(ctx,px,py,scale*.66,.9)
    ellipse(ctx,px,py,.062*scale,.145*scale,'#fffacb')
  }
  garland(ctx,project([-1,1.17,-.65]),project([1,1.17,-.65]),10,.16*scale,.032*scale,time/760)
  for(const [x,z,k] of [[-3.1,-.8,2],[-2.35,-1.5,0],[2.8,-1.4,2],[3.62,-.23,1],[2.05,-1.82,0]]){
    const [sx,sy]=project([x,0,z]);spruce(ctx,sx,sy,scale*(k===2?2.16:1.2),k)
  }
  for(let i=0;i<5;i++){
    const [px,py]=project([Math.sin(i*1.7)*.15,.06,-1.25-i*.56])
    ellipse(ctx,px,py+.025*scale,.24*scale,.087*scale,'#a9b5d1')
    ellipse(ctx,px,py,.24*scale,.087*scale,'#d7dee8')
  }
}

export default function Observatory({still}: {still:boolean}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas=ref.current
    const ctx=canvas?.getContext('2d')
    if(!canvas||!ctx) return
    let frame=0, w=0,h=0,last=0
    const resize=()=>{
      w=canvas.clientWidth;h=canvas.clientHeight
      const d=Math.min(devicePixelRatio||1,1.5)
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
      ctx.setTransform(d,0,0,d,0,0); if(w&&h) observatory(ctx,w,h,0)
    }
    const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
    const draw=(now:number)=>{if(w&&h&&now-last>45){observatory(ctx,w,h,now);last=now}frame=requestAnimationFrame(draw)}
    if(!still) frame=requestAnimationFrame(draw)
    return ()=>{observer.disconnect();cancelAnimationFrame(frame)}
  },[still])
  return <div className="cg-scene" aria-hidden="true"><canvas ref={ref}/></div>
}
