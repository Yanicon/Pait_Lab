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
  // A zero-duration visual state still needs a finite, non-zero range for the clock.
  const length = Number.isFinite(duration) ? Math.max(1, duration) : 1;
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(() => (reduced || !autoplay) ? clamp01(poster) * length : 0);
  const onPoster = useRef(t > 0);
  const [playing, setPlaying] = useState(autoplay && !reduced);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  const tRef = useRef(t);
  const playingRef = useRef(playing);
  const durRef = useRef(length);

  durRef.current = length;

  const pause = useCallback(() => {
    playingRef.current = false;
    lastTsRef.current = null;
    setPlaying(false);
  }, []);

  useEffect(() => { if (reduced) pause(); }, [pause, reduced]);

  useEffect(() => {
    if (!playing) return;
    const tick = (ts: number) => {
      if (!playingRef.current) return;
      const dt = lastTsRef.current === null ? 0 : Math.min(ts - lastTsRef.current, 64);
      lastTsRef.current = ts;
      const dur = durRef.current;
      let next = tRef.current + dt;
      const finished = next >= dur && (!loop || reduced);
      if (next >= dur) next = finished ? dur : next % dur;
      tRef.current = next;
      setT(next);

      if (finished) pause();
      else rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastTsRef.current = null;
    };
  }, [pause, playing, loop, reduced]);

  const seek = useCallback((ms: number) => {
    onPoster.current = false;
    const v = clamp01(ms / durRef.current) * durRef.current;
    tRef.current = v;
    lastTsRef.current = null;
    setT(v);
  }, []);

  const play = useCallback(() => {
    if (onPoster.current || tRef.current >= durRef.current) seek(0);
    playingRef.current = true;
    setPlaying(true);
  }, [seek]);

  const replay = useCallback(() => {
    seek(0);
    play();
  }, [play, seek]);

  const toggle = useCallback(() => {
    if (playingRef.current) pause();
    else play();
  }, [pause, play]);

  // При смене длительности не выходим за пределы шкалы.
  useEffect(() => {
    if (onPoster.current) {
      tRef.current = clamp01(poster) * length;
      setT(tRef.current);
    } else if (tRef.current > length) {
      tRef.current = length;
      setT(length);
    }
  }, [length, poster]);

  return {
    t: Math.min(t, length),
    duration: length,
    playing,
    progress: clamp01(t / length),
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
