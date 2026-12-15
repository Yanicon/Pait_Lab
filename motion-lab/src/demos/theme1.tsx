/* ============================================================
   Motion Lab — Тема 1: Анимация и её основы. Демо-компоненты.
   Все демо построены на useClock: rAF-время управляет стилями,
   поэтому play/pause/replay/scrubber работают предсказуемо.
   ============================================================ */

import { IconButton } from '@astryxdesign/core/IconButton';
import { useMemo, useState } from 'react';
import { useClock, usePrefersReducedMotion } from './useClock';
import { DemoCard, DemoStage, PlaybackBar, Param, Segmented, StageChip, Ball, PlayIcon } from './ui';
import { clamp01, itemProgress, easeInOut, easeOut } from './motion';

type ExampleMode = 'good' | 'bad';
const EXAMPLE_MODES: { value: ExampleMode; label: string }[] = [
  { value: 'good', label: 'Хороший пример' },
  { value: 'bad', label: 'Плохой пример' },
];

/* ---------- 1.1 Motion — это изменение во времени ---------- */

export function DemoT1Motion() {
  const [duration, setDuration] = useState(500);
  const [example, setExample] = useState<'square' | 'clear' | 'busy'>('square');
  const [propsOn, setPropsOn] = useState({ pos: true, scale: true, opacity: true, color: true });
  const clock = useClock(duration * 2, { autoplay: true, loop: true, poster: 0.5 });

  // Пинг-понг: 0..1..0
  const raw = clock.progress;
  const p = raw < 0.5 ? raw * 2 : 2 - raw * 2;
  const e = easeInOut(p);
  const isBusy = example === 'busy';
  // Same form and position; bad timing leaves it dim, then jumps in brightness.
  const abrupt = clamp01((p - 0.65) / 0.35);
  const formOpacity = isBusy ? (p < 0.65 ? p * 0.24 : 0.8 + abrupt * 0.2) : e;

  return (
    <DemoCard>
      <DemoStage
        caption="Положение, размер, прозрачность и цвет"
        tall
        hint="Оба варианта оставляют форму на месте. В плохом примере она долго тусклая, затем резко светлеет и меняет цвет."
        status={`${Math.round(clock.t)} мс · прогресс ${(e * 100).toFixed(0)}%`}
      >
        <div className="stage-track">
          {example === 'square' ? (
            <div
              className="stage-box"
              style={{
                position: 'absolute',
                left: propsOn.pos ? `${8 + e * 74}%` : '45%',
                top: '50%',
                transform: `translate(-50%, -50%) scale(${propsOn.scale ? 0.6 + e * 0.55 : 1})`,
                opacity: propsOn.opacity ? 0.25 + e * 0.75 : 1,
              }}
            >
              <Ball size={54} color={propsOn.color ? mixColor(e) : '#ff3b00'} />
            </div>
          ) : (
            <div className="stage-box" style={{
              position: 'absolute', top: '50%', left: '50%',
              transform: 'translate(-50%, -50%)',
              opacity: formOpacity,
              width: 'min(200px, 85%)', display: 'grid', gap: 'var(--sp-2)',
              padding: 'var(--sp-3)', borderRadius: 'var(--ui-card)',
              background: isBusy ? mixColor(abrupt) : mixColor(1), color: 'var(--stage-bg)',
            }}>
              <b>Вход</b>
              <span style={{ padding: 'var(--sp-2)', borderRadius: 'var(--ui-tag)', background: 'var(--ui-surface)' }}>Почта</span>
              <span style={{ padding: 'var(--sp-2)', borderRadius: 'var(--ui-tag)', background: 'var(--stage-bg)', color: 'var(--stage-text)', textAlign: 'center' }}>Войти</span>
            </div>
          )}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Сравнение появления формы"
          options={[
            { value: 'square', label: 'Квадрат' },
            { value: 'clear', label: 'Хороший пример' },
            { value: 'busy', label: 'Плохой пример' },
          ]}
          value={example}
          onChange={value => {
            setExample(value);
            if (!clock.playing && (e === 0 || e === 1)) clock.seek(duration / 2);
          }}
        />
        <StageChip disabled={example !== 'square'} on={propsOn.pos} onClick={() => setPropsOn((s) => ({ ...s, pos: !s.pos }))}>Позиция</StageChip>
        <StageChip disabled={example !== 'square'} on={propsOn.scale} onClick={() => setPropsOn((s) => ({ ...s, scale: !s.scale }))}>Масштаб</StageChip>
        <StageChip disabled={example !== 'square'} on={propsOn.opacity} onClick={() => setPropsOn((s) => ({ ...s, opacity: !s.opacity }))}>Прозрачность</StageChip>
        <StageChip disabled={example !== 'square'} on={propsOn.color} onClick={() => setPropsOn((s) => ({ ...s, color: !s.color }))}>Цвет</StageChip>
        <Param label="Длительность" value={duration} min={150} max={2500} step={50} onChange={setDuration} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
}

function mixColor(t: number): string {
  const from = [138, 136, 255];
  const to = [100, 210, 255];
  const c = from.map((v, i) => Math.round(v + (to[i] - v) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/* ---------- 1.2 Keyframes и состояния ---------- */

export function DemoT1Keyframes() {
  const [bPos, setBPos] = useState(50);
  const [trail, setTrail] = useState(false);
  const duration = 1200;
  const clock = useClock(duration, { autoplay: true, loop: true });

  const [example, setExample] = useState<ExampleMode>('good');
  const bad = example === 'bad';
  const t = clock.progress;
  // B still marks 600 ms. The poor example adds a pointless hold from 400 to 800 ms.
  const keyframe = useMemo(() => (time: number) => {
    const first = time < 0.5;
    const span = bad ? 1 / 3 : 1 / 2;
    const fraction = clamp01((first ? time : time - (1 - span)) / span);
    const progress = bad ? fraction : easeInOut(fraction);
    return {
      x: first ? 6 + (bPos - 6) * progress : bPos + (88 - bPos) * progress,
      scale: bad ? 1 : first ? 1 - 0.22 * progress : 0.78 + 0.22 * progress,
    };
  }, [bad, bPos]);
  const { x: xPct, scale } = keyframe(t);
  const trailPoints = useMemo(() => Array.from({ length: 21 }, (_, i) => keyframe(i / 20).x), [keyframe]);

  return (
    <DemoCard>
      <DemoStage caption="A → B → C" tall status="Ключевые кадры: 0%, 50%, 100%" hint="На отметке 600 мс сравните размер квадрата. В плохом примере он не уменьшается, а замирает в B с 400 до 800 мс.">
        <div className="stage-track stage-track-keys">
          {/* Траектория */}
          {trail && (
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {trailPoints.map((xx, i) => (
                <span key={i} className="trail-dot" style={{ left: `${xx}%`, top: '37%' }} />
              ))}
            </div>
          )}
          {/* Ключевые маркеры */}
          {[
            { label: 'A', x: 6 },
            { label: 'B', x: bPos },
            { label: 'C', x: 88 },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                position: 'absolute',
                left: `${k.x}%`,
                top: '37%',
                transform: 'translate(-50%, 34px)',
                textAlign: 'center',
              }}
            >
              <span style={{ display: 'block', width: 10, height: 10, borderRadius: 3, background: 'rgba(255,255,255,0.3)', margin: '0 auto 6px' }} />
              <span className="stage-readout">{k.label}</span>
            </div>
          ))}
          <div
            className="stage-box"
            style={{ position: 'absolute', left: `${xPct}%`, top: '37%', transform: 'translate(-50%, -50%) scale(' + scale + ')' }}
          >
            <Ball size={44} />
          </div>
          {/* Шкала времени с маркером */}
          <div style={{ position: 'absolute', left: '6%', right: '12%', bottom: 36 }}>
            <div style={{ height: 3, borderRadius: 3, background: 'rgba(255,255,255,0.15)', position: 'relative' }}>
              <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${t * 100}%`, background: '#ff3b00', borderRadius: 3 }} />
              <span style={{ position: 'absolute', left: `${t * 100}%`, top: '50%', transform: 'translate(-50%,-50%)', width: 11, height: 11, borderRadius: '50%', background: '#fff' }} />
              {[50].map((p) => (
                <span key={p} style={{ position: 'absolute', left: `${p}%`, top: -4, width: 1.5, height: 11, background: 'rgba(255,255,255,0.35)' }} />
              ))}
            </div>

          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} checkpoints={[duration / 2]} />
        <Param label="Позиция точки B" value={bPos} min={20} max={80} step={1} onChange={setBPos} format={(v) => `${Math.round(v)}%`} />
        <Segmented
          ariaLabel="Вариант анимации"
          options={EXAMPLE_MODES}
          value={example}
          onChange={next => {
            setExample(next);
            if (!clock.playing && (t === 0 || t === 1)) clock.seek(duration / 2);
          }}
        />
        <StageChip on={trail} onClick={() => setTrail((v) => !v)}>Показать траекторию</StageChip>
      </div>
    </DemoCard>
  );
}

/* ---------- 1.3 Duration и delay ---------- */

export function DemoT1Duration() {
  const [delay, setDelay] = useState(0);
  const [example, setExample] = useState<ExampleMode>('good');
  const bad = example === 'bad';
  const duration = delay + (bad ? 1450 : 900) + 700;
  const clock = useClock(duration, { autoplay: true, loop: true });

  const variants = [
    { label: '150 мс', dur: 150, wait: 0 },
    { label: '400 мс', dur: 400, wait: 150 },
    { label: '900 мс', dur: 900, wait: 550 },
  ];

  return (
    <DemoCard>
      <DemoStage caption="Одно движение · три длительности" tall hint="В плохом примере каждый квадрат ждёт финиша предыдущего. Последний стартует на 550 мс позже, даже если задержка равна нулю.">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26, width: 'min(560px, 100% - 56px)' }}>
          {variants.map((v) => {
            const p = itemProgress(clock.t, delay + (bad ? v.wait : 0), v.dur, easeOut);
            return (
              <div key={v.label} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ flex: 1, position: 'relative', height: 46 }}>
                  <div style={{ position: 'absolute', left: 0, right: 0, top: 21, height: 2, background: 'rgba(255,255,255,0.12)' }} />
                  <div
                    className="stage-box"
                    style={{
                      position: 'absolute',
                      left: `${p * 100}%`,
                      top: 0,
                      transform: 'translate(-50%, 0)',
                      transition: 'none',
                    }}
                  >
                    <Ball size={38} />
                  </div>
                  <span className="stage-readout" style={{ position: 'absolute', right: 0, top: -20 }}>{v.label}</span>
                </div>
              </div>
            );
          })}

        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} checkpoints={[delay + 400]} />
        <Segmented
          ariaLabel="Вариант анимации"
          options={EXAMPLE_MODES}
          value={example}
          onChange={next => {
            setExample(next);
            if (clock.playing) clock.replay();
            else clock.seek(delay + 400);
          }}
        />
        <Param label="Задержка (delay)" value={delay} min={0} max={1200} step={20} onChange={setDelay} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
}

/* ---------- 1.4 Расстояние и масштаб движения ---------- */

export function DemoT1Distance() {
  const reduced = usePrefersReducedMotion();
  const [distance, setDistance] = useState(120);
  const [duration, setDuration] = useState(360);
  const [example, setExample] = useState<ExampleMode>('good');
  const clock = useClock(duration, { autoplay: false, loop: false, poster: 1 });

  const t = clock.t;
  const raw = clamp01(t / duration);
  const p = easeOut(raw);
  const abrupt = easeOut(clamp01((raw - 0.65) / 0.35));

  return (
    <DemoCard>
      <DemoStage caption="Две дистанции за одно время" tall hint="Дистанция справа одинакова в обоих режимах. В плохом примере сначала нет движения, затем карточка проходит весь путь за оставшееся время.">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '5%', width: 'min(440px, 94%)' }}>
          {[
            { label: '12 px', dist: 12, progress: p },
            { label: `${Math.round(distance)} px`, dist: distance, progress: example === 'bad' ? abrupt : p },
          ].map((c, i) => (
            <div key={i} style={{ textAlign: 'center' }}>
              <div style={{ position: 'relative', width: '100%', height: 150, overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 'auto 0 0', height: 1, background: 'rgba(255,255,255,0.2)' }} />
                <div
                  className="stage-box"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    width: 'min(170px, 96%)',
                    bottom: 20,
                    transform: `translate(-50%, ${(1 - c.progress) * c.dist}px)`,
                    opacity: 0.15 + c.progress * 0.85,
                  }}
                >
                  <div className="stage-card" style={{
                    width: '100%', height: 92, padding: 'var(--sp-2)', display: 'flex',
                    flexDirection: 'column', justifyContent: 'center', gap: 'var(--sp-1)',
                    lineHeight: 'var(--lh-tight)', fontSize: 'var(--fs-small)',
                  }}>
                    <b>Заметка</b>
                    <span>Черновик готов.</span>
                  </div>
                </div>
              </div>
              <span className="stage-readout" style={{ display: 'block' }}>{i === 0 ? 'Короткий путь' : 'Ваш вариант'}</span>
              <span className="stage-readout">{c.label}</span>
            </div>
          ))}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <div className="playback-bar">
          <IconButton className="play-btn" label="Повторить появление" icon={<PlayIcon />} variant="primary" onClick={clock.replay} />
          <span className="playback-time">{Math.round(t)} мс</span>
        </div>
        <Segmented
          ariaLabel="Вариант анимации"
          options={EXAMPLE_MODES}
          value={example}
          onChange={next => {
            setExample(next);
            if (reduced) clock.seek(duration * 0.7);
            else clock.replay();
          }}
        />
        <Param label="Дистанция правой карточки" value={distance} min={40} max={240} step={4} onChange={(v) => { setDistance(v); if (!reduced) clock.replay(); }} format={(v) => `${Math.round(v)} px`} />
        <Param label="Длительность" value={duration} min={150} max={1500} step={10} onChange={(v) => { setDuration(v); if (!reduced) clock.replay(); }} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
}

/* ---------- 1.5 Комбинирование свойств ---------- */

export function DemoT1Combine() {
  const [mode, setMode] = useState<'balanced' | 'overdone'>('balanced');
  const [propsOn, setPropsOn] = useState({ pos: true, opacity: true, scale: true });
  const [duration, setDuration] = useState(420);
  const clock = useClock(duration * 2, { autoplay: true, loop: true, poster: 0.5 });

  const raw = clock.progress;
  const ping = raw < 0.5 ? raw * 2 : 2 - raw * 2; // появление → исчезновение
  const e = easeOut(ping);
  const isOver = mode === 'overdone';

  const dist = propsOn.pos ? 16 * (1 - e) : 0;
  const scale = propsOn.scale ? (isOver ? 0.7 : 0.96) + (isOver ? 0.3 : 0.04) * e : 1;
  const opacity = propsOn.opacity ? e : 1;
  const rotate = isOver ? (1 - e) * 14 : 0;

  return (
    <DemoCard>
      <DemoStage
        caption="Понятная и перегруженная анимация"
        tall
        hint="Путь одинаковый. В режиме «Перегруженная» увеличение и поворот мешают читать заголовок."
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%' }}>
          <div
            className="stage-box"
            style={{
              transform: `translateY(${dist}px) scale(${scale}) rotate(${rotate}deg)`,
              opacity,
              width: 'min(280px, 90%)',
              borderRadius: 'var(--ui-card)',
              background: 'linear-gradient(150deg, rgba(41,151,255,0.28), rgba(29,109,233,0.14))',
              border: '1px solid rgba(41,151,255,0.5)',
              padding: '20px 22px',
              color: 'var(--stage-text)',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 6 }}>Панель настроек</div>
            <div style={{ width: '80%', height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.2)', marginBottom: 8 }} />
            <div style={{ width: '62%', height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.2)' }} />
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Режим демо"
          options={[
            { value: 'balanced', label: 'Понятная' },
            { value: 'overdone', label: 'Перегруженная' },
          ]}
          value={mode}
          onChange={next => {
            setMode(next);
            if (!clock.playing) clock.seek(duration / 3);
          }}
        />
        <StageChip on={propsOn.pos} onClick={() => setPropsOn((s) => ({ ...s, pos: !s.pos }))}>Позиция</StageChip>
        <StageChip on={propsOn.opacity} onClick={() => setPropsOn((s) => ({ ...s, opacity: !s.opacity }))}>Прозрачность</StageChip>
        <StageChip on={propsOn.scale} onClick={() => setPropsOn((s) => ({ ...s, scale: !s.scale }))}>Масштаб</StageChip>
        <Param label="Длительность" value={duration} min={300} max={1800} step={20} onChange={setDuration} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
}
