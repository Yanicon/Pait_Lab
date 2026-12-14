/* ============================================================
   Motion Lab — Тема 5: Блоки и композиция. Демо-компоненты.
   Появление карточек, stagger-ритм списка, staging и иерархия
   внимания, раскрытие блоков и FLIP-перестроение сетки.
   ============================================================ */

import { useLayoutEffect, useRef, useState } from 'react';
import { useClock, usePrefersReducedMotion } from './useClock';
import { DemoStage, PlaybackBar, Param, Segmented, StageChip, StageReset } from './ui';
import { clamp01, itemProgress, easeOut, linear } from './motion';

/* ---------- 5.1 Появление карточки (t5-appear) ---------- */

type AppearMode = 'opacity' | 'translate' | 'both' | 'fly';

export function DemoT5CardAppear() {
  const [mode, setMode] = useState<AppearMode>('both');
  const [distance, setDistance] = useState(16);
  const [duration, setDuration] = useState(320);
  const clock = useClock(duration + 400, { autoplay: true, loop: false });

  const isFly = mode === 'fly';
  const dist = isFly ? 140 : distance;
  const p = clamp01(clock.t / duration);
  const e = isFly ? linear(p) : easeOut(p);

  const opacity = mode === 'translate' ? 1 : e;
  const ty = mode === 'opacity' ? 0 : (1 - e) * dist;
  const scale = isFly ? 0.85 + 0.15 * e : 1;

  return (
    <div className="demo-card">
      <DemoStage
        caption="Появление карточки"
        hint={isFly ? '«Вылет»: линейная кривая и scale 0.85 — заметьте удар в финале' : 'Пунктирная рамка — финальное место карточки'}
        status={isFly ? 'дистанция 140 px · scale 0.85 · linear' : `translateY ${Math.round(ty)} px · opacity ${opacity.toFixed(2)}`}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ position: 'absolute', width: 240, height: 140, borderRadius: 0, border: '1px dashed rgba(244,241,235,0.28)' }} />
          <div className="stage-box" style={{ width: 240, height: 140, opacity, transform: `translateY(${ty}px) scale(${scale})` }}>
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
            { value: 'both', label: 'Оба свойства' },
            { value: 'fly', label: 'Вылет' },
          ]}
          value={mode}
          onChange={(m) => { setMode(m); clock.replay(); }}
        />
        {mode !== 'fly' && mode !== 'opacity' && (
          <Param
            label="Дистанция"
            value={distance}
            min={4}
            max={120}
            step={1}
            onChange={(v) => { setDistance(v); clock.replay(); }}
            format={(v) => `${Math.round(v)} px`}
          />
        )}
        <Param
          label="Длительность"
          value={duration}
          min={150}
          max={1600}
          step={10}
          onChange={(v) => { setDuration(v); clock.replay(); }}
          format={(v) => `${Math.round(v)} мс`}
        />
        <p className="demo-note">
          При длинной траектории взгляд следует за карточкой. Для сводки попробуйте короткий подъём с проявлением и плавной остановкой.
        </p>
      </div>
    </div>
  );
}

/* ---------- 5.2 Stagger: ритм списка (t5-stagger) ---------- */

const STAGGER_ROWS = ['Профиль', 'Уведомления', 'Безопасность', 'Приватность', 'Помощь'];

export function DemoT5Stagger() {
  const [stagger, setStagger] = useState(60);
  const [itemDur, setItemDur] = useState(300);
  const [waveOn, setWaveOn] = useState(false);
  const clock = useClock(itemDur + stagger * 4 + 600, { autoplay: true, loop: true });

  return (
    <div className="demo-card">
      <DemoStage caption="Волна появления списка" tall hint="Передвиньте маркер на 240 мс и сравните прогресс строк.">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 'min(520px, 90%)' }}>
          {STAGGER_ROWS.map((label, i) => {
            const delay = i * stagger;
            const p = itemProgress(clock.t, delay, itemDur, easeOut);
            const active = clock.t >= delay && clock.t < delay + itemDur;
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
                    transform: `translateY(${(1 - p) * 14}px)`,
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
            stagger {stagger} мс · элемент {itemDur} мс · бюджет списка {stagger * 4 + itemDur} мс
          </span>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <StageChip on={waveOn} onClick={() => setWaveOn((v) => !v)} title="Подсвечивать строку, которая анимируется прямо сейчас">
          Показать волну
        </StageChip>
        <Param label="Интервал stagger" value={stagger} min={0} max={400} step={5} onChange={setStagger} format={(v) => `${Math.round(v)} мс`} />
        <Param label="Длительность элемента" value={itemDur} min={150} max={1200} step={10} onChange={setItemDur} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </div>
  );
}

/* ---------- 5.3 Hierarchy и staging (t5-hierarchy) ---------- */

type OrderMode = 'main-last' | 'main-first' | 'all-at-once';

const ORDER_LABELS: Record<OrderMode, string> = {
  'main-last': 'главное последним',
  'main-first': 'главное первым',
  'all-at-once': 'всё сразу',
};

export function DemoT5Hierarchy() {
  const [mode, setMode] = useState<OrderMode>('main-last');
  const [step, setStep] = useState(80);
  const [itemDur, setItemDur] = useState(260);
  const base = mode === 'all-at-once' ? 0 : step;
  const delays =
    mode === 'main-first'
      ? { title: base, image: base * 2, cta: 0, link: base * 3 }
      : { title: 0, image: base, cta: base * 3, link: base * 2 };
  const lastDelay = Math.max(delays.title, delays.image, delays.cta, delays.link);
  const clock = useClock(lastDelay + itemDur + 500, { autoplay: true, loop: true });

  const anim = (delay: number, expressive: boolean) => {
    const p = itemProgress(clock.t, delay, itemDur, easeOut);
    const scale = expressive ? 0.94 + 0.06 * p : 1;
    return {
      opacity: p,
      transform: `translateY(${(1 - p) * 10}px) scale(${scale})`,
    };
  };

  return (
    <div className="demo-card">
      <DemoStage caption="Staging карточки товара" hint={`Порядок: ${ORDER_LABELS[mode]} · движение ведёт взгляд`}>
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
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <rect x="3.2" y="4.2" width="17.6" height="15.6" rx="3" />
                <circle cx="9" cy="10" r="1.8" />
                <path d="M4.5 17.5l4.5-4.5 3 3 3.5-3.5 3.5 3.5" strokeLinejoin="round" />
              </svg>
              <span style={{ fontSize: '0.78rem', overflowWrap: 'anywhere', color: 'var(--stage-muted)' }}>Фото товара</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ position: 'relative', ...anim(delays.cta, true) }}>
              <div className="demo-btn" style={{ padding: '11px 26px', fontSize: '0.85rem', transition: 'none' }}>Купить</div>
            </div>
            <div style={{ position: 'relative', ...anim(delays.link, false) }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--stage-accent)', textDecoration: 'underline', textUnderlineOffset: 3 }}>Подробнее</span>
            </div>
          </div>
          <span className="stage-readout" style={{ fontVariantNumeric: 'tabular-nums' }}>
            задержки: заголовок +{delays.title} · фото +{delays.image} · кнопка +{delays.cta} · ссылка +{delays.link} мс
          </span>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <PlaybackBar clock={clock} />
        <Segmented
          ariaLabel="Порядок появления"
          options={[
            { value: 'main-last', label: 'Главное последним' },
            { value: 'main-first', label: 'Главное первым' },
            { value: 'all-at-once', label: 'Всё сразу' },
          ]}
          value={mode}
          onChange={setMode}
        />
        <Param label="Базовый интервал" value={step} min={40} max={500} step={5} onChange={setStep} format={(v) => `${Math.round(v)} мс`} />
        <Param label="Длительность элемента" value={itemDur} min={150} max={1100} step={10} onChange={setItemDur} format={(v) => `${Math.round(v)} мс`} />
      </div>
    </div>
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
  const [instant, setInstant] = useState(false);
  const reduced = usePrefersReducedMotion();
  const noAnim = instant || reduced;
  const rowsTransition = noAnim ? 'none' : `grid-template-rows ${dur}ms ${ACC_EASINGS[ease]}`;
  const arrowTransition = noAnim ? 'none' : `transform ${dur}ms ${ACC_EASINGS[ease]}`;

  const toggle = (i: number) => setOpen((cur) => (cur === i ? null : i));

  return (
    <div className="demo-card">
      <DemoStage caption="Раскрывающиеся блоки" hint="Откройте один ответ, чтобы закрыть другой.">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: 'min(480px, 92%)' }}>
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
                  id={`t5-acc-head-${i}`}
                  aria-expanded={isOpen}
                  aria-controls={`t5-acc-panel-${i}`}
                  onClick={() => toggle(i)}
                  style={{
                    display: 'flex',
                    width: '100%',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '13px 16px',
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--stage-text)',
                    font: 'inherit',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                    textAlign: 'left',
                  }}
                >
                  {item.q}
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                    style={{ flexShrink: 0, transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: arrowTransition }}
                  >
                    <path d="M3.5 6l4.5 4.5L12.5 6" />
                  </svg>
                </button>
                <div
                  id={`t5-acc-panel-${i}`}
                  role="region"
                  aria-labelledby={`t5-acc-head-${i}`}
                  aria-hidden={!isOpen}
                  style={{ display: 'grid', gridTemplateRows: isOpen ? '1fr' : '0fr', transition: rowsTransition }}
                >
                  <div style={{ overflow: 'hidden', minHeight: 0 }}>
                    <p style={{ margin: 0, padding: '0 16px 14px', fontSize: '0.8rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Param label="Длительность" value={dur} min={150} max={1400} step={10} onChange={setDur} format={(v) => `${Math.round(v)} мс`} />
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
        <Segmented
          ariaLabel="Скорость раскрытия"
          options={[
            { value: 'animated', label: 'С анимацией' },
            { value: 'instant', label: 'Мгновенно' },
          ]}
          value={instant ? 'instant' : 'animated'}
          onChange={(v) => setInstant(v === 'instant')}
        />
        <p className="demo-note">
          Заголовок — настоящая кнопка с aria-expanded и aria-controls; контент не удаляется из DOM, поэтому фокус сохраняется
          при закрытии. Открытие одного блока закрывает второй — классическое поведение accordion. При prefers-reduced-motion
          раскрытие выполняется мгновенно.
        </p>
      </div>
    </div>
  );
}

/* ---------- 5.5 Перестройка композиции: FLIP (t5-reorder) ---------- */

const FLIP_PERMS: number[][] = [
  [0, 1, 2, 3, 4, 5],
  [3, 5, 1, 0, 4, 2],
  [2, 0, 4, 1, 5, 3],
];

const TILE_LABELS = ['Коллекция', 'Новинки', 'Избранное', 'Заказы', 'Отзывы', 'Профиль'];

type ReorderSpeed = 'smooth' | 'jump';

export function DemoT5Reorder() {
  const [permIndex, setPermIndex] = useState(0);
  const [dur, setDur] = useState(320);
  const [speed, setSpeed] = useState<ReorderSpeed>('smooth');
  const reduced = usePrefersReducedMotion();
  const order = FLIP_PERMS[permIndex];
  const tileRefs = useRef(new Map<number, HTMLDivElement>());
  const firstRects = useRef<Map<number, DOMRect> | null>(null);

  const handleShuffle = () => {
    if (speed === 'smooth' && !reduced) {
      // First: фиксируем текущие позиции до изменения порядка
      const captured = new Map<number, DOMRect>();
      tileRefs.current.forEach((el, tile) => captured.set(tile, el.getBoundingClientRect()));
      firstRects.current = captured;
    } else {
      firstRects.current = null;
    }
    setPermIndex((i) => (i + 1) % FLIP_PERMS.length);
  };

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
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` },
          { transform: 'translate(0px, 0px)' },
        ],
        { duration: dur, easing: 'cubic-bezier(0, 0, 0.58, 1)' }
      );
    });
  }, [order, dur]);

  return (
    <div className="demo-card">
      <DemoStage caption="FLIP-перестроение сетки" hint={`Перестановка ${permIndex + 1} из ${FLIP_PERMS.length} в цикле · следите за одной плиткой`}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, width: 'min(500px, 92%)' }}>
          {order.map((tile) => (
            <div
              key={tile}
              ref={(node) => {
                if (node) tileRefs.current.set(tile, node);
                else tileRefs.current.delete(tile);
              }}
              className="stage-card"
              style={{ padding: '13px 12px', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start', willChange: 'transform' }}
            >
              <span style={{ fontSize: '1.15rem', fontWeight: 700, color: '#7cc4ff', fontVariantNumeric: 'tabular-nums' }}>{tile + 1}</span>
              <span style={{ fontSize: '0.78rem', overflowWrap: 'anywhere', color: 'var(--stage-muted)' }}>{TILE_LABELS[tile]}</span>
            </div>
          ))}
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <button
          type="button"
          className="stage-chip"
          onClick={handleShuffle}
          style={{ background: 'var(--accent-strong)', color: '#fff', borderColor: 'transparent', padding: '9px 18px' }}
        >
          Перестроить
        </button>
        <Segmented
          ariaLabel="Режим перестроения"
          options={[
            { value: 'smooth', label: 'Плавно' },
            { value: 'jump', label: 'Скачком' },
          ]}
          value={speed}
          onChange={setSpeed}
        />
        <Param label="Длительность FLIP" value={dur} min={200} max={1400} step={10} onChange={setDur} format={(v) => `${Math.round(v)} мс`} />
        <StageReset
          onClick={() => {
            firstRects.current = null;
            setPermIndex(0);
          }}
          label="В начало"
        />
        <p className="demo-note">
          FLIP: First — замер старой позиции, Last — новая после рендера, Invert — обратный transform, Play — переход к нулю
          за {dur} мс с ease-out. В режиме «Скачком» и при prefers-reduced-motion перестановка выполняется мгновенно.
        </p>
      </div>
    </div>
  );
}
