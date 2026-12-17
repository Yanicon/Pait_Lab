/* ============================================================
   Motion Lab — Тема 1: Анимация и её основы. Демо-компоненты.
   Все демо построены на useClock: rAF-время управляет стилями,
   поэтому пауза и перемотка работают предсказуемо.
   ============================================================ */

import { useMemo, useState } from 'react';
import { useClock } from './useClock';
import { DemoCard, DemoStage, ExtraSettings, PlaybackBar, Param, Segmented, StageChip, Ball } from './ui';
import { clamp01, itemProgress, easeInOut, easeOut } from './motion';
import { EXTRA_BACKTRACK, extraMotionAt } from './overload1and5';

type ExampleMode = 'good' | 'bad' | 'instant';
const EXAMPLE_MODES: { value: ExampleMode; label: string }[] = [
  { value: 'good', label: 'Хороший' },
  { value: 'bad', label: 'Перебор' },
  { value: 'instant', label: 'Без анимации' },
];

const stepAt = (progress: number, threshold = 0.5) => progress >= threshold ? 1 : 0;

/* ---------- 1.1 Motion — это изменение во времени ---------- */

export function DemoT1Motion() {
  const [duration, setDuration] = useState(500);
  const [object, setObject] = useState<'square' | 'form'>('square');
  const [example, setExample] = useState<ExampleMode>('good');
  const [propsOn, setPropsOn] = useState({ pos: true, scale: true, opacity: true, color: true });
  const clock = useClock(duration * 2, { autoplay: true, loop: true, poster: 0.5 });

  // Пинг-понг: 0..1..0
  const raw = clock.progress;
  const p = raw < 0.5 ? raw * 2 : 2 - raw * 2;
  const e = example === 'instant' ? stepAt(p) : easeInOut(p);
  const square = object === 'square';
  const isBusy = example === 'bad';
  const squareScale = isBusy ? extraMotionAt(p, [[0, .6], [.36, 1.62], [.58, .8], [.78, 1.5], [1, 1.15]]) : .6 + e * .55;
  const formScale = isBusy ? extraMotionAt(p, [[0, 1], [.25, .79], [.47, 1.10], [.66, .90], [.83, 1.06], [1, 1]]) : 1;
  const tilt = isBusy ? extraMotionAt(p, [[0, 0], [.28, -18], [.54, 16], [.76, -10], [1, 0]]) : 0;
  const formColor = isBusy ? extraMotionAt(p, [[0, 1], [.4, .05], [.7, .85], [.83, .3], [1, 1]]) : 1;

  return (
    <DemoCard>
      <DemoStage
        caption={square ? 'Положение, размер, прозрачность и цвет' : 'Появление формы входа'}
        tall
        hint={square ? 'Включайте по одному свойству, чтобы увидеть его вклад.' : 'У формы одна точка появления. В режиме «Перебор» она раскачивается вокруг неё.'}
        status={`${Math.round(clock.t)} мс · прогресс ${(e * 100).toFixed(0)}%`}
      >
        <div className="stage-track">
          {square ? (
            <div
              className="stage-box"
              style={{
                position: 'absolute',
                left: propsOn.pos ? `${8 + e * 74}%` : '45%',
                top: '50%',
                transform: `translate(-50%, -50%) rotate(${tilt}deg) scale(${propsOn.scale ? squareScale : 1})`,
                opacity: propsOn.opacity ? 0.25 + e * 0.75 : 1,
              }}
            >
              <Ball size={54} color={propsOn.color ? mixColor(e) : '#ff3b00'} />
            </div>
          ) : (
            <div className="stage-box" style={{
              position: 'absolute', top: '50%', left: '50%',
              transform: `translate(-50%, -50%) rotate(${tilt}deg) scale(${formScale})`,
              opacity: e,
              width: 'min(200px, 85%)', display: 'grid', gap: 'var(--sp-2)',
              padding: 'var(--sp-3)', borderRadius: 'var(--ui-card)',
              background: mixColor(formColor), color: 'var(--stage-bg)',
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
        <Segmented ariaLabel="Вариант анимации" options={EXAMPLE_MODES} value={example} onChange={next => {
          setExample(next);
          if (!clock.playing && (p < 0.1 || p > 0.9)) clock.seek(duration * 0.65);
        }} />
        <Param label="Длительность" disabled={example === 'instant'} value={example === 'instant' ? 0 : duration} min={example === 'instant' ? 0 : 150} max={2500} step={50} onChange={setDuration} format={(v) => `${Math.round(v)} мс`} />
        <Segmented
          ariaLabel="Объект"
          options={[
            { value: 'square', label: 'Квадрат' },
            { value: 'form', label: 'Форма входа' },
          ]}
          value={object}
          onChange={setObject}
        />
        {square && <>
          <StageChip on={propsOn.pos} onClick={() => setPropsOn((s) => ({ ...s, pos: !s.pos }))}>Позиция</StageChip>
          <StageChip on={propsOn.scale} onClick={() => setPropsOn((s) => ({ ...s, scale: !s.scale }))}>Масштаб</StageChip>
          <StageChip on={propsOn.opacity} onClick={() => setPropsOn((s) => ({ ...s, opacity: !s.opacity }))}>Прозрачность</StageChip>
          <StageChip on={propsOn.color} onClick={() => setPropsOn((s) => ({ ...s, color: !s.color }))}>Цвет</StageChip>
        </>}
        <p className="demo-note">{square
          ? 'Без анимации квадрат мгновенно меняет включённые свойства: промежуточных значений не видно.'
          : 'Без анимации форма появляется на месте, но подсказки постепенным проявлением нет.'}</p>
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
  const [duration, setDuration] = useState(1200);
  const clock = useClock(duration + 400, { autoplay: true, loop: true, poster: duration / 2 / (duration + 400) });

  const [example, setExample] = useState<ExampleMode>('good');
  const bad = example === 'bad';
  const t = clamp01(clock.t / duration);
  // B stays halfway through the run. The poor example adds a hold around it.
  const keyframe = useMemo(() => (time: number) => {
    if (example === 'instant') return time < 0.5 ? { x: 6, scale: 1 }
      : time < 1 ? { x: bPos, scale: 0.78 } : { x: 88, scale: 1 };
    const first = time < 0.5;
    const span = bad ? 1 / 3 : 1 / 2;
    const fraction = clamp01((first ? time : time - (1 - span)) / span);
    const progress = bad ? fraction : easeInOut(fraction);
    return {
      x: first ? 6 + (bPos - 6) * progress : bPos + (88 - bPos) * progress,
      scale: bad ? 1 : first ? 1 - 0.22 * progress : 0.78 + 0.22 * progress,
    };
  }, [bad, bPos, example]);
  const { x: xPct, scale } = keyframe(t);
  const extraY = bad ? extraMotionAt(t, [[0, 0], [.20, 0], [.35, -27], [.46, 11], [.57, -22], [.70, 7], [.86, 0], [1, 0]]) : 0;
  const extraScale = bad ? extraMotionAt(t, [[0, 1], [.30, 1], [.40, 1.44], [.53, .88], [.65, 1.22], [.82, 1], [1, 1]]) : 1;
  const extraRotate = bad ? extraMotionAt(t, [[0, 0], [.23, 0], [.39, 28], [.54, -24], [.69, 13], [.86, 0], [1, 0]]) : 0;
  const trailPoints = useMemo(() => Array.from({ length: 21 }, (_, i) => keyframe(i / 20).x), [keyframe]);

  return (
    <DemoCard>
      <DemoStage caption="A → B → C" tall status={`A: 0 мс · B: ${duration / 2} мс · C: ${duration} мс`} hint="Сравните, что происходит с квадратом возле B: плавное уменьшение или лишние подпрыгивания.">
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
            style={{ position: 'absolute', left: `${xPct}%`, top: '37%', transform: `translate(-50%, calc(-50% + ${extraY}px)) rotate(${extraRotate}deg) scale(${scale * extraScale})` }}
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
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Вариант анимации"
          options={EXAMPLE_MODES}
          value={example}
          onChange={next => {
            setExample(next);
            if (!clock.playing && (t === 0 || t === 1)) clock.seek(duration / 2);
          }}
        />
        <Param label="Длительность" value={duration} min={600} max={2400} step={50} onChange={setDuration} format={v => `${v} мс`} />
        <Param label="Позиция точки B" value={bPos} min={20} max={80} step={1} onChange={setBPos} format={(v) => `${Math.round(v)}%`} />
        <ExtraSettings>
          <StageChip on={trail} onClick={() => setTrail((v) => !v)}>Показать траекторию</StageChip>
        </ExtraSettings>
        <p className="demo-note">Без анимации видны те же ключевые состояния, но квадрат перескакивает между ними без промежуточных позиций.</p>
      </div>
    </DemoCard>
  );
}

/* ---------- 1.3 Duration и delay ---------- */

export function DemoT1Duration() {
  const [delay, setDelay] = useState(0);
  const [baseDuration, setBaseDuration] = useState(400);
  const [example, setExample] = useState<ExampleMode>('good');
  const bad = example === 'bad';
  const instant = example === 'instant';
  const shortDuration = Math.round(baseDuration * 0.375);
  const longDuration = Math.round(baseDuration * 2.25);
  const middleWait = shortDuration;
  const longWait = middleWait + baseDuration;
  const duration = delay + (instant ? 900 : longDuration + (bad ? longWait : 0)) + 700;
  const clock = useClock(duration, { autoplay: true, loop: true, poster: 1 });

  const variants = [
    { dur: shortDuration, wait: 0 },
    { dur: baseDuration, wait: middleWait },
    { dur: longDuration, wait: longWait },
  ];

  return (
    <DemoCard>
      <DemoStage caption="Одно движение · три длительности" tall hint={`Общая задержка перед стартом: ${delay} мс.`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26, width: 'min(560px, 100% - 56px)' }}>
          {variants.map((v) => {
            const phase = itemProgress(clock.t, delay + (bad ? v.wait : 0), v.dur);
            const p = instant ? Number(clock.t >= delay) : bad ? extraMotionAt(phase, EXTRA_BACKTRACK) : easeOut(phase);
            return (
              <div key={v.dur} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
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
                  <span className="stage-readout" style={{ position: 'absolute', right: 0, top: -20 }}>{instant ? '0 мс' : `${v.dur} мс`}</span>
                </div>
              </div>
            );
          })}

        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Вариант анимации"
          options={EXAMPLE_MODES}
          value={example}
          onChange={next => {
            setExample(next);
            if (clock.playing) clock.replay();
            else clock.seek(delay + baseDuration);
          }}
        />
        <Param label="Длительность среднего движения" value={instant ? 0 : baseDuration} min={instant ? 0 : 200} max={800} step={20} disabled={instant} onChange={setBaseDuration} format={(v) => `${v} мс`} />
        <Param label="Задержка (delay)" value={delay} min={0} max={1200} step={20} onChange={setDelay} format={(v) => `${Math.round(v)} мс`} />
        <p className="demo-note">Длительность среднего движения меняет и остальные два времени, сохраняя их соотношение. Без анимации остаётся только заданная задержка: затем квадраты сразу оказываются в конце дорожек.</p>
      </div>
    </DemoCard>
  );
}

/* ---------- 1.4 Расстояние и масштаб движения ---------- */

export function DemoT1Distance() {
  const [distance, setDistance] = useState(120);
  const [duration, setDuration] = useState(360);
  const [example, setExample] = useState<ExampleMode>('good');
  const clock = useClock(duration + 400, { autoplay: true, loop: true, poster: 1 });

  const t = clock.t;
  const raw = clamp01(t / duration);
  const p = example === 'instant' ? stepAt(raw) : easeOut(raw);
  // Only right-hand motion changes: it doubles back on the same path and still
  // arrives at the exact same position and time as the good variant.
  const backtrack = extraMotionAt(raw, EXTRA_BACKTRACK);
  const cardHeight = 66;
  const maxDistance = 240;
  // Keep the stage steady while scrubbing distance. Move the shared destination
  // toward center only as far as the entire longer path and its labels can fit.
  const laneHeight = cardHeight + distance;
  const stageMinHeight = `calc(${cardHeight + maxDistance}px + var(--sp-2) + 2 * var(--sp-5) + 2lh)`;
  const centerNudge = `min(${(maxDistance - distance) / 2}px, calc(${distance / 2}px + var(--sp-2) / 2 + 1lh))`;

  return (
    <DemoCard>
      <DemoStage caption="Две дистанции за одно время" tall style={{ minHeight: stageMinHeight }} hint="Меняйте дистанцию справа, затем сравните обе карточки при одном времени.">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '5%', width: 'min(440px, 94%)', position: 'relative', insetBlockStart: centerNudge }}>
          {[
            { label: '12 px', dist: 12, progress: p },
            { label: `${Math.round(distance)} px`, dist: distance, progress: example === 'bad' ? backtrack : p },
          ].map((c, i) => (
            <div key={i} style={{ textAlign: 'center' }}>
              <div style={{ position: 'relative', width: '100%', height: laneHeight, marginBlockEnd: 'var(--sp-2)' }}>
                <div style={{ position: 'absolute', top: 0, left: '50%', width: 'min(170px, 96%)', height: cardHeight, transform: 'translateX(-50%)', border: '1px dashed rgba(255,255,255,0.22)', borderRadius: 'var(--ui-control)' }} />
                <div
                  className="stage-box"
                  style={{
                    position: 'absolute',
                    left: '50%',
                    width: 'min(170px, 96%)',
                    top: 0,
                    transform: `translate(-50%, ${(1 - c.progress) * c.dist}px)`,
                    opacity: 0.15 + c.progress * 0.85,
                  }}
                >
                  <div className="stage-card" style={{
                    width: '100%', height: cardHeight, padding: 'var(--sp-2)', display: 'flex',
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
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Вариант анимации"
          options={EXAMPLE_MODES}
          value={example}
          onChange={next => {
            setExample(next);
            if (clock.playing) clock.replay();
            else clock.seek(duration * 0.4);
          }}
        />
        <Param label="Дистанция правой карточки" value={distance} min={40} max={maxDistance} step={4} onChange={(v) => { setDistance(v); if (!clock.playing && raw >= 1) clock.seek(duration * .25); }} format={(v) => `${Math.round(v)} px`} />
        <Param label="Длительность" value={duration} min={150} max={1500} step={10} onChange={setDuration} format={(v) => `${Math.round(v)} мс`} />
        <p className="demo-note">Без анимации длину пути не видно: в момент смены состояния обе карточки сразу занимают конечное место.</p>
      </div>
    </DemoCard>
  );
}

/* ---------- 1.5 Комбинирование свойств ---------- */

export function DemoT1Combine() {
  const [mode, setMode] = useState<ExampleMode>('good');
  const [propsOn, setPropsOn] = useState({ pos: true, opacity: true, scale: true });
  const [duration, setDuration] = useState(420);
  const clock = useClock(duration * 2, { autoplay: true, loop: true, poster: 0.5 });

  const raw = clock.progress;
  const ping = raw < 0.5 ? raw * 2 : 2 - raw * 2; // появление → исчезновение
  const e = mode === 'instant' ? stepAt(ping) : easeOut(ping);
  const isOver = mode === 'bad';

  const dist = propsOn.pos ? 16 * (1 - e) : 0;
  const scale = propsOn.scale ? (isOver
    ? extraMotionAt(ping, [[0, .72], [.29, .91], [.41, 1.085], [.62, .90], [.83, 1.065], [1, 1]])
    : .96 + .04 * e) : 1;
  const opacity = propsOn.opacity ? e : 1;
  const rotate = isOver ? extraMotionAt(ping, [[0, 18], [.26, 22], [.4, 0], [.64, -22], [.82, 0], [1, 0]]) : 0;

  return (
    <DemoCard>
      <DemoStage
        caption="Понятная и перегруженная анимация"
        tall
        hint="При одной длительности сравните, когда удаётся прочитать заголовок."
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
          options={EXAMPLE_MODES}
          value={mode}
          onChange={next => {
            setMode(next);
            if (!clock.playing) clock.seek(duration / 3);
          }}
        />
        <Param label="Длительность" value={duration} min={300} max={1800} step={20} onChange={setDuration} format={(v) => `${Math.round(v)} мс`} />
        <ExtraSettings>
          <StageChip on={propsOn.pos} onClick={() => setPropsOn((s) => ({ ...s, pos: !s.pos }))}>Позиция</StageChip>
          <StageChip on={propsOn.opacity} onClick={() => setPropsOn((s) => ({ ...s, opacity: !s.opacity }))}>Прозрачность</StageChip>
          <StageChip on={propsOn.scale} onClick={() => setPropsOn((s) => ({ ...s, scale: !s.scale }))}>Масштаб</StageChip>
        </ExtraSettings>
        <p className="demo-note">Без анимации панель появляется сразу, без подъёма или постепенного проявления.</p>
      </div>
    </DemoCard>
  );
}
