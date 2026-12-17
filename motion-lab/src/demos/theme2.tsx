/* PAIT Lab — Кривые и скорость. График и пример читают одну шкалу времени. */
import { useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useClock, usePrefersReducedMotion } from './useClock';
import { DemoCard, DemoStage, PlaybackBar, Param } from './ui';
import { type CurvePreset, type EasingFn, getPreset, backPreset } from './motion';
import './theme2.css';

const WIDTH = 352;
const HEIGHT = 222;
const PAD = { left: 57, right: 24, top: 23, bottom: 56 };
const INNER_W = WIDTH - PAD.left - PAD.right;
const INNER_H = HEIGHT - PAD.top - PAD.bottom;
const AXIS_Y = HEIGHT - PAD.bottom;
const xAt = (v: number) => PAD.left + v * INNER_W;
const yAt = (v: number, max: number) => PAD.top + (1 - v / max) * INNER_H;
const pct = (p: number) => `${Math.round(p * 100)}%`;

function buildCurvePath(fn: EasingFn, yMax: number) {
  return `M ${Array.from({ length: 97 }, (_, i) => {
    const t = i / 96;
    return `${xAt(t).toFixed(2)},${yAt(fn(t), yMax).toFixed(2)}`;
  }).join(' L ')}`;
}

function CurveGraph({ preset, time, progress }: { preset: CurvePreset; time: number; progress: number }) {
  // Достаточно места и для графика перелёта, и для управляющих точек Безье.
  const yMax = preset.id === 'spring' ? 1.84 : 1.13;
  const path = useMemo(() => buildCurvePath(preset.fn, yMax), [preset, yMax]);
  const y = (v: number) => yAt(v, yMax);
  const [p1x, p1y, p2x, p2y] = preset.bezier;
  const mx = xAt(time);
  const my = y(progress);
  const yTicks = preset.id === 'spring' ? [.5, 1, 1.5] : [.5, 1];

  return (
    <svg className="curve-graph" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      {yTicks.map(v => (
        <line key={v} className={v === 1 ? 'curve-goal' : 'curve-grid'} x1={PAD.left} y1={y(v)} x2={xAt(1)} y2={y(v)} />
      ))}
      {[.25, .5, .75].map(v => (
        <line key={v} className="curve-grid" x1={xAt(v)} y1={PAD.top} x2={xAt(v)} y2={AXIS_Y} />
      ))}
      <line className="curve-axis" x1={PAD.left} y1={AXIS_Y} x2={xAt(1)} y2={AXIS_Y} />
      <line className="curve-axis" x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={AXIS_Y} />
      {preset.id !== 'linear' && (
        <g>
          <line className="curve-construction" x1={xAt(0)} y1={y(0)} x2={xAt(p1x)} y2={y(p1y)} />
          <line className="curve-construction" x1={xAt(1)} y1={y(1)} x2={xAt(p2x)} y2={y(p2y)} />
          <circle className="curve-handle" cx={xAt(p1x)} cy={y(p1y)} r={3.5} />
          <circle className="curve-handle" cx={xAt(p2x)} cy={y(p2y)} r={3.5} />
        </g>
      )}
      <path d={path} className="curve-path" />
      <line className="curve-projection" x1={mx} y1={AXIS_Y} x2={mx} y2={my} />
      <line className="curve-projection" x1={PAD.left} y1={my} x2={mx} y2={my} />
      <circle className="curve-marker" cx={mx} cy={my} r={5} data-curve-time={time} data-curve-progress={progress} />
      {[0, .5, 1].map(v => (
        <text key={v} x={xAt(v)} y={AXIS_Y + 23} textAnchor="middle">{pct(v)}</text>
      ))}
      {yTicks.map(v => (
        <text key={v} x={PAD.left - 7} y={y(v) + 4} textAnchor="end">{pct(v)}</text>
      ))}
      <text x={(PAD.left + xAt(1)) / 2} y={HEIGHT - 8} textAnchor="middle">Время</text>
      <text transform={`rotate(-90 14 ${PAD.top + INNER_H / 2})`} x="14" y={PAD.top + INNER_H / 2} textAnchor="middle">
        Прогресс
      </text>
    </svg>
  );
}

type CurveId = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'spring';

/* Прикладные сцены используют ровно высоту маркера, p(t), без второй анимации. */
function CurveExample({ lesson, progress }: { lesson: CurveId; progress: number }) {
  return (
    <svg
      className="curve-example"
      aria-hidden="true"
      viewBox="0 0 320 178"
      data-example-progress={progress}
    >
      {lesson === 'linear' && (
        <>
          <rect className="curve-ui-surface" x="23" y="46" width="274" height="88" rx="12" />
          <text x="40" y="76" className="curve-ui-title">Воспроизведение</text>
          <text x="280" y="76" textAnchor="end" className="curve-ui-muted">{pct(progress)}</text>
          <rect className="curve-ui-track" x="40" y="101" width="240" height="6" rx="3" />
          <rect className="curve-ui-accent" x="40" y="101" width={240 * progress} height="6" rx="3" data-curve-object />
          <circle className="curve-ui-accent" cx={40 + 240 * progress} cy="104" r="6" />
        </>
      )}
      {lesson === 'spring' && (
        <>
          <rect className="curve-ui-surface" x="57" y="23" width="206" height="132" rx="12" />
          <circle cx="160" cy="79" r="28" className="curve-ui-placeholder" />
          <g transform={`translate(160 79) scale(${.5 + .5 * progress})`} data-curve-object>
            <circle r="24" className="curve-ui-accent" />
            <path d="m-9 0 6 6L10-7" className="curve-ui-tick curve-ui-tick-large" />
          </g>
          <text x="160" y="133" textAnchor="middle" className="curve-ui-title">Сохранено</text>
        </>
      )}
    </svg>
  );
}

type FlowId = 'ease-in-out';
type SavePhase = 'idle' | 'enter' | 'hold' | 'exit';
const SAVE_LEAD = 600;
const SAVE_HOLD = 1100;
const SAVE_TAIL = 650;
const DEMO_PRESS_MS = 140;
const MENU_LEAD = 600;
const MENU_HOLD = 1500;
type FlowPhase = 'before' | 'moving' | 'after';

const FLOW_HOLDS: Record<FlowId, { before: number; after: number }> = {
  'ease-in-out': { before: 800, after: 950 },
};

function isFlow(id: CurveId): id is FlowId {
  return id === 'ease-in-out';
}

function FlowIcon({ name }: { name: 'check' | 'chevron' }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === 'check' && <path d="m3.3 8 3.1 3.1 6.3-6.3"/>}
      {name === 'chevron' && <path d="m4 6 4 4 4-4"/>}
    </svg>
  );
}

function SaveExample({ progress, phase, pressed, onSave }: {
  progress: number;
  phase: SavePhase;
  pressed: boolean;
  onSave: () => void;
}) {
  const hiddenFraction = phase === 'enter' ? 1 - progress : phase === 'exit' ? progress : phase === 'idle' ? 1 : 0;
  return (
    <div className="curve-save-example" data-example-progress={progress} data-curve-phase={phase}>
      <button type="button" className="curve-flow-button curve-save-button" data-demo-pressed={pressed || undefined} onClick={onSave}>Сохранить</button>
      <div className="curve-save-toast" data-curve-object hidden={phase === 'idle'}
        style={{ transform: `translateY(calc(-${100 * hiddenFraction}% - ${12 * hiddenFraction}px))` }}>
        <span className="curve-save-check"><FlowIcon name="check" /></span>
        Успешно сохранено
      </div>
    </div>
  );
}

function MenuExample({ open, progress, pressed, onToggle, onClose, onInteract }: {
  open: boolean;
  progress: number;
  pressed: boolean;
  onToggle: () => void;
  onClose: () => void;
  onInteract: () => void;
}) {
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const closeAndFocus = () => {
    onClose();
    trigger.current?.focus();
  };
  return (
    <div className="curve-menu-example" data-example-progress={progress} onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        event.stopPropagation();
        closeAndFocus();
      }
    }}>
      <div className="curve-menu-anchor">
        <button ref={trigger} type="button" className="curve-flow-button curve-save-button curve-menu-trigger"
          data-demo-pressed={pressed || undefined} aria-expanded={open} aria-controls={menuId} onClick={onToggle}>
          Действия <FlowIcon name="chevron" />
        </button>
        <div id={menuId} className="curve-menu-dropdown" data-curve-object hidden={!open} inert={progress < .01}
          onFocusCapture={event => { if (event.target.matches(':focus-visible')) onInteract(); }}
          style={{ transform: `translate(-50%, ${12 * (progress - 1)}px)`, opacity: progress,
            clipPath: progress < 1 ? `inset(${12 * (1 - progress)}px 0 0)` : undefined }}>
          <button type="button" onClick={closeAndFocus}>Отправить</button>
          <button type="button" onClick={closeAndFocus}>Скачать</button>
        </div>
      </div>
    </div>
  );
}

function InterfaceFlow({ progress, phase }: {
  progress: number;
  phase: FlowPhase;
}) {
  const started = phase !== 'before';
  const after = phase === 'after';
  return (
    <div className="curve-example curve-flow curve-flow--board" data-example-progress={progress} data-curve-phase={phase}>
      <div className="curve-flow-top">
        <span>Задачи команды</span>
        <span className="curve-flow-button" data-activated={started}>
          {after ? 'Выполнено' : 'Завершить'} <FlowIcon name="check" />
        </span>
      </div>
      <div className="curve-flow-board">
        <div className="curve-flow-lane"><b>В работе</b><span>{after ? 0 : 1}</span></div>
        <div className="curve-flow-lane"><b>Готово</b><span>{after ? 1 : 0}</span></div>
        <div data-curve-object className="curve-flow-ticket" data-completed={after}
          style={{ '--curve-travel': progress } as CSSProperties}>
          <span>PRJ-24</span><b>Фильтры каталога</b>
        </div>
      </div>
    </div>
  );
}

const FLOW_STATUS: Record<FlowId, Record<FlowPhase, string>> = {
  'ease-in-out': { before: 'Задача в работе', moving: 'Задача переходит в «Готово»', after: 'Задача выполнена' },
};

const CURVE_LESSONS = {
  linear: {
    duration: 1000,
    label: 'Полоса в проигрывателе',
    graphHint: 'На прямой одинаковым промежуткам времени соответствуют одинаковые отрезки пути.',
    exampleHint: 'На половине времени заполнена ровно половина полосы.',
  },
  'ease-in': {
    duration: 800,
    label: 'Подтверждение сохранения',
    graphHint: 'В начале наклон небольшой. Ближе к концу линия становится круче: уведомление разгоняется.',
    exampleHint: '',
  },
  'ease-out': {
    duration: 500,
    label: 'Появление меню под кнопкой',
    graphHint: 'Крутой подъём в начале даёт быстрый отклик. У цели линия выравнивается.',
    exampleHint: '',
  },
  'ease-in-out': {
    duration: 800,
    label: 'Перенос карточки между колонками',
    graphHint: 'В середине S-кривой движение быстрее, чем на старте и у финиша.',
    exampleHint: 'После «Завершить» карточка задачи мягко уходит из «В работе» и останавливается в «Готово». В конце меняются счётчики колонок.',
  },
  spring: {
    duration: 700,
    label: 'Галочка сохранения',
    graphHint: 'Кривая ненадолго проходит выше линии 100% и один раз возвращается к цели.',
    exampleHint: 'Круг с галочкой становится чуть больше конечного размера и возвращается. Центр неподвижен.',
  },
} satisfies Record<CurveId, { duration: number; label: string; graphHint: string; exampleHint: string }>;

function CurveLab({ id }: { id: CurveId }) {
  const lesson = CURVE_LESSONS[id];
  const [duration, setDuration] = useState(lesson.duration);
  const [overshoot, setOvershoot] = useState(1.7);
  const save = id === 'ease-in';
  const menu = id === 'ease-out';
  const reduced = usePrefersReducedMotion();
  const flow = isFlow(id);
  const holds = flow ? FLOW_HOLDS[id] : { before: 0, after: 0 };
  const exitStart = SAVE_LEAD + duration + SAVE_HOLD;
  const cycleLength = save ? exitStart + duration + SAVE_TAIL
    : menu ? MENU_LEAD + duration + MENU_HOLD : duration + holds.before + holds.after;
  const cycle = useClock(cycleLength, { autoplay: true, loop: true });
  const menuOpen = cycle.t >= MENU_LEAD - .001;
  const beforeAction = save ? SAVE_LEAD : MENU_LEAD;
  const demoPressed = !reduced && cycle.t >= beforeAction - DEMO_PRESS_MS && cycle.t < beforeAction;
  const openMenu = () => cycle.seek(!cycle.playing || reduced ? MENU_LEAD + duration : MENU_LEAD);
  const closeMenu = () => cycle.seek(0);
  const savePhase: SavePhase = cycle.t < SAVE_LEAD ? 'idle'
    : cycle.t < SAVE_LEAD + duration ? 'enter'
    : cycle.t < exitStart ? 'hold'
    : cycle.t < exitStart + duration ? 'exit' : 'idle';
  const legStart = cycle.t >= exitStart ? exitStart : SAVE_LEAD;
  const movementMs = Math.max(0, Math.min(duration, cycle.t - (save ? legStart : menu ? MENU_LEAD : holds.before)));
  // seek() нормализует время; допуск не оставляет отметку 100% в фазе движения из-за округления.
  const phase: FlowPhase = cycle.t < holds.before - .001 ? 'before'
    : cycle.t >= holds.before + duration - .001 ? 'after' : 'moving';
  // Шкала показывает время именно перехода. Задержки контекста не входят в выбранную длительность.
  const clock = save || menu || flow ? {
    ...cycle,
    t: movementMs,
    duration,
    progress: movementMs / duration,
    seek: (ms: number) => cycle.seek((save ? legStart : menu ? MENU_LEAD : holds.before) + ms),
  } : cycle;
  const preset = useMemo(() => id === 'spring' ? backPreset(overshoot) : getPreset(id), [id, overshoot]);
  const progress = preset.fn(clock.progress);
  const exampleStatus = flow ? FLOW_STATUS[id][phase]
    : id === 'spring' ? `${(24 + 24 * progress).toFixed(1).replace('.', ',')} px · диаметр` : `${pct(progress)} · прогресс`;

  return (
    <DemoCard>
      <div className="curve-panels" data-curve-menu={menu || undefined}>
        <DemoStage
          caption="Кривая"
          label={`График ${preset.label}`}
          hint={lesson.graphHint}
          status={`${preset.label} · ${pct(clock.progress)} времени`}
          className="curve-panel"
        >
          <CurveGraph preset={preset} time={clock.progress} progress={progress} />
        </DemoStage>
        <DemoStage
          caption="Пример"
          label={lesson.label}
          hint={lesson.exampleHint}
          status={save || menu ? undefined : exampleStatus}
          className="curve-panel"
        >
          {save ? <SaveExample progress={progress} phase={savePhase} pressed={demoPressed}
            onSave={() => cycle.seek(cycle.playing ? SAVE_LEAD : SAVE_LEAD + duration)} />
            : menu ? <MenuExample open={menuOpen} progress={progress} pressed={demoPressed}
              onToggle={menuOpen ? closeMenu : openMenu} onClose={closeMenu} onInteract={cycle.pause} />
            : flow ? <InterfaceFlow progress={progress} phase={phase} />
            : <CurveExample lesson={id} progress={progress} />}
        </DemoStage>
      </div>
      <div className="demo-controls curve-controls" role="group" aria-label="Настройки кривой">
        <PlaybackBar clock={clock} />
        <Param
          label="Длительность"
          value={duration}
          min={150}
          max={2400}
          step={10}
          onChange={setDuration}
          format={v => `${Math.round(v)} мс`}
        />
        {id === 'spring' && (
          <Param
            label="Коэффициент перелёта"
            value={overshoot}
            min={1}
            max={2.2}
            step={0.05}
            onChange={(v) => {
              setOvershoot(v);
              // При сравнении замороженных крайних кадров переводим обе сцены на пик.
              if (!clock.playing && (clock.progress < .005 || clock.progress > .995)) {
                clock.seek(duration * (1 - (2 * v) / (3 * (v + 1))));
              }
            }}
            format={v => v.toFixed(2).replace('.', ',')}
          />
        )}
        <p className="demo-note">
          В Figma: Curve → Custom bezier. Координаты управляющих точек: {preset.bezier.map(value => Number(value.toFixed(3))).join(', ')}.
        </p>
      </div>
    </DemoCard>
  );
}

export function DemoT2Linear() { return <CurveLab id="linear" />; }
export function DemoT2EaseIn() { return <CurveLab id="ease-in" />; }
export function DemoT2EaseOut() { return <CurveLab id="ease-out" />; }
export function DemoT2EaseInOut() { return <CurveLab id="ease-in-out" />; }
export function DemoT2Spring() { return <CurveLab id="spring" />; }
