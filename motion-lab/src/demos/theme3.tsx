/* ============================================================
   Motion Lab — Тема 3: Кнопки и интерактивность. Демо-компоненты.
   Все демо реагируют на реальный пользовательский ввод:
   состояния hover / press / loading / result управляются
   событиями мыши, указателя и клавиатуры, а не проигрыванием.
   ============================================================ */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FC,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { Button } from '../components/ui/Kit';
import { DemoCard, DemoStage, Param, Segmented, StageChip } from './ui';
import { clamp01, easeOut, lerp } from './motion';
import './theme3.css';
import { usePrefersReducedMotion } from './useClock';

/* ---------- Общие помощники ---------- */

const STANDARD_EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
const SPRING_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

type MotionExample = 'good' | 'bad';
const MOTION_EXAMPLES: { value: MotionExample; label: string }[] = [
  { value: 'good', label: 'Хороший пример' },
  { value: 'bad', label: 'Плохой пример' },
];

/** setTimeout-таймеры с автоматической очисткой при размонтировании */
function useTimers() {
  const idsRef = useRef<number[]>([]);
  const set = useCallback((fn: () => void, delay: number) => {
    const id = window.setTimeout(() => {
      idsRef.current = idsRef.current.filter((item) => item !== id);
      fn();
    }, delay);
    idsRef.current.push(id);
    return id;
  }, []);
  const clearAll = useCallback(() => {
    idsRef.current.forEach((id) => window.clearTimeout(id));
    idsRef.current = [];
  }, []);
  useEffect(() => clearAll, [clearAll]);
  return { set, clearAll };
}

// Let the longest localized option size its own slot. Hidden text is only
// used for layout; screen readers get the current state exactly once.
function ReadoutSlot({ options, children, warning = false, live = false }: {
  options: readonly string[];
  children: string;
  warning?: boolean;
  live?: boolean;
}) {
  return (
    <span className={`t3-readout-slot ${warning ? 'button-warning' : 'stage-readout'}`}>
      {options.map((text) => <span key={text} className="t3-readout-reserve" aria-hidden="true">{text}</span>)}
      <span aria-live={live ? 'polite' : undefined}>{children}</span>
    </span>
  );
}

/* ---------- 3.1 Hover и press: состояния кнопки ---------- */

const HOVER_READOUT_ENVELOPE = [
  'Сдвиг −14 px · масштаб 100% · 700 мс',
];

export const DemoT3HoverPress: FC = () => {
  const reduced = usePrefersReducedMotion();
  const [lift, setLift] = useState(3);
  const [compress, setCompress] = useState(0.96);
  const [dur, setDur] = useState(160);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const focusTarget = useRef<HTMLButtonElement>(null);

  const [example, setExample] = useState<MotionExample>('good');
  const abrupt = example === 'bad';
  const faceLift = hovered && !pressed ? lift : 0;
  const motionDuration = reduced || abrupt ? 0 : dur;
  const idle = !hovered && !pressed && !focused;
  const shadow = pressed
    ? '0 3px 10px rgba(94, 92, 230, 0.4)'
    : hovered
      ? '0 16px 34px rgba(94, 92, 230, 0.5)'
      : '0 8px 20px rgba(94, 92, 230, 0.28)';
  const transform = `translateY(${-faceLift}px) scale(${pressed ? compress.toFixed(2) : 1})`;

  const rows = [
    { key: 'idle', on: idle },
    { key: 'hover', on: hovered && !pressed },
    { key: 'active', on: pressed },
    { key: 'focus', on: focused },
  ];

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') setPressed(true);
  };
  const handleKeyUp = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') setPressed(false);
  };

  return (
    <DemoCard>
      <DemoStage
        caption="Состояния кнопки в реальном времени"
        hint="Сравните, как начинается сжатие: плавно или сразу. Рамка фокуса видна в обоих примерах."
        label="Демонстрация состояний кнопки: idle, hover, active, focus"
        status={
          <ReadoutSlot options={HOVER_READOUT_ENVELOPE}>
            {`Сдвиг ${-faceLift} px · масштаб ${pressed ? Math.round(compress * 100) : 100}% · ${motionDuration} мс`}
          </ReadoutSlot>
        }
      >
        <div className="button-inspector">
          <button
            type="button"
            className="t3-hit-area t3-focus-target"
            ref={focusTarget}
            onPointerEnter={event => setHovered(event.pointerType !== 'touch')}
            onPointerLeave={() => {
              setHovered(false);
              setPressed(false);
            }}
            onPointerDown={() => setPressed(true)}
            onPointerUp={() => setPressed(false)}
            onPointerCancel={() => setPressed(false)}
            onFocus={() => setFocused(true)}
            onBlur={() => { setFocused(false); setPressed(false); }}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
          >
            <span className="demo-btn" style={{
              transform,
              boxShadow: shadow,
              transition: motionDuration === 0 ? 'none' : `transform ${dur}ms ${STANDARD_EASE}, box-shadow ${dur}ms ${STANDARD_EASE}`,
            }}>
              Живая кнопка
            </span>
          </button>
          <div className="state-inspector" aria-hidden="true">
            {rows.map((r) => (
              <div
                key={r.key}
                className="state-row"
                style={{
                  background: r.on ? 'rgba(255, 59, 0, 0.14)' : 'transparent',
                  borderRadius: 'var(--ui-tag)',
                  padding: '5px 10px',
                  transition: 'background 120ms',
                }}
              >
                <b>{r.key}</b>
                <span className={`led${r.on ? ' on' : ''}`} />
              </div>
            ))}
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Button type="button" variant="secondary" onClick={() => focusTarget.current?.focus()}>
          Показать фокус
        </Button>
        <Segmented ariaLabel="Характер отклика кнопки" options={MOTION_EXAMPLES} value={example} onChange={setExample} />
        <Param label="Подъём при наведении" value={lift} min={0} max={14} step={1} onChange={setLift} format={(v) => `${Math.round(v)} px`} />
        <Param label="Сжатие при нажатии" value={compress} min={0.9} max={1} step={0.01} onChange={setCompress} format={(v) => `${Math.round(v * 100)}%`} />
        <Param label="Длительность отклика" disabled={abrupt} value={dur} min={60} max={700} step={10} onChange={setDur} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
};

/* ---------- 3.2 Feedback на действие ---------- */

type FeedbackMode = 'ripple' | 'pulse' | 'none';

interface Ripple {
  id: number;
  x: number;
  y: number;
}

export const DemoT3Feedback: FC = () => {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<FeedbackMode>('ripple');
  const [dur, setDur] = useState(280);
  const [count, setCount] = useState(0);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [pulsing, setPulsing] = useState(false);
  const rippleIdRef = useRef(0);
  const { set: setTimer, clearAll } = useTimers();

  const handleClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
    setCount((c) => c + 1);
    if (mode === 'none' || reduced) return;
    if (mode === 'ripple') {
      const rect = e.currentTarget.getBoundingClientRect();
      // Клик с клавиатуры (Enter) приходит без координат — волна из центра
      const fromKeyboard = e.detail === 0 && e.clientX === 0 && e.clientY === 0;
      const x = fromKeyboard ? rect.width / 2 : e.clientX - rect.left;
      const y = fromKeyboard ? rect.height / 2 : e.clientY - rect.top;
      const id = ++rippleIdRef.current;
      setRipples((rs) => [...rs, { id, x, y }]);
      setTimer(() => setRipples((rs) => rs.filter((r) => r.id !== id)), dur + 100);
    } else {
      clearAll();
      setPulsing(true);
      setTimer(() => setPulsing(false), dur / 2);
    }
  };

  const feedbackDur = dur / 2;
  const noFeedbackNotice = 'Действие без отклика — «мёртвая» кнопка';

  return (
    <DemoCard>
      <DemoStage
        caption="Отклик на нажатие"
        hint={reduced ? 'В системе включено уменьшение движения. Счётчик работает без волны и пульса.' : 'Нажмите кнопку. Счётчик работает даже без анимации.'}
        label="Демонстрация мгновенного отклика кнопки: ripple, пульс или его отсутствие"
      >
        <button
          type="button"
          className="t3-hit-area"
          onClick={handleClick}
        >
          <span className="demo-btn" style={{
            minWidth: 'min(220px, 100%)',
            transform: pulsing ? 'scale(0.94)' : 'scale(1)',
            filter: pulsing ? 'brightness(1.4)' : 'brightness(1)',
            transition: `transform ${feedbackDur}ms ${STANDARD_EASE}, filter ${feedbackDur}ms ${STANDARD_EASE}, background 160ms`,
          }}>
            Отправить сообщение
            {ripples.map((r) => (
              <span key={r.id} className="ripple" style={{ left: r.x, top: r.y, animationDuration: `${dur}ms` }} />
            ))}
          </span>
        </button>
        <div className="button-readout">
          <span className="stage-readout" aria-live="polite" style={{ fontVariantNumeric: 'tabular-nums' }}>
            Нажатий: {count}
          </span>
          <ReadoutSlot options={[noFeedbackNotice]} warning>
            {mode === 'none' ? noFeedbackNotice : ''}
          </ReadoutSlot>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Тип отклика на нажатие"
          options={[
            { value: 'ripple', label: 'Ripple' },
            { value: 'pulse', label: 'Пульс' },
            { value: 'none', label: 'Без отклика' },
          ]}
          value={mode}
          onChange={(next) => { clearAll(); setRipples([]); setPulsing(false); setMode(next); }}
        />
        <Param label="Длительность отклика" value={dur} min={80} max={900} step={10} onChange={setDur} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
};

/* ---------- 3.3 Loading: ожидание результата ---------- */

type LockMode = 'on' | 'off';

export const DemoT3Loading: FC = () => {
  const [lock, setLock] = useState<LockMode>('on');
  const [example, setExample] = useState<MotionExample>('good');
  const [waitingForSpinner, setWaitingForSpinner] = useState(false);
  const spinnerLate = example === 'bad';
  const [dur, setDur] = useState(200);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(0);
  const [dupes, setDupes] = useState(0);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const startRef = useRef(0);
  const { set: setTimer } = useTimers();
  const duplicateNotice = 'Дубликаты: кнопку нажали во время отправки';

  const beginSend = () => {
    startRef.current = performance.now();
    setLoading(true);
    setWaitingForSpinner(true);
    setTimer(() => setWaitingForSpinner(false), 900);
    setSent((s) => s + 1);
    setTimer(() => {
      setLoading(false);
      setLastMs(Math.round(performance.now() - startRef.current));
    }, 1200 + Math.random() * 800);
  };

  const handleClick = () => {
    if (loading) {
      // Блокировка выключена: нажатие во время отправки — дубликат
      setDupes((d) => d + 1);
      setSent((s) => s + 1);
      return;
    }
    beginSend();
  };

  return (
    <DemoCard>
      <DemoStage
        caption="Блокировка на время отправки"
        hint="Сравните, когда появляется спиннер. Отдельно отключите блокировку и проверьте повторное нажатие."
        label="Демонстрация состояния загрузки кнопки со спиннером и блокировкой повторных нажатий"
      >
        <button
          type="button"
          className="demo-btn"
          onClick={handleClick}
          disabled={loading && lock === 'on'}
          aria-busy={loading}
          style={{
            minWidth: 'min(210px, 100%)', opacity: 1,
            background: loading ? '#174b85' : '#005dbb',
            boxShadow: loading ? '0 4px 12px rgba(94, 92, 230, 0.25)' : '0 8px 20px rgba(94, 92, 230, 0.28)',
            transition: `background ${dur}ms ${STANDARD_EASE}, box-shadow ${dur}ms ${STANDARD_EASE}, transform ${dur}ms ${STANDARD_EASE}, opacity 160ms`,
          }}
        >
          {loading ? (
            <>
              <span className="demo-spin" aria-hidden="true" style={spinnerLate && waitingForSpinner ? { visibility: 'hidden', animationPlayState: 'paused' } : undefined} />
              Отправляем…
            </>
          ) : (
            'Отправить форму'
          )}
        </button>
        <div className="button-readout">
          <span className="stage-readout" aria-live="polite" style={{ fontVariantNumeric: 'tabular-nums' }}>
            Отправок: {sent}
            {dupes > 0 ? ` · дубликатов: ${dupes}` : ''}
          </span>
          <ReadoutSlot options={['Последняя операция: 9999 мс']}>
            {lastMs !== null && !loading ? `Последняя операция: ${lastMs} мс` : ''}
          </ReadoutSlot>
          <ReadoutSlot options={[duplicateNotice]} warning>
            {dupes > 0 ? duplicateNotice : ''}
          </ReadoutSlot>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented ariaLabel="Появление спиннера" options={MOTION_EXAMPLES} value={example} onChange={setExample} />
        <Segmented
          ariaLabel="Блокировать кнопку на время загрузки"
          options={[
            { value: 'on', label: 'Блокировка: вкл' },
            { value: 'off', label: 'Блокировка: выкл' },
          ]}
          value={lock}
          onChange={setLock}
        />
        <Param label="Длительность перехода" value={dur} min={100} max={900} step={10} onChange={setDur} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
};

/* ---------- 3.4 Success и error после операции ---------- */

type ResultMode = 'full' | 'color';
type OpState = 'idle' | 'loading' | 'success' | 'error';

const OP_STATE_READOUT: Record<OpState, string> = {
  idle: 'Кнопка готова к запуску',
  loading: 'Операция выполняется…',
  success: 'Успех: операция завершена',
  error: 'Ошибка: операция не удалась',
};
const OP_RESULT_NOTICE = 'По одному цвету трудно отличить результаты';

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 8.6 6.4 12 13 4.6" />
  </svg>
);

const CrossIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <path d="M4.2 4.2 11.8 11.8" />
    <path d="M11.8 4.2 4.2 11.8" />
  </svg>
);

export const DemoT3SuccessError: FC = () => {
  const [mode, setMode] = useState<ResultMode>('full');
  const [example, setExample] = useState<MotionExample>('good');
  const abrupt = example === 'bad';
  const [dur, setDur] = useState(240);
  const [op, setOp] = useState<OpState>('idle');
  const [runs, setRuns] = useState(0);
  const { set: setTimer, clearAll } = useTimers();

  const startOperation = () => {
    if (op !== 'idle') return;
    clearAll();
    setRuns((r) => r + 1);
    setOp('loading');
    setTimer(() => {
      setOp(runs % 2 === 0 ? 'success' : 'error');
      setTimer(() => setOp('idle'), 2500);
    }, 1400);
  };

  const isResult = op === 'success' || op === 'error';
  const bg = op === 'success' ? '#157141' : op === 'error' ? '#b32924' : op === 'loading' ? '#174b85' : '#005dbb';

  const channels = [
    { key: 'Иконка', on: isResult && mode === 'full' },
    { key: 'Текст', on: isResult && mode === 'full' },
    { key: 'Цвет', on: isResult },
  ];

  return (
    <DemoCard>
      <DemoStage
        caption="Три канала результата: иконка · текст · цвет"
        hint="Запустите операцию дважды: сначала увидите успех, затем ошибку. После каждого результата кнопка вернётся в исходное состояние."
        label="Демонстрация показа результата операции иконкой, текстом и цветом"
      >
        <div className="button-inspector">
          <button
            type="button"
            className="demo-btn"
            onClick={startOperation}
            disabled={op !== 'idle'}
            aria-busy={op === 'loading'}
            style={{
              minWidth: 'min(230px, 100%)', opacity: 1,
              background: bg,
              transform: isResult ? 'scale(1.04)' : 'scale(1)',
              boxShadow: isResult
                ? op === 'success'
                  ? '0 10px 26px rgba(52, 199, 89, 0.45)'
                  : '0 10px 26px rgba(255, 59, 48, 0.45)'
                : '0 8px 20px rgba(94, 92, 230, 0.28)',
              transition: abrupt ? 'none' : `background ${dur}ms ${STANDARD_EASE}, transform ${dur}ms ${STANDARD_EASE}, box-shadow ${dur}ms ${STANDARD_EASE}, opacity 160ms`,
            }}
          >
            {op === 'loading' && (
              <>
                <span className="demo-spin" aria-hidden="true" />
                Отправляем…
              </>
            )}
            {op === 'idle' && 'Выполнить операцию'}
            {op === 'success' && mode === 'full' && (
              <>
                <CheckIcon /> Готово
              </>
            )}
            {op === 'error' && mode === 'full' && (
              <>
                <CrossIcon /> Ошибка
              </>
            )}
            {isResult && mode === 'color' && 'Выполнить операцию'}
          </button>
          <div className="state-inspector" aria-hidden="true">
            {channels.map((c) => (
              <div
                key={c.key}
                className="state-row"
                style={{
                  background: c.on ? 'rgba(255, 59, 0, 0.14)' : 'transparent',
                  borderRadius: 'var(--ui-tag)',
                  padding: '5px 10px',
                  transition: 'background 120ms',
                }}
              >
                <b>{c.key}</b>
                <span className={`led${c.on ? ' on' : ''}`} />
              </div>
            ))}
          </div>
        </div>
        <div className="button-readout">
          <ReadoutSlot options={Object.values(OP_STATE_READOUT)} live>{OP_STATE_READOUT[op]}</ReadoutSlot>
          <span className="stage-readout" style={{ fontVariantNumeric: 'tabular-nums' }}>
            Операций: {runs}
          </span>
          <ReadoutSlot options={[OP_RESULT_NOTICE]} warning>
            {mode === 'color' && isResult ? OP_RESULT_NOTICE : ''}
          </ReadoutSlot>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented ariaLabel="Характер перехода к результату" options={MOTION_EXAMPLES} value={example} onChange={setExample} />
        <Segmented
          ariaLabel="Каналы показа результата"
          options={[
            { value: 'full', label: 'Иконка + текст' },
            { value: 'color', label: 'Только цвет' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Param label="Длительность смены состояния" disabled={abrupt} value={dur} min={80} max={900} step={10} onChange={setDur} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </DemoCard>
  );
};

/* ---------- 3.5 Микроинтеракция «лайк» ---------- */

interface Spark {
  id: number;
  dx: number;
  dy: number;
  delay: number;
  color: string;
  size: number;
}

const SPARK_COLORS = ['#ff5c7a', '#ffd166', '#ff3b00', '#f4f1eb'];
const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

const LIKE_CAPTIONS = ['лайков · контур', 'лайков · сердце залито'] as const;

export const DemoT3Micro: FC = () => {
  const [pulseDur, setPulseDur] = useState(320);
  const reduced = usePrefersReducedMotion();
  const [sparksOn, setSparksOn] = useState(true);
  const [liked, setLiked] = useState(false);
  const [example, setExample] = useState<MotionExample>('good');
  const excessive = example === 'bad';
  const likes = liked ? 129 : 128;
  const [scale, setScale] = useState(1);
  const [scaleTransition, setScaleTransition] = useState(`transform 160ms ${SPRING_EASE}`);
  const [pop, setPop] = useState(false);
  const [plus, setPlus] = useState(false);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const [burst, setBurst] = useState(false);
  const [hovered, setHovered] = useState(false);

  const pulseRafRef = useRef<number | null>(null);
  const sparkIdRef = useRef(0);
  const sparkRafRef = useRef<number | null>(null);
  const { set: setTimer, clearAll } = useTimers();

  useEffect(
    () => () => {
      if (pulseRafRef.current !== null) cancelAnimationFrame(pulseRafRef.current);
      if (sparkRafRef.current !== null) cancelAnimationFrame(sparkRafRef.current);
    },
    [],
  );

  /** Same three transitions as Like in the Figma assignment: 70 + 160 + 160 ms by default. */
  const runPulse = useCallback((duration: number, excessivePulse = false) => {
    if (pulseRafRef.current !== null) cancelAnimationFrame(pulseRafRef.current);
    const t0 = performance.now();
    const pressMs = 70;
    setScaleTransition('none');
    const step = (now: number) => {
      const elapsed = Math.max(0, now - t0);
      if (elapsed < pressMs) {
        setScale(lerp(1, 0.9, easeOut(elapsed / pressMs)));
        pulseRafRef.current = requestAnimationFrame(step);
        return;
      }
      const p = clamp01((elapsed - pressMs) / duration);
      const phase = (p * 3) % 1;
      const s = excessivePulse
        ? 1 + (0.66 - 0.2 * p) * Math.sin(Math.PI * phase)
        : p < 0.5 ? lerp(0.9, 1.15, easeOut(p * 2)) : lerp(1.15, 1, easeOut(p * 2 - 1));
      setScale(s);
      if (p < 1) {
        pulseRafRef.current = requestAnimationFrame(step);
      } else {
        setScale(1);
        setScaleTransition(`transform 160ms ${SPRING_EASE}`);
        pulseRafRef.current = null;
      }
    };
    pulseRafRef.current = requestAnimationFrame(step);
  }, []);

  /** Семь искр: у каждой свой угол, дистанция и задержка старта */
  const spawnSparks = useCallback(() => {
    const n = 7;
    const arr: Spark[] = [];
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2 + (Math.random() * 0.5 - 0.25);
      const dist = 26 + Math.random() * 22;
      arr.push({
        id: ++sparkIdRef.current,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist,
        delay: i * 14,
        color: SPARK_COLORS[i % SPARK_COLORS.length],
        size: 4 + Math.random() * 3,
      });
    }
    setBurst(false);
    setSparks(arr);
    // Два кадра: сначала фиксируем стартовые позиции, затем запускаем разлёт
    sparkRafRef.current = requestAnimationFrame(() => {
      sparkRafRef.current = requestAnimationFrame(() => {
        sparkRafRef.current = null;
        setBurst(true);
      });
    });
    setTimer(() => {
      setSparks([]);
      setBurst(false);
    }, 680);
  }, [setTimer]);

  useEffect(() => {
    if (!reduced) return;
    clearAll();
    if (pulseRafRef.current !== null) cancelAnimationFrame(pulseRafRef.current);
    if (sparkRafRef.current !== null) cancelAnimationFrame(sparkRafRef.current);
    setScale(1);
    setSparks([]);
    setPlus(false);
    setPop(false);
    setBurst(false);
  }, [clearAll, reduced]);

  const handleLike = () => {
    if (reduced) {
      setLiked(value => !value);
      return;
    }
    clearAll();
    if (sparkRafRef.current !== null) {
      cancelAnimationFrame(sparkRafRef.current);
      sparkRafRef.current = null;
    }
    setSparks([]);
    setBurst(false);
    if (excessive) {
      setLiked(value => !value);
      setPlus(false);
      setPop(false);
      runPulse(840, true);
      if (sparksOn) spawnSparks();
      return;
    }
    if (!liked) {
      setLiked(true);
      runPulse(pulseDur);
      if (sparksOn) spawnSparks();
      setPop(true);
      setTimer(() => setPop(false), 170);
      setPlus(true);
      setTimer(() => setPlus(false), 640);
    } else {
      // Обратный переход нарочно сдержаннее: без искр и без pop
      if (pulseRafRef.current !== null) {
        cancelAnimationFrame(pulseRafRef.current);
        pulseRafRef.current = null;
      }
      setLiked(false);
      setPlus(false);
      setPop(false);
      setScaleTransition(`transform 150ms ${STANDARD_EASE}`);
      setScale(1);
    }
  };

  return (
    <DemoCard>
      <DemoStage
        caption="Нажатие → отклик → результат"
        hint="Поставьте и снимите лайк. Сравните, не отвлекает ли эффект от заливки сердца и счётчика."
        label="Демонстрация микроинтеракции лайка: сжатие, заливка сердца, короткий пульс, счётчик и искры"
        status={reduced ? 'Без движения · сравните итог' : `Пульс ${excessive ? 840 : pulseDur} мс · искры ${sparksOn ? 'вкл' : 'выкл'}`}
      >
        <div className="t3-like">
          <div className="t3-like-button">
            <button
              type="button"
              className="demo-btn"
              onClick={handleLike}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              aria-pressed={liked}
              aria-label={liked ? 'Убрать лайк' : 'Поставить лайк'}
              style={{
                background: 'transparent',
                padding: 14,
                minWidth: 0,
                boxShadow: hovered ? '0 0 0 2px rgba(255, 92, 122, 0.45)' : '0 0 0 2px rgba(255, 255, 255, 0.14)',
                transition: 'box-shadow 160ms',
              }}
            >
              <span
                style={{
                  display: 'block',
                  transform: `scale(${scale.toFixed(3)})`,
                  transition: scaleTransition,
                  willChange: 'transform',
                }}
              >
                <svg
                  width={34}
                  height={34}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  style={{
                    display: 'block',
                    fill: '#ff5c7a',
                    fillOpacity: liked ? 1 : 0,
                    stroke: '#ff5c7a',
                    strokeWidth: liked ? 1.5 : 2,
                    strokeLinejoin: 'round',
                    transition: `fill-opacity 220ms ${STANDARD_EASE}, stroke-width 220ms ${STANDARD_EASE}`,
                  }}
                >
                  <path d={HEART_PATH} />
                </svg>
              </span>
            </button>
            {sparks.map((s) => (
              <span
                key={s.id}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '46%',
                  width: s.size,
                  height: s.size,
                  borderRadius: '50%',
                  background: s.color,
                  transform: burst
                    ? `translate(calc(-50% + ${s.dx}px), calc(-50% + ${s.dy}px)) scale(0.2)`
                    : 'translate(-50%, -50%) scale(1)',
                  opacity: burst ? 0 : 0.9,
                  transition: `transform 440ms cubic-bezier(0, 0, 0.58, 1) ${s.delay}ms, opacity 440ms linear ${s.delay}ms`,
                  pointerEvents: 'none',
                }}
              />
            ))}
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '50%',
                top: -14,
                transform: plus ? 'translate(-50%, -16px)' : 'translate(-50%, 0)',
                opacity: plus ? 1 : 0,
                transition: `transform 300ms cubic-bezier(0, 0, 0.58, 1), opacity 300ms`,
                fontWeight: 700,
                fontSize: 13,
                color: '#ff5c7a',
                pointerEvents: 'none',
              }}
            >
              +1
            </span>
          </div>
          <div className="t3-like-readout">
            <span
              style={{
                display: 'inline-block',
                transformOrigin: 'left center',
                transform: pop ? 'scale(1.35)' : 'scale(1)',
                transition: `transform 170ms ${SPRING_EASE}`,
                fontWeight: 700,
                fontSize: 26,
                color: 'var(--stage-text)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {likes}
            </span>
            <ReadoutSlot options={LIKE_CAPTIONS}>{LIKE_CAPTIONS[liked ? 1 : 0]}</ReadoutSlot>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented ariaLabel="Характер отклика лайка" options={MOTION_EXAMPLES} value={example} onChange={setExample} />
        <Param label="Длительность пульса" disabled={excessive} value={pulseDur} min={150} max={1200} step={10} onChange={setPulseDur} format={(v) => `${Math.round(v)} мс`} />
        <StageChip on={sparksOn} onClick={() => setSparksOn((v) => !v)} title="Разлетаются ли искры при лайке">
          Разлёт искр
        </StageChip>
      </div>
    </DemoCard>
  );
};
