/* PAIT Lab — Кривые и скорость. График и пример читают одну шкалу времени. */
import { useMemo, useState } from 'react';
import { useClock } from './useClock';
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
      {lesson === 'ease-in' && (
        <>
          <rect className="curve-ui-surface" x="25" y="31" width="270" height="116" rx="12" />
          <text x="42" y="62" className="curve-ui-muted">Документ</text>
          <path className="curve-ui-track" d="M42 74h104v4H42z M42 87h72v4H42z M42 100h100v4H42z" />
          <svg x="30" y="36" width="260" height="106" viewBox="0 0 260 106" overflow="hidden">
            <g transform={`translate(${132 + 132 * progress} 60)`} data-curve-object>
              <rect className="curve-ui-accent" width="116" height="31" rx="7" />
              <path className="curve-ui-tick" d="m12 16 3 3 6-7" />
              <text className="curve-ui-on-accent" x="29" y="20">Скопировано</text>
            </g>
          </svg>
        </>
      )}
      {lesson === 'ease-out' && (
        <>
          <rect className="curve-ui-surface" x="25" y="22" width="270" height="134" rx="12" />
          <text x="42" y="49" className="curve-ui-muted">Параметры</text>
          <path className="curve-ui-track" d="M42 66h72v4H42z M42 79h84v4H42z M42 92h56v4H42z" />
          <g transform={`translate(152 ${31 + 24 * progress})`} opacity={progress} data-curve-object>
            <rect className="curve-ui-floater" width="127" height="86" rx="8" />
            <text className="curve-ui-title curve-ui-small" x="12" y="23">Редактировать</text>
            <path className="curve-ui-track" d="M12 32h103v1H12z" />
            <text className="curve-ui-title curve-ui-small" x="12" y="52">Дублировать</text>
            <text className="curve-ui-muted curve-ui-small" x="12" y="73">Удалить</text>
          </g>
          <rect className="curve-ui-accent" x="207" y="31" width="72" height="25" rx="7" />
          <text x="243" y="48" textAnchor="middle" className="curve-ui-on-accent">Меню</text>
        </>
      )}
      {lesson === 'ease-in-out' && (
        <>
          <rect className="curve-ui-surface" x="19" y="31" width="133" height="116" rx="10" />
          <rect className="curve-ui-surface" x="168" y="31" width="133" height="116" rx="10" />
          <text x="33" y="59" className="curve-ui-muted">В работе</text>
          <text x="182" y="59" className="curve-ui-muted">Готово</text>
          <rect className="curve-ui-placeholder" x="30" y="78" width="111" height="48" rx="7" />
          <rect className="curve-ui-placeholder" x="179" y="78" width="111" height="48" rx="7" />
          <g transform={`translate(${30 + 149 * progress} 78)`} data-curve-object>
            <rect className="curve-ui-accent" width="111" height="48" rx="7" />
            <text className="curve-ui-on-accent" x="12" y="20">Карточка</text>
            <path className="curve-ui-on-accent-line" d="M12 31h58v3H12z" />
          </g>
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

const CURVE_LESSONS = {
  linear: {
    duration: 1000,
    label: 'Полоса в проигрывателе',
    graphHint: 'На прямой одинаковым промежуткам времени соответствуют одинаковые отрезки пути.',
    exampleHint: 'На половине времени заполнена ровно половина полосы.',
  },
  'ease-in': {
    duration: 800,
    label: 'Уход уведомления «Скопировано»',
    graphHint: 'В начале наклон небольшой. Ближе к концу линия становится круче: уведомление разгоняется.',
    exampleHint: 'Уведомление медленно начинает уходить, а самое быстрое движение заканчивается уже за краем.',
  },
  'ease-out': {
    duration: 500,
    label: 'Появление меню под кнопкой',
    graphHint: 'Крутой подъём в начале даёт быстрый отклик. У цели линия выравнивается.',
    exampleHint: 'Меню сразу начинает появляться, затем мягко останавливается, не мешая читать пункты.',
  },
  'ease-in-out': {
    duration: 800,
    label: 'Перенос карточки между колонками',
    graphHint: 'В середине S-кривой движение быстрее, чем на старте и у финиша.',
    exampleHint: 'Карточка мягко покидает исходную ячейку и останавливается в соседней.',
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
  const clock = useClock(duration, { autoplay: true, loop: true });
  const preset = useMemo(() => id === 'spring' ? backPreset(overshoot) : getPreset(id), [id, overshoot]);
  const progress = preset.fn(clock.progress);
  const exampleStatus = id === 'spring' ? `${(24 + 24 * progress).toFixed(1).replace('.', ',')} px · диаметр` : `${pct(progress)} · прогресс`;

  return (
    <DemoCard>
      <div className="curve-panels">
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
          status={exampleStatus}
          className="curve-panel"
        >
          <CurveExample lesson={id} progress={progress} />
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
