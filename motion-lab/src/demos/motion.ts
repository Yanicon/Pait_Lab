/* ============================================================
   Motion Lab — математика движения: easing-функции и помощники
   Используется всеми демонстрациями и лабораторией кривых.
   ============================================================ */

export type EasingFn = (t: number) => number;

/** Ограничение значения диапазоном [0, 1] */
export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/** Линейная интерполяция */
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Кусочная прогрессия с задержкой: локальный прогресс элемента на общей шкале времени */
export function itemProgress(globalT: number, delay: number, duration: number, ease: EasingFn = (x) => x): number {
  if (duration <= 0) return 1;
  return ease(clamp01((globalT - delay) / duration));
}

/* --- Базовые кривые (соответствуют CSS-пресетам) --- */

export const linear: EasingFn = (t) => clamp01(t);

/** ease-in: 0.42, 0, 1, 1 — медленный старт, разгон */
export const easeIn: EasingFn = cubicBezier(0.42, 0, 1, 1);

/** ease-out: 0, 0, 0.58, 1 — быстрый старт, плавное замедление */
export const easeOut: EasingFn = cubicBezier(0, 0, 0.58, 1);

/** ease-in-out: 0.42, 0, 0.58, 1 — плавные старт и финиш */
export const easeInOut: EasingFn = cubicBezier(0.42, 0, 0.58, 1);

/** «gentle» — характерный для интерфейсов Apple мягкий вариант */
export const easeGentle: EasingFn = cubicBezier(0.25, 0.1, 0.25, 1);

/** ease-out-back — перелёт с возвратом (overshoot) */
export const easeOutBack = (overshoot = 1.7): EasingFn => (t) => {
  const s = overshoot;
  const x = clamp01(t);
  const u = x - 1;
  return 1 + u * u * ((s + 1) * u + s);
};

/** ease-out-elastic — упругая пружина с затуханием вокруг целевого значения */
export const easeOutElastic = (amplitude = 1): EasingFn => (t) => {
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  const c4 = (2 * Math.PI) / 3;
  const wave = Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4);
  // amplitude масштабирует упругость: 0 — почти ease-out, 1 — полная пружина
  return 1 + wave * amplitude;
};

const easeOutQuart: EasingFn = (t) => 1 - Math.pow(1 - clamp01(t), 4);

/* --- Универсальный cubic-bezier (Ньютон, 8 итераций) --- */

export function cubicBezier(p1x: number, p1y: number, p2x: number, p2y: number): EasingFn {
  const cx = 3 * p1x;
  const bx = 3 * (p2x - p1x) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * p1y;
  const by = 3 * (p2y - p1y) - cy;
  const ay = 1 - cy - by;

  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

  const solveX = (x: number): number => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const dx = sampleX(t) - x;
      if (Math.abs(dx) < 1e-5) return t;
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= dx / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    while (lo < hi) {
      const cur = sampleX(t);
      if (Math.abs(cur - x) < 1e-5) return t;
      if (cur < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };

  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return sampleY(solveX(x));
  };
}

// Exact Bézier representation of 1 + (s + 1)(t - 1)^3 + s(t - 1)^2.
// The handles and marker must describe the same function at every slider position.
export function backPreset(s: number): CurvePreset {
  return { id: 'spring', label: 'Ease Out Back', bezier: [1 / 3, 1 + s / 3, 2 / 3, 1], fn: easeOutBack(s), note: 'Один перелёт и возврат к цели' };
}

/* --- Каталог кривых для лаборатории --- */

export interface CurvePreset {
  id: string;
  label: string;
  bezier: [number, number, number, number];
  fn: EasingFn;
  note: string;
}

export const CURVE_PRESETS: CurvePreset[] = [
  { id: 'linear', label: 'Linear', bezier: [0, 0, 1, 1], fn: linear, note: 'Постоянная скорость: линейные процессы и прогресс-бары' },
  { id: 'ease-in', label: 'Ease In', bezier: [0.42, 0, 1, 1], fn: easeIn, note: 'Разгон: уходящий объект набирает скорость' },
  { id: 'ease-out', label: 'Ease Out', bezier: [0, 0, 0.58, 1], fn: easeOut, note: 'Замедление: появляющийся объект мягко останавливается' },
  { id: 'ease-in-out', label: 'Ease In Out', bezier: [0.42, 0, 0.58, 1], fn: easeInOut, note: 'Плавный старт и финиш: перемещение между состояниями' },
  { id: 'gentle', label: 'Gentle', bezier: [0.25, 0.1, 0.25, 1], fn: easeGentle, note: 'Мягкая универсальная кривая для большинства переходов' },
  backPreset(1.7),
];

export const getPreset = (id: string): CurvePreset => CURVE_PRESETS.find((p) => p.id === id) ?? CURVE_PRESETS[3];

/** Краткая человекочитаемая подпись длительности */
export const ms = (v: number) => `${Math.round(v)} мс`;
export const sec = (v: number) => `${(v / 1000).toFixed(2)} с`;
