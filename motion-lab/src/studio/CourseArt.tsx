import { useEffect, useRef, useState } from 'react';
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

const STEPS = [
  { title: 'Сравнить', copy: 'Один лайк. Два разных отклика.' },
  { title: 'Настроить', copy: 'Кривая задаёт характер движения.' },
  { title: 'Повторить', copy: 'Соберите два состояния в Figma.' },
] as const;
const STEP_MS = 1450;

function Heart({className=''}: {className?: string}) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20.9 9.1c0 3.8-4.9 6.9-8.9 10-4-3.1-8.9-6.2-8.9-10A4.55 4.55 0 0 1 12 7.8a4.55 4.55 0 0 1 8.9 1.3Z"/>
  </svg>;
}

function Example() {
  return <div className="motion-compare">
    <div className="motion-sample">
      <div className="motion-heart-tile"><Heart className="motion-heart-abrupt"/></div>
      <span>Резко</span>
      <small>Без перехода</small>
    </div>
    <div className="motion-sample motion-sample-accent">
      <div className="motion-heart-tile"><Heart className="motion-heart-smooth"/>
        <i className="motion-heart-ring" aria-hidden="true"/>
      </div>
      <span>Плавно</span>
      <small>240 мс</small>
    </div>
  </div>;
}

function Curve() {
  return <div className="motion-curve">
    <div className="motion-curve-meta">
      <strong>Замедление</strong>
      <small>Ease out · 240 мс</small>
    </div>
    <svg viewBox="0 0 176 74" role="img" aria-label="График замедления: в начале движение быстрее, в конце плавно останавливается">
      <path d="M8 65H168M8 65V8M8 41H167M8 17H167" className="motion-curve-grid" fill="none"/>
      <path d="M12 61C49 13 107 12 163 12" className="motion-curve-path" pathLength="100" />
      <circle cx="12" cy="61" r="2.5" className="motion-curve-start"/>
      <circle cx="163" cy="12" r="4" className="motion-curve-end"/>
    </svg>
  </div>;
}

function Practice() {
  return <div className="motion-practice">
    <div className="motion-state">
      <div className="motion-heart-tile"><Heart/></div>
      <small>До нажатия</small>
    </div>
    <div className="motion-practice-wire" aria-hidden="true">
      <span>Smart Animate</span>
      <svg viewBox="0 0 100 14" preserveAspectRatio="none">
        <path d="M2 7h94m-7-5 7 5-7 5" />
      </svg>
    </div>
    <div className="motion-state motion-state-saved">
      <div className="motion-heart-tile"><Heart className="motion-heart-smooth"/></div>
      <small>После нажатия</small>
    </div>
  </div>;
}

/** A finite demo on both entry points. Step buttons also work as a static preview. */
export function CourseArt() {
  const preview = useRef<HTMLElement>(null);
  const interacted = useRef(false);
  const [step, setStep] = useState(0);
  const [sequence, setSequence] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [still, setStill] = useState(false);
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      setReduced(preference.matches);
      if (preference.matches) setPlaying(false);
    };
    const begin = () => { if (!preference.matches && !interacted.current) setPlaying(true); };
    const seen = typeof IntersectionObserver !== 'undefined' && preview.current
      ? new IntersectionObserver(([entry], observer) => {
        if (entry.isIntersecting) { observer.disconnect(); begin(); }
      }, { threshold: .22 }) : null;
    if (seen && preview.current) seen.observe(preview.current);
    else begin();
    preference.addEventListener('change', onChange);
    return () => { seen?.disconnect(); preference.removeEventListener('change', onChange); };
  }, []);
  useEffect(() => {
    if (!playing || reduced) return;
    if (step === STEPS.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStep(step + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, reduced, step]);
  const stop = () => {
    interacted.current = true;
    setPlaying(false);
    setStill(true);
  };
  const select = (i: number) => {
    interacted.current = true;
    setPlaying(false);
    setStill(false);
    setStep(i);
    setSequence(v => v + 1);
  };
  const restart = () => {
    interacted.current = true;
    if (playing) return stop();
    setStill(false);
    setStep(0);
    setSequence(v => v + 1);
    setPlaying(!reduced);
  };
  const current = STEPS[step];

  return (
    <section ref={preview} className="motion-preview" aria-label="Как устроен курс"
      data-step={step + 1} data-motion-state={reduced ? 'reduced' : playing ? 'playing' : 'idle'}>
      <header className="motion-preview-header">
        <div className="motion-preview-kicker"><span aria-hidden="true"/> ДЕМО УРОКА</div>
        <span className="motion-preview-index" aria-hidden="true">0{step + 1} / 03</span>
        <button type="button" className="motion-preview-play"
          aria-label={playing ? 'Остановить демо' : reduced ? 'Вернуться к началу демо' : 'Повторить демо'}
          onClick={restart}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.55"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {playing ? <path d="M7.5 5.5v9m5-9v9"/> : <path d="M5.2 7.8A5.2 5.2 0 1 1 5 12m.2-4.2H9m-3.8 0V4"/>}
          </svg>
        </button>
      </header>
      <div className="motion-preview-stage" data-still={still || reduced ? 'yes' : 'no'}
        id="motion-preview-stage" data-kind={step + 1}>
        <div className="motion-preview-visual" key={`${step}-${sequence}`}>
          {step === 0 ? <Example/> : step === 1 ? <Curve/> : <Practice/>}
        </div>
      </div>
      <p className="motion-preview-caption">{current.copy}</p>
      <div className="motion-preview-steps" aria-label="Шаги демо">
        {STEPS.map((item, i) => <button key={item.title} type="button"
          className="motion-preview-step" aria-current={step === i ? 'step' : undefined}
          aria-controls="motion-preview-stage" onClick={() => select(i)}>
          <span aria-hidden="true">0{i + 1}</span> {item.title}
        </button>)}
      </div>
    </section>
  );
}
