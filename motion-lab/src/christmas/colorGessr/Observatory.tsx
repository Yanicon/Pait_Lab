import { useEffect, useRef } from 'react'

type Vec = [number, number, number]
type Face = {p: Vec[]; color: string}
function observatory(ctx: CanvasRenderingContext2D, width: number, height: number, time: number) {
  const scale = Math.min(width * .86, height * 1.16)
  const project = ([x,y,z]: Vec): [number, number] => {
    const a = .55 + Math.sin(time / 6500) * .075
    const px = x * Math.cos(a) + z * Math.sin(a)
    const pz = z * Math.cos(a) - x * Math.sin(a)
    const f = scale / (7.5 + pz - y * .19)
    return [width * .49 + px * f, height * .44 + (pz * .43 - y * .92) * f]
  }
  const sky = ctx.createLinearGradient(0,0,0,height)
  sky.addColorStop(0,'#1c3448'); sky.addColorStop(.7,'#45627d'); sky.addColorStop(1,'#afa6a5')
  ctx.fillStyle = sky; ctx.fillRect(0,0,width,height)
  ctx.fillStyle='#c9d2d7'
  for(let i=0;i<54;i++) {
    const x = ((i * 73.87) % 103) / 103 * width
    const y = ((i * 42.39 + time / (130 + i%3*30)) % 100) / 100 * height
    ctx.globalAlpha=.22+i%5*.11; ctx.beginPath(); ctx.arc(x,y,i%7===0?1.7:.7,0,Math.PI*2); ctx.fill()
  }
  ctx.globalAlpha=1
  const mx=width*.81,my=height*.19,mr=Math.min(width,height)*.062
  ctx.fillStyle='#d9dfd0'; ctx.beginPath();ctx.arc(mx,my,mr,0,Math.PI*2);ctx.fill()
  const faces: Face[]=[]
  const face = (color:string, ...p:Vec[]) => faces.push({color,p})
  const box = (x:number,y:number,z:number,w:number,h:number,d:number, tone: string[]) => {
    const v:Vec[]=[[x,y,z],[x+w,y,z],[x+w,y,z+d],[x,y,z+d],[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]]
    face(tone[0],v[0],v[1],v[5],v[4]);face(tone[1],v[0],v[3],v[7],v[4]);face(tone[2],v[4],v[5],v[6],v[7])
  }
  box(-4,-.17,-2.5,8,.17,6.1,['#566b7a','#8394a3','#bacad0'])
  const wall=['#808d9d','#637483','#d4dfe2'], plinth=['#3c4f63','#314457','#9caebd']
  for(let i=0;i<13;i++) {
    const x=(i%7)*1.13-3.85,z=i<7?2.45:.61+(i%3)*.51
    if(i>6 && Math.abs(x)<1.9) continue
    const h=.32+i%4*.18,w=.49+i%3*.065
    box(x,0,z,w,h,.51,wall)
    face('#eeeac6',[x+.1,h*.24,z-.01],[x+.2,h*.24,z-.01],[x+.2,h*.47,z-.01],[x+.1,h*.47,z-.01])
    face('#e9eef0',[x-.06,h,z-.04],[x+w+.07,h,z-.04],[x+w*.48,h+.33,z+.24])
    face('#c1cdd3',[x+w+.07,h,z-.04],[x+w+.07,h,z+.54],[x+w*.48,h+.33,z+.24])
  }
  box(-1.28,0,-.8,2.56,.16,2.02,plinth)
  box(-1.03,.16,-.58,2.06,1.08,1.61,wall)
  box(-.30,.16,-.59,.60,.69,.15,['#304356','#586c80','#aebfc2'])
  for(const x of [-.79,.58]) box(x,.66,-.601,.21,.33,.06,['#e7e8ba','#4a6070','#dee6d9'])
  const dome = (r:number,y:number,z:number) => {
    for(let i=0;i<6;i++) for(let j=0;j<20;j++){
      const point = (s:number,t:number):Vec => {const a=s*Math.PI/12,b=t*Math.PI/10;return [r*Math.cos(a)*Math.cos(b), y+r*Math.sin(a),z+r*Math.cos(a)*Math.sin(b)]}
      const angle=Math.cos((j+.5)*Math.PI/10+.9)
      const g = 98 + 24 * angle + i*7
      face(`rgb(${g+11},${g+25},${g+35})`,point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j))
    }
  }; dome(1.02,1.24,.19)
  box(-.62,1.96,.14,1.12,.18,.18,['#c7c7a6','#9a9c8b','#e4e6cc'])
  const depth = ({p}:Face) => p.reduce((sum,[x,y,z])=>sum+z*.82-x*.52-y*.205,0)/p.length
  faces.sort((a,b)=>depth(b)-depth(a))
  for(const {p,color} of faces){
    const [[a,b],...rest]=p.map(project)
    ctx.beginPath();ctx.moveTo(a,b);rest.forEach(([x,y])=>ctx.lineTo(x,y));ctx.closePath()
    ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=.55;ctx.stroke()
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
