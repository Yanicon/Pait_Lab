/* ============================================================
   PAIT Lab — Тема 6: Переходы и маршруты. Демо-компоненты.
   Мини-модели переходов внутри одной сцены: экраны, shared
   element (layoutId), модальный слой, навигация и reduced motion.
   ============================================================ */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { usePrefersReducedMotion } from './useClock';
import { DemoStage, Param, Segmented } from './ui';
import { clamp01, easeInOut, easeOut, lerp, type EasingFn } from './motion';

/* ---------- Общий rAF-драйвер переходов ---------- */

type TransitionStep = (p: number) => void;

/**
 * Проигрывает переход на requestAnimationFrame: step получает
 * easing-прогресс 0..1. Очистка rAF выполняется автоматически
 * при размонтировании и при перезапуске.
 */
function useRafTransition(): {
  run: (duration: number, step: TransitionStep, done?: () => void, ease?: EasingFn) => void;
  stop: () => void;
} {
  const rafRef = useRef<number | null>(null);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => stop, [stop]);

  const run = useCallback(
    (duration: number, step: TransitionStep, done?: () => void, ease: EasingFn = easeOut) => {
      stop();
      if (duration <= 0) {
        step(1);
        if (done) done();
        return;
      }
      const t0 = performance.now();
      const tick = (now: number) => {
        const p = ease(clamp01((now - t0) / duration));
        step(p);
        if (p < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
          if (done) done();
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    },
    [stop]
  );

  return { run, stop };
}

/* ============================================================
   6.1 Связь экранов: переход сохраняет контекст
   ============================================================ */

interface ScreenPose {
  listX: number;
  listOp: number;
  detX: number;
  detOp: number;
}

const T6_LIST_POSE: ScreenPose = { listX: 0, listOp: 1, detX: 100, detOp: 0 };
const T6_DETAIL_POSE: ScreenPose = { listX: -30, listOp: 0.9, detX: 0, detOp: 1 };

const T6_SCREEN_ITEMS = [
  {
    title: 'Дизайн-система',
    lines: ['Токены, компоненты и правила их сочетания.', 'Один источник правды для всего интерфейса.'],
  },
  {
    title: 'Анимация кнопок',
    lines: ['Hover, press и loading живут на одной кривой.', 'Отклик приходит мгновенно, без ожидания.'],
  },
  {
    title: 'Переходы',
    lines: ['Экраны связаны движением, а не сменой кадров.', 'Всегда понятно, откуда пришёл пользователь.'],
  },
] as const;

export function DemoT6Screens() {
  const [screen, setScreen] = useState<'list' | 'detail'>('list');
  const [selected, setSelected] = useState(0);
  const [mode, setMode] = useState<'keep' | 'hard'>('keep');
  const [duration, setDuration] = useState(280);
  const [hdrOn, setHdrOn] = useState(true);

  const { run, stop } = useRafTransition();
  const listRef = useRef<HTMLDivElement | null>(null);
  const detRef = useRef<HTMLDivElement | null>(null);
  const poseRef = useRef<ScreenPose>({ ...T6_LIST_POSE });
  const timerRef = useRef<number | null>(null);

  const applyPose = useCallback(() => {
    const p = poseRef.current;
    if (listRef.current) {
      listRef.current.style.transform = `translateX(${p.listX}%)`;
      listRef.current.style.opacity = String(p.listOp);
    }
    if (detRef.current) {
      detRef.current.style.transform = `translateX(${p.detX}%)`;
      detRef.current.style.opacity = String(p.detOp);
    }
  }, []);

  useLayoutEffect(() => {
    applyPose();
  }, [applyPose]);

  useEffect(
    () => () => {
      stop();
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [stop]
  );

  const animatePose = (target: ScreenPose) => {
    const from = { ...poseRef.current };
    run(
      duration,
      (p) => {
        const s = poseRef.current;
        s.listX = lerp(from.listX, target.listX, p);
        s.listOp = lerp(from.listOp, target.listOp, p);
        s.detX = lerp(from.detX, target.detX, p);
        s.detOp = lerp(from.detOp, target.detOp, p);
        applyPose();
      },
      undefined,
      easeOut
    );
  };

  // Антипример: мгновенная смена, шапка «мигает» — исчезает и появляется заново
  const hardSwap = (to: 'list' | 'detail') => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    setHdrOn(false);
    Object.assign(poseRef.current, to === 'detail' ? T6_DETAIL_POSE : T6_LIST_POSE);
    applyPose();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setHdrOn(true);
    }, 90);
  };

  const openItem = (id: number) => {
    setSelected(id);
    if (mode === 'hard') {
      setScreen('detail');
      hardSwap('detail');
      return;
    }
    setScreen('detail');
    animatePose(T6_DETAIL_POSE);
  };

  const goBack = () => {
    if (mode === 'hard') {
      setScreen('list');
      hardSwap('list');
      return;
    }
    setScreen('list');
    animatePose(T6_LIST_POSE);
  };

  const changeMode = (m: 'keep' | 'hard') => {
    setMode(m);
    setHdrOn(true);
    stop();
    Object.assign(poseRef.current, screen === 'detail' ? T6_DETAIL_POSE : T6_LIST_POSE);
    applyPose();
  };

  const item = T6_SCREEN_ITEMS[selected];
  const isKeep = mode === 'keep';

  return (
    <div className="demo-card">
      <DemoStage
        caption="Список → детали: шапка сохраняется"
        tall
        label="Переход от списка к деталям внутри мини-экрана"
        hint={isKeep ? 'Переход 200–350 мс: ни пустого кадра, ни мгновенной смены' : 'Антипример: шапка исчезает и появляется заново'}
        status={isKeep ? 'шапка живёт весь переход — контекст не исчезает' : 'шапка исчезает и появляется заново — контекст теряется'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div className="mini-screen" style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              className="mini-screen-header"
              key={isKeep ? 'hdr-keep' : `hdr-${screen}`}
              style={isKeep ? undefined : { opacity: hdrOn ? 1 : 0, transition: 'none' }}
            >
              <span>{screen === 'list' ? 'Материалы' : item.title}</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              <div ref={listRef} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  {T6_SCREEN_ITEMS.map((it, i) => (
                    <button key={it.title} type="button" className="mini-item" onClick={() => openItem(i)}>
                      {it.title}
                    </button>
                  ))}
                </div>
              </div>
              <div ref={detRef} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--stage-text)' }}>{item.title}</div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[0]}</div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[1]}</div>
                  <button
                    type="button"
                    className="mini-item"
                    style={{ width: 'auto', alignSelf: 'flex-start', padding: '7px 14px' }}
                    onClick={goBack}
                  >
                    Назад
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Режим перехода"
          options={[
            { value: 'keep', label: 'Сохранять контекст' },
            { value: 'hard', label: 'Резкая смена' },
          ]}
          value={mode}
          onChange={changeMode}
        />
        <Param label="Длительность" value={duration} min={150} max={1800} step={10} unit=" мс" onChange={setDuration} />
      </div>
    </div>
  );
}

/* ============================================================
   6.2 Shared element: обложка продолжает движение.
   Реализация через framer-motion layoutId: одна и та же
   обложка живёт в карточке и в шапке деталей, framer сам
   измеряет позиции до/после рендера и доигрывает переход
   (First — Last — Invert — Play).
   ============================================================ */

const T6_SHARE_CARDS = [
  {
    title: 'Сетка и ритм',
    sub: 'Модульная система',
    color: '#ff3b00',
    lines: ['Восьмипиксельная сетка держит вертикальный ритм.', 'Отступы кодируют иерархию сильнее, чем размер шрифта.'],
  },
  {
    title: 'Цвет и контраст',
    sub: 'Палитра темы',
    color: '#f4f1eb',
    lines: ['Контраст текста с фоном — не ниже 4.5:1.', 'Акцентный цвет один, поддерживающих — не больше двух.'],
  },
  {
    title: 'Типографика',
    sub: 'Шкала размеров',
    color: '#8a8a82',
    lines: ['Три начертания закрывают все задачи интерфейса.', 'Межстрочный интервал 1.4–1.6 читается спокойнее всего.'],
  },
] as const;

export function DemoT6SharedElement() {
  const [selected, setSelected] = useState<number | null>(null);
  const [duration, setDuration] = useState(320);
  const reduced = usePrefersReducedMotion();

  const item = selected !== null ? T6_SHARE_CARDS[selected] : null;

  // Переход обложки и кроссфейд слоёв ведёт одна длительность
  const sec = Math.max(0.01, duration / 1000);
  const coverTransition = { type: 'tween' as const, duration: sec, ease: 'easeInOut' as const };
  const layerTransition = { duration: sec * 0.8, ease: 'easeOut' as const };

  return (
    <div className="demo-card">
      <DemoStage
        caption="Обложка продолжает движение"
        tall
        label="Shared element: перелёт обложки из карточки в шапку деталей"
        hint="Shared element: одна и та же обложка измеряется до и после смены экрана и доигрывает переход в новую позицию (First — Last — Invert — Play)"
        status={`layoutId · ${duration} мс · ease-in-out · обложка 46×46 → 52×52`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div className="mini-screen is-wide">
            <AnimatePresence initial={false}>
              {selected === null && (
                <motion.div
                  key="list"
                  className="t6-layer"
                  exit={{ opacity: 0 }}
                  transition={layerTransition}
                >
                  <div className="mini-screen-header">
                    <span>Статьи</span>
                  </div>
                  <div className="mini-screen-body" style={{ gap: 12 }}>
                    {T6_SHARE_CARDS.map((card, i) => (
                      <button
                        key={card.title}
                        type="button"
                        className="mini-item"
                        style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                        onClick={() => setSelected(i)}
                      >
                        <motion.span
                          layoutId={`t6-cover-${i}`}
                          transition={coverTransition}
                          style={{ width: 46, height: 46, borderRadius: 1, background: card.color, flexShrink: 0 }}
                        />
                        <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                          <span style={{ fontWeight: 600 }}>{card.title}</span>
                          <span style={{ fontSize: '0.68rem', color: 'var(--stage-muted)' }}>{card.sub}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
              {selected !== null && item && (
                <motion.div
                  key="detail"
                  className="t6-layer"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={layerTransition}
                >
                  <div className="mini-screen-header" style={{ justifyContent: 'flex-start', gap: 10 }}>
                    <motion.span
                      layoutId={`t6-cover-${selected}`}
                      transition={coverTransition}
                      style={{ width: 52, height: 52, borderRadius: 1, background: item.color, flexShrink: 0 }}
                    />
                    <span style={{ fontWeight: 700, lineHeight: 1.2 }}>{item.title}</span>
                  </div>
                  <div className="mini-screen-body" style={{ gap: 12 }}>
                    <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[0]}</div>
                    <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[1]}</div>
                    <button
                      type="button"
                      className="mini-item"
                      style={{ width: 'auto', alignSelf: 'flex-start', padding: '7px 14px' }}
                      onClick={() => setSelected(null)}
                    >
                      Назад
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Param
          label="Длительность полёта"
          value={duration}
          min={150}
          max={1800}
          step={10}
          unit=" мс"
          onChange={setDuration}
        />
        <span className="demo-note">
          Нажмите на карточку — обложка перелетает в шапку деталей и увеличивается 46 → 52 px, остальной список уходит в fade. Кнопка «Назад» запускает обратный перелёт в свою ячейку списка.
        </span>
      </div>
    </div>
  );
}

/* ============================================================
   6.3 Modal и overlay: открытие и закрытие слоя
   ============================================================ */

type T6ModalPhase = 'closed' | 'opening' | 'open' | 'closing';

const T6_MODAL_CLOSE_MS = 240;

const t6MiniBtn: CSSProperties = {
  flex: 1,
  padding: '8px 10px',
  borderRadius: 10,
  border: '1px solid var(--stage-border)',
  background: 'var(--stage-surface)',
  color: 'var(--stage-text)',
  fontSize: '0.72rem',
  fontWeight: 600,
  cursor: 'pointer',
  textAlign: 'center',
};

export function DemoT6Modal() {
  const [phase, setPhase] = useState<T6ModalPhase>('closed');
  const [duration, setDuration] = useState(260);
  const [closeMode, setCloseMode] = useState<'animated' | 'instant'>('animated');

  const reduced = usePrefersReducedMotion();
  const dialogTitle = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const returnFocus = useRef(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const entered = phase === 'open';
  const instantClose = closeMode === 'instant' || reduced;
  const overlayMs = reduced ? 0 : Math.max(120, Math.round(duration * 0.78));

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  // Открытие: два кадра в стартовой позе, затем переход в целевую
  useEffect(() => {
    if (phase !== 'opening') return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setPhase('open'));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [phase]);

  useLayoutEffect(() => {
    if (phase === 'opening' || phase === 'open') {
      if (!dialogRef.current?.contains(document.activeElement)) {
        closeBtnRef.current?.focus({ preventScroll: true });
      }
    } else if (phase === 'closed' && returnFocus.current) {
      returnFocus.current = false;
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  const closeLayer = useCallback(() => {
    if (phase === 'opening' || (phase === 'open' && instantClose)) {
      setPhase('closed');
      return;
    }
    if (phase !== 'open') return;
    setPhase('closing');
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      setPhase('closed');
    }, T6_MODAL_CLOSE_MS);
  }, [phase, instantClose]);

  useEffect(() => {
    if (phase === 'closed') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeLayer();
      }
      if (event.key !== 'Tab') return;
      const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])');
      if (!buttons?.length) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      const active = document.activeElement;
      if (!dialogRef.current?.contains(active) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [phase, closeLayer]);

  const openLayer = () => {
    if (phase !== 'closed') return;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    returnFocus.current = true;
    setPhase(reduced ? 'open' : 'opening');
  };

  const phaseLabel = phase === 'closed' ? 'закрыто' : phase === 'opening' ? 'открытие' : phase === 'open' ? 'открыто' : 'закрытие';

  return (
    <div className="demo-card">
      <DemoStage
        caption="Слой приходит ближе"
        tall
        label="Модальный слой: открытие и закрытие с обратной анимацией"
        hint="Кнопка, клик по фону или Escape закрывают слой — с обратной анимацией"
        status={`фаза: ${phaseLabel} · закрытие за ${!instantClose ? `${T6_MODAL_CLOSE_MS} мс` : '0 мс'}`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          {/* Расширенный экран: попапу с кнопками нужно место */}
          <div className="mini-screen is-wide" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="mini-screen-header">
              <span>Настройки</span>
            </div>
            <div className="mini-screen-body" style={{ flex: 1, gap: 12 }}>
              {['Аккаунт', 'Уведомления', 'Тема оформления'].map((label) => (
                <div key={label} className="mini-item" style={{ cursor: 'default' }}>
                  {label}
                </div>
              ))}
              <button
                ref={triggerRef}
                type="button"
                className="mini-item"
                onClick={openLayer}
                aria-haspopup="dialog"
                disabled={phase !== 'closed'}
                style={{ background: 'var(--accent-strong)', borderColor: 'transparent', color: '#fff', fontWeight: 700, textAlign: 'center' }}
              >
                Открыть слой
              </button>
            </div>
            {phase !== 'closed' && (
              <div
                className="scene-modal-overlay"
                onClick={closeLayer}
                style={{
                  opacity: entered ? 1 : 0,
                  transition: `opacity ${overlayMs}ms ease-out`,
                  pointerEvents: entered ? 'auto' : 'none',
                }}
              >
                <div
                  className="scene-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={dialogTitle}
                  ref={dialogRef}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    padding: 16,
                    opacity: entered ? 1 : 0,
                    transform: reduced || entered ? 'none' : 'translateY(16px) scale(0.97)',
                    transition: `transform ${duration}ms cubic-bezier(0, 0, 0.58, 1), opacity ${duration}ms ease-out`,
                  }}
                >
                  <div id={dialogTitle} style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: 6 }}>Подтверждение</div>
                  <div style={{ fontSize: '0.7rem', lineHeight: 1.5, color: 'var(--stage-muted)', marginBottom: 14 }}>
                    Изменения применятся ко всем экранам приложения.
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button ref={closeBtnRef} type="button" onClick={closeLayer} style={t6MiniBtn}>
                      Закрыть
                    </button>
                    <button type="button" onClick={closeLayer} style={{ ...t6MiniBtn, background: 'var(--accent-strong)', borderColor: 'transparent', color: '#fff' }}>
                      Применить
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Режим закрытия"
          options={[
            { value: 'animated', label: 'С обратной анимацией' },
            { value: 'instant', label: 'Мгновенное закрытие' },
          ]}
          value={closeMode}
          onChange={setCloseMode}
        />
        <Param label="Длительность открытия" value={duration} min={150} max={1800} step={10} unit=" мс" onChange={setDuration} />
      </div>
    </div>
  );
}

/* ============================================================
   6.4 Navigation transitions: вперёд и назад зеркальны
   ============================================================ */

interface T6NavPose {
  l1x: number;
  dim: number;
  l2x: number;
  l2op: number;
}

const T6_NAV_ROOT: T6NavPose = { l1x: 0, dim: 0, l2x: 100, l2op: 1 };
const T6_NAV_PUSHED: T6NavPose = { l1x: -25, dim: 0.35, l2x: 0, l2op: 1 };

const T6_NAV_ITEMS = ['Новинки', 'Популярное', 'Архив'] as const;

export function DemoT6Nav() {
  const [level, setLevel] = useState<1 | 2>(1);
  const [mode, setMode] = useState<'coordinated' | 'random'>('coordinated');
  const [duration, setDuration] = useState(300);
  const [lastDir, setLastDir] = useState<'push' | 'pop' | null>(null);

  const { run, stop } = useRafTransition();
  const l1Ref = useRef<HTMLDivElement | null>(null);
  const dimRef = useRef<HTMLDivElement | null>(null);
  const l2Ref = useRef<HTMLDivElement | null>(null);
  const poseRef = useRef<T6NavPose>({ ...T6_NAV_ROOT });

  const applyPose = useCallback(() => {
    const p = poseRef.current;
    if (l1Ref.current) l1Ref.current.style.transform = `translateX(${p.l1x}%)`;
    if (dimRef.current) dimRef.current.style.opacity = String(p.dim);
    if (l2Ref.current) {
      l2Ref.current.style.transform = `translateX(${p.l2x}%)`;
      l2Ref.current.style.opacity = String(p.l2op);
    }
  }, []);

  useLayoutEffect(() => {
    applyPose();
  }, [applyPose]);

  useEffect(
    () => () => {
      stop();
    },
    [stop]
  );

  // Вперёд: новый слой въезжает справа (100% → 0), старый уходит влево с затемнением
  const push = () => {
    setLevel(2);
    setLastDir('push');
    const from = { ...poseRef.current };
    run(
      duration,
      (p) => {
        const s = poseRef.current;
        s.l1x = lerp(from.l1x, T6_NAV_PUSHED.l1x, p);
        s.dim = lerp(from.dim, T6_NAV_PUSHED.dim, p);
        s.l2x = lerp(from.l2x, T6_NAV_PUSHED.l2x, p);
        s.l2op = lerp(from.l2op, T6_NAV_PUSHED.l2op, p);
        applyPose();
      },
      undefined,
      easeOut
    );
  };

  const pop = () => {
    setLevel(1);
    setLastDir('pop');
    const from = { ...poseRef.current };
    if (mode === 'random') {
      // Ориентация сломана: назад слой уезжает в ту же сторону, что и при «вперёд»
      run(
        duration,
        (p) => {
          const s = poseRef.current;
          s.l1x = lerp(from.l1x, 0, p);
          s.dim = lerp(from.dim, 0, p);
          s.l2x = lerp(from.l2x, -30, p);
          s.l2op = lerp(from.l2op, 0, p);
          applyPose();
        },
        () => {
          Object.assign(poseRef.current, T6_NAV_ROOT);
          applyPose();
        },
        easeOut
      );
      return;
    }
    // Назад — строго зеркально: верхний слой уходит вправо, нижний возвращается
    run(
      duration,
      (p) => {
        const s = poseRef.current;
        s.l1x = lerp(from.l1x, T6_NAV_ROOT.l1x, p);
        s.dim = lerp(from.dim, T6_NAV_ROOT.dim, p);
        s.l2x = lerp(from.l2x, T6_NAV_ROOT.l2x, p);
        s.l2op = lerp(from.l2op, T6_NAV_ROOT.l2op, p);
        applyPose();
      },
      undefined,
      easeOut
    );
  };

  const changeMode = (m: 'coordinated' | 'random') => {
    setMode(m);
    stop();
    Object.assign(poseRef.current, level === 2 ? T6_NAV_PUSHED : T6_NAV_ROOT);
    applyPose();
  };

  const forwardLike = lastDir === 'push' || (lastDir === 'pop' && mode === 'random');
  const backLike = lastDir === 'pop' && mode === 'coordinated';
  const broken = mode === 'random' && lastDir === 'pop';

  return (
    <div className="demo-card">
      <DemoStage caption="Стек навигации: вперёд и назад зеркальны" tall label="Навигация между двумя уровнями с зеркальными направлениями" hint="Уровень вложенности кодируется направлением движения">
        <div style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
          <div className="mini-screen">
            <div ref={l1Ref} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
              <div className="mini-screen-header">
                <span>Каталог</span>
              </div>
              <div className="mini-screen-body" style={{ gap: 12 }}>
                {T6_NAV_ITEMS.map((label) => (
                  <button key={label} type="button" className="mini-item" onClick={push}>
                    {label}
                  </button>
                ))}
              </div>
              <div ref={dimRef} style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0, pointerEvents: 'none' }} />
            </div>
            <div ref={l2Ref} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
              <div className="mini-screen-header">
                <span>Уровень 2</span>
              </div>
              <div className="mini-screen-body" style={{ gap: 12 }}>
                <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>
                  Вы на уровень ниже: верхний слой приехал справа, нижний уехал влево и затемнился.
                </div>
                <button
                  type="button"
                  className="mini-item"
                  style={{ width: 'auto', alignSelf: 'flex-start', padding: '7px 14px' }}
                  onClick={pop}
                >
                  Назад
                </button>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span
              className="stage-readout"
              style={{ color: forwardLike ? 'var(--stage-accent)' : 'var(--stage-muted)', fontWeight: forwardLike ? 700 : 400 }}
            >
              → вперёд
            </span>
            <span
              className="stage-readout"
              style={{ color: backLike ? 'var(--stage-accent)' : 'var(--stage-muted)', fontWeight: backLike ? 700 : 400 }}
            >
              ← назад
            </span>
            <span className="stage-readout" style={{ maxWidth: 190 }}>
              {broken ? 'Назад едет влево, как вперёд, — ориентация стека сломана' : 'Назад — точное зеркало вперёда'}
            </span>
            <span className="stage-readout">Стек: {level === 2 ? 'Каталог → Уровень 2' : 'Каталог'}</span>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Согласованность направлений"
          options={[
            { value: 'coordinated', label: 'Согласованные направления' },
            { value: 'random', label: 'Случайные' },
          ]}
          value={mode}
          onChange={changeMode}
        />
        <Param label="Длительность" value={duration} min={150} max={1800} step={10} unit=" мс" onChange={setDuration} />
      </div>
    </div>
  );
}

/* ============================================================
   6.5 Reduced motion: альтернативы, а не отсутствие движения
   ============================================================ */

type T6RMMode = 'full' | 'soft' | 'none';

interface T6RMPose {
  listX: number;
  listOp: number;
  detX: number;
  detOp: number;
}

const T6_RM_IDLE: T6RMPose = { listX: 0, listOp: 1, detX: 100, detOp: 0 };
const T6_RM_FULL: T6RMPose = { listX: -30, listOp: 0.9, detX: 0, detOp: 1 };
const T6_RM_SOFT: T6RMPose = { listX: 0, listOp: 0, detX: 0, detOp: 1 };

const T6_RM_ITEMS = [
  {
    title: 'Профиль',
    lines: ['Имя, аватар и настройки входа.', 'Данные синхронизируются между устройствами.'],
  },
  {
    title: 'Уведомления',
    lines: ['Каналы, тихие часы и приоритеты.', 'Каждое уведомление отключается точечно.'],
  },
  {
    title: 'Приватность',
    lines: ['Кто видит вашу активность и историю.', 'Экспорт и удаление данных — в один шаг.'],
  },
] as const;

export function DemoT6ReducedMotion() {
  const prefersReduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<T6RMMode>(() => (prefersReduced ? 'none' : 'full'));
  const [screen, setScreen] = useState<'list' | 'detail'>('list');
  const [selected, setSelected] = useState(0);

  const { run, stop } = useRafTransition();
  const listRef = useRef<HTMLDivElement | null>(null);
  const detRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLDivElement | null>(null);
  const poseRef = useRef<T6RMPose>({ ...T6_RM_IDLE });

  const applyPose = useCallback(() => {
    const p = poseRef.current;
    if (listRef.current) {
      listRef.current.style.transform = `translateX(${p.listX}%)`;
      listRef.current.style.opacity = String(p.listOp);
    }
    if (detRef.current) {
      detRef.current.style.transform = `translateX(${p.detX}%)`;
      detRef.current.style.opacity = String(p.detOp);
    }
  }, []);

  useLayoutEffect(() => {
    applyPose();
  }, [applyPose]);

  useEffect(
    () => () => {
      stop();
    },
    [stop]
  );

  const clearFlash = useCallback(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.transition = 'none';
    el.style.backgroundColor = 'transparent';
  }, []);

  // Подсветка заголовка для режима «Без движения»: рефлоу гарантирует старт перехода
  const flashTitle = useCallback(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.transition = 'none';
    el.style.backgroundColor = 'rgba(255, 59, 0, 0.45)';
    void el.offsetWidth;
    el.style.transition = 'background-color 400ms ease-out';
    el.style.backgroundColor = 'transparent';
  }, []);

  const openDetail = () => {
    if (screen === 'detail') return;
    setScreen('detail');
    if (mode === 'none') {
      // Мгновенная смена 0 мс + подсветка заголовка 400 мс
      Object.assign(poseRef.current, T6_RM_FULL);
      applyPose();
      flashTitle();
      return;
    }
    if (mode === 'soft') {
      // Только fade 120 мс, без перемещений
      poseRef.current.detX = 0;
      applyPose();
      const from = { ...poseRef.current };
      run(
        120,
        (p) => {
          const s = poseRef.current;
          s.listOp = lerp(from.listOp, T6_RM_SOFT.listOp, p);
          s.detOp = lerp(from.detOp, T6_RM_SOFT.detOp, p);
          applyPose();
        },
        () => {
          Object.assign(poseRef.current, T6_RM_SOFT);
          applyPose();
        },
        easeOut
      );
      return;
    }
    // Полное движение: translate + fade 280 мс
    const from = { ...poseRef.current };
    run(
      280,
      (p) => {
        const s = poseRef.current;
        s.listX = lerp(from.listX, T6_RM_FULL.listX, p);
        s.listOp = lerp(from.listOp, T6_RM_FULL.listOp, p);
        s.detX = lerp(from.detX, T6_RM_FULL.detX, p);
        s.detOp = lerp(from.detOp, T6_RM_FULL.detOp, p);
        applyPose();
      },
      undefined,
      easeOut
    );
  };

  const goBack = () => {
    if (screen === 'list') return;
    setScreen('list');
    if (mode === 'none') {
      Object.assign(poseRef.current, T6_RM_IDLE);
      applyPose();
      clearFlash();
      return;
    }
    if (mode === 'soft') {
      const from = { ...poseRef.current };
      run(
        120,
        (p) => {
          const s = poseRef.current;
          s.listOp = lerp(from.listOp, T6_RM_IDLE.listOp, p);
          s.detOp = lerp(from.detOp, T6_RM_IDLE.detOp, p);
          applyPose();
        },
        () => {
          Object.assign(poseRef.current, T6_RM_IDLE);
          applyPose();
        },
        easeOut
      );
      return;
    }
    const from = { ...poseRef.current };
    run(
      280,
      (p) => {
        const s = poseRef.current;
        s.listX = lerp(from.listX, T6_RM_IDLE.listX, p);
        s.listOp = lerp(from.listOp, T6_RM_IDLE.listOp, p);
        s.detX = lerp(from.detX, T6_RM_IDLE.detX, p);
        s.detOp = lerp(from.detOp, T6_RM_IDLE.detOp, p);
        applyPose();
      },
      undefined,
      easeOut
    );
  };

  // Смена режима приводит сцену к исходному списку мгновенно
  const changeMode = (m: T6RMMode) => {
    setMode(m);
    stop();
    Object.assign(poseRef.current, T6_RM_IDLE);
    applyPose();
    setScreen('list');
    clearFlash();
  };

  const item = T6_RM_ITEMS[selected];
  const modeHint = mode === 'full' ? 'Translate + fade · 280 мс · ease-out' : mode === 'soft' ? 'Только fade · 120 мс · без перемещений' : 'Мгновенная смена · подсветка заголовка 400 мс';

  return (
    <div className="demo-card">
      <DemoStage caption="Один переход — три режима" tall label="Один переход в трёх режимах: полное движение, сокращённое, без движения" hint={modeHint} status={`система сообщает: prefers-reduced-motion: ${prefersReduced ? 'reduce' : 'no-preference'}`}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="mini-screen" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="mini-screen-header">
              <span>Настройки</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              <div ref={listRef} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  {T6_RM_ITEMS.map((it, i) => (
                    <button
                      key={it.title}
                      type="button"
                      className="mini-item"
                      style={i === selected ? { borderColor: 'var(--stage-accent)', background: 'rgba(255, 59, 0, 0.14)' } : undefined}
                      onClick={() => setSelected(i)}
                    >
                      {it.title}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="mini-item"
                    onClick={openDetail}
                    style={{ background: '#ff3b00', borderColor: 'transparent', color: '#fff', fontWeight: 700, textAlign: 'center' }}
                  >
                    Открыть детали
                  </button>
                </div>
              </div>
              <div ref={detRef} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  <div ref={titleRef} style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--stage-text)' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[0]}</div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[1]}</div>
                  <button
                    type="button"
                    className="mini-item"
                    style={{ width: 'auto', alignSelf: 'flex-start', padding: '7px 14px' }}
                    onClick={goBack}
                  >
                    Назад
                  </button>
                </div>
              </div>
            </div>
          </div>
          <span className="stage-readout" style={{ maxWidth: 300, textAlign: 'center' }}>
            Во всех трёх режимах сохраняется понимание состояния: что открылось и куда вернуться
          </span>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Режим движения"
          options={[
            { value: 'full', label: 'Полное движение' },
            { value: 'soft', label: 'Сокращённое' },
            { value: 'none', label: 'Без движения' },
          ]}
          value={mode}
          onChange={changeMode}
        />
        <span className="demo-note">
          Режим по умолчанию берётся из системной настройки: при включённом prefers-reduced-motion сцена стартует в режиме «Без движения».
        </span>
      </div>
    </div>
  );
}
