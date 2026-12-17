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
  type CSSProperties,
  type FC,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { DemoCard, DemoStage, ExtraSettings, Param, Segmented, StageChip } from './ui';
import { clamp01, easeOut, lerp } from './motion';
import './theme3.css';
import { usePrefersReducedMotion } from './useClock';

/* ---------- Общие помощники ---------- */

const STANDARD_EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';
const SPRING_EASE = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

type MotionExample = 'good' | 'bad' | 'none';
const MOTION_EXAMPLES: { value: MotionExample; label: string }[] = [
  { value: 'good', label: 'Хороший' },
  { value: 'bad', label: 'Перебор' },
  { value: 'none', label: 'Без анимации' },
];

const durationText = (value: number, instant: boolean, multiplier = 1) =>
  `${instant ? 0 : Math.round(value * multiplier)} мс`;

function MotionComparison({ good, excessive, instant }: { good: string; excessive: string; instant: string }) {
  return (
    <div className="demo-comparison t3-motion-comparison">
      <dl className="demo-comparison-variants" aria-label="Чем отличаются варианты">
        <div><dt>Хороший</dt><dd>{good}</dd></div>
        <div><dt>Перебор</dt><dd>{excessive}</dd></div>
        <div><dt>Без анимации</dt><dd>{instant}</dd></div>
      </dl>
    </div>
  );
}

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

/* ---------- 3.1 Кнопка и поле: два разных сценария ---------- */

const HOVER_READOUT_ENVELOPE = [
  'Сдвиг −22 px · масштаб 100% · 1200 мс',
];

type ButtonState = 'default' | 'hover' | 'pressed';
type FieldState = 'default' | 'hover' | 'focus';
const BUTTON_STATES: Record<ButtonState, string> = {
  default: 'Обычная', hover: 'Наведение', pressed: 'Нажатие',
};
const FIELD_STATES: Record<FieldState, string> = {
  default: 'Обычное', hover: 'Наведение', focus: 'Фокус',
};

function StateList<T extends string>({ names, active }: { names: Record<T, string>; active: T }) {
  return (
    <ul className="t3-state-list" aria-label="Состояния">
      {(Object.keys(names) as T[]).map((state) => (
        <li key={state} data-active={active === state} aria-current={active === state ? 'true' : undefined}>
          {names[state]}
        </li>
      ))}
    </ul>
  );
}

export const DemoT3HoverPress: FC = () => {
  const reduced = usePrefersReducedMotion();
  const [lift, setLift] = useState(3);
  const [compress, setCompress] = useState(0.96);
  const [dur, setDur] = useState(160);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [fieldHover, setFieldHover] = useState(false);
  const [fieldFocus, setFieldFocus] = useState(false);
  const [example, setExample] = useState<MotionExample>('good');
  const [preview, setPreview] = useState<MotionExample | 'idle'>('idle');
  const previewMode = reduced && preview !== 'idle' ? 'none' : preview;
  const excessive = example === 'bad' && !reduced;
  const instant = example === 'none' || reduced;
  const faceLift = hovered && !pressed ? (excessive ? Math.min(20, lift * 2.7) : lift) : 0;
  const faceScale = !pressed ? 1 : excessive ? Math.max(0.72, 1 - (1 - compress) * 3.6) : compress;
  const twist = excessive ? (pressed ? -6 : hovered ? 4 : 0) : 0;
  const motionDuration = instant ? 0 : excessive ? Math.round(dur * 1.7) : dur;
  const shadow = excessive && (pressed || hovered)
    ? '0 0 0 4px rgba(179, 105, 255, .48), 0 0 24px rgba(255, 88, 161, .69)'
    : pressed
      ? '0 3px 10px rgba(94, 92, 230, 0.4)'
    : hovered
      ? '0 16px 34px rgba(94, 92, 230, 0.5)'
      : '0 8px 20px rgba(94, 92, 230, 0.28)';
  const buttonState: ButtonState = pressed ? 'pressed' : hovered ? 'hover' : 'default';
  const fieldState: FieldState = fieldFocus ? 'focus' : fieldHover ? 'hover' : 'default';
  const transition = (properties: string[]) => instant ? 'none' : properties.map(property =>
    `${property} ${motionDuration}ms ${property === 'transform' && excessive ? SPRING_EASE : STANDARD_EASE}`).join(', ');
  const selectExample = (next: MotionExample) => {
    setExample(next);
    setPreview(reduced ? 'none' : next);
  };
  const cancelPreview = () => setPreview('idle');

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') { cancelPreview(); setPressed(true); }
  };
  const handleKeyUp = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') setPressed(false);
  };

  return (
    <DemoCard>
      <div className="demo-controls t3-mode-preview-controls">
        <Segmented ariaLabel="Характер отклика кнопки и поля" options={MOTION_EXAMPLES} value={example} onChange={selectExample} />
      </div>
      <DemoStage
        caption="Состояния кнопки и поля ввода"
        hint="После короткого показа проверьте состояния сами: удержите кнопку, затем кликните по полю или нажмите Tab, чтобы поставить в него курсор."
        label="Слева кнопка: обычная, наведение, нажатие. Справа поле: обычное, наведение, фокус."
        status={
          <ReadoutSlot options={HOVER_READOUT_ENVELOPE}>
            {previewMode === 'good' ? 'Показ отклика: одно короткое сжатие'
              : previewMode === 'bad' ? 'Показ отклика: рывки и яркая подсветка'
              : previewMode === 'none' ? 'Отклик показан без движения' :
              `Сдвиг ${-Math.round(faceLift)} px · масштаб ${Math.round(faceScale * 100)}% · ${motionDuration} мс`}
          </ReadoutSlot>
        }
      >
        <div className="t3-state-demo" data-variant={example} data-animate={!instant} data-preview={previewMode}>
          <div className="t3-state-example">
            <h4>Кнопка</h4>
            <button
              type="button"
              className="t3-hit-area"
              onPointerEnter={event => { cancelPreview(); setHovered(event.pointerType !== 'touch'); }}
              onPointerLeave={() => { setHovered(false); setPressed(false); }}
              onPointerDown={(event) => { if (event.button === 0) { cancelPreview(); setPressed(true); } }}
              onPointerUp={() => setPressed(false)}
              onPointerCancel={() => setPressed(false)}
              onBlur={() => setPressed(false)}
              onKeyDown={handleKeyDown}
              onKeyUp={handleKeyUp}
            >
              <span className="demo-btn" onAnimationEnd={cancelPreview} style={{
                '--t3-preview-scale': compress,
                '--t3-preview-time': `${Math.max(240, dur * 2.5)}ms`,
                '--t3-overload-time': `${Math.round(1000 + dur * 1.1)}ms`,
                transform: `translateY(${-faceLift}px) scale(${faceScale})${twist ? ` rotate(${twist}deg)` : ''}`,
                boxShadow: shadow,
                transition: transition(['transform', 'box-shadow']),
              } as CSSProperties}>
                Живая кнопка
              </span>
            </button>
            <StateList names={BUTTON_STATES} active={buttonState} />
          </div>
          <div className="t3-state-example">
            <h4><label htmlFor="t3-demo-input">Поле ввода</label></h4>
            <input
              id="t3-demo-input"
              className="t3-state-input"
              type="text"
              placeholder="Ваше имя"
              autoComplete="off"
              onPointerEnter={event => { cancelPreview(); setFieldHover(event.pointerType !== 'touch'); }}
              onPointerLeave={() => setFieldHover(false)}
              onFocus={() => { cancelPreview(); setFieldFocus(true); }}
              onBlur={() => setFieldFocus(false)}
              style={{ transition: transition(['background-color', 'border-color', 'box-shadow']) }}
            />
            <StateList names={FIELD_STATES} active={fieldState} />
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Param label="Длительность отклика" disabled={instant} value={dur} min={60} max={700} step={10} onChange={setDur} format={(v) => durationText(v, instant, excessive ? 1.7 : 1)} />
        <ExtraSettings>
          <Param label="Подъём при наведении" value={lift} min={0} max={14} step={1} onChange={setLift} format={(v) => `${Math.round(v)} px`} />
          <Param label="Сжатие при нажатии" value={compress} min={0.9} max={1} step={0.01} onChange={setCompress} format={(v) => `${Math.round(v * 100)}%`} />
        </ExtraSettings>
      </div>
      <MotionComparison
        good="Короткий подъём и сжатие подтверждают действие, а рамка поля показывает, куда пойдёт ввод."
        excessive="Кнопка наклоняется, подпрыгивает несколько раз и ярко светится. Это отвлекает от действия; яркое свечение поля мешает заметить текст."
        instant="Состояния меняются сразу: нажатие и фокус по-прежнему видны."
      />
    </DemoCard>
  );
};

/* ---------- 3.2 Feedback на действие ---------- */

type FeedbackMode = 'ripple' | 'pulse';

interface Ripple {
  id: number;
  x: number;
  y: number;
  dur: number;
}

export const DemoT3Feedback: FC = () => {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<FeedbackMode>('ripple');
  const [example, setExample] = useState<MotionExample>('good');
  const [dur, setDur] = useState(280);
  const instant = example === 'none' || reduced;
  const excessive = example === 'bad';
  const reactionTime = excessive ? Math.round(dur * 1.6 + 400) : dur;
  const [count, setCount] = useState(0);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const [pulsing, setPulsing] = useState(false);
  const [pulseReplay, setPulseReplay] = useState(0);
  const rippleIdRef = useRef(0);
  const { set: setTimer, clearAll } = useTimers();

  const clearFeedback = useCallback(() => {
    clearAll();
    setRipples([]);
    setPulsing(false);
  }, [clearAll]);

  useEffect(() => {
    if (reduced) clearFeedback();
  }, [reduced, clearFeedback]);

  const handleClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
    setCount((c) => c + 1);
    if (instant) return;
    if (mode === 'ripple') {
      const rect = e.currentTarget.getBoundingClientRect();
      // Клик с клавиатуры (Enter) приходит без координат — волна из центра
      const fromKeyboard = e.detail === 0 && e.clientX === 0 && e.clientY === 0;
      const x = fromKeyboard ? rect.width / 2 : e.clientX - rect.left;
      const y = fromKeyboard ? rect.height / 2 : e.clientY - rect.top;
      const id = ++rippleIdRef.current;
      setRipples((rs) => [...rs.slice(-15), { id, x, y, dur: reactionTime }]);
      setTimer(() => setRipples((rs) => rs.filter((r) => r.id !== id)), reactionTime + (excessive ? 260 : 100));
    } else {
      clearAll();
      setPulsing(true);
      if (excessive) setPulseReplay(v => v + 1);
      setTimer(() => setPulsing(false), excessive ? reactionTime : reactionTime / 2);
    }
  };

  const feedbackDur = reactionTime / 2;
  const noFeedbackNotice = 'Без анимации меняется только счётчик';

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
          <span key={mode === 'pulse' && excessive ? pulseReplay : 0} className="demo-btn" style={{
            animation: pulsing && excessive && !instant ? `t3-feedback-bounce ${reactionTime}ms ease both` : undefined,
            minWidth: 'min(220px, 100%)',
            transform: pulsing ? (excessive ? 'scale(0.84)' : 'scale(0.94)') : 'scale(1)',
            filter: pulsing ? (excessive ? 'brightness(1.75)' : 'brightness(1.25)') : 'brightness(1)',
            transition: instant ? 'none' : `transform ${feedbackDur}ms ${STANDARD_EASE}, filter ${feedbackDur}ms ${STANDARD_EASE}`,
          }}>
            Отправить сообщение
            {ripples.map((r) => (
              <span key={r.id} className={`ripple t3-ripple${excessive ? ' t3-ripple-excessive' : ''}`} aria-hidden="true"
                style={{ left: r.x, top: r.y, '--ripple-duration': `${r.dur}ms` } as CSSProperties} />
            ))}
            {excessive && ripples.flatMap(r =>
              [100, 200].map((delay, index) => (
                <span key={`${r.id}-${delay}`} className={`ripple t3-ripple t3-ripple-echo t3-ripple-echo-${index}`} aria-hidden="true"
                  style={{
                    left: r.x, top: r.y,
                    '--ripple-duration': `${r.dur}ms`,
                    animationDelay: `${delay}ms`,
                  } as CSSProperties} />
              ))
            )}
          </span>
        </button>
        <div className="button-readout">
          <span className="stage-readout" aria-live="polite" style={{ fontVariantNumeric: 'tabular-nums' }}>
            Нажатий: {count}
          </span>
          <ReadoutSlot options={[noFeedbackNotice]} warning>
            {instant ? noFeedbackNotice : ''}
          </ReadoutSlot>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented ariaLabel="Характер отклика на нажатие" options={MOTION_EXAMPLES} value={example}
          onChange={(next) => { clearFeedback(); setExample(next); }} />
        <Param label="Длительность отклика" disabled={instant} value={dur} min={80} max={900} step={10} onChange={setDur} format={(v) => excessive ? durationText(v * 1.6 + 400, instant) : durationText(v, instant)} />
        {!instant && (
          <Segmented
            ariaLabel="Тип отклика на нажатие"
            options={[
              { value: 'ripple', label: 'Волна (Ripple)' },
              { value: 'pulse', label: 'Пульс' },
            ]}
            value={mode}
            onChange={(next) => { clearFeedback(); setMode(next); }}
          />
        )}
      </div>
      <MotionComparison
        good="Короткая волна в точке клика или лёгкий пульс подтверждают, что кнопка приняла действие."
        excessive="Три цветные волны перекрывают кнопку. В режиме «Пульс» она несколько раз подпрыгивает и наклоняется вместо короткого отклика."
        instant="Счётчик обновляется сразу, но на самой кнопке нет подтверждения."
      />
    </DemoCard>
  );
};

/* ---------- 3.3 Loading: ожидание результата ---------- */

type LockMode = 'on' | 'off';

export const DemoT3Loading: FC = () => {
  const reduced = usePrefersReducedMotion();
  const [lock, setLock] = useState<LockMode>('on');
  const [example, setExample] = useState<MotionExample>('good');
  const [waitingForSpinner, setWaitingForSpinner] = useState(false);
  const excessive = example === 'bad' && !reduced;
  const instant = example === 'none' || reduced;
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
            background: loading ? (excessive ? '#592282' : '#174b85') : '#005dbb',
            boxShadow: loading
              ? (excessive ? '0 0 25px 7px rgba(171, 90, 233, .6)' : '0 4px 12px rgba(94, 92, 230, .25)')
              : '0 8px 20px rgba(94, 92, 230, .28)',
            animation: loading && excessive ? `t3-loading-display ${Math.round(600 + dur)}ms ease both` : undefined,
            transition: instant ? 'none' : `background ${dur}ms ${STANDARD_EASE}, box-shadow ${dur}ms ${STANDARD_EASE}`,
          }}
        >
          {loading ? (
            <>
              <span className="demo-spin" aria-hidden="true"
                style={{
                  visibility: excessive && waitingForSpinner ? 'hidden' : 'visible',
                  animation: instant ? 'none' : undefined,
                  animationDuration: excessive ? '420ms' : undefined,
                }} />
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
        <Param label="Длительность перехода" disabled={instant} value={dur} min={100} max={900} step={10} onChange={setDur} format={(v) => durationText(v, instant)} />
        <Segmented
          ariaLabel="Блокировать кнопку на время загрузки"
          options={[
            { value: 'on', label: 'Блокировка: вкл' },
            { value: 'off', label: 'Блокировка: выкл' },
          ]}
          value={lock}
          onChange={setLock}
        />
      </div>
      <MotionComparison
        good="Ожидание видно сразу: меняется подпись, а блокировка защищает от повторной отправки."
        excessive="Кнопка наклоняется и ярко светится, а индикатор всё это время запаздывает."
        instant="Статичный индикатор и надпись появляются сразу. Блокировка работает так же."
      />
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
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<ResultMode>('full');
  const [example, setExample] = useState<MotionExample>('good');
  const excessive = example === 'bad' && !reduced;
  const instant = example === 'none' || reduced;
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
  const resultBounceMs = Math.round(dur * 1.6 + 350);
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
              transform: 'scale(1)',
              animation: isResult && excessive ? `t3-result-bounce ${resultBounceMs}ms ease` : undefined,
              boxShadow: isResult
                ? op === 'success'
                  ? (excessive ? '0 0 32px 10px rgba(52, 199, 89, .68)' : '0 10px 26px rgba(52, 199, 89, .45)')
                  : (excessive ? '0 0 32px 10px rgba(255, 59, 48, .68)' : '0 10px 26px rgba(255, 59, 48, .45)')
                : '0 8px 20px rgba(94, 92, 230, .28)',
              transition: instant ? 'none' : `background ${dur}ms ${STANDARD_EASE}, transform ${dur}ms ${excessive ? SPRING_EASE : STANDARD_EASE}, box-shadow ${dur}ms ${STANDARD_EASE}`,
            }}
          >
            {op === 'loading' && (
              <>
                <span className="demo-spin" aria-hidden="true" style={instant ? { animation: 'none' } : undefined} />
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
                  transition: instant ? 'none' : 'background 120ms',
                }}
              >
                <b>{c.key}</b>
                <span className={`led${c.on ? ' on' : ''}`} style={instant ? { transition: 'none' } : undefined} />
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
        <Param label="Длительность смены состояния" disabled={instant} value={dur} min={80} max={900} step={10} onChange={setDur} format={(v) => durationText(v, instant)} />
        <Segmented
          ariaLabel="Каналы показа результата"
          options={[
            { value: 'full', label: 'Иконка + текст' },
            { value: 'color', label: 'Только цвет' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </div>
      <MotionComparison
        good="Спокойная смена фона сопровождает результат, а подпись и знак сообщают, что произошло."
        excessive="Кнопка несколько раз прыгает, наклоняется и ярко светится: читать итог приходится в движении."
        instant="Результат появляется сразу. С текстом и знаком он понятен и без перехода."
      />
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
  const instant = example === 'none' || reduced;
  const excessive = example === 'bad' && !reduced;
  const pulseDuration = excessive ? Math.round(pulseDur * 2.625) : pulseDur;
  const likes = liked ? 129 : 128;
  const [scale, setScale] = useState(1);
  const [tilt, setTilt] = useState(0);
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
    setTilt(0);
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
      if (excessivePulse) setTilt(18 * (1 - p) * Math.sin(Math.PI * 6 * p));
      if (p < 1) {
        pulseRafRef.current = requestAnimationFrame(step);
      } else {
        setScale(1);
        setTilt(0);
        setScaleTransition(`transform 160ms ${SPRING_EASE}`);
        pulseRafRef.current = null;
      }
    };
    pulseRafRef.current = requestAnimationFrame(step);
  }, []);

  /** У каждой искры свой угол, дистанция и задержка старта. */
  const spawnSparks = useCallback((n = 7) => {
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
    }, 580 + n * 14);
  }, [setTimer]);

  const clearLikeEffects = useCallback(() => {
    clearAll();
    if (pulseRafRef.current !== null) {
      cancelAnimationFrame(pulseRafRef.current);
      pulseRafRef.current = null;
    }
    if (sparkRafRef.current !== null) {
      cancelAnimationFrame(sparkRafRef.current);
      sparkRafRef.current = null;
    }
    setScale(1);
    setTilt(0);
    setSparks([]);
    setPlus(false);
    setPop(false);
    setBurst(false);
  }, [clearAll]);

  useEffect(() => {
    if (reduced) clearLikeEffects();
  }, [clearLikeEffects, reduced]);

  const handleLike = () => {
    if (instant) {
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
      runPulse(pulseDuration, true);
      if (sparksOn) spawnSparks(15);
      return;
    }
    if (!liked) {
      setLiked(true);
      runPulse(pulseDuration);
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
      setTilt(0);
    }
  };

  return (
    <DemoCard>
      <DemoStage
        caption="Нажатие → отклик → результат"
        hint="Поставьте и снимите лайк. Сравните, не отвлекает ли эффект от заливки сердца и счётчика."
        label="Демонстрация микроинтеракции лайка: сжатие, заливка сердца, короткий пульс, счётчик и искры"
        status={instant ? 'Без анимации · сравните итог' : `Пульс ${pulseDuration} мс · искры ${sparksOn ? 'вкл' : 'выкл'}`}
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
                transition: instant ? 'none' : 'box-shadow 160ms',
              }}
            >
              <span
                style={{
                  display: 'block',
                  transform: `scale(${scale.toFixed(3)})${tilt ? ` rotate(${tilt.toFixed(2)}deg)` : ''}`,
                  transition: instant ? 'none' : scaleTransition,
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
                    transition: instant ? 'none' : `fill-opacity 220ms ${STANDARD_EASE}, stroke-width 220ms ${STANDARD_EASE}`,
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
                transition: instant ? 'none' : `transform 300ms cubic-bezier(0, 0, 0.58, 1), opacity 300ms`,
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
                transition: instant ? 'none' : `transform 170ms ${SPRING_EASE}`,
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
        <Segmented ariaLabel="Характер отклика лайка" options={MOTION_EXAMPLES} value={example}
          onChange={(next) => {
            clearLikeEffects();
            setExample(next);
          }} />
        <Param label="Длительность пульса" disabled={instant} value={pulseDur} min={150} max={1200} step={10} onChange={setPulseDur} format={(v) => durationText(v, instant, excessive ? 2.625 : 1)} />
        {!instant && (
          <ExtraSettings>
            <StageChip on={sparksOn} onClick={() => {
              if (sparksOn) {
                if (sparkRafRef.current !== null) {
                  cancelAnimationFrame(sparkRafRef.current);
                  sparkRafRef.current = null;
                }
                setSparks([]);
                setBurst(false);
              }
              setSparksOn((v) => !v);
            }} title="Разлетаются ли искры при лайке">
              Разлёт искр
            </StageChip>
          </ExtraSettings>
        )}
      </div>
      <MotionComparison
        good="Один пульс отмечает новый лайк, после него заливка и счётчик остаются на месте."
        excessive="Сердце раскачивается и трижды пульсирует, а при включённых искрах их становится пятнадцать. Такой салют повторяется даже при снятии лайка."
        instant="Сердце и число обновляются сразу, без пульса и искр."
      />
    </DemoCard>
  );
};
