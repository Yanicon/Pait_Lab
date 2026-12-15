import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { gameURL } from '../../games/winterRoutes';
import { GameButton } from '../kit';
import { beginSantaVisit, endSantaVisit, santaAsset, type SantaGreeting } from './greetings';
import { releaseSantaRoomAudio, santaRoomMuted, storeSantaRoomMute, takeSantaRoomAudio } from './roomAudio';
import './santa-house.css';

const LINE = 'Хо-хо-хо! С Новым годом, дизайнеры!';
const CUE_FROM = 5.72;
const CUE_UNTIL = 10.22;
const SCENE_SECONDS = 11;
const GREETING_CYCLES = 5;
const ROOM = gameURL('santa');
const POSTER = santaAsset('room-cycles.webp');
const SCENE = santaAsset('room-motion-hd.mp4');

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
}

export default function SantaHouse({profile,motion,sound,paused,gesture}: SantaHouseProps) {
  const [greeting, setGreeting] = useState<SantaGreeting>();
  const [shortcuts, setShortcuts] = useState<HTMLElement|null>(null);
  const [postcard, setPostcard] = useState(true);
  const [stopped, setStopped] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoBlocked, setVideoBlocked] = useState(false);
  const [videoVisible,setVideoVisible] = useState(false);
  const [audioState, setAudioState] = useState({ready:false,ambience:false,speaking:false});
  const [captions, setCaptions] = useState(false);
  const [muted, setMuted] = useState(() => santaRoomMuted(profile));
  const engine = useRef<ReturnType<typeof takeSantaRoomAudio> | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const clock = useRef({elapsed:0, spoken:-1, next:0, videoTime:0, videoCycle:0, resume:-1, reducedSpoken:false});
  const moving = motion && !stopped;
  const soundEnabled = sound && !muted;

  useLayoutEffect(() => {
    setShortcuts(document.getElementById('santa-room-shortcuts'));
    setGreeting(beginSantaVisit(profile));
    const room=takeSantaRoomAudio(profile);
    engine.current=room;
    room.subscribe(setAudioState);
    return () => {
      releaseSantaRoomAudio(room);
      if(engine.current===room)engine.current=null;
      // A hard reload retains the current card; navigating out draws anew when returning.
      if(window.location.hash.replace(/\/+$/, '') !== ROOM)endSantaVisit(profile);
    };
  },[profile]);

  useLayoutEffect(()=>{
    const room=engine.current;
    if(!room)return;
    const active=soundEnabled&&!paused&&!stopped;
    const timeline=clock.current;
    if(!active && paused && soundEnabled && motion && room.isVoiceBusy()) timeline.resume=timeline.spoken;
    room.setActive(active);
    // Sticky activation can also come from entering an existing profile or another route.
    // The real pointer/key handlers below cover engines requiring a transient gesture.
    if(active && navigator.userActivation?.hasBeenActive && !room.isOpen()) room.unlock();
  },[profile,soundEnabled,paused,stopped,motion,videoFailed]);

  useEffect(() => {
    const player=video.current;
    if (!player) return;
    let active=true;
    if (!moving || paused) player.pause();
    else void player.play().catch((error: unknown) => {
      if (!active) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') setVideoBlocked(true);
      else if (!(error instanceof DOMException && error.name === 'AbortError')) setVideoFailed(true);
    });
    return () => {active=false; player.pause();};
  }, [moving, paused, videoFailed]);

  const cueAt = useCallback((cycle:number,time:number,readTime:()=>number) => {
    const timer=clock.current;
    const within=time>=CUE_FROM && time<CUE_UNTIL;
    const scheduled=timer.spoken===cycle || cycle>=timer.next;
    setCaptions(within&&scheduled);
    if(!within || time>CUE_UNTIL-.75 || !soundEnabled || paused || stopped) return;
    if(timer.resume!==cycle && (timer.spoken===cycle || cycle<timer.next)) return;
    // Do not debit a greeting until PCM starts, or browser autoplay would
    // cause a missed cue to stay silent for five more loops.
    engine.current?.playVoice(()=>{
      const now=readTime();
      return now>=CUE_FROM&&now<CUE_UNTIL-.55 ? now-CUE_FROM : null;
    },()=>{
      timer.spoken=cycle;timer.next=cycle+GREETING_CYCLES;timer.resume=-1;
    });
  },[soundEnabled,paused,stopped]);

  const onVideoTime = () => {
    const player=video.current;
    if (!player || player.paused || paused || !moving) return;
    const time=player.currentTime, timer=clock.current;
    if (time+.5 < timer.videoTime) timer.videoCycle++;
    timer.videoTime=time;
    cueAt(timer.videoCycle,time,()=>player.currentTime);
  };

  useEffect(() => {
    if (!moving || paused) {setCaptions(false); return;}
    if (!videoFailed) return;
    let previous = performance.now();
    const tick = () => {
      const now = performance.now();
      if (document.visibilityState==='visible') clock.current.elapsed += Math.min(0.25, (now-previous)/1000);
      previous = now;
      const elapsed=clock.current.elapsed;
      cueAt(Math.floor(elapsed/SCENE_SECONDS),elapsed%SCENE_SECONDS,()=>clock.current.elapsed%SCENE_SECONDS);
    };
    const timer=window.setInterval(tick,120);
    return () => window.clearInterval(timer);
  }, [moving,paused,videoFailed,cueAt]);

  useEffect(()=>{
    // Reduced motion still has audio. There is no moving mouth to synchronize.
    if(!motion && audioState.ready && soundEnabled && !paused && !clock.current.reducedSpoken)
      engine.current?.playVoice(()=>0,()=>{clock.current.reducedSpoken=true;});
  },[motion,audioState.ready,soundEnabled,paused]);

  const retryBlockedVideo=useCallback(()=>{
    if(!videoBlocked || stopped || paused) return;
    void video.current?.play().catch((error: unknown)=>{
      if(!(error instanceof DOMException && error.name==='AbortError')) setVideoFailed(true);
    });
  },[videoBlocked,stopped,paused]);

  useLayoutEffect(() => {
    const onGesture = (event: Event) => {
      const target=event.target;
      if (!(target instanceof Element) || target.closest('a,.santa-room-sound') ||
        (event instanceof KeyboardEvent && !['Enter',' '].includes(event.key)) || !soundEnabled) return;
      engine.current?.unlock();
      retryBlockedVideo();
      // The muted render keeps its natural chronology; touching the room or
      // postcard never fast-forwards through the mug and biscuit animation.
    };
    gesture.current=onGesture;
    return () => {if(gesture.current===onGesture) gesture.current=null;};
  },[gesture,soundEnabled,retryBlockedVideo]);

  const toggleVoice = () => {
    if (!sound) return;
    if (audioState.ready && !muted) {
      storeSantaRoomMute(profile,true);
      engine.current?.setActive(false);
      setMuted(true);
      return;
    }
    storeSantaRoomMute(profile,false);
    setMuted(false);
    clock.current.reducedSpoken=false;
    engine.current?.unlock();
    retryBlockedVideo();
  };

  const toggleMotion = () => {
    if (moving) {
      if(engine.current?.isVoiceBusy()) clock.current.resume=clock.current.spoken;
      engine.current?.setActive(false);
    } else {
      if(soundEnabled) engine.current?.unlock();
      if(video.current) void video.current.play().catch(()=>{});
    }
    setStopped(value => !value);
  };

  const voiceLabel = !sound ? 'Звук выключен'
    : muted ? 'Включить звук'
    : !audioState.ready ? (!motion ? 'Послушать Санту' : 'Включить звук')
    : audioState.speaking && !motion ? 'Остановить звук' : 'Выключить звук';
  const motionLabel = stopped ? 'Продолжить' : 'Пауза';
  const postcardLabel = postcard ? 'Скрыть открытку' : 'Показать открытку';
  const controls = <div className="santa-room-controls" role="group" aria-label="Управление сценой">
    {motion && <GameButton iconOnly icon={<Icon kind={stopped?'play':'pause'}/>} aria-label={motionLabel} title={motionLabel} onClick={toggleMotion} disabled={paused}/>}
    <GameButton className="santa-room-sound" iconOnly icon={<Icon kind={soundEnabled && audioState.ready ? 'voice':'muted'}/>} aria-label={voiceLabel} aria-pressed={soundEnabled&&audioState.ready} onClick={toggleVoice} disabled={!sound || paused}
      title={!sound ? 'Игровые звуки отключены в настройках' : voiceLabel}/>
    <GameButton iconOnly icon={<Icon kind="letter"/>} aria-label={postcardLabel} aria-expanded={postcard} aria-controls="santa-room-card"
      title={postcardLabel} onClick={()=>setPostcard(value=>!value)} disabled={paused}/>
  </div>;

  return <section className="santa-house" aria-label="Гостиная Санты" data-room-motion={moving && !paused}
    data-room-ambience={audioState.ambience} data-room-speaking={audioState.speaking}>
    {shortcuts ? createPortal(controls,shortcuts) : controls}
    <div className="santa-room-haze" style={{backgroundImage:`url("${POSTER}")`}} aria-hidden="true"/>
    <div className="santa-room-layout">
      <figure className="santa-room-film" aria-labelledby="santa-room-scene-title">
        <div className="santa-room-screen" data-renderer="blender-cycles">
          <div className="santa-room-plate">
            <img className="santa-room-poster" src={POSTER} alt="Санта с кружкой и печеньем у камина. Рядом украшенная ёлка и чёрно-белый кот." fetchPriority="high"/>
            {motion && !videoFailed && <video className="santa-room-video" ref={video} src={SCENE} muted loop playsInline
              preload="metadata" aria-hidden="true" data-visible={videoVisible}
              onPlaying={()=>{setVideoVisible(true);setVideoBlocked(false);}} onTimeUpdate={onVideoTime}
              onError={()=>{setVideoFailed(true);setCaptions(false);}}/>}
            {motion && videoFailed && <div className="santa-room-ambience" aria-hidden="true">
              <div className="santa-room-cat"><img src={POSTER} alt="" draggable={false}/></div>
              <i className="santa-room-firelight"/><i className="santa-room-twinkle"/>
            </div>}
          </div>
          {(audioState.speaking || (moving && !paused && captions)) && <p className="santa-room-caption" aria-hidden="true">{LINE}</p>}
        </div>
        <figcaption className="x-sr" id="santa-room-scene-title">У камина. Реплика Санты: {LINE}</figcaption>
      </figure>
      {greeting && <article className="santa-room-card" id="santa-room-card" hidden={!postcard} data-greeting={greeting.id} aria-labelledby="santa-greeting-title">
        <div className="santa-card-art">
          <img src={greeting.image} alt={greeting.art} width="640" height="640" decoding="async" />
        </div>
        <div className="santa-card-letter">
          <p className="santa-card-kicker">Открытка из Зимнего города · 2027</p>
          <h2 id="santa-greeting-title">{greeting.title}</h2>
          <p className="santa-card-greeting">{greeting.greeting}</p>
          <p className="santa-card-signature">С теплом, Санта</p>
        </div>
      </article>}
    </div>
  </section>;
}
