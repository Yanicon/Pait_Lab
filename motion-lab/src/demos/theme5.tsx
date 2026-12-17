/* ============================================================
   Motion Lab — Тема 5: Блоки и композиция. Демо-компоненты.
   Появление карточек, stagger-ритм списка, staging и иерархия
   внимания, раскрытие блоков и Перестановка плиток в сетке.
   ============================================================ */

import './lesson-stability.css';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../components/ui/Kit';
import { useClock, usePrefersReducedMotion } from './useClock';
import { DemoCard, DemoStage, ExtraSettings, PlaybackBar, Param, Segmented, StageChip } from './ui';
import { clamp01, itemProgress, easeOut } from './motion';
import { extraMotionAt } from './overload1and5';

/* ---------- 5.1 Появление карточки (t5-appear) ---------- */

type AppearMode = 'opacity' | 'translate' | 'both' | 'snap' | 'instant';

export function DemoT5CardAppear() {
  const [mode, setMode] = useState<AppearMode>('both');
  const [distance, setDistance] = useState(16);
  const [duration, setDuration] = useState(320);
  const clock = useClock(mode === 'instant' ? 900 : duration + 400, { autoplay: true, loop: true, poster: 1 });

  const isSnap = mode === 'snap';
  const instant = mode === 'instant';
  const p = instant ? Number(clock.t >= 240) : clamp01(clock.t / duration);
  const e = easeOut(p);

  const opacity = mode === 'translate' ? 1 : e;
  const ty = mode === 'opacity' || instant ? 0 : isSnap
    ? extraMotionAt(p, [[0, distance], [.20, .8 * distance + 19], [.43, -10], [.64, 28], [.82, -6], [1, 0]])
    : (1 - e) * distance;
  const scale = isSnap ? extraMotionAt(p, [[0, .94], [.43, 1.06], [.64, .88], [.84, 1.05], [1, 1]]) : 1;

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Появление карточки"
        hint="Пунктир отмечает конечное положение карточки."
        status={`Сдвиг ${Math.round(ty)} px · видимость ${Math.round(opacity * 100)}%`}
      >
        <div style={{ position: 'relative', width: '100%', minHeight: 260, display: 'flex', alignItems: 'flex-start', justifyContent: 'center' }}>
          <div style={{ position: 'absolute', width: 'min(240px, 94%)', height: 140, borderRadius: 'var(--ui-card)', border: '1px dashed rgba(244,241,235,0.28)' }} />
          <div className="stage-box" style={{ width: 'min(240px, 94%)', height: 140, opacity, transform: `translateY(${ty}px) scale(${scale})` }}>
            <div className="stage-card" style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', gap: 9, justifyContent: 'center' }}>
              <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--stage-text)' }}>Сводка за неделю</span>
              <span style={{ width: '72%', height: 7, borderRadius: 0, background: 'rgba(255,59,0,0.55)' }} />
              <span style={{ width: '54%', height: 6, borderRadius: 0, background: 'rgba(244,241,235,0.22)' }} />
              <span style={{ width: '63%', height: 6, borderRadius: 0, background: 'rgba(244,241,235,0.22)' }} />
            </div>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Режим появления"
          options={[
            { value: 'opacity', label: 'Только проявление' },
            { value: 'translate', label: 'Только подъём' },
            { value: 'both', label: 'Хороший' },
            { value: 'snap', label: 'Перебор' },
            { value: 'instant', label: 'Без анимации' },
          ]}
          value={mode}
          onChange={value => {
            setMode(value);
            if (clock.playing) clock.replay();
            else clock.seek(duration / 2);
          }}
        />
          <Param
            label="Дистанция"
            disabled={mode === 'opacity' || instant}
            value={mode === 'opacity' || instant ? 0 : distance}
            min={mode === 'opacity' || instant ? 0 : 4}
            max={120}
            step={1}
            onChange={(v) => { setDistance(v); if (!clock.playing && p >= 1) clock.seek(duration / 3); }}
            format={(v) => `${Math.round(v)} px`}
          />
        <Param
          label="Длительность"
            value={instant ? 0 : duration}
            min={instant ? 0 : 150}
          max={1600}
          step={10}
            disabled={instant}
            onChange={setDuration}
          format={(v) => `${Math.round(v)} мс`}
        />
        <p className="demo-note">
          Без анимации карточка сразу появляется на месте, поэтому дистанция и длительность не применяются.
        </p>
      </div>
    </DemoCard>
  );
}

/* ---------- 5.2 Stagger: ритм списка (t5-stagger) ---------- */

const STAGGER_ROWS = ['Профиль', 'Уведомления', 'Безопасность', 'Приватность', 'Помощь'];

export function DemoT5Stagger() {
  const [customStagger, setStagger] = useState(60);
  const [customDuration, setItemDur] = useState(300);
  const [rhythm, setRhythm] = useState<'overlap' | 'queued' | 'instant'>('overlap');
  const waitInLine = rhythm === 'queued';
  const instant = rhythm === 'instant';
  const [waveOn, setWaveOn] = useState(false);
  // Preserve the student's own timing for an immediate A/B comparison.
  const stagger = instant ? 0 : waitInLine ? customDuration : customStagger;
  const itemDur = instant ? 0 : customDuration;
  const end = itemDur + stagger * 4;
  const clock = useClock(end + (instant ? 900 : 600), { autoplay: true, loop: true, poster: 1 });

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo" caption="Волна появления списка" tall hint="Подсветите волну и посмотрите, сколько строк движется одновременно.">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 'min(520px, 90%)' }}>
          {STAGGER_ROWS.map((label, i) => {
            const delay = i * stagger;
            const phase = instant ? Number(clock.t >= 200) : itemProgress(clock.t, delay, itemDur);
            const p = easeOut(phase);
            const active = !instant && clock.t >= delay && clock.t < delay + itemDur;
            const x = waitInLine ? extraMotionAt(phase, [[0, 0], [.28, 24], [.52, -13], [.76, 15], [1, 0]]) : 0;
            const sx = waitInLine ? extraMotionAt(phase, [[0, 1], [.28, .82], [.52, .95], [.76, .9], [1, 1]]) : 1;
            const y = waitInLine ? extraMotionAt(phase, [[0, 14], [.28, -6], [.52, 4], [.76, -4], [1, 0]]) : (1 - p) * 14;
            return (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="stage-readout" style={{ width: 70, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {i + 1} · {Math.round(p * 100)}%
                </span>
                <div
                  className="stage-card"
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    opacity: p,
                    transform: instant ? 'none' : waitInLine ? `translate(${x}px, ${y}px) scaleX(${sx})` : `translateY(${y}px)`,
                    borderColor: waveOn && active ? 'rgba(41,151,255,0.8)' : undefined,
                    boxShadow: waveOn && active ? '0 0 18px rgba(41,151,255,0.35)' : undefined,
                  }}
                >
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(41,151,255,0.8)', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.85rem' }}>{label}</span>
                </div>
              </div>
            );
          })}
          <span className="stage-readout" style={{ marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>
            {instant ? 'Все пять строк появляются одновременно' : `Интервал ${stagger} мс · строка ${itemDur} мс · список ${end} мс`}
          </span>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Ритм списка"
          options={[
            { value: 'overlap', label: 'Хороший' },
            { value: 'queued', label: 'Перебор' },
            { value: 'instant', label: 'Без анимации' },
          ]}
          value={rhythm}
          onChange={value => {
            setRhythm(value);
            if (clock.playing) clock.replay();
            else clock.seek(240);
          }}
        />
        <Param label="Длительность элемента" disabled={instant} value={itemDur} min={instant ? 0 : 150} max={1200} step={10} onChange={setItemDur} format={(v) => `${Math.round(v)} мс`} />
        {!instant && <ExtraSettings>
          <Param label="Интервал между строками" disabled={waitInLine} value={stagger} min={0} max={Math.max(stagger, 400)} step={5} onChange={setStagger} format={(v) => `${Math.round(v)} мс`} />
          <StageChip on={waveOn} onClick={() => setWaveOn((v) => !v)} title="Подсвечивать строку, которая анимируется прямо сейчас">
            Показать волну
          </StageChip>
        </ExtraSettings>}
        <p className="demo-note">В режиме «Перебор» интервал равен длительности строки: изменить очередь можно, изменив длительность. Без анимации все пять строк видны сразу, без подсказки сверху вниз.</p>
      </div>
    </DemoCard>
  );
}

/* ---------- 5.3 Hierarchy и staging (t5-hierarchy) ---------- */

type OrderMode = 'main-last' | 'main-first' | 'all-at-once' | 'instant';

export function DemoT5Hierarchy() {
  const [mode, setMode] = useState<OrderMode>('main-last');
  const [step, setStep] = useState(80);
  const [itemDur, setItemDur] = useState(260);
  const instant = mode === 'instant';
  const excess = mode === 'main-first';
  const together = mode === 'all-at-once';
  const base = together || instant ? 0 : step;
  const delays =
    mode === 'main-first'
      ? { title: base, image: base * 2, cta: 0, link: base * 3 }
      : { title: 0, image: base, cta: base * 3, link: base * 2 };
  const lastDelay = Math.max(delays.title, delays.image, delays.cta, delays.link);
  const clock = useClock(instant ? 900 : lastDelay + itemDur + 500, { autoplay: true, loop: true, poster: 1 });

  const anim = (delay: number, expressive: boolean) => {
    if (instant) return { opacity: Number(clock.t >= 200), transform: 'none' };
    const phase = itemProgress(clock.t, delay, itemDur);
    const p = easeOut(phase);
    if (excess && expressive) {
      const by = extraMotionAt(phase, [[0, 10], [.24, -23], [.49, 8], [.71, -15], [1, 0]]);
      const bx = extraMotionAt(phase, [[0, 0], [.24, 6], [.49, 0], [.71, 3], [1, 0]]);
      const bs = extraMotionAt(phase, [[0, .94], [.24, 1.38], [.49, .85], [.71, 1.29], [1, 1]]);
      const tilt = extraMotionAt(phase, [[0, 0], [.24, -9], [.49, 6], [.71, -5], [1, 0]]);
      return { opacity: p, transform: `translate(${bx}px, ${by}px) scale(${bs}) rotate(${tilt}deg)` };
    }
    const scale = expressive ? 0.94 + 0.06 * p : 1;
    return {
      opacity: p,
      transform: `translateY(${(1 - p) * 10}px) scale(${scale})`,
    };
  };

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo" caption="Порядок появления элементов карточки" hint="Сравните, в какой момент видны товар и кнопка «Купить».">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: 'min(340px, 86%)' }}>
          <div style={{ position: 'relative', ...anim(delays.title, false) }}>
            <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--stage-text)' }}>Кроссовки «Trail Pro»</span>
          </div>
          <div style={{ position: 'relative', ...anim(delays.image, false) }}>
            <div
              style={{
                height: 86,
                borderRadius: 12,
                background: 'linear-gradient(140deg, rgba(41,151,255,0.32), rgba(29,109,233,0.14))',
                border: '1px solid var(--stage-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <svg width="176" height="80" viewBox="0 0 176 80" fill="none" role="img" aria-label="Белый кроссовок с оранжевой подошвой">
                <ellipse cx="88" cy="68" rx="70" ry="5" fill="#121726" opacity=".52" />
                <path d="M19 54q-1-18 7-35l6-3q11 17 31 9l8-12q5-4 12 3 27 23 54 24 15 1 19 13l-6 7H26Z" fill="#eef5ff" />
                <path d="M20 50l4-16q21-1 35 13l20-13 9 2-17 18H39Z" fill="#92bbeb" />
                <path d="M22 40q16 4 22 13l-22 2ZM84 52l16-13 27 6-14 8Z" fill="#295ba6" />
                <path d="M81 22l-9 5m16 0-9 5m16 0-9 5m16 0-9 5" stroke="#264b87" strokeWidth="3" strokeLinecap="round" />
                <path d="M15 50q49 7 97 2l43-4q6 4 3 11-22 7-51 7H24q-10-2-9-16Z" fill="#ff622e" />
                <path d="M17 53q58 10 140-2M32 64h21m9 0h8m26 0h20" stroke="#fff4e9" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <b className="stage-readout" style={anim(delays.title, false)}>4 990 ₽</b>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ position: 'relative', ...anim(delays.cta, true) }}>
              <div className="demo-btn" style={{ padding: '11px 26px', fontSize: '0.85rem', transition: 'none' }}>Купить</div>
            </div>
            <div style={{ position: 'relative', ...anim(delays.link, false) }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--stage-text)', textDecoration: 'underline', textUnderlineOffset: 3 }}>Подробнее</span>
            </div>
          </div>
          <div className="stage-readout staged-delays" aria-label="Задержки в миллисекундах">
            {instant ? <span>Все элементы появляются сразу</span> : <>
              <span>Текст +{delays.title}</span><span>Фото +{delays.image}</span>
              <span>Ссылка +{delays.link}</span><span>Кнопка +{delays.cta}</span>
            </>}
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Порядок появления"
          options={[
            { value: 'main-last', label: 'Хороший' },
            { value: 'main-first', label: 'Перебор' },
            { value: 'all-at-once', label: 'Всё сразу' },
            { value: 'instant', label: 'Без анимации' },
          ]}
          value={mode}
          onChange={value => {
            setMode(value);
            if (clock.playing) clock.replay();
            else clock.seek(220);
          }}
        />
        <Param label="Длительность элемента" value={instant ? 0 : itemDur} min={instant ? 0 : 150} max={1100} step={10} disabled={instant} onChange={setItemDur} format={(v) => `${Math.round(v)} мс`} />
        {!together && !instant && <ExtraSettings>
          <Param label="Базовый интервал" value={base} min={40} max={500} step={5} onChange={setStep} format={(v) => `${Math.round(v)} мс`} />
        </ExtraSettings>}
        <p className="demo-note">В режиме «Всё сразу» элементы проявляются одновременно. В режиме «Без анимации» они уже видны в конечном состоянии без подъёма или проявления.</p>
      </div>
    </DemoCard>
  );
}

/* ---------- 5.4 Expandable content: раскрытие (t5-accordion) ---------- */

type AccEase = 'ease' | 'ease-out' | 'spring';

const ACC_EASINGS: Record<AccEase, string> = {
  ease: 'cubic-bezier(0.25, 0.1, 0.25, 1)',
  'ease-out': 'cubic-bezier(0, 0, 0.58, 1)',
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
};

const ACC_ITEMS = [
  {
    q: 'С чего начать изучение анимации?',
    a: 'Начните с положения и прозрачности. Включайте по одному свойству и наблюдайте, что меняется.',
  },
  {
    q: 'Как проверить результат?',
    a: 'Запустите переход в обе стороны. Проверьте, понятно ли конечное состояние без движения.',
  },
];

export function DemoT5Accordion() {
  const [open, setOpen] = useState<number | null>(0);
  const [dur, setDur] = useState(300);
  const [ease, setEase] = useState<AccEase>('ease-out');
  const [motion, setMotion] = useState<'animated' | 'lagged' | 'instant'>('animated');
  const id = useId();
  const arrows = useRef(new Map<number, SVGSVGElement>());
  const reduced = usePrefersReducedMotion();
  const noAnim = motion === 'instant' || reduced;
  // Same open/closed geometry and focus in every mode; only timing changes.
  const rowsTransition = noAnim ? 'none' : motion === 'lagged' ? 'grid-template-rows 60ms linear' : `grid-template-rows ${dur}ms ${ACC_EASINGS[ease]}`;
  const arrowTransition = noAnim || motion === 'lagged' ? 'none' : `transform ${dur}ms ${ACC_EASINGS[ease]}`;

  useLayoutEffect(() => {
    arrows.current.forEach(arrow => arrow.getAnimations().forEach(animation => animation.cancel()));
  }, [motion, reduced]);

  const toggle = (i: number) => {
    const next = open === i ? null : i;
    if (motion === 'lagged' && !reduced) {
      for (const index of [open, next]) {
        if (index === null) continue;
        const arrow = arrows.current.get(index);
        if (!arrow || typeof arrow.animate !== 'function') continue;
        const opening = next === index;
        arrow.getAnimations().forEach(animation => animation.cancel());
        // Full unnecessary revolution before the useful half-turn. The final
        // angle remains congruent to the selected open/closed state.
        arrow.animate([
          { transform: opening ? 'rotate(0deg)' : 'rotate(180deg)' },
          { transform: opening ? 'rotate(540deg)' : 'rotate(-360deg)' },
        ], { delay: 280, duration: 560, easing: 'ease-in-out', fill: 'backwards' });
      }
    }
    setOpen(next);
  };

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo" caption="Раскрывающиеся блоки" hint="Откройте один ответ, чтобы закрыть другой.">
        <div className="accordion-demo">
          {/* Стартовая точка FAQ не меняется: у одного ответа может быть больше строк. */}
          <div className="accordion-demo-layout" aria-hidden="true">
            {ACC_ITEMS.map(item => (
              <div key={item.q} className="stage-card" style={{ padding: 0 }}>
                <div className="accordion-demo-question">{item.q}<span /></div>
                {item === ACC_ITEMS[0] && (
                  <div className="accordion-demo-reference">
                    {ACC_ITEMS.map(({ a }) => <p className="accordion-demo-answer" key={a}>{a}</p>)}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="accordion-demo-layout">
          {ACC_ITEMS.map((item, i) => {
            const isOpen = open === i;
            return (
              <div
                key={item.q}
                className="stage-card"
                style={{ padding: 0, overflow: 'hidden', borderColor: isOpen ? 'rgba(41,151,255,0.6)' : undefined }}
              >
                <button
                  type="button"
                  id={`${id}-head-${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`${id}-panel-${i}`}
                  onClick={() => toggle(i)}
                  className="accordion-demo-question"
                >
                  {item.q}
                  <svg
                    ref={(node) => {
                      if (node) arrows.current.set(i, node);
                      else arrows.current.delete(i);
                    }}
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                    style={{ flexShrink: 0, transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transformOrigin: 'center', transition: arrowTransition }}
                  >
                    <path d="M3.5 6l4.5 4.5L12.5 6" />
                  </svg>
                </button>
                <div
                  id={`${id}-panel-${i}`}
                  role="region"
                  aria-labelledby={`${id}-head-${i}`}
                  aria-hidden={!isOpen}
                  style={{
                    display: 'grid',
                    gridTemplateRows: isOpen ? '1fr' : '0fr',
                    transition: rowsTransition,
                  }}
                >
                  <div style={{ overflow: 'hidden', minHeight: 0 }}>
                    <p className="accordion-demo-answer">{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Скорость раскрытия"
          options={[
            { value: 'animated', label: 'Хороший' },
            { value: 'lagged', label: 'Перебор' },
            { value: 'instant', label: 'Без анимации' },
          ]}
          value={motion}
          onChange={setMotion}
        />
        <Param label="Длительность" value={dur} min={150} max={1400} step={10} onChange={setDur} disabled={motion !== 'animated'} format={(v) => `${Math.round(v)} мс`} />
        {motion === 'animated' && <ExtraSettings>
          <Segmented
            ariaLabel="Кривая раскрытия"
            options={[
              { value: 'ease', label: 'Ease' },
              { value: 'ease-out', label: 'Ease Out' },
              { value: 'spring', label: 'Ease Out Back' },
            ]}
            value={ease}
            onChange={setEase}
          />
        </ExtraSettings>}
        <p className="demo-note">
          Без анимации и стрелка, и ответ меняются одновременно, но соседние строки сразу оказываются на новых местах. Кривая и длительность относятся к хорошему варианту.
        </p>
      </div>
    </DemoCard>
  );
}

/* ---------- 5.5 Перестройка композиции: FLIP (t5-reorder) ---------- */

const FLIP_PERMS: number[][] = [
  [0, 1, 2, 3, 4, 5],
  [3, 5, 1, 0, 4, 2],
  [2, 0, 4, 1, 5, 3],
];

const TILE_LABELS = ['Коллекция', 'Новинки', 'Избранное', 'Заказы', 'Отзывы', 'Профиль'];

type ReorderSpeed = 'smooth' | 'stutter' | 'jump';

export function DemoT5Reorder() {
  const [permIndex, setPermIndex] = useState(0);
  const [dur, setDur] = useState(320);
  const [speed, setSpeed] = useState<ReorderSpeed>('smooth');
  const reduced = usePrefersReducedMotion();
  const order = FLIP_PERMS[permIndex];
  const tileRefs = useRef(new Map<number, HTMLDivElement>());
  const firstRects = useRef<Map<number, DOMRect> | null>(null);

  const handleShuffle = () => {
    if (speed !== 'jump' && !reduced) {
      // First: фиксируем текущие позиции до изменения порядка
      const captured = new Map<number, DOMRect>();
      tileRefs.current.forEach((el, tile) => captured.set(tile, el.getBoundingClientRect()));
      firstRects.current = captured;
    } else {
      firstRects.current = null;
    }
    setPermIndex((i) => (i + 1) % FLIP_PERMS.length);
  };

  function cancelTiles() {
    tileRefs.current.forEach(tile => tile.getAnimations().forEach(animation => animation.cancel()));
  }

  useLayoutEffect(() => {
    if (reduced || speed === 'jump') cancelTiles();
  }, [speed, reduced]);

  // Last + Invert + Play: после рендера замеряем новые позиции и проигрываем
  // обратный transform до нуля через WAAPI (residual-стили не остаются).
  useLayoutEffect(() => {
    const first = firstRects.current;
    firstRects.current = null;
    if (!first) return;
    order.forEach((tile) => {
      const el = tileRefs.current.get(tile);
      const f = first.get(tile);
      if (!el || !f || typeof el.animate !== 'function') return;
      el.getAnimations().forEach(animation => animation.cancel());
      const last = el.getBoundingClientRect();
      const dx = f.left - last.left;
      const dy = f.top - last.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      const position = (progress: number) => `translate(${dx * (1 - progress)}px, ${dy * (1 - progress)}px)`;
      // Reversing along the same route and twisting do not alter the final layout.
      const keyframes = speed === 'stutter'
        ? [[0, 0, 0, 1], [.25, .72, 13, .83], [.46, .33, -11, .86], [.66, .96, 8, .95], [.83, .80, -6, .9], [1, 1, 0, 1]]
            .map(([offset, progress, turn, scale]) => ({ offset, transform: `${position(progress)} rotate(${turn}deg) scale(${scale})` }))
        : [{ transform: position(0) }, { transform: position(1) }];
      el.animate(keyframes, { duration: dur, easing: speed === 'stutter' ? 'linear' : 'cubic-bezier(0, 0, 0.58, 1)' });
    });
  }, [order, dur, speed]);

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo" caption="Перестановка плиток в сетке" hint={`Перестановка ${permIndex + 1} из ${FLIP_PERMS.length} в цикле · следите за одной плиткой`}>
        <div className="flip-grid">
          {order.map((tile) => (
            <div
              key={tile}
              ref={(node) => {
                if (node) tileRefs.current.set(tile, node);
                else tileRefs.current.delete(tile);
              }}
              className="stage-card"
              style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start', willChange: 'transform' }}
            >
              <span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#7cc4ff', fontVariantNumeric: 'tabular-nums' }}>{tile + 1}</span>
              <span style={{ fontSize: '0.78rem', overflowWrap: 'anywhere', color: 'var(--stage-muted)' }}>{TILE_LABELS[tile]}</span>
            </div>
          ))}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Button className="demo-action" onClick={handleShuffle}>Перестроить</Button>
        <Segmented
          ariaLabel="Режим перестроения"
          options={[
            { value: 'smooth', label: 'Хороший' },
            { value: 'stutter', label: 'Перебор' },
            { value: 'jump', label: 'Без анимации' },
          ]}
          value={speed}
          onChange={setSpeed}
        />
        <Param label="Длительность перехода" value={speed === 'jump' ? 0 : dur} min={speed === 'jump' ? 0 : 200} max={1400} step={10} disabled={speed === 'jump'} onChange={setDur} format={(v) => `${Math.round(v)} мс`} />
        <p className="demo-note">
          Без анимации новый порядок виден сразу. Это быстрее, но одну плитку при перестановке приходится находить заново.
        </p>
      </div>
    </DemoCard>
  );
}
