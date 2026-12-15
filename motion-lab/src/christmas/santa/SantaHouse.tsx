import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { storage } from '../../storage';
import { gameURL } from '../../games/winterRoutes';
import { GameButton } from '../kit';
import { beginSantaVisit, endSantaVisit, santaAsset, type SantaGreeting } from './greetings';
import './santa-house.css';

const LINE = 'Хо-хо-хо! С Новым годом, дизайнеры!';
const CUE_FROM = 5.72;
const CUE_UNTIL = 10.22;
const SPEECH_PERIOD = 55;
const ROOM = gameURL('santa');
const POSTER = santaAsset('room-cycles.webp');
const SPEECH = santaAsset('voice.m4a');
const SCENE = santaAsset('room-motion-hd.mp4');

type VoiceAccess = 'idle' | 'allowed' | 'blocked' | 'error';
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
  const [videoVisible,setVideoVisible] = useState(false);
  const [access, setAccess] = useState<VoiceAccess>('idle');
  const [speaking, setSpeaking] = useState(false);
  const [captions, setCaptions] = useState(false);
  const soundKey = 'santa-house/mute-v1/' + encodeURIComponent(profile);
  const [muted, setMuted] = useState(() => storage.getItem(soundKey) === '1');
  const audio = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const clock = useRef({elapsed:0, spoken:-1, videoTime:0, videoCycle:0});
  const generation = useRef(0);
  const gestureGreeting = useRef(false);
  const moving = motion && !stopped;

  useLayoutEffect(() => {
    setShortcuts(document.getElementById('santa-room-shortcuts'));
    setGreeting(beginSantaVisit(profile));
    return () => {
      // A hard reload retains the current card; navigating out draws anew when returning.
      if (window.location.hash.replace(/\/+$/, '') !== ROOM) endSantaVisit(profile);
    };
  }, [profile]);

  const stopVoice = useCallback(() => {
    generation.current++;
    const player = audio.current;
    if (player) {
      player.pause();
      player.currentTime = 0;
    }
    setSpeaking(false);
  }, []);

  useEffect(() => {
    if (!sound || muted || paused) stopVoice();
  }, [sound, muted, paused, stopVoice]);
  useEffect(() => () => { generation.current++; }, []);

  const playVoice = useCallback((manual = false, offset = 0) => {
    const player = audio.current;
    if (!player || paused || !sound || (!manual && muted)) return;
    const request = ++generation.current;
    player.currentTime = offset;
    void player.play().then(() => {
      if (request !== generation.current) return;
      setAccess('allowed');
      setSpeaking(true);
    }).catch((error: unknown) => {
      if (request !== generation.current) return;
      setAccess(error instanceof DOMException && error.name === 'NotAllowedError' ? 'blocked' : 'error');
      setSpeaking(false);
    });
  }, [muted, paused, sound]);

  useEffect(() => {
    const player=video.current;
    if (!player) return;
    let active=true;
    if (!moving || paused) player.pause();
    else void player.play().catch((error: unknown) => {
      if (!active) return;
      if (error instanceof DOMException && error.name === 'NotAllowedError') setStopped(true);
      else if (!(error instanceof DOMException && error.name === 'AbortError')) setVideoFailed(true);
    });
    return () => {active=false; player.pause();};
  }, [moving, paused, videoFailed]);

  const cueAt = useCallback((cycle:number,time:number) => {
    const within = time >= CUE_FROM && time < CUE_UNTIL;
    setCaptions(within);
    if (within && clock.current.spoken !== cycle) {
      clock.current.spoken = cycle;
      if (access !== 'blocked' && access !== 'error') playVoice(false, time - CUE_FROM);
    }
  }, [access, playVoice]);

  const onVideoTime = () => {
    const player=video.current;
    if (!player || player.paused || paused || !moving) return;
    const time=player.currentTime;
    const timer=clock.current;
    if (time+.5 < timer.videoTime) timer.videoCycle++;
    timer.videoTime=time;
    if (timer.videoCycle%5===0) cueAt(timer.videoCycle/5,time);
    else setCaptions(false);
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
      cueAt(Math.floor(elapsed/SPEECH_PERIOD),elapsed%SPEECH_PERIOD);
    };
    const timer=window.setInterval(tick,150);
    return () => window.clearInterval(timer);
  }, [moving, paused, videoFailed, cueAt]);

  useLayoutEffect(() => {
    const onGesture = (event: Event) => {
      const target=event.target;
      if (!(target instanceof Element) || target.closest('a,button,input,textarea,select,dialog') ||
        (event instanceof KeyboardEvent && !['Enter',' '].includes(event.key)) ||
        !sound || muted || paused || stopped || access==='error' || speaking ||
        (audio.current && !audio.current.paused)) return;
      // If the automatic phrase has not played, speak on the first direct
      // room gesture; media policies can require play() in that very event.
      // Keep later gestures from restarting the greeting.
      if (access==='allowed' || (!motion && gestureGreeting.current)) return;
      gestureGreeting.current=true;
      let offset=0;
      const timer=clock.current;
      const player=video.current;
      if (motion && player && player.readyState>0) {
        timer.spoken=Math.floor(timer.videoCycle/5);
        const time=player.currentTime;
        if (time>=CUE_FROM && time<CUE_UNTIL-1) offset=time-CUE_FROM;
        else {timer.videoTime=CUE_FROM; player.currentTime=CUE_FROM;}
      }
      playVoice(false,offset);
    };
    gesture.current=onGesture;
    return () => {if(gesture.current===onGesture) gesture.current=null;};
  }, [access,gesture,motion,muted,paused,playVoice,sound,speaking,stopped]);

  const toggleVoice = () => {
    if (!sound) return;
    if (moving && access === 'allowed' && !muted) {
      setMuted(true);
      storage.setItem(soundKey, '1');
      stopVoice();
      return;
    }
    gestureGreeting.current=true;
    if (!moving && speaking) { stopVoice(); return; }
    setMuted(false);
    storage.setItem(soundKey, '0');
    // Real gesture unlocks sound; do not interrupt a manual phrase with an automatic one.
    if (moving) {
      const timer=clock.current;
      if (video.current && video.current.readyState>0) {
        timer.spoken=Math.floor(timer.videoCycle/5);
        timer.videoTime=CUE_FROM;
        video.current.currentTime=CUE_FROM;
      } else {
        const cycle=Math.floor(timer.elapsed/SPEECH_PERIOD);
        timer.spoken=cycle;
        timer.elapsed=cycle*SPEECH_PERIOD+CUE_FROM;
      }
    }
    playVoice(true);
  };

  const toggleMotion = () => {
    if (moving) stopVoice();
    else if (video.current) void video.current.play().catch(()=>{});
    setStopped(value => !value);
  };

  const voiceLabel = !sound ? 'Звук выключен'
    : !moving ? (speaking ? 'Остановить звук' : 'Послушать Санту')
    : access === 'allowed' && !muted ? 'Выключить звук' : 'Включить звук';
  const motionLabel = stopped ? 'Продолжить' : 'Пауза';
  const postcardLabel = postcard ? 'Скрыть открытку' : 'Показать открытку';
  const controls = <div className="santa-room-controls" role="group" aria-label="Управление сценой">
    {motion && <GameButton iconOnly icon={<Icon kind={stopped?'play':'pause'}/>} aria-label={motionLabel} title={motionLabel} onClick={toggleMotion} disabled={paused}/>}
    <GameButton iconOnly icon={<Icon kind={sound && !muted ? 'voice':'muted'}/>} aria-label={voiceLabel} onClick={toggleVoice} disabled={!sound || paused}
      title={!sound ? 'Игровые звуки отключены в настройках' : voiceLabel}/>
    <GameButton iconOnly icon={<Icon kind="letter"/>} aria-label={postcardLabel} aria-expanded={postcard} aria-controls="santa-room-card"
      title={postcardLabel} onClick={()=>setPostcard(value=>!value)} disabled={paused}/>
  </div>;

  return <section className="santa-house" aria-label="Гостиная Санты" data-room-motion={moving && !paused}>
    {shortcuts ? createPortal(controls,shortcuts) : controls}
    <div className="santa-room-haze" style={{backgroundImage:`url("${POSTER}")`}} aria-hidden="true"/>
    <div className="santa-room-layout">
      <figure className="santa-room-film" aria-labelledby="santa-room-scene-title">
        <div className="santa-room-screen" data-renderer="blender-cycles">
          <div className="santa-room-plate">
            <img className="santa-room-poster" src={POSTER} alt="Санта с кружкой и печеньем у камина. Рядом украшенная ёлка и чёрно-белый кот." fetchPriority="high"/>
            {motion && !videoFailed && <video className="santa-room-video" ref={video} src={SCENE} muted loop playsInline
              preload="metadata" aria-hidden="true" data-visible={videoVisible}
              onPlaying={()=>setVideoVisible(true)} onTimeUpdate={onVideoTime}
              onError={()=>{setVideoFailed(true);setCaptions(false);}}/>}
            {motion && videoFailed && <div className="santa-room-ambience" aria-hidden="true">
              <div className="santa-room-cat"><img src={POSTER} alt="" draggable={false}/></div>
              <i className="santa-room-firelight"/><i className="santa-room-twinkle"/>
            </div>}
          </div>
          {(speaking || (moving && !paused && captions)) && <p className="santa-room-caption" aria-hidden="true">{LINE}</p>}
        </div>
        <figcaption className="x-sr" id="santa-room-scene-title">У камина. Реплика Санты: {LINE}</figcaption>
        <audio ref={audio} src={SPEECH} preload="none" onEnded={() => setSpeaking(false)} aria-hidden="true" />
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
