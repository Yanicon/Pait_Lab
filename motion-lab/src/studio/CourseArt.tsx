import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { ALL_LESSONS } from '../data/course';
import { TOPICS } from '../data/topics';
import './course-motion-preview.css';

export function CourseFacts() {
  return (
    <div className="course-facts">
      <Badge label={`${TOPICS.length} тем · ${ALL_LESSONS.length} уроков`} />
      <Badge label="Практика в Figma" />
    </div>
  );
}

const editorial = import.meta.env.BASE_URL + 'editorial/';
const cover = (ext: string) => editorial + 'motion-loop.' + ext + '?v=neutral-wheel-animation';
const artwork = (id: string) => editorial + 'ember/' + id + '.webp';
let coverReady = false;
export function useCourseCoverReady() {
  const [ready, setReady] = useState(() => coverReady);
  return [ready, useCallback(() => setReady(true), [])] as const;
}

export function TopicArtwork({ type }: { type: string }) {
  return (
    <div className="topic-visual topic-artwork-3d" aria-hidden="true">
      <img src={artwork(type)} alt="" width={720} height={320} loading="lazy" decoding="async" />
    </div>
  );
}

export function CourseArt({ stillOnly = false, onReady }: { stillOnly?: boolean; onReady?: () => void }) {
  const panel = useRef<HTMLElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const poster = useRef<HTMLImageElement>(null);
  const [reduce, setReduce] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const [loaded, setLoaded] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const enabled = loaded && !reduce && !stillOnly && !failed;
  const markPosterReady = useCallback(() => {
    if (poster.current?.naturalWidth) coverReady = true;
    onReady?.();
  }, [onReady]);
  // Cached images can finish before the first painted frame, so there's no
  // compulsory overlay flash on returning from a lesson or the map.
  useLayoutEffect(() => { if (poster.current?.complete) markPosterReady(); }, [markPosterReady]);

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onPreference = () => setReduce(preference.matches);
    const onVisibility = () => setHidden(document.hidden);
    preference.addEventListener('change', onPreference);
    document.addEventListener('visibilitychange', onVisibility);
    const observer = typeof IntersectionObserver !== 'undefined' && panel.current
      ? new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: .12 }) : null;
    if (observer && panel.current) observer.observe(panel.current);
    else setVisible(true);
    return () => {
      observer?.disconnect();
      preference.removeEventListener('change', onPreference);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  useEffect(() => {
    if (visible && !reduce && !stillOnly) setLoaded(true);
  }, [visible, reduce, stillOnly]);
  useEffect(() => {
    if (!enabled) {
      setPlaying(false);
      return;
    }
    const video = player.current;
    if (!video) return;
    if (visible && !hidden && !manualPause) void video.play().catch(() => setPlaying(false));
    else video.pause();
  }, [enabled, hidden, manualPause, visible]);

  const toggle = () => {
    const video = player.current;
    if (!video) return;
    if (!video.paused) {
      setManualPause(true);
      video.pause();
    } else {
      setManualPause(false);
      void video.play().catch(() => setPlaying(false));
    }
  };

  return (
    <figure ref={panel} className="motion-cover" data-motion-cover={reduce || stillOnly ? 'still' : playing ? 'playing' : 'idle'}
      aria-label={stillOnly || reduce ? "Объёмные кнопки «Анимация» в свете прожекторов" : "Объёмные кнопки «Анимация» движутся по кругу сверху вниз в свете прожекторов"}>
      <img ref={poster} className="motion-cover-poster" src={cover('webp')} alt="" width={720} height={416}
        fetchPriority="high" onLoad={markPosterReady} onError={markPosterReady}/>
      {enabled && (
        <video ref={player} className="motion-cover-film" loop muted playsInline preload="metadata"
          poster={cover('webp')} aria-hidden="true"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}>
          <source src={cover('webm')} type="video/webm"/>
          <source src={cover('mp4')} type="video/mp4"/>
        </video>
      )}
      {enabled && (
        <button type="button" className="motion-cover-toggle"
          aria-label={playing ? 'Остановить анимацию баннера' : 'Включить анимацию баннера'}
          onClick={toggle}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {playing ? <path d="M7.5 5.5v9m5-9v9"/> : <path d="m8 5 7 5-7 5Z"/>}
          </svg>
        </button>
      )}
    </figure>
  );
}
