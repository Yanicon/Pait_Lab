/* ============================================================
   Motion Lab — Тема 4: Иконки и состояния. Демо-компоненты.
   Все иконки — настоящие inline-SVG (viewBox 0 0 24 24, stroke
   2–2.5, скруглённые концы). Анимация ведётся либо по useClock
   (чистая функция времени), либо через transition на атрибутах
   и transform SVG-элементов. Никаких сторонних библиотек.
   ============================================================ */

import './lesson-stability.css';
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type FC } from 'react';
import { useClock, usePrefersReducedMotion } from './useClock';
import { DemoCard, DemoStage, ExtraSettings, PlaybackBar, Param, Segmented, StageChip } from './ui';
import { clamp01, easeInOut, easeOut, itemProgress, type EasingFn } from './motion';

/* ---------- 4.1 Morph — menu → close ---------- */

type MotionExample = 'good' | 'bad' | 'none';
const MOTION_EXAMPLES: { value: MotionExample; label: string }[] = [
  { value: 'good', label: 'Хороший' },
  { value: 'bad', label: 'Перебор' },
  { value: 'none', label: 'Без анимации' },
];

function useIconAccent(enabled: boolean) {
  const ref = useRef<SVGElement | null>(null);
  const animation = useRef<Animation | null>(null);
  const stop = useCallback(() => {
    animation.current?.cancel();
    animation.current = null;
  }, []);
  useLayoutEffect(() => {
    if (!enabled) stop();
    return stop;
  }, [enabled, stop]);
  function play(frames: Keyframe[], duration: number) {
    stop();
    if (enabled && ref.current?.animate) {
      animation.current = ref.current.animate(frames, { duration, easing: 'ease-in-out' });
    }
  }
  return { ref, play };
}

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
  const [example, setExample] = useState<MotionExample>('good');
  const [duration, setDuration] = useState(260);
  const [easing, setEasing] = useState<MorphEasing>('ease-out');
  const reduced = usePrefersReducedMotion();
  const instant = reduced || example === 'none';
  const overloaded = !instant && example === 'bad';
  const accent = useIconAccent(overloaded);
  const motionMs = instant ? 0 : duration;
  const transition = instant ? 'none'
    : `transform ${motionMs}ms ${MORPH_EASINGS[easing]}, opacity ${motionMs}ms ${MORPH_EASINGS[easing]}`;
  const toggle = () => {
    setOpen(value => !value);
    accent.play([
      { transform: 'scale(1) rotate(0deg)' },
      { transform: 'scale(1.7) rotate(-32deg)', offset: .24 },
      { transform: 'scale(.82) rotate(23deg)', offset: .50 },
      { transform: 'scale(1.42) rotate(-16deg)', offset: .75 },
      { transform: 'scale(1) rotate(0deg)' },
    ], Math.max(640, motionMs * 2.65));
  };

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Из меню в крестик"
        style={{ minHeight: 156 }}
        hint="Нажмите на меню и крестик. В «Переборе» знак вдобавок раздувается и качается, хотя действие уже сменилось."
        label="Демонстрация морфинга иконки меню в крестик"
        status={`${open ? 'Крестик' : 'Меню'} · ${instant ? '0 мс' : overloaded ? 'Морфинг + лишние качания' : `${motionMs} мс · ${easing === 'spring' ? 'Ease Out Back' : easing === 'ease' ? 'Ease' : 'Ease Out'}`}`}
      >
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={toggle}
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
            <svg ref={node => { accent.ref.current = node; }} width={32} height={32} viewBox="0 0 24 24" aria-hidden="true">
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
        <Segmented ariaLabel="Характер смены иконки" options={MOTION_EXAMPLES} value={example} onChange={setExample} />
        <Param
          label="Длительность"
          disabled={instant}
          value={duration}
          min={150}
          max={1200}
          step={10}
          onChange={setDuration}
          format={(v) => `${Math.round(v)} мс`}
        />
        {!instant && <ExtraSettings>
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
        </ExtraSettings>}
      </div>
    </DemoCard>
  );
};

/* ---------- 4.2 Stroke — прорисовка контура ---------- */

type StrokeDir = 'start' | 'end';

export const DemoT4Stroke: FC = () => {
  const [duration, setDuration] = useState(1200);
  const [example, setExample] = useState<MotionExample>('good');
  const [dirFocus, setDirFocus] = useState<StrokeDir>('start');
  const [lengths, setLengths] = useState<{ circle: number; check: number } | null>(null);
  const circleRef = useRef<SVGCircleElement | null>(null);
  const checkRef = useRef<SVGPathElement | null>(null);
  const clock = useClock(duration, { autoplay: true, poster: 1 });
  const instant = example === 'none';
  const reduced = usePrefersReducedMotion();
  const overloaded = !reduced && example === 'bad';
  const resumeOnAnimation = useRef(false);
  const changeStroke = (next: MotionExample) => {
    if (next === 'none') { resumeOnAnimation.current = clock.playing; clock.pause(); }
    else if (instant && resumeOnAnimation.current) clock.play();
    setExample(next);
  };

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
  const pCircle = instant ? 1 : easeInOut(clamp01(clock.t / Math.max(1, segStart)));
  const checkProgress = clamp01((clock.t - segStart) / Math.max(1, duration - segStart));
  const pCheck = instant ? 1 : easeInOut(checkProgress);
  // Oversized swells compete with the trace; both paths still finish in the normal pose.
  const accentPhase = Math.sin(Math.PI * clock.progress);
  const accentScale = 1 + .42 * accentPhase * Math.pow(Math.sin(Math.PI * 3 * clock.progress), 2);
  const accentTilt = 28 * accentPhase * Math.sin(Math.PI * 4 * clock.progress);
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
          flexDirection: 'column',
          alignItems: 'center',
          minWidth: 0,
          gap: 8,
          opacity: focused ? 1 : 0.85,
          transition: 'none',
        }}
      >
        <svg
          width={64}
          height={64}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{
            color: focused ? '#ff3b00' : 'rgba(255, 255, 255, 0.55)', flexShrink: 0,
            transform: overloaded ? `scale(${accentScale}) rotate(${accentTilt}deg)` : 'none',
          }}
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
              visibility: pCircle === 0 ? 'hidden' : 'visible',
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
              visibility: pCheck === 0 ? 'hidden' : 'visible',
              strokeDasharray: lenK > 0 ? `${lenK} ${lenK}` : undefined,
              strokeDashoffset: lenK > 0 ? `${offK}` : undefined,
            }}
          />
        </svg>
        <div className="stroke-readout">
          <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--stage-text)' }}>{label}</span>
          <span className="stage-readout">
            <span>Круг {Math.round(pCircle * 100)}%</span><span>Галочка {Math.round(pCheck * 100)}%</span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Сначала круг, затем галочка"
        style={{ minHeight: 184, paddingBlock: 'var(--sp-4)' }}
        hint="Поставьте демо на паузу и передвиньте бегунок к 62%: круг замкнулся, галочка начинается. В «Переборе» лишние качания отвлекают от штриха."
        label="Появление значка подтверждения по частям"
      >
        <div className="stroke-demo-grid">
          {renderRow('start', 'От начала', true)}
          {renderRow('end', 'От конца', false)}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        {!instant && <PlaybackBar clock={clock} />}
        <Segmented ariaLabel="Ритм прорисовки" options={MOTION_EXAMPLES} value={example} onChange={changeStroke} />
        <Param
          label="Длительность"
          disabled={instant}
          value={duration}
          min={400}
          max={2000}
          step={50}
          onChange={setDuration}
          format={(v) => `${Math.round(v)} мс`}
        />
        <ExtraSettings>
          <Segmented
            ariaLabel="Какое направление выделить"
            options={[
              { value: 'start', label: 'От начала' },
              { value: 'end', label: 'От конца' },
            ]}
            value={dirFocus}
            onChange={setDirFocus}
          />
        </ExtraSettings>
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
  const [example, setExample] = useState<MotionExample>('good');
  const [variant, setVariant] = useState<HeartVariant>('heart');
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(127);
  const [pulse, setPulse] = useState(1.35);
  const [burstMs, setBurstMs] = useState(620);
  const [sparksOn, setSparksOn] = useState(true);
  const reduced = usePrefersReducedMotion();
  const burst = useClock(burstMs, { autoplay: false, loop: false });

  const instant = reduced || example === 'none';
  const variantColor = variant === 'heart' ? '#ff5c7a' : '#ffc757';

  // Два равных участка (по 310 мс при исходных настройках).
  const shape = (p: number): number => {
    // Multiple large pulses for a single action; the control and final state never move.
    if (example === 'bad') return Math.pow(Math.sin(Math.PI * 3 * p), 2) * (1 - .18 * p);
    return p < 0.5 ? easeOut(p * 2) : 1 - easeInOut(clamp01(p * 2 - 1));
  };
  const scale = liked && !instant ? 1 + ((example === 'bad' ? 1.9 : pulse) - 1) * shape(burst.progress) : 1;

  const handleLike = () => {
    const next = !liked;
    setLiked(next);
    if (next) {
      setCount((c) => c + 1);
      if (!instant) burst.replay();
    } else {
      setCount((c) => Math.max(0, c - 1));
      burst.pause();
    }
  };

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Состояние иконки"
        style={{ minHeight: 176 }}
        statusAccessible
        status={<span className="stage-readout icon-readout">
            <span>{variant === 'heart' ? 'Нравится' : 'В закладках'}</span><span>{count}</span>
            <span>{instant ? 'Без пульса' : `Пульс ×${(example === 'bad' ? 1.9 : pulse).toFixed(2)}`}</span><span>{instant ? 0 : burstMs} мс</span>
          </span>}
        hint="Поставьте отметку, затем снимите её и сравните переходы."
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
            {sparksOn && !instant &&
              liked &&
              Array.from({ length: SPARK_COUNT * (example === 'bad' ? 3 : 1) }, (_, i) => {
                const ring = Math.floor(i / SPARK_COUNT);
                const start = example === 'bad' ? (ring * .28 + (i % SPARK_COUNT) * .014) * burstMs : i * 26;
                const p = itemProgress(burst.t, start, Math.min(burstMs - start, burstMs * (example === 'bad' ? .4 : .6)), easeOut);
                if (p <= 0.02 || p >= 1) return null;
                const angle = ((i * 45 + 10 + ring * 14) * Math.PI) / 180;
                const dist = 13 + p * (example === 'bad' ? 42 : 27);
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
                  transition: 'none',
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
                  style={{ transition: instant ? 'none' : 'fill-opacity 200ms ease-out' }}
                />
              </svg>
            </button>
          </div>

        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented ariaLabel="Характер акцента иконки" options={MOTION_EXAMPLES} value={example} onChange={(next) => { burst.pause(); burst.seek(burstMs); setExample(next); }} />
        <Param
          label="Длительность всплеска"
          disabled={instant}
          value={burstMs}
          min={300}
          max={1500}
          step={20}
          onChange={setBurstMs}
          format={(v) => `${Math.round(v)} мс`}
        />
        <ExtraSettings>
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
            disabled={instant || example === 'bad'}
            value={pulse}
            min={1.15}
            max={1.6}
            step={0.01}
            onChange={setPulse}
            format={(v) => `×${v.toFixed(2)}`}
          />
          <StageChip on={sparksOn} onClick={() => setSparksOn((v) => !v)} title="Разлёт искр при активации" disabled={instant}>
            Искры
          </StageChip>
        </ExtraSettings>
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

  const reduced = usePrefersReducedMotion();
  const instant = reduced || mode === 'jump';
  const d = instant ? 0 : Math.round(duration);
  const driftMs = Math.round(d * 2.4);
  const accent = useIconAccent(!instant && mode === 'drift');
  const toggle = () => {
    setActive(value => !value);
    accent.play([
      { transform: 'scale(1) rotate(0deg)' },
      { transform: 'scale(1.44) rotate(-26deg)', offset: .23 },
      { transform: 'scale(.83) rotate(22deg)', offset: .48 },
      { transform: 'scale(1.28) rotate(-15deg)', offset: .74 },
      { transform: 'scale(1) rotate(0deg)' },
    ], Math.max(580, driftMs));
  };
  const fillTransition = instant ? 'none' : `fill-opacity ${d}ms cubic-bezier(0, 0, 0.58, 1)`;
  const boxTransition =
    instant
      ? 'none'
      : mode === 'sync'
        ? `transform ${d}ms cubic-bezier(0, 0, 0.58, 1)`
        : `transform ${driftMs}ms cubic-bezier(0, 0, 0.58, 1)`;
  const scale = active ? 1 : 0.9;


  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Контур → заполненная"
        style={{ minHeight: 176 }}
        statusAccessible
        status={<span className="stage-readout icon-readout">
            <span>Заливка {active ? 100 : 0}%</span><span>{mode === 'jump' ? 0 : d} мс</span>
            <span>Масштаб {Math.round(scale * 100)}%</span><span>{mode === 'jump' ? 0 : mode === 'drift' ? driftMs : d} мс</span>
          </span>}
        hint={reduced ? 'В системе включено уменьшение движения. Масштаб и заливка меняются мгновенно.' : 'Нажимайте звезду. Сравните синхронное заполнение и рост с лишними качаниями уже заполненного значка.'}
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
            onClick={toggle}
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
              <g ref={node => { accent.ref.current = node; }} style={{ transformOrigin: 'center' }}>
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
              </g>
            </svg>
          </button>

        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Режим перехода"
          options={[
            { value: 'sync', label: 'Хороший' },
            { value: 'drift', label: 'Перебор' },
            { value: 'jump', label: 'Без анимации' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Param
          label="Длительность"
          disabled={instant}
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
  kind: 'spin' | 'pulse' | 'stretch';
}

const SYSTEM_ICONS = [
  { id: 'menu', label: 'Меню', d: 'M4 7h16M4 12h16M4 17h16' },
  { id: 'heart', label: 'Нравится', d: HEART_D },
  { id: 'arrow', label: 'Далее', d: 'M5 12h14M12 5l7 7-7 7' },
];

const KIND_LABELS: Record<ChaosConfig['kind'], string> = {
  spin: 'вращение',
  pulse: 'пульс',
  stretch: 'растяжение',
};

type SystemMode = 'unified' | 'chaos' | 'none';

export const DemoT4System: FC = () => {
  const [mode, setMode] = useState<SystemMode>('unified');
  const [base, setBase] = useState(300);
  const [active, setActive] = useState<number | null>(null);
  const reduced = usePrefersReducedMotion();
  const clock = useClock(900, { autoplay: false, loop: false });
  const chaos: readonly ChaosConfig[] = [
    { dur: 850, kind: 'spin', ease: easeInOut },
    { dur: 800, kind: 'pulse', ease: easeOut },
    { dur: 740, kind: 'stretch', ease: easeInOut },
  ];

  const launch = (i: number) => {
    setActive(i);
    if (!reduced && mode !== 'none') clock.replay();
  };
  const changeMode = (m: SystemMode) => {
    setMode(m);
    setActive(null);
    clock.pause();
    clock.seek(0);
  };

  const visual = (i: number): CSSProperties => {
    if (reduced || mode === 'none' || active !== i || !clock.playing) return { opacity: 1, transform: 'none' };
    if (mode === 'unified') {
      const p = easeOut(clamp01(clock.t / Math.max(1, base)));
      return { opacity: 0.4 + 0.6 * p, transform: `scale(${(0.88 + 0.12 * p).toFixed(3)})` };
    }
    const c = chaos[i];
    const time = clamp01(clock.t / c.dur);
    const p = c.ease(time);
    const swell = Math.sin(Math.PI * time);
    if (c.kind === 'spin') {
      return {
        transform: `rotate(${(p * 360).toFixed(2)}deg) scale(${(1 + .4 * swell).toFixed(3)})`,
      };
    }
    if (c.kind === 'pulse') {
      return {
        transform: `scale(${(1 + .64 * Math.pow(Math.sin(Math.PI * 3 * time), 2)).toFixed(3)})`,
      };
    }
    const stretch = .58 * swell * Math.sin(Math.PI * 4 * time);
    return { transform: `scale(${(1 + stretch).toFixed(3)}, ${(1 - stretch * .62).toFixed(3)}) rotate(${(stretch * 32).toFixed(1)}deg)` };
  };

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Набор иконок: единый язык против хаоса"
        hint="Наведите курсор на иконку, чтобы запустить её анимацию. Можно также перейти на неё клавишей Tab или коснуться на телефоне."
        label="Сравнение системного и хаотичного наборов иконок"
        status={`${Math.round(Math.min(clock.t, active === null || reduced || mode === 'none' ? 0 : mode === 'unified' ? base : chaos[active].dur))} мс`}
      >
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="system-icons">
            {SYSTEM_ICONS.map((icon, i) => (
              <div key={icon.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  className="stage-card system-icon-target"
                  aria-label={icon.label}
                  data-preview={active === i ? 'active' : 'idle'}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') launch(i);
                  }}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(':focus-visible')) launch(i);
                  }}
                  onPointerUp={(event) => {
                    if (event.pointerType === 'touch' || event.pointerType === 'pen') launch(i);
                  }}
                  onClick={(event) => {
                    if (event.detail === 0) launch(i);
                  }}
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
                </button>
                <span className="stage-readout system-icon-readout">
                  <span>{reduced || mode === 'none' ? 0 : mode === 'unified' ? base : chaos[i].dur} мс</span>
                  {reduced || mode === 'none' ? <span>Акцент</span> : mode === 'unified'
                    ? <><span>Ease Out</span><span>Масштаб</span></>
                    : <span>{KIND_LABELS[chaos[i].kind]}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Режим набора"
          options={[
            { value: 'unified', label: 'Хороший' },
            { value: 'chaos', label: 'Перебор' },
            { value: 'none', label: 'Без анимации' },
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
          disabled={reduced || mode !== 'unified'}
        />
      </div>
    </DemoCard>
  );
};
