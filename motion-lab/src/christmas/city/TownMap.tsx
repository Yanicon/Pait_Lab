import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { GameButton } from '../kit';
import type { Destination } from './model';
import { nightFrame, nightProject, townLots } from './nightProjection';
import { nightStage, NIGHT_LAP, paintNight, type NightSprites } from './nightLife';
import { festivalLayout, marketTarget, stalls, type Market } from './festivalLife';
import './town-map.css';
import './night-town.css';

const Fallback=lazy(()=>import('./ValleyFallback'));
const milestones=[1,12,30,60,90,120];
const periods=['Рождественский вечер','Первые огни','Ярмарка открыта','Город собирается','Праздничные улицы','Центральная площадь','Золотой Новый год'];
const destinationOrder=['santa','first','second','flight'] as const;
const nightAsset=(file:string)=>import.meta.env.BASE_URL+'christmas/night/'+file;
const artAsset=(file:string)=>import.meta.env.BASE_URL+'christmas/art/'+file+'.webp';
type Props={ stars:number;onTravel:(destination:Destination)=>void;reducedMotion?:boolean;sound?:boolean;lowGraphics?:boolean;gameNames?:{first:string;second:string} };

export default function TownMap(props:Props){
  const [unavailable,fail]=useState(false);
  return unavailable
    ? <Suspense fallback={null}><Fallback {...props}/></Suspense>
    : <NightTown {...props} onError={()=>fail(true)}/>;
}

function NightTown({stars,onTravel,reducedMotion=false,sound=false,lowGraphics=false,gameNames,onError}:Props&{onError:()=>void}){
  const town=useRef<HTMLElement>(null), canvas=useRef<HTMLCanvasElement>(null);
  const [shops,setShops]=useState<Market>({cocoa:false,gifts:false});
  const [festivalReady,setFestivalReady]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{
    if(!notice)return;
    const timeout=setTimeout(()=>setNotice(''),2450);
    return ()=>clearTimeout(timeout);
  },[notice]);
  const elapsed=useRef(0),lastTravel=useRef(-Infinity),refresh=useRef<()=>void>(()=>{}),inputRef=useRef({stars,sound,lowGraphics,reducedMotion,shops,paused:false});
  const [frame,setFrame]=useState(()=>typeof window==='undefined'?nightFrame(960,600):nightFrame(window.innerWidth,window.innerHeight));
  const [loaded,setLoaded]=useState(''),[paused,setPaused]=useState(false);
  const [prefersReduced,setPrefersReduced]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  inputRef.current={stars,sound,lowGraphics,reducedMotion:reducedMotion||prefersReduced,paused,shops};
  const held=reducedMotion||prefersReduced||paused;
  const earned=Math.min(120,Math.max(0,Number.isFinite(stars)?Math.floor(stars):0)),stage=nightStage(earned),next=milestones[stage];
  const names={
    santa:['Дом Санты','Поздравление'],
    first:[gameNames?.first??'Color Sense','Найдите оттенок'],
    second:[gameNames?.second??'Color Gessr','Повторите цвет'],
    flight:['Figma Airlines','Запустите макет'],
  };

  useEffect(()=>{
    const view=town.current, surface=canvas.current;
    if(!view||!surface)return;
    const c=surface.getContext('2d');
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    let f=nightFrame(view.clientWidth||1,view.clientHeight||1),drawn=0,cachedW=0,cachedH=0,stamp=0,lastPaint=-Infinity,raf=0,inside=true,closed=false;
    let audio:AudioContext|undefined,lastLap=Math.floor((elapsed.current+35)/NIGHT_LAP);
    const assets:NightSprites={};
    const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;stamp=0;};
    const held=()=>inputRef.current.paused||inputRef.current.reducedMotion;
    const queue=()=>{if(!raf&&c&&!closed&&inside&&!document.hidden)raf=requestAnimationFrame(tick);};
    const pauseAudio=()=>{if(audio?.state==='running')void audio.suspend().catch(()=>{});};
    const paint=()=>{if(c)paintNight(c,f,assets,elapsed.current,inputRef.current.stars,held(),inputRef.current.lowGraphics,inputRef.current.shops);};
    function beep(){
      if(!inputRef.current.sound||!audio||audio.state!=='running')return;
      const bus=audio.createGain(),now=audio.currentTime;
      bus.gain.setValueAtTime(.0001,now);bus.gain.exponentialRampToValueAtTime(.020,now+.071);bus.gain.exponentialRampToValueAtTime(.0001,now+.56);
      bus.connect(audio.destination);
      for(const [i,hz] of [392,494].entries()){
        const o=audio.createOscillator();o.type='triangle';o.frequency.setValueAtTime(hz,now);o.frequency.exponentialRampToValueAtTime(hz*.977,now+.41);
        o.connect(bus);o.start(now+.023*i);o.stop(now+.58);o.onended=()=>{o.disconnect();if(i===1)bus.disconnect();};
      }
    }
    function tick(time:number){
      raf=0;if(!inside||document.hidden||closed)return;
      const quiet=held(),dt=stamp?Math.min(.11,(time-stamp)/1000):0;
      stamp=time;
      if(!quiet)elapsed.current+=dt;
      if(quiet||time-lastPaint>(inputRef.current.lowGraphics?52:32)){
        paint();lastPaint=time;
        if(++drawn%8===0)view!.dataset.cityFrames=String(drawn);
      }
      const lap=Math.floor((elapsed.current+35)/NIGHT_LAP);
      if(!quiet&&lap!==lastLap){lastLap=lap;beep();}
      if(!quiet)queue();
    }
    const size=()=>{
      const w=view.clientWidth,h=view.clientHeight;
      if(!w||!h||closed)return;
      if(w!==cachedW||h!==cachedH){
        cachedW=w;cachedH=h;f=nightFrame(w,h);setFrame(f);
      }
      if(!c)return;
      const low=inputRef.current.lowGraphics;
      const ratio=Math.min(devicePixelRatio||1,low?1.12:1.55,Math.sqrt((low?500_000:1_300_000)/(w*h)));
      const bw=Math.max(1,Math.round(w*ratio)),bh=Math.max(1,Math.round(h*ratio));
      if(surface.width!==bw||surface.height!==bh){
        surface.width=bw;surface.height=bh;c.setTransform(bw/w,0,0,bh/h,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      }else c.setTransform(bw/w,0,0,bh/h,0,0);
      paint();queue();
    };
    const resync=()=>{stop();if(held()||!inputRef.current.sound)pauseAudio();size();};
    const onRed=()=>setPrefersReduced(preference.matches);
    const visibility=()=>{if(document.hidden){stop();pauseAudio();}else queue();};
    const gesture=()=>{
      if(!inputRef.current.sound||held()||document.hidden)return;
      try{audio??=new AudioContext();if(audio.state==='suspended')void audio.resume().catch(()=>{});}catch{/* Audio is optional. */}
    };
    const obs=new ResizeObserver(size);obs.observe(view);
    const vis=new IntersectionObserver(x=>{inside=!!x[0]?.isIntersecting;if(inside)queue();else{stop();pauseAudio();}});
    vis.observe(view);document.addEventListener('visibilitychange',visibility);preference.addEventListener('change',onRed);
    view.addEventListener('pointerdown',gesture,{passive:true});view.addEventListener('keydown',gesture);
    if(c){
      for(const key of ['train','festival','santa','reindeer','sleigh','elf','courier'] as const){
        const art=new Image();assets[key]=art;
        art.onload=()=>{if(!closed){if(key==='train')view.dataset.trainArt='blender';if(key==='festival')setFestivalReady(true);paint();queue();}};
        art.src=key==='train'?nightAsset('train-night.webp'):key==='festival'?nightAsset('festival-atlas.webp'):artAsset(key);
      }
    }
    refresh.current=resync;size();
    return ()=>{
      closed=true;stop();obs.disconnect();vis.disconnect();document.removeEventListener('visibilitychange',visibility);
      preference.removeEventListener('change',onRed);view.removeEventListener('pointerdown',gesture);view.removeEventListener('keydown',gesture);
      for(const asset of Object.values(assets))asset.onload=null;
      if(audio)void audio.close().catch(()=>{});
      refresh.current=()=>{};
    };
  },[]);
  useEffect(()=>refresh.current(),[paused,lowGraphics,reducedMotion,prefersReduced,stars,sound,shops]);

  function travel(id:Destination){
    const t=performance.now();if(t-lastTravel.current<325)return;
    lastTravel.current=t;onTravel(id);
  }
  const fair=festivalLayout(frame);
  const compact=frame.h<305;
  return <section ref={town} className="winter-town winter-night" aria-label="Новогодний город"
    data-city-renderer="blender-plate" data-city-plaza="baked" data-city-landscape="night-village"
    data-city-stage={stage} data-city-roads="4" data-city-stars={earned} data-train-carriages="3"
    data-city-motion={held?'reduced':'animated'} data-quality={lowGraphics?'low':'full'} data-city-ready={loaded===frame.plate.file?'yes':'no'}>
    <img key={frame.plate.file} className="night-plate" alt="" aria-hidden="true" draggable={false} src={nightAsset(frame.plate.file)}
      onLoad={()=>setLoaded(frame.plate.file)} onError={onError}
      style={{width:frame.plate.width*frame.s,height:frame.plate.height*frame.s,left:frame.left,top:frame.top}}/>
    <canvas ref={canvas} className="town-actors" aria-hidden="true" data-object="train village santa-flyby"/>
    <nav className="town-destinations" aria-label="Места зимнего города">
      {destinationOrder.map((id,i)=>{
        const d=townLots[id],[label,cap]=names[id];
        const [u,v]=nightProject(frame,d[0],d[1],d[2]);
        // Keep the four destinations seated left/right at very short viewports,
        // never underneath the progress panel or on top of each other.
        const onUpperRow=i<2;
        const upperTrack=nightProject(frame,townLots.santa[0],townLots.santa[1],0)[1];
        const maxUpper=Math.max(16,frame.h-150);
        const minUpper=festivalReady&&!fair.wide ? Math.min(72,maxUpper) : 8;
        const compactUpper=Math.max(minUpper,Math.min(upperTrack,maxUpper));
        const y=compact
          ? onUpperRow?compactUpper:Math.max(compactUpper+39,Math.min(v,frame.h-107))
          : Math.min(Math.max(8,v),Math.max(18,frame.h-134));
        const x=compact?(i%2===0?Math.min(frame.w*.29,u):Math.max(frame.w*.71,u)):u;
        return <button key={id} type="button" className="town-pin" onClick={()=>travel(id)} aria-label={label}
          data-destination={id} style={{'--town-x':x+'px','--town-y':y+'px'} as CSSProperties}>
          <span className="town-pin-dot" aria-hidden="true">{i+1}</span>
          <span className="town-place"><strong>{label}</strong><small>{cap}</small></span>
          <svg className="town-pin-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
        </button>;
      })}
    </nav>
    {festivalReady && <div className="town-market" role="group" aria-label="Рождественская ярмарка">
      {stalls.map(id => {
        const name = id === 'cocoa' ? 'Какао' : 'Подарки';
        const target = marketTarget(fair[id], fair.booth);
        return <button key={id} type="button" className="market-stall" data-stall={id}
          aria-label={'Ларёк «'+name+'»'} aria-pressed={shops[id]} style={target}
          onClick={()=>{
            setShops(previous=>({...previous,[id]:!previous[id]}));
            setNotice(shops[id] ? 'Ларёк «'+name+'» закрыт' : id==='cocoa' ? 'Эльфы угощают ребят горячим какао' : 'Под ёлкой появились подарки');
          }}/>;
      })}
      <span className="visually-hidden" role="status">{notice}</span>
    </div>}
    <div className="town-progress-panel">
      <div className="town-status-content">
        <span className="town-progress-name">{periods[stage]}</span>
        <small className="town-next-star">{next===undefined?'Площадь украшена':'До нового этапа: '+(next-earned)+'\u00a0★'}</small>
      </div>
      <strong className="town-progress-count" aria-label={earned+' из 120 звёзд'}>
        <svg className="town-star-badge" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.43 7.15.93-5.22 4.93 1.38 7.05-6.3-3.52-6.32 3.52 1.38-7.05-5.23-4.93L9 8.23z"/></svg>
        <span>{earned}<small> / 120</small></span>
      </strong>
      {!reducedMotion&&!prefersReduced&&<GameButton iconOnly className="town-pause"
        aria-label={paused?'Возобновить анимацию города':'Приостановить анимацию города'} onClick={()=>setPaused(v=>!v)} aria-pressed={paused}
        icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paused?'M7 4v16l13-8Z':'M6 4h4v16H6zM14 4h4v16h-4z'}/></svg>}/>}
      <ProgressBar className="town-progress-bar" value={earned} max={120} isLabelHidden label="Украшение главной ёлки"/>
    </div>
  </section>;
}
