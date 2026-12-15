/* ============================================================
   PAIT Lab — Тема 2: Кривые и скорость. Демо-компоненты.
   График и прикладной пример синхронизированы одной шкалой.
   ============================================================ */

import { useMemo, useState } from 'react';
import { useClock } from './useClock';
import { DemoCard, DemoStage, PlaybackBar, Param, Segmented } from './ui';
import { type CurvePreset, type EasingFn, getPreset, backPreset } from './motion';

/* ---------- Геометрия графика ---------- */

const GRAPH_W = 560;
const GRAPH_H = 320;
const PAD = { left: 78, right: 28, top: 32, bottom: 61 };
const INNER_W = GRAPH_W - PAD.left - PAD.right;
const INNER_H = GRAPH_H - PAD.top - PAD.bottom;

/* Коэффициент «чрезмерного» bounce относительно умеренного overshoot */
const EXCESSIVE_FACTOR = 2.6;
type ExampleMode = 'good' | 'bad';
const EXAMPLE_MODES: { value: ExampleMode; label: string }[] = [
  { value: 'good', label: 'Хороший пример' },
  { value: 'bad', label: 'Плохой пример' },
];

/* ---------- Помощники ---------- */

/** Полилиния кривой в координатах SVG: x — время, y — прогресс */
function buildCurvePath(fn: EasingFn, yMax: number): string {
  const xAt = (x: number) => PAD.left + x * INNER_W;
  const yAt = (y: number) => PAD.top + (1 - y / yMax) * INNER_H;
  const pts: string[] = [];
  for (let i = 0; i <= 88; i++) {
    const x = i / 88;
    pts.push(`${xAt(x).toFixed(2)},${yAt(fn(x)).toFixed(2)}`);
  }
  return `M ${pts.join(' L ')}`;
}

/* ---------- График кривой ---------- */

interface CurveGraphProps {
  preset: CurvePreset;
  /** Текущее время 0..1 — маркер движется по оси X линейно */
  time: number;
  /** Пунктир показывает противоположный вариант на неизменной шкале. */
  ghost?: CurvePreset;
}

function CurveGraph({ preset, time, ghost }: CurveGraphProps) {
  const ghostFn = ghost?.fn;
  // Верх шкалы: с запасом над пиком кривой и над вынесенными ручками безье
  const yMax = useMemo(() => {
    let max = 1.02;
    const scan = (fn: EasingFn) => {
      for (let i = 0; i <= 96; i++) {
        const y = fn(i / 96);
        if (y > max) max = y;
      }
    };
    scan(preset.fn);
    if (ghost) {
      scan(ghost.fn);
      max = Math.max(max, ghost.bezier[1], ghost.bezier[3]);
    }
    max = Math.max(max, preset.bezier[1], preset.bezier[3]);
    return max + 0.08;
  }, [preset, ghost]);

  const mainPath = useMemo(() => buildCurvePath(preset.fn, yMax), [preset, yMax]);
  const ghostPath = useMemo(() => (ghostFn ? buildCurvePath(ghostFn, yMax) : ''), [ghostFn, yMax]);

  const xAt = (x: number) => PAD.left + x * INNER_W;
  const yAt = (y: number) => PAD.top + (1 - y / yMax) * INNER_H;

  const [p1x, p1y, p2x, p2y] = preset.bezier;
  const axisY = GRAPH_H - PAD.bottom;
  const mx = xAt(time);
  const my = yAt(preset.fn(time));

  // Горизонтальные деления: 0.5 и 1.5, если попадают в шкалу
  const yGrid: number[] = [0.5, 1.5].filter((v) => v <= yMax);
  const yLabels = [1, ...[1.5].filter((v) => v <= yMax)];

  return (
    <svg
      className="curve-graph"
      viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
      style={{ width: 'min(100%, 620px)', height: 'auto', display: 'block' }}
      aria-hidden="true"
    >
      {/* сетка */}
      {yGrid.map((v) => (
        <line key={`gy${v}`} className="curve-grid" x1={PAD.left} y1={yAt(v)} x2={GRAPH_W - PAD.right} y2={yAt(v)} />
      ))}
      {[0.25, 0.5, 0.75].map((v) => (
        <line key={`gx${v}`} className="curve-grid" x1={xAt(v)} y1={PAD.top} x2={xAt(v)} y2={axisY} />
      ))}
      {/* линия цели: прогресс 100% */}
      <line
        x1={PAD.left}
        y1={yAt(1)}
        x2={GRAPH_W - PAD.right}
        y2={yAt(1)}
        stroke="rgba(244,241,235,0.3)"
        strokeWidth="1.2"
        strokeDasharray="6 5"
      />
      <text x={GRAPH_W - PAD.right} y={yAt(1) + (ghostFn ? 36 : -11)} textAnchor="end" fontSize={11} fill="rgba(244,241,235,0.78)">
        цель · 100%
      </text>
      {/* оси */}
      <line className="curve-axis" x1={PAD.left} y1={axisY} x2={GRAPH_W - PAD.right} y2={axisY} />
      <line className="curve-axis" x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={axisY} />
      {/* ручки безье: P1 из старта, P2 из финиша */}
      <line x1={xAt(0)} y1={yAt(0)} x2={xAt(p1x)} y2={yAt(p1y)} stroke="rgba(244,241,235,0.35)" strokeDasharray="3 3" />
      <line x1={xAt(1)} y1={yAt(1)} x2={xAt(p2x)} y2={yAt(p2y)} stroke="rgba(244,241,235,0.35)" strokeDasharray="3 3" />
      <circle className="curve-handle" cx={xAt(p1x)} cy={yAt(p1y)} r={4.5} />
      <circle className="curve-handle" cx={xAt(p2x)} cy={yAt(p2y)} r={4.5} />
      {/* кривая сравнения (пунктир) и основная кривая */}
      {ghostPath && (
        <path d={ghostPath} fill="none" stroke="rgba(244,241,235,0.42)" strokeWidth={1.6} strokeDasharray="5 5" strokeLinecap="round" />
      )}
      <path d={mainPath} className="curve-path" />
      {/* проекции маркера на оси */}
      <line x1={mx} y1={axisY} x2={mx} y2={my} stroke="rgba(244,241,235,0.28)" strokeDasharray="3 3" />
      <line x1={PAD.left} y1={my} x2={mx} y2={my} stroke="rgba(244,241,235,0.28)" strokeDasharray="3 3" />
      {/* маркер на кривой */}
      <circle className="curve-marker" cx={mx} cy={my} r={6} />
      {/* подписи значений */}
      {[0, 0.5, 1].map((v) => (
        <text key={`xl${v}`} x={xAt(v)} y={axisY + 24} textAnchor="middle" fontSize={11} fill="rgba(244,241,235,0.78)">
          {v === 0 ? '0' : v === 1 ? '1' : '0.5'}
        </text>
      ))}
      {yLabels.map((v) => (
        <text key={`yl${v}`} x={PAD.left - 9} y={yAt(v) + 4} textAnchor="end" fontSize={11} fill="rgba(244,241,235,0.78)">
          {v}
        </text>
      ))}
      {/* названия осей */}
      <text x={(PAD.left + GRAPH_W - PAD.right) / 2} y={GRAPH_H - 8} textAnchor="middle" fontSize={11.5} fill="rgba(244,241,235,0.85)">
        Время
      </text>
      <text
        transform={`rotate(-90 24 ${PAD.top + INNER_H / 2})`}
        x={24}
        y={PAD.top + INNER_H / 2}
        textAnchor="middle"
        fontSize={11.5}
        fill="rgba(244,241,235,0.85)"
      >
        Прогресс
      </text>
    </svg>
  );
}

// The application keeps its own anchors. Only the plotted progress changes.
function CurveExample({ lesson, progress }: { lesson: string; progress: number }) {
  const origin = 8;
  const travel = 154;
  return (
    <svg
      className="curve-example"
      aria-hidden="true"
      viewBox="0 0 240 40"
      style={{ display: 'block', width: 'min(100%, 240px)', flexShrink: 0 }}
      fill="var(--stage-text)"
    >
      {lesson === 'linear' ? (
        <>
          <rect x={origin} y="16" width="224" height="8" rx="4" fill="var(--stage-border)" />
          <rect x={origin} y="16" width={224 * progress} height="8" rx="4" />
          <line x1="120" y1="8" x2="120" y2="32" stroke="var(--stage-accent)" strokeWidth="2" />
        </>
      ) : lesson === 'ease-in-out' ? (
        <>
          {[origin, origin + travel].map(x => (
            <rect key={x} x={x} y="4" width="70" height="32" rx="6" fill="none" stroke="var(--stage-muted)" strokeDasharray="3 3" />
          ))}
          <g transform={`translate(${origin + travel * progress} 4)`}>
            <rect width="70" height="32" rx="6" />
            <path d="M8 11h49 M8 20h28" stroke="var(--stage-bg)" strokeWidth="3" />
          </g>
        </>
      ) : lesson === 'spring' ? (
        <>
          <g transform={`translate(120 20) scale(${0.5 + 0.5 * progress})`}>
            <circle r="15" />
            <path d="M-6 0l4 4 8-8" fill="none" stroke="var(--stage-bg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="120" cy="20" r="17" fill="none" stroke="var(--stage-accent)" />
        </>
      ) : (
        <g transform={`translate(${(lesson === 'ease-in' ? progress : 1 - progress) * 150} 0)`}>
          <rect x="90" y="3" width="142" height="34" rx="8" />
          <text x="161" y="24" fill="var(--stage-bg)" textAnchor="middle" fontSize="13" fontWeight="600">
            {lesson === 'ease-in' ? 'Скопировано' : 'Меню'}
          </text>
        </g>
      )}
    </svg>
  );
}

/* ---------- Лаборатория кривых ---------- */

interface CurveLabProps {
  /** Пресет по умолчанию: id из CURVE_PRESETS */
  defaultPresetId: string;
  /** Длительность по умолчанию, мс */
  defaultDuration: number;
  /** Подпись сцены */
  caption: string;
  /** Подпись к графику (под сценой, на белом) */
  hint: string;
  /** aria-метка сцены */
  stageLabel: string;
  /** Режим пружины: пунктир чрезмерного bounce на том же графике */
  springCompare?: boolean;
}

function CurveLab({ defaultPresetId, defaultDuration, caption, hint, stageLabel, springCompare = false }: CurveLabProps) {
  const [duration, setDuration] = useState(defaultDuration);
  const [overshoot, setOvershoot] = useState(1.7);
  const clock = useClock(duration, { autoplay: true, loop: true });
  const [example, setExample] = useState<ExampleMode>('good');
  const bad = example === 'bad';
  const regular = useMemo(
    () => springCompare ? backPreset(overshoot) : getPreset(defaultPresetId),
    [springCompare, overshoot, defaultPresetId]
  );
  const unsuitable = useMemo(() => {
    if (springCompare) return backPreset(overshoot * EXCESSIVE_FACTOR);
    // Compare opposing timing for a timer, menu or in-place transfer.
    return getPreset(defaultPresetId === 'ease-out' ? 'ease-in' : 'ease-out');
  }, [defaultPresetId, overshoot, springCompare]);
  const preset = bad ? unsuitable : regular;
  const eased = preset.fn(clock.progress);
  const fractions = defaultPresetId === 'linear' ? [0.25, 0.5, 0.75]
    : defaultPresetId === 'ease-in-out' ? [0.2, 0.5, 0.8]
    : defaultPresetId === 'ease-in' ? [0.25]
    : springCompare ? [4 / 7] : [0.5];

  const ghost = springCompare ? (bad ? regular : unsuitable) : undefined;

  return (
    <DemoCard>
      <DemoStage
        caption={caption}
        hint={hint}
        tall
        label={stageLabel}
        status={`${Math.round(clock.t)} мс · прогресс ${Math.round(eased * 100)}%`}
      >
        <div style={{ width: 'min(100%, 620px)', display: 'grid', justifyItems: 'center', gap: 'var(--sp-2)' }}>
          <CurveGraph preset={preset} time={clock.progress} ghost={ghost} />
          <CurveExample lesson={defaultPresetId} progress={eased} />
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры лаборатории кривых">
        <PlaybackBar clock={clock} checkpoints={fractions.map(position => position * duration)} />
        <Segmented
          ariaLabel="Вариант анимации"
          options={EXAMPLE_MODES}
          value={example}
          onChange={next => {
            setExample(next);
            // Keep the same checkpoint, or show an informative still when paused at an endpoint.
            if (!clock.playing && (clock.progress === 0 || clock.progress === 1)) {
              clock.seek(duration * (springCompare ? 4 / 7 : defaultPresetId === 'ease-in' ? 0.25 : 0.5));
            }
          }}
        />
        <Param
          label="Длительность"
          value={duration}
          min={150}
          max={2400}
          step={10}
          onChange={setDuration}
          format={(v) => `${Math.round(v)} мс`}
        />
        {springCompare && (
          <Param
            label="Коэффициент перелёта"
            value={overshoot}
            min={1}
            max={2.2}
            step={0.05}
            onChange={setOvershoot}
            format={(v) => `×${v.toFixed(2)}`}
          />
        )}
        <p className="demo-note">
          {preset.label} · В Figma откройте Curve → Custom bezier. Координаты двух точек: {preset.bezier.map(value => Number(value.toFixed(3))).join(', ')}.
        </p>
      </div>
    </DemoCard>
  );
}

/* ---------- Экспорты темы 2 ---------- */

/* 2.1 Linear — постоянная скорость */

export function DemoT2Linear() {
  return (
    <CurveLab
      defaultPresetId="linear"
      defaultDuration={1000}
      caption="Постоянная скорость · Linear"
      hint="Отметка на полосе делит отсчёт пополам. В плохом примере Ease Out заполняет больше половины полосы уже к середине времени."
      stageLabel="График линейной кривой: постоянная скорость движения"
    />
  );
}

/* 2.2 Ease In — разгон */

export function DemoT2EaseIn() {
  return (
    <CurveLab
      defaultPresetId="ease-in"
      defaultDuration={800}
      caption="Разгон · Ease In"
      hint="С Ease In уведомление уходит с разгоном. С Ease Out оно слишком резко срывается с места и потом замедляется у края."
      stageLabel="График ease-in: разгон движения"
    />
  );
}

/* 2.3 Ease Out — замедление к остановке */

export function DemoT2EaseOut() {
  return (
    <CurveLab
      defaultPresetId="ease-out"
      defaultDuration={500}
      caption="Мягкая остановка · Ease Out"
      hint="Меню появляется с Ease Out. В плохом примере Ease In замедляет начало, а в конце разгоняет меню вместо мягкой остановки."
      stageLabel="График ease-out: замедление к остановке"
    />
  );
}

/* 2.4 Ease In Out — плавный старт и финиш */

export function DemoT2EaseInOut() {
  return (
    <CurveLab
      defaultPresetId="ease-in-out"
      defaultDuration={800}
      caption="Плавный старт и финиш · Ease In Out"
      hint="Карточка плавно покидает ячейку и останавливается в соседней. В плохом примере Ease Out слишком резко уводит её с места."
      stageLabel="График ease-in-out: плавные старт и финиш"
    />
  );
}

/* 2.5 Spring — упругость и перелёт */

export function DemoT2Spring() {
  return (
    <CurveLab
      defaultPresetId="spring"
      defaultDuration={700}
      caption="Перелёт и возврат · Ease Out Back"
      hint="Сплошная линия управляет размером галочки. В плохом примере коэффициент в 2,6 раза больше: значок перерастает рамку, не меняя положения."
      stageLabel="График Ease Out Back: упругий перелёт цели и возврат"
      springCompare
    />
  );
}
