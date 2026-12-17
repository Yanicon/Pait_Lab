import { Component, lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { GameButton } from '../kit';
import { winterMaterial } from '../materialAssets';
import { LAP_SECONDS } from './railPath';
import { actorCount, lifeStage, paintLife } from './animation';
import { lots, metric, paintBase, project, type Assets, type Destination, type Metric } from './model';
import { rasterFrame } from './isometric';
import { useTownProgressClearance } from './useTownProgressClearance';
import './town-map.css';
const Plaza3D=lazy(()=>import('./Plaza3D'));
const milestone=[1,12,30,60,90,120];
class PlazaFallback extends Component<{children:ReactNode;onFail:()=>void},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onFail();}
  render(){return this.state.failed?null:this.props.children;}
}

type Props={
  stars:number;
  onTravel:(destination:Destination)=>void;
  reducedMotion?:boolean;
  sound?:boolean;
  lowGraphics?:boolean;
  gameNames?:{first:string;second:string};
};
const local=(name:string)=>import.meta.env.BASE_URL+'christmas/art/'+name+'.webp';
const scenery=(file:string)=>`url(${typeof document==='undefined'?local(file):new URL(local(file),document.baseURI).href})`;
const artNames=['elf','courier','designer','reindeer','conductor','developer','test-elf','support','analyst','snowman','gift','decor-3','santa','sleigh'];
const points:Destination[]=['santa','first','second','flight'];
const PHASE_WORDS=['Снежное утро','Первые огни','Ярмарка открыта','Город собирается','Праздничные улицы','Центральная площадь','Золотой Новый год'];
const limit=(n:number)=>Math.min(120,Math.max(0,Number.isFinite(n)?Math.floor(n):0));

export default function TownMap({stars,onTravel,reducedMotion=false,sound=false,lowGraphics=false,gameNames}:Props) {
  const panel=useRef<HTMLDivElement>(null),base=useRef<HTMLCanvasElement>(null),actors=useRef<HTMLCanvasElement>(null);
  useTownProgressClearance(panel);
  const clock=useRef(0), travelLock=useRef(-Infinity);
  const enabled=useRef(sound);enabled.current=sound;
  const [canvas,setCanvas]=useState(false), [viewport,setViewport]=useState(()=>metric(1000,620)), [paused,setPaused]=useState(false);
  const [plazaReady,setPlazaReady]=useState(false);
  const usePlaza=canvas&&plazaReady&&!lowGraphics;
  const earned=limit(stars), stage=lifeStage(earned), next=milestone[stage];
  useEffect(()=>{if(lowGraphics)setPlazaReady(false);},[lowGraphics]);
  const names:Record<Destination,{name:string;cap:string}>={
    santa:{name:'Дом Санты',cap:'В гости'},
    first:{name:gameNames?.first??'Первая мастерская',cap:'Найдите оттенок'},
    second:{name:gameNames?.second??'Вторая мастерская',cap:'Повторите цвет'},
    flight:{name:'Figma Airlines',cap:'Запустите макет'},
  };
  useEffect(()=>{
    const view=panel.current,mesh=base.current,life=actors.current;
    if(!view||!mesh||!life)return;
    const c=mesh.getContext('2d',{alpha:false}), ctx=life.getContext('2d');
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0,last=0,painted=0,lastPaint=-Infinity,angle=Math.floor((clock.current+.57)/LAP_SECONDS);
    let visible=true,done=false, m:Metric=metric(1,1),audio:AudioContext|undefined;
    const assets:Assets={};
    const snow=new Image();
    const paintTerrain=()=>{
      if(!c||m.w<=1||m.h<=1)return;
      paintBase(c,m,earned,lowGraphics,usePlaza,snow);
      if(snow.complete&&snow.naturalWidth>0)view.dataset.snowMaterial='polyhaven';
    };
    const still=()=>reducedMotion||media.matches||paused;
    const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;last=0;lastPaint=-Infinity;};
    const start=()=>{ if(done||document.hidden||!visible||!c||!ctx||frame)return;frame=requestAnimationFrame(tick); };
    const closeSound=()=>{if(audio?.state==='running')void audio.suspend().catch(()=>{});};
    const tone=()=>{
      if(!enabled.current||!audio||audio.state!=='running'||still()||document.hidden)return;
      const bus=audio.createGain(),now=audio.currentTime;
      bus.gain.setValueAtTime(.0001,now);bus.gain.exponentialRampToValueAtTime(.026,now+.071);bus.gain.exponentialRampToValueAtTime(.0001,now+.52);
      bus.connect(audio.destination);
      for(const [i,hz] of [392,494].entries()){
        const o=audio.createOscillator();o.type='triangle';o.frequency.setValueAtTime(hz,now);o.frequency.exponentialRampToValueAtTime(hz*.975,now+.36);
        o.connect(bus);o.start(now+.021*i);o.stop(now+.53);o.onended=()=>{o.disconnect();if(i===1)bus.disconnect();};
      }
    };
    const gesture=()=>{
      if(!enabled.current||document.hidden||still())return;
      if(!audio){try{audio=new AudioContext();}catch{return;}}
      if(audio.state==='suspended')void audio.resume().catch(()=>{});
    };
    function tick(time:number){
      frame=0;
      if(done||!ctx||!visible||document.hidden||m.w<=1||m.h<=1)return;
      const on=!still(), dt=last?Math.min(.10,(time-last)/1000):0;
      last=time;
      if(on)clock.current+=dt;
      // The terrain stands still. Only small moving props render 30fps on the transparent top layer.
      if(time-lastPaint>=(lowGraphics?45:31)||!on){
        paintLife(ctx,m,assets,earned,clock.current,!on,lowGraphics);lastPaint=time;
        if(++painted%8===0)view!.dataset.cityFrames=String(painted);
        const lap=Math.floor((clock.current+.57)/LAP_SECONDS);
        if(lap!==angle&&clock.current>10){angle=lap;tone();}
      }
      if(on)start();
    }
    const size=()=>{
      const w=view.clientWidth,h=view.clientHeight;
      if(!w||!h||done)return;
      m=metric(w,h);
      setViewport(prev=>prev.w===w&&prev.h===h?prev:m);
      if(!c||!ctx)return;
      const baseDpr=Math.min(devicePixelRatio||1,lowGraphics?1.15:1.75,Math.sqrt((lowGraphics?730_000:1_900_000)/(w*h)));
      const movingDpr=Math.min(devicePixelRatio||1,lowGraphics?1.12:1.5,Math.sqrt((lowGraphics?620_000:1_700_000)/(w*h)));
      for(const [target,ct,dpr] of [[mesh,c,baseDpr],[life,ctx,movingDpr]] as const) {
        target.width=Math.max(1,Math.round(w*dpr));target.height=Math.max(1,Math.round(h*dpr));
        ct.setTransform(target.width/w,0,0,target.height/h,0,0);ct.imageSmoothingEnabled=true;ct.imageSmoothingQuality='high';
      }
      paintTerrain();paintLife(ctx,m,assets,earned,clock.current,still(),lowGraphics);
      setCanvas(true);start();
    };
    const onVisibility=()=>{if(document.hidden){stop();closeSound();}else {start();if(audio&&enabled.current&&!still())void audio.resume().catch(()=>{});}};
    const onRed=()=>{stop();if(still())closeSound();start();};
    const observed=new ResizeObserver(size);observed.observe(view);
    const inView=new IntersectionObserver(x=>{visible=Boolean(x[0]?.isIntersecting);if(visible)start();else{stop();closeSound();}}, {rootMargin:'2px'});inView.observe(view);
    document.addEventListener('visibilitychange',onVisibility);
    media.addEventListener('change',onRed);
    const whistleGestures = new AbortController();
    const unlockWhistle=(event:Event)=>{if(event.isTrusted)gesture();};
    for(const type of ['pointerup','click','keydown'])
      view.addEventListener(type,unlockWhistle,{passive:true,signal:whistleGestures.signal});
    size();
    if(c){snow.onload=()=>{if(!done)paintTerrain();};snow.src=winterMaterial.snowDiffuse;}
    if(c&&ctx)for(const name of artNames){
      const img=new Image();assets[name]=img;
      img.onload=()=>{if(!done){start();if(still())paintLife(ctx,m,assets,earned,clock.current,true,lowGraphics);}};
      img.src=local(name);
    }
    return ()=>{
      done=true;stop();observed.disconnect();inView.disconnect();
      document.removeEventListener('visibilitychange',onVisibility);media.removeEventListener('change',onRed);
      whistleGestures.abort();
      snow.onload=null;for(const art of Object.values(assets))art.onload=null;
      if(audio)void audio.close().catch(()=>{});
    };
  },[earned,reducedMotion,paused,lowGraphics,usePlaza]);

  function travel(d:Destination){
    const now=performance.now();
    if(now-travelLock.current<350)return;
    travelLock.current=now;
    onTravel(d);
  }
  const raster=rasterFrame(viewport);
  return <section ref={panel} className="winter-town" aria-label="Новогодний город" data-city-renderer={canvas?'canvas-iso':'raster'} data-city-stage={stage}
    data-city-startup="partial"
    data-city-landscape="valley" data-city-plaza={usePlaza?'three':'fallback'} data-city-actors={actorCount(stage)} data-city-stars={earned} data-city-roads="4" data-train-carriages={lowGraphics?2:3}
    data-quality={lowGraphics?'low':'full'} data-city-motion={reducedMotion||paused?'reduced':'animated'}
    style={{'--town-fallback':scenery('valley-'+raster.name),'--town-raster-size':raster.width+'px '+raster.height+'px',
      '--town-raster-start':raster.left+'px '+raster.top+'px'} as CSSProperties}>
    <canvas ref={base} className="town-ground" aria-hidden="true"/>
    {canvas&&!lowGraphics&&<PlazaFallback onFail={()=>setPlazaReady(false)}><Suspense><Plaza3D metric={viewport} stage={stage} animate={!reducedMotion&&!paused} onReady={setPlazaReady}/></Suspense></PlazaFallback>}
    <canvas ref={actors} className="town-actors" aria-hidden="true" data-object="train village santa-flyby"/>
    <div className="town-destinations">
      {points.map((id,i)=>{
        const d=lots[id], n=names[id], [x,y]=project(viewport,d.x,d.z,.053);
        return <button key={id} type="button" className="town-pin" onClick={()=>travel(id)}
          data-destination={id} aria-label={n.name} style={{'--town-x':x+'px','--town-y':y+'px'} as CSSProperties}>
          <span className="town-pin-dot" aria-hidden="true">{i+1}</span>
          <span className="town-place"><strong>{n.name}</strong><small>{n.cap}</small></span>
          <svg className="town-pin-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m9 6 6 6-6 6"/>
          </svg>
        </button>;
      })}
    </div>
    <div className="town-progress-panel">
      <div className="town-status-content">
        <span className="town-progress-name">{PHASE_WORDS[stage]}</span>
        <small className="town-next-star">{next===undefined?'Площадь украшена':'До нового этапа: '+(next-earned)+'\u00a0★'}</small>
      </div>
      <strong className="town-progress-count" aria-label={earned+' из 120 звёзд'}>
        <svg className="town-star-badge" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 1.8l3 6.43 7.15.93-5.22 4.93 1.38 7.05-6.3-3.52-6.32 3.52 1.38-7.05-5.23-4.93L9 8.23z"/>
        </svg>
        <span>{earned}<small> / 120</small></span>
      </strong>
      {canvas&&!reducedMotion&&<GameButton iconOnly className="town-pause"
        aria-label={paused?'Возобновить анимацию города':'Приостановить анимацию города'}
        onClick={()=>setPaused(v=>!v)} aria-pressed={paused}
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={paused?'M7 4v16l13-8Z':'M6 4h4v16H6zM14 4h4v16h-4z'}/>
        </svg>} />}
      <ProgressBar className="town-progress-bar" value={earned} max={120} isLabelHidden label="Украшение главной ёлки"/>
    </div>
  </section>;
}
