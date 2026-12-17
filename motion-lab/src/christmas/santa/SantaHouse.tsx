import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { gameURL } from '../../games/winterRoutes';
import { GameButton } from '../kit';
import { beginSantaDelivery, openSantaDelivery, readSantaDelivery, santaAsset, santaDeliveryStorageKey, type SantaDelivery } from './greetings';
import { releaseSantaRoomAudio, santaRoomMuted, storeSantaRoomMute, takeSantaRoomAudio } from './roomAudio';
import timing from './welcome-timing.json';
import './santa-house.css';

const LINE = 'Здравствуй, дорогой друг! Ты был отличным дизайнером в этом году, поэтому вот тебе открытка. С Новым годом!';
const ROOM = gameURL('santa');
const POSTER = santaAsset('room-cycles.webp');
const WELCOME = santaAsset('welcome-user.mp4');
const LOOP = santaAsset('milk-cookie-loop.mp4');
const ENVELOPE_NOTE = 'Не забудь поделиться своей открыткой с коллегами, чтобы посмотреть всех козлят';
const visitKey = (profile:string) => 'santa-welcome-complete-v2:'+encodeURIComponent(profile);
function welcomeComplete(profile:string) {
  try {return sessionStorage.getItem(visitKey(profile)) === '1';} catch {return false;}
}
function markWelcome(profile:string, complete:boolean) {
  try {if(complete)sessionStorage.setItem(visitKey(profile),'1');else sessionStorage.removeItem(visitKey(profile));} catch {/* Private mode. */}
}

type RoomIcon = 'play' | 'pause' | 'voice' | 'muted' | 'letter';
const ICON: Record<RoomIcon,string> = {
  play:'M8 5.5v13l10-6.5z',
  pause:'M9 5v14m6-14v14',
  voice:'M4 10h4l4-4v12l-4-4H4zm11-1a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
  muted:'M4 10h4l4-4v12l-4-4H4zm12 0 4 4m0-4-4 4',
  letter:'m4 10 8-5 8 5v8H4zm0 0 8 5 8-5',
};
function Icon({kind}: {kind:RoomIcon}) {
  return <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" focusable="false"
    fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[kind]}/></svg>;
}

interface SantaHouseProps {
  profile: string; motion: boolean; sound: boolean; paused: boolean;
  gesture: RefObject<((event: Event) => void) | null>;
  onReady?: () => void;
}

export default function SantaHouse({profile,motion,sound,paused,gesture,onReady}: SantaHouseProps) {
  const [delivery, setDelivery] = useState<SantaDelivery>();
  const [opening, setOpening] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const focusCard = useRef(false);
  const cardHeading = useRef<HTMLHeadingElement>(null);
  const greeting = delivery?.greeting;
  const [shortcuts, setShortcuts] = useState<HTMLElement|null>(null);
  const [postcard, setPostcard] = useState(true);
  const [stopped, setStopped] = useState(false);
  const [phase,setPhase] = useState<'waiting'|'intro'|'loop'>(()=>welcomeComplete(profile)?'loop':'waiting');
  const [introFailed,setIntroFailed] = useState(false);
  const [loopFailed,setLoopFailed] = useState(false);
  const [visibleFilm,setVisibleFilm] = useState<'intro'|'loop'>();
  const [audioState,setAudioState] = useState({ready:false,ambience:false,speaking:false,voice:'pending' as 'pending'|'ready'|'missing'});
  const [caption,setCaption] = useState('');
  const [muted,setMuted] = useState(()=>santaRoomMuted(profile));
  const [silent,setSilent] = useState(false);
  const [showSilent,setShowSilent] = useState(false);
  const [hidden,setHidden] = useState(()=>document.hidden);
  const engine=useRef<ReturnType<typeof takeSantaRoomAudio>|null>(null);
  const intro=useRef<HTMLVideoElement>(null);
  const loop=useRef<HTMLVideoElement>(null);
  const poster=useRef<HTMLImageElement>(null);
  const timeline=useRef({elapsed:0,voiceStarted:false,playedThrough:false,voiced:false});
  const running=!paused&&!stopped&&!hidden;
  const moving=motion&&running;
  const soundEnabled=sound&&!muted;
  const posterClock=!motion||introFailed;
  useLayoutEffect(()=>{if(poster.current?.complete)onReady?.();},[onReady]);

  useLayoutEffect(()=>{
    setShortcuts(document.getElementById('santa-room-shortcuts'));
    setDelivery(beginSantaDelivery(profile));
    setOpening(false);
    const key=santaDeliveryStorageKey(profile);
    const syncDelivery=(event: StorageEvent)=>{
      if(event.key!==key)return;
      const saved=readSantaDelivery(profile);
      if(saved?.opened)setDelivery(saved);
    };
    window.addEventListener('storage',syncDelivery);
    const room=takeSantaRoomAudio(profile);
    engine.current=room; room.subscribe(setAudioState);
    const visibility=()=>setHidden(document.hidden);
    document.addEventListener('visibilitychange',visibility);
    return ()=>{
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('storage',syncDelivery);
      releaseSantaRoomAudio(room);
      if(engine.current===room)engine.current=null;
      if(window.location.hash.replace(/\/+$/, '')!==ROOM)markWelcome(profile,false);
    };
  },[profile]);

  useLayoutEffect(()=>{
    const room=engine.current;
    room?.setActive(running&&soundEnabled);
    if(running&&soundEnabled&&navigator.userActivation?.hasBeenActive&&!room?.isOpen()) room?.unlock();
  },[profile,running,soundEnabled]);

  useEffect(()=>{
    if(phase!=='waiting'||!running)return;
    const maySpeak=soundEnabled&&!silent;
    if(maySpeak&&(!audioState.ready||audioState.voice==='pending'))return;
    timeline.current.voiced=maySpeak&&audioState.voice==='ready';
    setPhase('intro');
  },[phase,running,soundEnabled,silent,audioState.ready,audioState.voice]);

  // If a gesture cannot unlock audio, leave a silent route to the gift.
  useEffect(()=>{
    if(phase!=='waiting'||!running||showSilent)return;
    const timeout=window.setTimeout(()=>setShowSilent(true),3500);
    return ()=>window.clearTimeout(timeout);
  },[phase,running,showSilent]);

  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const onChange=()=>setPrefersReduced(preference.matches);
    preference.addEventListener('change',onChange);
    return ()=>preference.removeEventListener('change',onChange);
  },[]);

  const greetingDone=phase==='loop'&&(!audioState.speaking||!soundEnabled||silent);
  const giftState=delivery?.opened ? (opening?'opening':'received') : greetingDone?'sealed':'waiting';
  useEffect(()=>{
    if(!opening)return;
    if(prefersReduced||!motion||!running){setOpening(false);return;}
    // Backstop for animation cancellation (e.g. background tab or layout change).
    const timer=window.setTimeout(()=>setOpening(false),900);
    return ()=>window.clearTimeout(timer);
  },[opening,prefersReduced,motion,running]);
  useEffect(()=>{
    if(giftState!=='received'||!focusCard.current)return;
    const frame=window.requestAnimationFrame(()=>{
      focusCard.current=false;
      cardHeading.current?.focus({preventScroll:true});
    });
    return ()=>window.cancelAnimationFrame(frame);
  },[giftState]);
  const openEnvelope=(keyboard: boolean)=>{
    if(giftState!=='sealed'||paused)return;
    focusCard.current=keyboard;
    const next=openSantaDelivery(profile);
    setPostcard(true);
    setOpening(next.first&&motion&&running&&!prefersReduced);
    setDelivery(next.delivery);
  };

  const finishIntro=useCallback(()=>{
    if(timeline.current.playedThrough)return;
    timeline.current.playedThrough=true;
    markWelcome(profile,true);
    setCaption('');setPhase('loop');
  },[profile]);

  const playFilm=useCallback((player:HTMLVideoElement|null,fail:()=>void,stillActive:()=>boolean=()=>true)=>{
    if(!player)return;
    void player.play().catch((error:unknown)=>{
      if(stillActive()&&!(error instanceof DOMException&&['AbortError','NotAllowedError'].includes(error.name)))fail();
    });
  },[]);
  useEffect(()=>{
    const player=phase==='intro'&&!posterClock?intro.current:phase==='loop'?loop.current:null;
    if(!player||!moving)return;
    let active=true;
    playFilm(player,phase==='intro'?()=>setIntroFailed(true):()=>setLoopFailed(true),()=>active);
    return ()=>{active=false;player.pause();};
  },[moving,phase,posterClock,loopFailed,playFilm]);

  useLayoutEffect(()=>{
    if(phase!=='intro')return;
    if(!soundEnabled){timeline.current.voiced=false;timeline.current.voiceStarted=false;engine.current?.stopVoice();}
    else if(!running){timeline.current.voiceStarted=false;engine.current?.stopVoice();}
  },[phase,running,soundEnabled]);

  const readIntro=useCallback(()=>{
    const player=intro.current;
    return posterClock||!player?timeline.current.elapsed:player.currentTime;
  },[posterClock]);
  const tickIntro=useCallback((time:number)=>{
    if(phase!=='intro'||!running)return;
    const state=timeline.current;
    state.elapsed=time;
    const cue=timing.cues.find(({from,to})=>time>=from&&time<to);
    setCaption(cue?.text??'');
    if(state.voiced&&!state.voiceStarted&&soundEnabled&&time<timing.voiceSeconds-.09){
      engine.current?.playVoice(()=>{
        const now=readIntro();
        return now<timing.voiceSeconds-.09?now:null;
      },()=>{state.voiceStarted=true;});
    }
    if(time>=timing.introSeconds-.035)finishIntro();
  },[phase,running,soundEnabled,readIntro,finishIntro]);
  useEffect(()=>{
    if(phase!=='intro'||!running){setCaption('');return;}
    let last=performance.now(),lastMovement=last,lastTime=readIntro();
    const timer=window.setInterval(()=>{
      const now=performance.now(),dt=Math.min(.25,(now-last)/1000);
      last=now;
      if(posterClock){tickIntro(timeline.current.elapsed+dt);return;}
      const player=intro.current;
      if(!player)return;
      const t=player.currentTime;
      if(Math.abs(t-lastTime)>.008){lastTime=t;lastMovement=now;}
      if(player.ended || (t>timing.introSeconds-.18&&now-lastMovement>650)){finishIntro();return;}
      // Distinguish buffering/media stalls from a normal short final hold.
      if(now-lastMovement>3500){setIntroFailed(true);return;}
      if(!player.paused)tickIntro(t);
    },50);
    return ()=>window.clearInterval(timer);
  },[phase,running,posterClock,readIntro,tickIntro,finishIntro]);

  const retryFilm=useCallback(()=>{
    if(!moving)return;
    if(phase==='intro'&&!posterClock)playFilm(intro.current,()=>setIntroFailed(true));
    if(phase==='loop'&&!loopFailed)playFilm(loop.current,()=>setLoopFailed(true));
  },[moving,phase,posterClock,loopFailed,playFilm]);
  useLayoutEffect(()=>{
    const onGesture=(event:Event)=>{
      const target=event.target;
      if(!(target instanceof Element)||target.closest('a,.santa-room-sound')||
        (event instanceof KeyboardEvent&&!['Enter',' '].includes(event.key)))return;
      if(soundEnabled)engine.current?.unlock();
      retryFilm();
    };
    gesture.current=onGesture;
    return ()=>{if(gesture.current===onGesture)gesture.current=null;};
  },[gesture,soundEnabled,retryFilm]);

  const toggleVoice=()=>{
    if(!sound)return;
    if(audioState.ready&&!muted){
      storeSantaRoomMute(profile,true);engine.current?.setActive(false);setMuted(true);return;
    }
    storeSantaRoomMute(profile,false);setMuted(false);engine.current?.unlock();retryFilm();
  };
  const toggleMotion=()=>{
    if(phase==='waiting'){
      if(soundEnabled)engine.current?.unlock();
      setShowSilent(true);
      return;
    }
    if(stopped){
      if(soundEnabled)engine.current?.unlock();
      const player=phase==='intro'&&!posterClock?intro.current:phase==='loop'?loop.current:null;
      playFilm(player,phase==='intro'?()=>setIntroFailed(true):()=>setLoopFailed(true));
    }else{
      engine.current?.setActive(false);intro.current?.pause();loop.current?.pause();
    }
    setStopped(value=>!value);
  };
  const voiceLabel=!sound?'Звук выключен'
    : muted||!audioState.ready?(phase==='waiting'&&!motion?'Послушать Санту':'Включить звук'):'Выключить звук';
  const motionLabel=phase==='waiting'?'Начать приветствие':stopped?'Продолжить':'Пауза';
  const postcardLabel = postcard ? 'Скрыть открытку' : 'Показать открытку';
  const controls = <div className="santa-room-controls" role="group" aria-label="Управление сценой">
    {(motion||phase==='waiting') && <GameButton iconOnly icon={<Icon kind={stopped||phase==='waiting'?'play':'pause'}/>} aria-label={motionLabel} title={motionLabel} onClick={toggleMotion} disabled={paused}/>}
    <GameButton className="santa-room-sound" iconOnly icon={<Icon kind={soundEnabled && audioState.ready ? 'voice':'muted'}/>} aria-label={voiceLabel} aria-pressed={soundEnabled&&audioState.ready} onClick={toggleVoice} disabled={!sound || paused}
      title={!sound ? 'Игровые звуки отключены в настройках' : voiceLabel}/>
    {phase==='waiting'&&showSilent&&<GameButton className="santa-room-silent" onClick={()=>setSilent(true)} disabled={paused}>Без звука</GameButton>}
    {giftState==='received'&&<GameButton iconOnly icon={<Icon kind="letter"/>} aria-label={postcardLabel} aria-expanded={!!delivery?.opened&&postcard} aria-controls="santa-room-card"
      title={postcardLabel} onClick={()=>setPostcard(value=>!value)} disabled={paused}/>}
  </div>;

  return <section className="santa-house" aria-label="Гостиная Санты" data-room-motion={moving && !paused}
    data-room-phase={phase} data-room-ambience={audioState.ambience} data-room-speaking={audioState.speaking}>
    {shortcuts ? createPortal(controls,shortcuts) : controls}
    <div className="santa-room-haze" style={{backgroundImage:`url("${POSTER}")`}} aria-hidden="true"/>
    <div className="santa-room-layout">
      <figure className="santa-room-film" aria-labelledby="santa-room-scene-title">
        <div className="santa-room-screen" data-renderer="blender-cycles">
          <div className="santa-room-plate">
            <img ref={poster} className="santa-room-poster" src={POSTER} alt="Санта с кружкой и печеньем у камина. Рядом украшенная ёлка и чёрно-белый кот." fetchPriority="high"
              onLoad={onReady} onError={onReady}/>
            {motion&&!introFailed&&(phase!=='loop'||(visibleFilm==='intro'&&!loopFailed))&&
              <video className="santa-room-video" ref={intro} src={WELCOME} muted playsInline
                preload={phase==='waiting'?'metadata':'auto'} aria-hidden="true" data-santa-film="intro" data-visible={visibleFilm==='intro'}
                onPlaying={()=>{onReady?.();setVisibleFilm('intro');tickIntro(intro.current?.currentTime??0);}} onEnded={finishIntro} onError={()=>setIntroFailed(true)}/>}
            {motion&&!loopFailed&&<video className="santa-room-video" ref={loop} src={LOOP} muted loop playsInline
              preload={phase==='waiting'?'metadata':'auto'} aria-hidden="true" data-santa-film="loop" data-visible={visibleFilm==='loop'}
              onPlaying={()=>{onReady?.();setVisibleFilm('loop');}} onError={()=>setLoopFailed(true)}/>}
            {motion&&((phase==='intro'&&introFailed)||(phase==='loop'&&loopFailed))&&<div className="santa-room-ambience" aria-hidden="true">
              <div className="santa-room-cat"><img src={POSTER} alt="" draggable={false}/></div>
              <i className="santa-room-firelight"/><i className="santa-room-twinkle"/>
            </div>}
          </div>
          {caption&&running&&<p className="santa-room-caption" aria-hidden="true">{caption}</p>}
        </div>
        <figcaption className="x-sr" id="santa-room-scene-title">У камина. Реплика Санты: {LINE}</figcaption>
      </figure>
      {greeting && <div className="santa-postcard-slot" data-santa-delivery={giftState} hidden={giftState==='received'&&!postcard}>
        <article className="santa-room-card" id="santa-room-card" data-greeting={greeting.id}
          aria-hidden={giftState!=='received'||!postcard} inert={giftState!=='received'} aria-labelledby="santa-greeting-title"
          onAnimationEnd={event=>{if(event.target===event.currentTarget&&event.animationName==='santa-card-out-of-envelope')setOpening(false);}}>
          <div className="santa-card-art">
            <img src={greeting.image} alt={greeting.art} width="640" height="640" decoding="async" />
          </div>
          <div className="santa-card-letter">
            <p className="santa-card-kicker">Открытка из Зимнего города · 2027</p>
            <h2 ref={cardHeading} tabIndex={-1} id="santa-greeting-title">{greeting.title}</h2>
            <p className="santa-card-greeting">{greeting.greeting}</p>
            <p className="santa-card-signature">С теплом, Санта</p>
          </div>
        </article>
        {(giftState==='sealed'||giftState==='opening')&&<div className="santa-envelope-reveal" aria-hidden={opening}>
          <button type="button" className="santa-envelope" onClick={event=>openEnvelope(event.detail===0)} aria-label="Открыть конверт"
            aria-describedby="santa-envelope-note" disabled={paused||opening}>
            <span className="santa-envelope-pocket" aria-hidden="true"/>
            <span className="santa-envelope-flap" aria-hidden="true"/>
            <span className="santa-envelope-seal" aria-hidden="true"><Icon kind="letter"/></span>
            <span id="santa-envelope-note" className="santa-envelope-note">{ENVELOPE_NOTE}</span>
            <span className="santa-envelope-action">Открыть конверт</span>
          </button>
        </div>}
      </div>}
    </div>
  </section>;
}
