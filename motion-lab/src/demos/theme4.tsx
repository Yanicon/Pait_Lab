/* ============================================================
   Motion Lab — Тема 4: Иконки и состояния. Демо-компоненты.
   Все иконки — настоящие inline-SVG (viewBox 0 0 24 24, stroke
   2–2.5, скруглённые концы). Анимация ведётся либо по useClock
   (чистая функция времени), либо через transition на атрибутах
   и transform SVG-элементов. Никаких сторонних библиотек.
   ============================================================ */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FC } from 'react';
import { Button } from '../components/ui/Kit';
import { useClock, usePrefersReducedMotion } from './useClock';
import { DemoCard, DemoStage, PlaybackBar, Param, Segmented, StageChip, StageReset, PlayIcon } from './ui';
import { clamp01, easeInOut, easeOut, easeOutBack, itemProgress, type EasingFn } from './motion';

/* ---------- 4.1 Morph — menu → close ---------- */

type MorphEasing = 'ease' | 'ease-out' | 'spring';

const MORPH_EASINGS: Record<MorphEasing, string> = {
  ease: 'ease',
  'ease-out': 'cubic-bezier(0, 0, 0.58, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};

/** Три линии гамбургера: y — центр линии в системе 24×24, open — transform открытого состояния */
const MORPH_LINES = [
  { y: 6.5, open: 'translateY(5.5px) rotate(45deg)' },
  { y: 12, open: 'scaleX(0)' },
  { y: 17.5, open: 'translateY(-5.5px) rotate(-45deg)' },
];

export const DemoT4Morph: FC = () => {
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState(260);
  const [easing, setEasing] = useState<MorphEasing>('ease-out');
  const reduced = usePrefersReducedMotion();
  const playTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (playTimer.current !== null) window.clearTimeout(playTimer.current);
    },
    []
  );

  const transition = reduced
    ? 'none'
    : `transform ${duration}ms ${MORPH_EASINGS[easing]}, opacity ${duration}ms ${MORPH_EASINGS[easing]}`;

  const play = () => {
    if (playTimer.current !== null) window.clearTimeout(playTimer.current);
    setOpen((o) => !o);
    playTimer.current = window.setTimeout(() => setOpen((o) => !o), duration + 260);
  };

  const reset = () => {
    if (playTimer.current !== null) window.clearTimeout(playTimer.current);
    playTimer.current = null;
    setOpen(false);
  };

  return (
    <DemoCard>
      <DemoStage
        caption="Морфинг menu → close"
        hint="Крайние линии поворачиваются, средняя исчезает."
        label="Демонстрация морфинга иконки меню в крестик"
        status={`${open ? 'close' : 'menu'} · ${duration} мс · ${easing}${reduced ? ' · reduced motion' : ''}`}
      >
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={() => { if (playTimer.current !== null) window.clearTimeout(playTimer.current); setOpen((o) => !o); }}
            aria-expanded={open}
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
            style={{
              width: 68,
              height: 68,
              borderRadius: 'var(--ui-control)',
              border: '1px solid var(--stage-border)',
              background: 'var(--stage-surface)',
              color: 'var(--stage-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <svg width={32} height={32} viewBox="0 0 24 24" aria-hidden="true">
              {/* Линии как rect толщиной 2.5 со скруглёнными концами (аналог stroke-linecap: round) */}
              {MORPH_LINES.map((line, i) => (
                <rect
                  key={i}
                  x={1.5}
                  y={line.y - 1.25}
                  width={21}
                  height={2.5}
                  rx={1.25}
                  fill="currentColor"
                  style={{
                    transform: open ? line.open : 'none',
                    transformOrigin: 'center',
                    transformBox: 'fill-box',
                    opacity: open && i === 1 ? 0 : 1,
                    transition,
                  }}
                />
              ))}
            </svg>
          </button>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Button className="demo-action" onClick={play} aria-label="Проиграть переход автоматически">
          <span className="demo-button-label"><PlayIcon size={13} /> Проиграть</span>
        </Button>
        <Param
          label="Длительность"
          value={duration}
          min={150}
          max={1200}
          step={10}
          onChange={setDuration}
          format={(v) => `${Math.round(v)} мс`}
        />
        <Segmented
          ariaLabel="Кривая перехода"
          options={[
            { value: 'ease', label: 'Ease' },
            { value: 'ease-out', label: 'Ease Out' },
            { value: 'spring', label: 'Ease Out Back' },
          ]}
          value={easing}
          onChange={setEasing}
        />
        <StageReset onClick={reset} />
      </div>
    </DemoCard>
  );
};

/* ---------- 4.2 Stroke — прорисовка контура ---------- */

type StrokeDir = 'start' | 'end';

export const DemoT4Stroke: FC = () => {
  const [duration, setDuration] = useState(1200);
  const [dirFocus, setDirFocus] = useState<StrokeDir>('start');
  const [lengths, setLengths] = useState<{ circle: number; check: number } | null>(null);
  const circleRef = useRef<SVGCircleElement | null>(null);
  const checkRef = useRef<SVGPathElement | null>(null);
  const clock = useClock(duration, { autoplay: true, loop: false, poster: 1 });

  // Длину пути знает только браузер: измеряем после монтирования, до первой отрисовки
  useLayoutEffect(() => {
    if (circleRef.current && checkRef.current) {
      setLengths({
        circle: circleRef.current.getTotalLength(),
        check: checkRef.current.getTotalLength(),
      });
    }
  }, []);

  // Таймлайн: круг рисуется на первых 62% длительности, галочка — на оставшихся 38%
  const segStart = duration * 0.62;
  const pCircle = easeInOut(clamp01(clock.t / Math.max(1, segStart)));
  const pCheck = easeInOut(clamp01((clock.t - segStart) / Math.max(1, duration - segStart)));
  const lenC = lengths?.circle ?? 0;
  const lenK = lengths?.check ?? 0;
  const offset = (len: number, p: number, dir: StrokeDir): number => (dir === 'start' ? (1 - p) * len : -(1 - p) * len);

  const renderRow = (dir: StrokeDir, label: string, withRefs: boolean) => {
    const offC = offset(lenC, pCircle, dir);
    const offK = offset(lenK, pCheck, dir);
    const focused = dirFocus === dir;
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          width: 'min(92%, 380px)',
          opacity: focused ? 1 : 0.85,
          transition: 'opacity 260ms ease',
        }}
      >
        <svg
          width={64}
          height={64}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{ color: focused ? '#ff3b00' : 'rgba(255, 255, 255, 0.55)', flexShrink: 0 }}
        >
          <circle
            ref={withRefs ? circleRef : null}
            cx="12"
            cy="12"
            r="8.5"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            style={{
              strokeDasharray: lenC > 0 ? `${lenC} ${lenC}` : undefined,
              strokeDashoffset: lenC > 0 ? `${offC}` : undefined,
            }}
          />
          <path
            ref={withRefs ? checkRef : null}
            d="M8.1 12.3l2.7 2.7 5.1-5.7"
            stroke="currentColor"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: lenK > 0 ? `${lenK} ${lenK}` : undefined,
              strokeDashoffset: lenK > 0 ? `${offK}` : undefined,
            }}
          />
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--stage-text)' }}>{label}</span>
          <span className="stage-readout">
            Смещение: круг {offC.toFixed(1)} · галочка {offK.toFixed(1)}
          </span>
        </div>
      </div>
    );
  };

  return (
    <DemoCard>
      <DemoStage
        caption="Прорисовка контура · stroke-dashoffset"
        hint="Передвиньте маркер времени, чтобы сравнить направление штрихов."
        label="Демонстрация прорисовки SVG-иконки штрихом"
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 22,
          }}
        >
          {renderRow('start', 'От начала', true)}
          {renderRow('end', 'От конца', false)}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Param
          label="Длительность"
          value={duration}
          min={400}
          max={2000}
          step={50}
          onChange={setDuration}
          format={(v) => `${Math.round(v)} мс`}
        />
        <Segmented
          ariaLabel="Фокус прорисовки"
          options={[
            { value: 'start', label: 'От начала' },
            { value: 'end', label: 'От конца' },
          ]}
          value={dirFocus}
          onChange={setDirFocus}
        />
      </div>
    </DemoCard>
  );
};

/* ---------- 4.3 Heart — иконка как feedback ---------- */

const HEART_D =
  'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z';
const BOOKMARK_D = 'M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z';

const SPARK_COUNT = 8;

type HeartVariant = 'heart' | 'bookmark';

export const DemoT4Heart: FC = () => {
  const [variant, setVariant] = useState<HeartVariant>('heart');
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(127);
  const [pulse, setPulse] = useState(1.35);
  const [burstMs, setBurstMs] = useState(620);
  const [sparksOn, setSparksOn] = useState(true);
  const burst = useClock(burstMs, { autoplay: false, loop: false });

  const variantColor = variant === 'heart' ? '#ff5c7a' : '#ffc757';

  // Пульс: подъём к пику на первых 42% длительности (easeOutBack), затем спад к 1
  const shape = (p: number): number => (p < 0.42 ? easeOut(p / 0.42) : 1 - easeInOut(clamp01((p - 0.42) / 0.58)));
  const scale = liked ? 1 + (pulse - 1) * shape(burst.progress) : 1;

  const handleLike = () => {
    const next = !liked;
    setLiked(next);
    if (next) {
      setCount((c) => c + 1);
      burst.replay();
    } else {
      setCount((c) => Math.max(0, c - 1));
      burst.pause();
    }
  };

  return (
    <DemoCard>
      <DemoStage
        caption="Состояние иконки"
        hint={liked ? 'Снимите отметку и сравните обратный переход.' : 'Нажмите иконку: контур наполнится цветом'}
        label="Демонстрация иконки как эмоционального отклика"
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
          }}
        >
          <div style={{ position: 'relative', width: 200, height: 124, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {sparksOn &&
              liked &&
              Array.from({ length: SPARK_COUNT }, (_, i) => {
                const p = itemProgress(burst.t, i * 26, Math.min(burstMs - i * 26, burstMs * 0.6), easeOut);
                if (p <= 0.02 || p >= 1) return null;
                const angle = ((i * 45 + 10) * Math.PI) / 180;
                const dist = 13 + p * 27;
                const size = 6 - 3 * p;
                return (
                  <span
                    key={i}
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: size,
                      height: size,
                      borderRadius: '50%',
                      background: variantColor,
                      opacity: 1 - p,
                      transform: `translate(-50%, -50%) translate(${(Math.cos(angle) * dist).toFixed(2)}px, ${(
                        Math.sin(angle) * dist
                      ).toFixed(2)}px)`,
                      pointerEvents: 'none',
                    }}
                  />
                );
              })}
            <button
              type="button"
              onClick={handleLike}
              aria-pressed={liked}
              aria-label={variant === 'heart' ? 'Нравится' : 'В закладки'}
              style={{
                width: 78,
                height: 78,
                borderRadius: '50%',
                border: '1px solid var(--stage-border)',
                background: 'var(--stage-surface)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <svg
                width={44}
                height={44}
                viewBox="0 0 24 24"
                aria-hidden="true"
                style={{
                  color: variantColor,
                  transform: `scale(${scale.toFixed(3)})`,
                  transition: liked ? 'none' : 'transform 260ms cubic-bezier(0, 0, 0.58, 1)',
                }}
              >
                <path
                  d={variant === 'heart' ? HEART_D : BOOKMARK_D}
                  fill="currentColor"
                  fillOpacity={liked ? 1 : 0}
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ transition: 'fill-opacity 200ms ease-out' }}
                />
              </svg>
            </button>
          </div>
          <span className="stage-readout">
            {variant === 'heart' ? 'Нравится' : 'В закладках'} · {count} · пульс ×{pulse.toFixed(2)} · {burstMs} мс
          </span>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Вариант иконки"
          options={[
            { value: 'heart', label: 'Сердце' },
            { value: 'bookmark', label: 'Закладка' },
          ]}
          value={variant}
          onChange={setVariant}
        />
        <Param
          label="Сила пульса"
          value={pulse}
          min={1.15}
          max={1.6}
          step={0.01}
          onChange={setPulse}
          format={(v) => `×${v.toFixed(2)}`}
        />
        <Param
          label="Длительность всплеска"
          value={burstMs}
          min={300}
          max={1500}
          step={20}
          onChange={setBurstMs}
          format={(v) => `${Math.round(v)} мс`}
        />
        <StageChip on={sparksOn} onClick={() => setSparksOn((v) => !v)} title="Разлёт искр при активации">
          Искры
        </StageChip>
      </div>
    </DemoCard>
  );
};

/* ---------- 4.4 Fill — контур → заполненная ---------- */

const STAR_D =
  'M12 2 L15.09 8.26 L22 9.27 L17 14.14 L18.18 21.02 L12 17.77 L5.82 21.02 L7 14.14 L2 9.27 L8.91 8.26 Z';

type FillMode = 'jump' | 'sync' | 'drift';

export const DemoT4OutlineFilled: FC = () => {
  const [mode, setMode] = useState<FillMode>('sync');
  const [active, setActive] = useState(false);
  const [duration, setDuration] = useState(360);

  const d = Math.round(duration);
  const driftMs = Math.round(duration * 2.4);
  const fillTransition = mode === 'jump' ? 'none' : `fill-opacity ${d}ms cubic-bezier(0, 0, 0.58, 1)`;
  const boxTransition =
    mode === 'jump'
      ? 'none'
      : mode === 'sync'
        ? `transform ${d}ms cubic-bezier(0, 0, 0.58, 1)`
        : `transform ${driftMs}ms cubic-bezier(0, 0, 0.58, 1)`;
  const scale = active ? 1 : 0.9;

  const hint =
    mode === 'jump'
      ? 'Подмена без перехода: глаз видит два разных объекта'
      : mode === 'sync'
        ? 'Заливка и масштаб меняются одновременно.'
        : `Заливка: ${d} мс. Масштаб: ${driftMs} мс.`;

  return (
    <DemoCard>
      <DemoStage
        caption="Контур → заполненная"
        hint={hint}
        label="Демонстрация смены состояния иконки без резкого скачка"
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 18,
          }}
        >
          <button
            type="button"
            onClick={() => setActive((v) => !v)}
            aria-pressed={active}
            aria-label={active ? 'Убрать из избранного' : 'Добавить в избранное'}
            style={{
              width: 96,
              height: 96,
              borderRadius: 22,
              border: '1px solid var(--stage-border)',
              background: 'var(--stage-surface)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <svg
              width={58}
              height={58}
              viewBox="0 0 24 24"
              aria-hidden="true"
              style={{ color: '#ffc94d', transform: `scale(${scale.toFixed(2)})`, transition: boxTransition }}
            >
              <path
                d={STAR_D}
                fill="currentColor"
                fillOpacity={active ? 1 : 0}
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ transition: fillTransition }}
              />
            </svg>
          </button>
          <span className="stage-readout">
            {active ? 'заполненная' : 'контур'} · fill-opacity {active ? 1 : 0} · scale {scale.toFixed(2)}
            {mode === 'drift' ? ` · fill ${d} мс · transform ${driftMs} мс` : ''}
          </span>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Режим перехода"
          options={[
            { value: 'jump', label: 'Скачок' },
            { value: 'sync', label: 'Согласованный' },
            { value: 'drift', label: 'Рассинхрон' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Param
          label="Длительность без скачка"
          value={duration}
          min={150}
          max={1400}
          step={10}
          onChange={setDuration}
          format={(v) => `${Math.round(v)} мс`}
        />
      </div>
    </DemoCard>
  );
};

/* ---------- 4.5 System — единый язык против хаоса ---------- */

interface ChaosConfig {
  dur: number;
  ease: EasingFn;
  kind: 'spin' | 'jump' | 'blink';
}

const SYSTEM_ICONS = [
  { id: 'menu', label: 'Меню', d: 'M4 7h16M4 12h16M4 17h16' },
  { id: 'heart', label: 'Нравится', d: HEART_D },
  { id: 'arrow', label: 'Далее', d: 'M5 12h14M12 5l7 7-7 7' },
];

const KIND_LABELS: Record<ChaosConfig['kind'], string> = {
  spin: 'вращение',
  jump: 'прыжок',
  blink: 'мигание',
};

type SystemMode = 'unified' | 'chaos';

export const DemoT4System: FC = () => {
  const [mode, setMode] = useState<SystemMode>('unified');
  const [base, setBase] = useState(300);
  const [seed, setSeed] = useState(0);
  const clock = useClock(1000, { autoplay: false, loop: false });

  // Хаотичные параметры генерируются заново на каждый запуск в режиме «Хаос»
  const chaos = useMemo<ChaosConfig[]>(() => {
    const kinds: ChaosConfig['kind'][] = ['spin', 'jump', 'blink'];
    const easings: EasingFn[] = [easeInOut, easeOut, easeOutBack(2)];
    return kinds.map((kind) => ({
      dur: 150 + Math.round(Math.random() * 750),
      ease: easings[Math.floor(Math.random() * easings.length)],
      kind,
    }));
  }, [seed]);

  const launch = () => {
    if (mode === 'chaos') setSeed((s) => s + 1);
    clock.replay();
  };

  const changeMode = (m: SystemMode) => {
    setMode(m);
    clock.pause();
    clock.seek(0);
  };

  const visual = (i: number): CSSProperties => {
    if (mode === 'unified') {
      const p = easeOut(clamp01(clock.t / Math.max(1, base)));
      return { opacity: 0.4 + 0.6 * p, transform: `scale(${(0.88 + 0.12 * p).toFixed(3)})` };
    }
    const c = chaos[i];
    const p = c.ease(clamp01(clock.t / c.dur));
    const pp = Math.min(1, p);
    if (c.kind === 'spin') {
      return {
        opacity: 0.4 + 0.6 * pp,
        transform: `rotate(${((1 - p) * -135).toFixed(2)}deg) scale(${(0.88 + 0.12 * pp).toFixed(3)})`,
      };
    }
    if (c.kind === 'jump') {
      return {
        opacity: 0.4 + 0.6 * pp,
        transform: `translateY(${((1 - p) * 20).toFixed(2)}px) scale(${(0.88 + 0.12 * pp).toFixed(3)})`,
      };
    }
    const on = p > 0 && Math.floor(p * 4) % 2 === 0;
    return { opacity: p === 0 ? 0.4 : on ? 1 : 0.15, transform: 'scale(1)' };
  };

  const hint =
    mode === 'unified'
      ? 'Одна длительность, одна кривая, одно направление: набор читается как система'
      : 'Разные длительности, кривые и направления: набор распадается на шум';

  return (
    <DemoCard>
      <DemoStage
        caption="Набор иконок: единый язык против хаоса"
        hint={hint}
        label="Сравнение системного и хаотичного наборов иконок"
        status={`${mode === 'unified' ? 'режим A · единый язык' : 'режим B · хаос'} · t = ${(clock.t / 1000).toFixed(2)} с`}
      >
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="system-icons">
            {SYSTEM_ICONS.map((icon, i) => (
              <div key={icon.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <div
                  className="stage-card"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <svg
                    width={42}
                    height={42}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ color: '#7cc4ff', ...visual(i) }}
                  >
                    <path d={icon.d} />
                  </svg>
                </div>
                <span className="stage-readout">
                  <span>{mode === 'unified' ? base : chaos[i].dur} мс</span>
                  {mode === 'unified'
                    ? <><span>ease-out</span><span>scale + opacity</span></>
                    : <span>{KIND_LABELS[chaos[i].kind]}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Button className="demo-action" onClick={launch} aria-label="Анимировать все иконки одновременно">
          <span className="demo-button-label"><PlayIcon size={13} /> Анимировать все</span>
        </Button>
        <Segmented
          ariaLabel="Режим набора"
          options={[
            { value: 'unified', label: 'Единый язык' },
            { value: 'chaos', label: 'Хаос' },
          ]}
          value={mode}
          onChange={changeMode}
        />
        <Param
          label="Длительность в едином наборе"
          value={base}
          min={150}
          max={900}
          step={10}
          onChange={setBase}
          format={(v) => `${Math.round(v)} мс`}
          disabled={mode === 'chaos'}
        />
      </div>
    </DemoCard>
  );
};
