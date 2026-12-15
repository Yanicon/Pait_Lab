import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { storage } from '../../storage';
import { gameURL } from '../../games/winterRoutes';
import { GameButton } from '../kit';
import { beginSantaVisit, endSantaVisit, santaAsset, type SantaGreeting } from './greetings';
import './santa-house.css';

const LINE = 'Ho - Ho - Ho, С Новым годом, Дизайнеры!';
const CUE_FROM = 5.72;
const CUE_UNTIL = 10.22;
const SPEECH_INTERVAL = 5;
const ROOM = gameURL('santa');
const POSTER = santaAsset('poster.webp');
const SPEECH = santaAsset('voice.m4a');

type VoiceAccess = 'idle' | 'allowed' | 'blocked' | 'error';
interface SantaHouseProps {
  profile: string;
  motion: boolean;
  sound: boolean;
  paused: boolean;
}

export default function SantaHouse({profile,motion,sound,paused}: SantaHouseProps) {
  const [greeting, setGreeting] = useState<SantaGreeting>();
  const [stopped, setStopped] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [access, setAccess] = useState<VoiceAccess>('idle');
  const [speaking, setSpeaking] = useState(false);
  const [captions, setCaptions] = useState(false);
  const soundKey = 'santa-house/mute-v1/' + encodeURIComponent(profile);
  const [muted, setMuted] = useState(() => storage.getItem(soundKey) === '1');
  const audio = useRef<HTMLAudioElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const clock = useRef({last: 0, cycle: 0, spoken: -1});
  const generation = useRef(0);
  const moving = motion && !stopped && !videoFailed;

  useLayoutEffect(() => {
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
  useEffect(() => {
    if (stopped || !motion) stopVoice();
  }, [stopped, motion, stopVoice]);

  useEffect(() => {
    const player = video.current;
    if (!player) return;
    let disposed = false;
    if (paused || !moving) player.pause();
    else void player.play().catch((error: unknown) => {
      // Only a playback policy needs a Play gesture; normal pausing and unmounts do not.
      if (!disposed && error instanceof DOMException && error.name === 'NotAllowedError') setStopped(true);
    });
    return () => { disposed = true; player.pause(); };
  }, [moving, paused]);

  const playVoice = (manual = false, offset = 0) => {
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
  };

  const tick = () => {
    const player = video.current;
    if (!player || !moving || paused || player.paused) return;
    const t = player.currentTime;
    const timer = clock.current;
    if (t + .5 < timer.last) timer.cycle++;
    timer.last = t;
    const cue = timer.cycle % SPEECH_INTERVAL === 0;
    const within = t >= CUE_FROM && t < CUE_UNTIL;
    setCaptions(cue && within);
    if (cue && within && timer.spoken !== timer.cycle) {
      timer.spoken = timer.cycle;
      if (access !== 'blocked' && access !== 'error') playVoice(false, t - CUE_FROM);
    }
  };

  const toggleVoice = () => {
    if (!sound) return;
    if (moving && access === 'allowed' && !muted) {
      setMuted(true);
      storage.setItem(soundKey, '1');
      stopVoice();
      return;
    }
    if (!moving && speaking) {
      stopVoice();
      return;
    }
    setMuted(false);
    storage.setItem(soundKey, '0');
    // Run inside this real gesture. Future phrases remain governed by the loop interval.
    if (moving && video.current && video.current.readyState > 0) {
      clock.current.spoken = clock.current.cycle;
      clock.current.last = CUE_FROM;
      video.current.currentTime = CUE_FROM;
    }
    playVoice(true);
  };

  const toggleMotion = () => {
    const player=video.current;
    if (!moving && player && stopped && !videoFailed) {
      // A device may have blocked the initial muted autoplay. Use the same gesture.
      void player.play().catch(() => setStopped(true));
    }
    setStopped(value => !value);
  };

  const voiceLabel = !sound ? 'Звук выключен'
    : !moving ? (speaking ? 'Остановить звук' : 'Послушать Санту')
    : access === 'allowed' && !muted ? 'Выключить звук' : 'Включить звук';

  return <section className="santa-house" aria-label="Гостиная Санты" data-room-motion={moving && !paused}>
    <div className="santa-room-layout">
      <figure className="santa-room-film" aria-labelledby="santa-room-scene-title">
        <div className="santa-room-screen" data-renderer="blender-cycles">
          <img className="santa-room-poster" src={POSTER} alt="Санта с кружкой и печеньем у камина. Рядом украшенная ёлка." fetchPriority="high"/>
          {motion && !videoFailed && <video ref={video} className="santa-room-video" src={santaAsset('scene.mp4')}
            poster={POSTER} muted={true} loop={true} playsInline={true} preload="metadata" aria-hidden="true"
            onTimeUpdate={tick} onError={() => {setVideoFailed(true);setCaptions(false);}}/>}
          {(speaking || (moving && !paused && captions)) && <p className="santa-room-caption" aria-hidden="true">{LINE}</p>}
        </div>
        <figcaption className="santa-room-toolbar">
          <strong id="santa-room-scene-title">У камина</strong>
          <span className="x-sr">Реплика Санты: {LINE}</span>
          <div className="santa-room-controls" role="group" aria-label="Управление сценой">
            {motion && !videoFailed && <GameButton onClick={toggleMotion} disabled={paused}>{stopped?'Продолжить':'Пауза'}</GameButton>}
            <GameButton onClick={toggleVoice} disabled={!sound || paused}
              title={!sound ? 'Игровые звуки отключены в настройках' : undefined}>{voiceLabel}</GameButton>
          </div>
        </figcaption>
        <audio ref={audio} src={SPEECH} preload="none" onEnded={() => setSpeaking(false)} aria-hidden="true" />
      </figure>
      {greeting && <article className="santa-room-card" data-greeting={greeting.id} aria-labelledby="santa-greeting-title">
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
