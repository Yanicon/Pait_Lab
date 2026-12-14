import { useEffect, useRef, useState } from 'react';
import type { Model } from './geometry';
import { createRenderer, type FrameRenderer } from './renderer';
import { winterMaterial } from '../materialAssets';
import './scene.css';

type Props = { location:Model; motion:boolean; quality?:'auto'|'low'|'high' };
const BACKDROP:Record<Model,string>={map:'world',santa:'santa-office',ux:'ux-railway',factory:'factory-floor',airlines:'biome-0'};
export default function Scene3D({location,motion,quality='auto'}:Props){
  const scene=useRef<HTMLDivElement>(null), canvas=useRef<HTMLCanvasElement>(null);
  const [capable,setCapable]=useState(false);
  useEffect(()=>{
    const node=scene.current, surface=canvas.current;
    if(!node||!surface)return;
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    let gl:WebGLRenderingContext|null=null, r:FrameRenderer|null=null;
    let active=true, onscreen=true, disposed=false;
    let targetX=0,targetY=0,x=0,y=0,age=0,last=0,req=0,aspect=1,ratio=1;
    let software=false, paintTime=-Infinity, resolutionScale=1, lag=0, painted=0;
    const light=quality==='low'||(quality==='auto'&&((navigator.hardwareConcurrency||4)<=4||window.innerWidth<520));
    // Keep fine window frames and floor seams stable on fallback software WebGL.
    // Trading a little frame rate for legibility avoids the old ~18k pixel room.
    const house=location==='santa';
    const oak=house?new Image():null;
    const canAnimate=()=>motion&&!reduce.matches;
    const stop=()=>{if(req)cancelAnimationFrame(req);req=0;last=0;paintTime=-Infinity;lag=0;};
    const redraw=(t:number)=>{
      req=0;
      if(disposed||!active||!r||!onscreen||document.hidden)return;
      const continuous=canAnimate();
      const delta=last?t-last:16.67, elapsed=Math.min(.09,delta/1000);
      last=t;
      if(continuous){
        age+=elapsed;x+=(targetX-x)*.065;y+=(targetY-y)*.065;
        if(t-paintTime<(software?(house?50:33):light?30:15)){req=requestAnimationFrame(redraw);return;}
        lag=delta>46?lag+1:Math.max(0,lag-1);
        if(lag>=3&&resolutionScale>(house?.72:.43)){
          resolutionScale*=.77;lag=0;size(false);
        }
      }
      else {x=0;y=0;}
      if(!r.paint(age,aspect,x,y,ratio,continuous)){active=false;setCapable(false);return;}
      paintTime=t;painted++;
      if(painted===1||painted%8===0)node.dataset.frames=String(painted);
      if(continuous)req=requestAnimationFrame(redraw);
    };
    const request=()=>{if(!req&&active&&r&&onscreen&&!document.hidden) req=requestAnimationFrame(redraw);};
    const size=(kick=true)=>{
      const a=node.clientWidth,b=node.clientHeight;
      if(!a||!b)return;
      const limit=software?(house?1:.68):light?1.0:quality==='high'?1.58:1.21;
      const maxPixels=software?(house?420_000:86_000):light?535_000:quality==='high'?1_560_000:960_000;
      ratio=Math.min(devicePixelRatio||1,limit,Math.sqrt(maxPixels/(a*b)))*resolutionScale;
      const w=Math.max(1,Math.round(a*ratio)), h=Math.max(1,Math.round(b*ratio));
      if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;}
      aspect=w/h;if(kick)request();
    };
    const applyOak=()=>{
      if(!disposed&&r&&oak&&r.loadOak(oak)){node.dataset.woodMaterial='polyhaven';request();}
    };
    const setup=()=>{
      try{
        gl=surface.getContext('webgl',{alpha:false,antialias:house,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:light?'low-power':'default'});
        if(!gl) return false;
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        const label=String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER));
        software=/swiftshader|llvmpipe|softpipe|software/i.test(label);
        node.dataset.backend=software?'software':'graphics';
        r=createRenderer(gl,location,light||software);
        if(oak?.complete&&oak.naturalWidth>0)applyOak();
        else if(oak&&!oak.getAttribute('src')){oak.onload=applyOak;oak.src=winterMaterial.oakDiffuse;}
        active=true;setCapable(true);size();request();return true;
      }catch{r?.release();r=null;setCapable(false);return false;}
    };
    const lost=(e:Event)=>{e.preventDefault();stop();active=false;r=null;setCapable(false);};
    const restored=()=>{if(!disposed)setup();};
    const change=()=>{stop();request();};
    const mouse=(e:PointerEvent)=>{
      if(!canAnimate()||e.pointerType!=='mouse')return;
      const q=node.getBoundingClientRect();
      targetX=Math.max(-1,Math.min(1,(e.clientX-q.x)/Math.max(1,q.width)*2-1));
      targetY=Math.max(-1,Math.min(1,(e.clientY-q.y)/Math.max(1,q.height)*2-1));
    };
    const reset=()=>{targetX=0;targetY=0;};
    const host=node.parentElement;
    surface.addEventListener('webglcontextlost',lost,false);
    surface.addEventListener('webglcontextrestored',restored,false);
    document.addEventListener('visibilitychange',change);
    reduce.addEventListener('change',change);
    host?.addEventListener('pointermove',mouse,{passive:true});host?.addEventListener('pointerleave',reset);
    const resize=new ResizeObserver(()=>size());resize.observe(node);
    const observe=new IntersectionObserver(entries=>{
      onscreen=Boolean(entries[0]?.isIntersecting);
      if(onscreen)request();else stop();
    },{rootMargin:'48px'});observe.observe(node);
    setCapable(false);setup();
    return ()=>{
      disposed=true;if(oak)oak.onload=null;delete node.dataset.woodMaterial;stop();resize.disconnect();observe.disconnect();
      host?.removeEventListener('pointermove',mouse);host?.removeEventListener('pointerleave',reset);
      document.removeEventListener('visibilitychange',change);reduce.removeEventListener('change',change);
      surface.removeEventListener('webglcontextlost',lost);surface.removeEventListener('webglcontextrestored',restored);
      r?.release();r=null;
      // Do not call loseContext on prop reconfiguration: React reuses the same canvas.
    };
  },[location,motion,quality]);
  return <div ref={scene} className="x-scene3d" data-location={location} data-renderer={capable?'webgl':'raster'} aria-hidden="true"
    style={{backgroundImage:`url(${import.meta.env.BASE_URL}christmas/art/${BACKDROP[location]}.webp)`}}>
    <canvas ref={canvas} className="x-scene3d-canvas"/>
    <div className="x-scene3d-grade"/>
  </div>;
}
