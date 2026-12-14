/* ============================================================
   Motion Lab — тактовый генератор для управляемых демонстраций.
   Все «проигрываемые» демо получают время t (мс) из одного хука:
   play / pause / replay / seek работают одинаково везде.
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from 'react';
import { clamp01 } from './motion';

export interface Clock {
  /** Прошедшее время, мс */
  t: number;
  duration: number;
  playing: boolean;
  /** Прогресс 0..1 */
  progress: number;
  play: () => void;
  pause: () => void;
  replay: () => void;
  toggle: () => void;
  seek: (ms: number) => void;
}

export interface ClockOptions {
  /** A non-empty still for demos whose subject starts transparent or outside the frame. */
  poster?: number;
  autoplay?: boolean;
  loop?: boolean;
}

export function useClock(duration: number, options: ClockOptions = {}): Clock {
  const { autoplay = false, loop = true, poster = 0 } = options;
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(() => (reduced || !autoplay) ? clamp01(poster) * duration : 0);
  const onPoster = useRef(t > 0);
  const [playing, setPlaying] = useState(autoplay && !reduced);
  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const tRef = useRef(t);
  const playingRef = useRef(playing);
  const durRef = useRef(duration);

  durRef.current = duration;

  useEffect(() => {
    playingRef.current = playing;
    if (!playing) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTsRef.current = null;
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current === null) lastTsRef.current = ts;
      const dt = Math.min(ts - lastTsRef.current, 64);
      lastTsRef.current = ts;
      let next = tRef.current + dt;
      const dur = durRef.current;
      if (next >= dur) {
        if (loop && !reduced) next = next % dur;
        else {
          next = dur;
          setPlaying(false);
        }
      }
      tRef.current = next;
      setT(next);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTsRef.current = null;
    };
  }, [playing, loop, reduced]);

  const play = useCallback(() => {
    if (onPoster.current || tRef.current >= durRef.current) tRef.current = 0;
    onPoster.current = false;
    setPlaying(true);
  }, []);

  const pause = useCallback(() => setPlaying(false), []);

  const replay = useCallback(() => {
    onPoster.current = false;
    tRef.current = 0;
    setT(0);
    setPlaying(true);
  }, []);

  const toggle = useCallback(() => {
    if (playingRef.current) setPlaying(false);
    else play();
  }, [play]);

  const seek = useCallback((ms: number) => {
    onPoster.current = false;
    const v = clamp01(ms / durRef.current) * durRef.current;
    tRef.current = v;
    setT(v);
  }, []);

  // При смене длительности не выходим за пределы шкалы
  useEffect(() => {
    if (onPoster.current) {
      tRef.current = clamp01(poster) * duration;
      setT(tRef.current);
    } else if (tRef.current > duration) {
      tRef.current = duration;
      setT(duration);
    }
  }, [duration, poster]);

  return {
    t,
    duration,
    playing,
    progress: clamp01(t / duration),
    play,
    pause,
    replay,
    toggle,
    seek,
  };
}

/** Слежение за системной настройкой prefers-reduced-motion */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}
