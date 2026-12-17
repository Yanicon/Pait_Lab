/* ============================================================
   PAIT Lab — Тема 6: Переходы и маршруты. Демо-компоненты.
   Мини-модели переходов внутри одной сцены: экраны, shared
   element, модальный слой, навигация и reduced motion.
   ============================================================ */

import './lesson-stability.css';
import './shared-article.css';
import './theme6-overload.css';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { usePrefersReducedMotion } from './useClock';
import { DemoCard, DemoStage, ExtraSettings, Param, Segmented } from './ui';
import { clamp01, easeInOut, easeOut, lerp, linear, type EasingFn } from './motion';

/* ---------- Общий rAF-драйвер переходов ---------- */

type TransitionStep = (p: number) => void;
type ScreensMode = 'keep' | 'overload' | 'none';
type SharedMode = 'smooth' | 'overload' | 'none';
type ModalMode = 'synced' | 'overload' | 'none';
type NavMode = 'coordinated' | 'overload' | 'none';

const EXTRA_SWINGS = [0, .84, .39, .99, .70, 1] as const;
const OVERSHOOT_SWINGS = [0, 1.17, .50, 1.07, .78, 1] as const;
function swingingProgress(t: number, poses: readonly number[] = EXTRA_SWINGS) {
  const phase = clamp01(t) * (poses.length - 1);
  const i = Math.min(poses.length - 2, Math.floor(phase));
  return lerp(poses[i], poses[i + 1], easeInOut(phase - i));
}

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

// Toggling inert would otherwise send keyboard users to the document body.
// Transfer focus only on a navigation action, not when a demo control changes.
function useScreenFocus(inDetail: boolean) {
  const source = useRef<HTMLButtonElement | null>(null);
  const back = useRef<HTMLButtonElement | null>(null);
  const returning = useRef(false);

  useLayoutEffect(() => {
    if (inDetail) back.current?.focus({ preventScroll: true });
    else if (returning.current) source.current?.focus({ preventScroll: true });
    returning.current = false;
  }, [inDetail]);

  return {
    back,
    enter: (button: HTMLButtonElement) => { source.current = button; },
    leave: () => { returning.current = true; },
  };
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
  const focus = useScreenFocus(screen === 'detail');
  const [selected, setSelected] = useState(0);
  const [mode, setMode] = useState<ScreensMode>('keep');
  const [duration, setDuration] = useState(280);
  const reduced = usePrefersReducedMotion();
  const instant = reduced || mode === 'none';
  const overloaded = !instant && mode === 'overload';
  const travelTime = overloaded ? Math.max(640, Math.round(duration * 2.45)) : duration;

  const { run, stop } = useRafTransition();
  const listRef = useRef<HTMLDivElement | null>(null);
  const detRef = useRef<HTMLDivElement | null>(null);
  const poseRef = useRef<ScreenPose>({ ...T6_LIST_POSE });
  const titleRef = useRef<HTMLSpanElement | null>(null);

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

  useLayoutEffect(() => {
    if (!reduced) return;
    stop();
    if (titleRef.current) titleRef.current.style.transform = 'none';
    Object.assign(poseRef.current, screen === 'detail' ? T6_DETAIL_POSE : T6_LIST_POSE);
    applyPose();
  }, [reduced, screen, stop, applyPose]);

  const animatePose = (target: ScreenPose) => {
    if (instant) {
      stop();
      Object.assign(poseRef.current, target);
      applyPose();
      return;
    }
    const from = { ...poseRef.current };
    run(
      travelTime,
      (time) => {
        const p = overloaded ? swingingProgress(time) : time;
        const s = poseRef.current;
        s.listX = lerp(from.listX, target.listX, p);
        s.listOp = lerp(from.listOp, target.listOp, p);
        s.detX = lerp(from.detX, target.detX, p);
        s.detOp = lerp(from.detOp, target.detOp, p);
        if (overloaded && titleRef.current) {
          const swell = Math.sin(time * Math.PI);
          const rebound = Math.sin(time * 4 * Math.PI) * swell;
          titleRef.current.style.transform = `translateY(${12 * rebound}px) scale(${1 + .31 * swell})`;
        }
        applyPose();
      },
      () => { if (titleRef.current) titleRef.current.style.transform = 'none'; },
      overloaded ? linear : easeOut
    );
  };

  const openItem = (id: number) => {
    setSelected(id);
    setScreen('detail');
    animatePose(T6_DETAIL_POSE);
  };

  const goBack = () => {
    setScreen('list');
    animatePose(T6_LIST_POSE);
  };

  const changeMode = (m: ScreensMode) => {
    setMode(m);
    stop();
    if (titleRef.current) titleRef.current.style.transform = 'none';
    Object.assign(poseRef.current, screen === 'detail' ? T6_DETAIL_POSE : T6_LIST_POSE);
    applyPose();
  };

  const item = T6_SCREEN_ITEMS[selected];

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Список → детали: шапка сохраняется"
        tall
        label="Переход от списка к деталям внутри мини-экрана"
        hint="Сравните спокойную шапку с прыгающим заголовком и повторным сдвигом содержимого в режиме «Перебор»."
        status={instant ? 'Без анимации · 0 мс' : overloaded ? `Повторные сдвиги · ${travelTime} мс` : `Шапка видна · ${duration} мс`}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div className="mini-screen" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="mini-screen-header">
              <span ref={titleRef}>{screen === 'list' ? 'Материалы' : item.title}</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              <div ref={listRef} inert={screen !== 'list'} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  {T6_SCREEN_ITEMS.map((it, i) => (
                    <button key={it.title} type="button" className="mini-item" onClick={e => { focus.enter(e.currentTarget); openItem(i); }}>
                      {it.title}
                    </button>
                  ))}
                </div>
              </div>
              <div ref={detRef} inert={screen !== 'detail'} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--stage-text)' }}>{item.title}</div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[0]}</div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[1]}</div>
                  <button
                    type="button"
                    className="mini-item"
                    style={{ width: 'auto', alignSelf: 'flex-start', padding: '7px 14px' }}
                    ref={focus.back}
                    onClick={() => { focus.leave(); goBack(); }}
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
            { value: 'keep', label: 'Хороший' },
            { value: 'overload', label: 'Перебор' },
            { value: 'none', label: 'Без анимации' },
          ]}
          value={mode}
          onChange={changeMode}
        />
        <Param label="Длительность" value={duration} min={150} max={1800} step={10} unit=" мс" onChange={setDuration} disabled={instant} />
      </div>
    </DemoCard>
  );
}

/* ============================================================
   6.2 Общий элемент: выбранная карточка становится экраном.
   Геометрия карточки и обложки измеряется относительно
   мини-экрана; в обратном направлении используются те же якоря.
   ============================================================ */

const T6_SHARE_CARDS = [
  {
    id: 'grid',
    title: 'Сетка и ритм',
    sub: 'Модульная система',
    color: '#ff3b00',
    lines: ['Восьмипиксельная сетка держит вертикальный ритм.', 'Отступы кодируют иерархию сильнее, чем размер шрифта.'],
  },
  {
    id: 'color',
    title: 'Цвет и контраст',
    sub: 'Палитра темы',
    color: '#f4f1eb',
    lines: ['Контраст текста с фоном — не ниже 4.5:1.', 'Акцентный цвет один, поддерживающих — не больше двух.'],
  },
  {
    id: 'type',
    title: 'Типографика',
    sub: 'Шкала размеров',
    color: '#8a8a82',
    lines: ['Три начертания закрывают все задачи интерфейса.', 'Межстрочный интервал 1.4–1.6 читается спокойнее всего.'],
  },
] as const;

type SharedArticle = (typeof T6_SHARE_CARDS)[number];
type SharedArticlePhase = 'list' | 'opening' | 'detail' | 'closing';
type ArticleRect = { x: number; y: number; w: number; h: number };

function relativeRect(element: HTMLElement, origin: DOMRect): ArticleRect {
  const box = element.getBoundingClientRect();
  return { x: box.left - origin.left, y: box.top - origin.top, w: box.width, h: box.height };
}

function animateRect(element: HTMLElement, prefix: string, from: ArticleRect, to: ArticleRect, progress: number) {
  for (const key of ['x', 'y', 'w', 'h'] as const) {
    element.style.setProperty(`--${prefix}-${key}`, `${lerp(from[key], to[key], progress)}px`);
  }
}

export function DemoT6SharedElement() {
  const [item, setItem] = useState<SharedArticle>(T6_SHARE_CARDS[0]);
  const [phase, setPhase] = useState<SharedArticlePhase>('list');
  const [motion, setMotion] = useState<SharedMode>('smooth');
  const [duration, setDuration] = useState(320);
  const reduced = usePrefersReducedMotion();
  const instant = reduced || motion === 'none';
  const moveMs = instant ? 0 : motion === 'overload' ? Math.max(680, Math.round(duration * 2.4)) : duration;
  const viewportRef = useRef<HTMLDivElement>(null);
  const detailTitleRef = useRef<HTMLHeadingElement>(null);
  const destinationCoverRef = useRef<HTMLSpanElement>(null);
  const sourceRows = useRef(new Map<SharedArticle['id'], HTMLButtonElement>());
  const progressRef = useRef(0);
  const interactedRef = useRef(false);
  const { run, stop } = useRafTransition();
  const moving = phase === 'opening' || phase === 'closing';

  useLayoutEffect(() => {
    if (!interactedRef.current || moving) return;
    const atDetail = phase === 'detail';
    progressRef.current = atDetail ? 1 : 0;
    const target = atDetail ? detailTitleRef.current : sourceRows.current.get(item.id);
    target?.focus({ preventScroll: true });
    if (target && document.activeElement !== target) {
      // Retry after the browser has applied the new inert boundary.
      const frame = requestAnimationFrame(() => {
        if (document.activeElement === document.body || document.activeElement === viewportRef.current) {
          target.focus({ preventScroll: true });
        }
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [moving, phase, item.id]);

  useLayoutEffect(() => {
    if (!moving) return;
    const finalProgress = phase === 'opening' ? 1 : 0;
    const finish = () => {
      progressRef.current = finalProgress;
      setPhase(finalProgress === 1 ? 'detail' : 'list');
    };
    const viewport = viewportRef.current;
    const row = sourceRows.current.get(item.id);
    const cover = row?.querySelector<HTMLElement>('.shared-article-cover');
    const destinationCover = destinationCoverRef.current;
    if (instant || !viewport || !row || !cover || !destinationCover) {
      finish();
      return;
    }

    viewport.focus({ preventScroll: true });
    // The target contents have their final layout before their panel is revealed.
    // Read just once per layout change, not between animation frames.
    const measure = () => {
      const area = viewport.getBoundingClientRect();
      viewport.style.setProperty('--article-view-width', `${area.width}px`);
      // In both comparisons the selected row owns the geometry.
      const source = relativeRect(row, area);
      const coverFrom = relativeRect(cover, area);
      return {
        full: { x: 0, y: 0, w: area.width, h: area.height },
        source,
        coverFrom,
        coverTo: relativeRect(destinationCover, area),
        radius: Number.parseFloat(getComputedStyle(row).borderTopLeftRadius) || 0,
      };
    };
    let geometry = measure();

    const apply = (time: number) => {
      progressRef.current = time;
      const progress = motion === 'overload' ? swingingProgress(time) : easeInOut(time);
      animateRect(viewport, 'article', geometry.source, geometry.full, progress);
      animateRect(viewport, 'cover', geometry.coverFrom, geometry.coverTo, progress);
      viewport.style.setProperty('--article-radius', `${geometry.radius * (1 - progress)}px`);
      viewport.style.setProperty('--article-surface-opacity', String(clamp01(progress / .16)));
      viewport.style.setProperty('--article-content-opacity', String(clamp01((time - .2) / .8)));
    };
    const from = progressRef.current;
    apply(from);
    const resize = new ResizeObserver(() => {
      geometry = measure();
      apply(progressRef.current);
    });
    resize.observe(viewport);
    resize.observe(row);
    run(moveMs * Math.abs(finalProgress - from), p => apply(lerp(from, finalProgress, p)), finish, linear);
    return () => { resize.disconnect(); stop(); };
  }, [moving, phase, item.id, moveMs, motion, instant, run, stop]);

  const open = (article: SharedArticle) => {
    if (phase !== 'list') return;
    interactedRef.current = true;
    setItem(article);
    setPhase(instant ? 'detail' : 'opening');
  };
  const close = () => {
    if (phase === 'detail' || phase === 'opening') setPhase(instant ? 'list' : 'closing');
  };

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Откуда раскрывается экран"
        tall
        label="Общий элемент: карточка статьи и экран деталей"
        hint="Нажмите «Назад» или Escape. В любом режиме экран вернётся в ту же строку. Сравните, в каком проще проследить за обложкой."
        status={instant ? 'Без анимации · 0 мс' : `${motion === 'overload' ? 'Лишние сжатия' : 'Из строки'} · ${moveMs} мс`}
      >
        <div style={{ display: 'flex', justifyContent: 'center', minWidth: 0, width: '100%' }}>
          <div className="mini-screen is-wide">
            <div
              ref={viewportRef}
              className="shared-article-viewport"
              data-phase={phase}
              tabIndex={-1}
              role="group"
              aria-label="Статьи и экран деталей"
              style={{ '--article-color': item.color } as CSSProperties}
              onKeyDown={event => {
                if (event.key === 'Escape' && (phase === 'opening' || phase === 'detail')) {
                  event.preventDefault();
                  close();
                }
              }}
            >
              <div className="t6-layer shared-article-list" inert={phase !== 'list'}>
                <div className="mini-screen-header">Статьи</div>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  {T6_SHARE_CARDS.map(article => (
                    <button
                      key={article.id}
                      ref={node => {
                        if (node) sourceRows.current.set(article.id, node);
                        else sourceRows.current.delete(article.id);
                      }}
                      className="mini-item shared-article-source"
                      type="button"
                      data-article-id={article.id}
                      style={{ '--article-color': article.color } as CSSProperties}
                      onClick={() => open(article)}
                    >
                      <span className={`shared-article-cover${moving && article.id === item.id ? ' is-travelling' : ''}`} aria-hidden="true" />
                      <span className="shared-article-description">
                        <b>{article.title}</b><small>{article.sub}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="shared-article-panel"
                data-article-id={item.id}
                aria-hidden={phase !== 'detail'}
                inert={phase !== 'detail'}
              >
                <div className="shared-article-panel-content">
                  <div className="mini-screen-header shared-article-detail-header">
                    <span ref={destinationCoverRef} className={`shared-article-cover${moving ? ' is-travelling' : ''}`} aria-hidden="true" />
                    <h4 ref={detailTitleRef} className="shared-article-heading" tabIndex={-1}>{item.title}</h4>
                  </div>
                  <div className="mini-screen-body" style={{ gap: 12 }}>
                    {item.lines.map(line => <p className="shared-article-detail-copy" key={line}>{line}</p>)}
                    <button type="button" className="mini-item" style={{ alignSelf: 'flex-start', width: 'auto' }} onClick={close}>Назад</button>
                  </div>
                </div>
              </div>
              <span className="shared-article-traveller" data-article-id={item.id} aria-hidden="true" />
            </div>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Раскрытие общей карточки"
          options={[
            { value: 'smooth', label: 'Хороший' },
            { value: 'overload', label: 'Перебор' },
            { value: 'none', label: 'Без анимации' },
          ]}
          value={motion}
          onChange={setMotion}
        />
        <Param label="Длительность" value={duration} min={150} max={1800} step={10} unit=" мс" onChange={setDuration} disabled={instant || moving} />
      </div>
    </DemoCard>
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
  borderRadius: 'var(--ui-control)',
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
  const [motion, setMotion] = useState<ModalMode>('synced');

  const reduced = usePrefersReducedMotion();
  const dialogTitle = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const returnFocus = useRef(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const entered = phase === 'open';
  const instant = reduced || motion === 'none';
  const instantClose = closeMode === 'instant' || instant;
  const isClosing = phase === 'closing';
  const baseMs = isClosing ? T6_MODAL_CLOSE_MS : duration;
  const overloaded = !instant && motion === 'overload';
  const openMs = instant ? 0 : overloaded ? Math.max(660, Math.round(duration * 2.65)) : duration;
  const closeMs = instantClose ? 0 : overloaded ? 480 : T6_MODAL_CLOSE_MS;
  const dialogMs = instant ? 0 : isClosing ? closeMs : openMs;
  const overlayMs = instant ? 0 : overloaded && isClosing ? closeMs : Math.max(120, Math.round(baseMs * .78));
  const dialogAnimation = overloaded && (entered || isClosing)
    ? `${entered ? 'pait-modal-overshoot-in' : 'pait-modal-overshoot-out'} ${dialogMs}ms ease-in-out both`
    : undefined;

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
    }, closeMs);
  }, [phase, instantClose, closeMs]);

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
    setPhase(instant ? 'open' : 'opening');
  };

  const phaseLabel = phase === 'closed' ? 'закрыто' : phase === 'opening' ? 'открытие' : phase === 'open' ? 'открыто' : 'закрытие';

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo"
        caption="Слой приходит ближе"
        tall
        label="Модальный слой: открытие и закрытие с обратной анимацией"
        hint="Закройте окно кнопкой, кликом по фону или клавишей Escape. В режиме «Перебор» сам диалог несколько раз перелетает точку остановки."
        status={`${phaseLabel} · открытие ${openMs} мс · закрытие ${closeMs} мс`}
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
                style={{ background: 'var(--stage-text)', borderColor: 'transparent', color: 'var(--stage-bg)', fontWeight: 700, textAlign: 'center' }}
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
                  transition: instant ? 'none' : `opacity ${overlayMs}ms ease-out`,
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
                    transform: instant || entered ? 'none' : 'translateY(16px) scale(0.97)',
                    transition: instant || overloaded ? 'none' : `transform ${dialogMs}ms cubic-bezier(0, 0, 0.58, 1), opacity ${dialogMs}ms ease-out`,
                    animation: dialogAnimation,
                  }}
                >
                  <div id={dialogTitle} style={{ fontWeight: 700, fontSize: '0.85rem', marginBottom: 6 }}>Подтверждение</div>
                  <div style={{ fontSize: '0.7rem', lineHeight: 1.5, color: 'var(--stage-muted)', marginBottom: 14 }}>
                    Изменения применятся ко всем экранам приложения.
                  </div>
                  <div className="modal-actions">
                    <button ref={closeBtnRef} type="button" onClick={closeLayer} style={t6MiniBtn}>
                      Закрыть
                    </button>
                    <button type="button" onClick={closeLayer} style={{ ...t6MiniBtn, background: 'var(--stage-text)', borderColor: 'transparent', color: 'var(--stage-bg)' }}>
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
          ariaLabel="Связь диалога с подложкой"
          options={[
            { value: 'synced', label: 'Хороший' },
            { value: 'overload', label: 'Перебор' },
            { value: 'none', label: 'Без анимации' },
          ]}
          value={motion}
          onChange={setMotion}
        />
        <Param label="Длительность открытия" value={duration} min={150} max={1800} step={10} unit=" мс" onChange={setDuration} disabled={instant} />
        {!instant && <ExtraSettings>
          <Segmented
            ariaLabel="Режим закрытия"
            options={[
              { value: 'animated', label: 'С обратной анимацией' },
              { value: 'instant', label: 'Мгновенное закрытие' },
            ]}
            value={closeMode}
            onChange={setCloseMode}
          />
        </ExtraSettings>}
      </div>
    </DemoCard>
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
  const focus = useScreenFocus(level === 2);
  const reduced = usePrefersReducedMotion();
  const [section, setSection] = useState<string>(T6_NAV_ITEMS[0]);
  const [mode, setMode] = useState<NavMode>('coordinated');
  const instant = reduced || mode === 'none';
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

  useLayoutEffect(() => {
    if (!reduced) return;
    stop();
    Object.assign(poseRef.current, level === 2 ? T6_NAV_PUSHED : T6_NAV_ROOT);
    applyPose();
  }, [reduced, level, stop, applyPose]);

  // Вперёд: новый слой въезжает справа (100% → 0), старый уходит влево с затемнением
  const push = () => {
    setLevel(2);
    setLastDir('push');
    if (instant) {
      stop();
      Object.assign(poseRef.current, T6_NAV_PUSHED);
      applyPose();
      return;
    }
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
    if (instant) {
      stop();
      Object.assign(poseRef.current, T6_NAV_ROOT);
      applyPose();
      return;
    }
    const from = { ...poseRef.current };
    // The destination is identical; only the comparison repeats the return gesture.
    const overloaded = mode === 'overload';
    run(
      overloaded ? Math.max(620, Math.round(duration * 2.3)) : duration,
      (time) => {
        const p = overloaded ? swingingProgress(time) : time;
        const s = poseRef.current;
        s.l1x = lerp(from.l1x, T6_NAV_ROOT.l1x, p);
        s.dim = lerp(from.dim, T6_NAV_ROOT.dim, p);
        s.l2x = lerp(from.l2x, T6_NAV_ROOT.l2x, p);
        s.l2op = lerp(from.l2op, T6_NAV_ROOT.l2op, p);
        applyPose();
      },
      undefined,
      overloaded ? linear : easeOut
    );
  };

  const changeMode = (m: NavMode) => {
    setMode(m);
    stop();
    Object.assign(poseRef.current, level === 2 ? T6_NAV_PUSHED : T6_NAV_ROOT);
    applyPose();
  };

  const forwardLike = lastDir === 'push';
  const backLike = lastDir === 'pop';

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo" caption="Стек навигации: вперёд и назад зеркальны" tall label="Навигация между двумя уровнями с зеркальными направлениями" hint="Уровень вложенности кодируется направлением движения">
        <div className="navigation-example">
          <div className="mini-screen">
            <div ref={l1Ref} inert={level !== 1} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
              <div className="mini-screen-header">
                <span>Каталог</span>
              </div>
              <div className="mini-screen-body" style={{ gap: 12 }}>
                {T6_NAV_ITEMS.map((label) => (
                  <button key={label} type="button" className="mini-item" onClick={e => { focus.enter(e.currentTarget); setSection(label); push(); }}>
                    {label}
                  </button>
                ))}
              </div>
              <div ref={dimRef} style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0, pointerEvents: 'none' }} />
            </div>
            <div ref={l2Ref} inert={level !== 2} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
              <div className="mini-screen-header">
                <span>{section}</span>
              </div>
              <div className="mini-screen-body" style={{ gap: 12 }}>
                <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>
                  {instant ? 'Вы на уровень ниже. Нажмите «Назад», чтобы вернуться в каталог.' : 'Раздел открылся справа, а каталог сдвинулся влево и потемнел.'}
                </div>
                <button
                  type="button"
                  className="mini-item"
                  style={{ width: 'auto', alignSelf: 'flex-start', padding: '7px 14px' }}
                  ref={focus.back}
                  onClick={() => { focus.leave(); pop(); }}
                >
                  Назад
                </button>
              </div>
            </div>
          </div>
          <div className="navigation-legend">
            <span
              className="stage-readout"
              style={{ color: forwardLike ? 'var(--stage-accent)' : 'var(--stage-muted)' }}
            >
              → вперёд
            </span>
            <span
              className="stage-readout"
              style={{ color: backLike ? 'var(--stage-accent)' : 'var(--stage-muted)' }}
            >
              ← назад
            </span>
            <span className="stage-readout navigation-status">
              <span aria-hidden="true">Назад: экран уходит вправо</span>
              <span aria-hidden="true">Назад: повторные сдвиги</span>
              <span>{instant ? 'Без анимации · 0 мс' : mode === 'overload' ? 'Назад: повторные сдвиги' : 'Назад: экран уходит вправо'}</span>
            </span>
            <span className="stage-readout navigation-status">
              {T6_NAV_ITEMS.map(label => <span key={label} aria-hidden="true">Каталог → {label}</span>)}
              <span>{level === 2 ? `Каталог → ${section}` : 'Каталог'}</span>
            </span>
          </div>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Согласованность направлений"
          options={[
            { value: 'coordinated', label: 'Хороший' },
            { value: 'overload', label: 'Перебор' },
            { value: 'none', label: 'Без анимации' },
          ]}
          value={mode}
          onChange={changeMode}
        />
        <Param label="Длительность" value={duration} min={150} max={1800} step={10} unit=" мс" onChange={setDuration} disabled={instant} />
      </div>
    </DemoCard>
  );
}

/* ============================================================
   6.5 Reduced motion: альтернативы, а не отсутствие движения
   ============================================================ */

type T6RMMode = 'full' | 'soft' | 'none' | 'overload';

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
  // Only an explicit comparison and navigation action play the excess motion.
  const [fullDuration, setFullDuration] = useState(280);
  const duration = mode === 'none' ? 0 : mode === 'full' ? fullDuration : mode === 'overload' ? 720 : 120;
  const [screen, setScreen] = useState<'list' | 'detail'>('list');
  const focus = useScreenFocus(screen === 'detail');
  const [selected, setSelected] = useState(0);

  const { run, stop } = useRafTransition();
  const listRef = useRef<HTMLDivElement | null>(null);
  const detRef = useRef<HTMLDivElement | null>(null);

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

  // A system change should stop a running transition too. The student can
  // still explicitly select a different comparison mode after this.
  useLayoutEffect(() => {
    if (!prefersReduced) return;
    stop();
    setMode('none');
    Object.assign(poseRef.current, T6_RM_IDLE);
    applyPose();
    setScreen('list');
  }, [prefersReduced, stop, applyPose]);

  const openDetail = () => {
    if (screen === 'detail') return;
    setScreen('detail');
    if (mode === 'none') {
      // Мгновенная смена без дополнительной анимации
      Object.assign(poseRef.current, T6_RM_FULL);
      applyPose();

      return;
    }
    if (mode === 'soft') {
      // Только fade 120 мс, без перемещений
      poseRef.current.detX = 0;
      applyPose();
      const from = { ...poseRef.current };
      run(
        duration,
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
    // Полный переход идёт один раз, перегруженный несколько раз меняет направление.
    const from = { ...poseRef.current };
    run(
      duration,
      (time) => {
        const p = mode === 'overload' ? swingingProgress(time, OVERSHOOT_SWINGS) : time;
        const s = poseRef.current;
        s.listX = lerp(from.listX, T6_RM_FULL.listX, p);
        s.listOp = clamp01(lerp(from.listOp, T6_RM_FULL.listOp, p));
        s.detX = lerp(from.detX, T6_RM_FULL.detX, p);
        s.detOp = clamp01(lerp(from.detOp, T6_RM_FULL.detOp, p));
        applyPose();
      },
      undefined,
      mode === 'overload' ? linear : easeOut
    );
  };

  const goBack = () => {
    if (screen === 'list') return;
    setScreen('list');
    if (mode === 'none') {
      Object.assign(poseRef.current, T6_RM_IDLE);
      applyPose();

      return;
    }
    if (mode === 'soft') {
      const from = { ...poseRef.current };
      run(
        duration,
        (p) => {
          const s = poseRef.current;
          s.listOp = clamp01(lerp(from.listOp, T6_RM_IDLE.listOp, p));
          s.detOp = clamp01(lerp(from.detOp, T6_RM_IDLE.detOp, p));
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
      duration,
      (time) => {
        const p = mode === 'overload' ? swingingProgress(time, OVERSHOOT_SWINGS) : time;
        const s = poseRef.current;
        s.listX = lerp(from.listX, T6_RM_IDLE.listX, p);
        s.listOp = clamp01(lerp(from.listOp, T6_RM_IDLE.listOp, p));
        s.detX = lerp(from.detX, T6_RM_IDLE.detX, p);
        s.detOp = clamp01(lerp(from.detOp, T6_RM_IDLE.detOp, p));
        applyPose();
      },
      undefined,
      mode === 'overload' ? linear : easeOut
    );
  };

  // Смена режима приводит сцену к исходному списку мгновенно
  const changeMode = (m: T6RMMode) => {
    setMode(m);
    stop();
    Object.assign(poseRef.current, T6_RM_IDLE);
    applyPose();
    setScreen('list');

  };

  const item = T6_RM_ITEMS[selected];
  const modeHint = mode === 'overload' ? 'Сдвиги с перелётом · 720 мс' : `Длительность ${duration} мс`;

  return (
    <DemoCard>
      <DemoStage className="stable-lesson-demo" caption="Переход с перемещением и без него" tall label="Полный, сокращённый, мгновенный и неудачный переходы" hint="Сравните сокращённое проявление за 120 мс и «Перебор»: там экран несколько раз разворачивается, прежде чем остановиться." status={modeHint}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="mini-screen" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="mini-screen-header">
              <span>Настройки</span>
            </div>
            <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
              <div ref={listRef} inert={screen !== 'list'} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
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
                    onClick={e => { focus.enter(e.currentTarget); openDetail(); }}
                    style={{ background: 'var(--stage-text)', borderColor: 'transparent', color: 'var(--stage-bg)', fontWeight: 700, textAlign: 'center' }}
                  >
                    Открыть детали
                  </button>
                </div>
              </div>
              <div ref={detRef} inert={screen !== 'detail'} style={{ position: 'absolute', inset: 0, background: '#1a1a22' }}>
                <div className="mini-screen-body" style={{ gap: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--stage-text)' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[0]}</div>
                  <div style={{ fontSize: '0.72rem', lineHeight: 1.55, color: 'var(--stage-muted)' }}>{item.lines[1]}</div>
                  <button
                    type="button"
                    className="mini-item"
                    style={{ width: 'auto', alignSelf: 'flex-start', padding: '7px 14px' }}
                    ref={focus.back}
                    onClick={() => { focus.leave(); goBack(); }}
                  >
                    Назад
                  </button>
                </div>
              </div>
            </div>
          </div>
          <span className="stage-readout" style={{ maxWidth: 300, textAlign: 'center' }}>
            Следите за заголовком и выделением: они показывают, какой пункт вы выбрали.
          </span>
        </div>
      </DemoStage>
      <div className="demo-controls" role="group" aria-label="Параметры демо">
        <Segmented
          ariaLabel="Режим движения"
          options={[
            { value: 'full', label: 'Хороший' },
            { value: 'overload', label: 'Перебор' },
            { value: 'none', label: 'Без анимации' },
            { value: 'soft', label: 'Сокращённое' },
          ]}
          value={mode}
          onChange={changeMode}
        />
        {mode === 'full' && <Param label="Длительность" value={fullDuration} min={160} max={1200} step={10} unit=" мс" onChange={setFullDuration} />}
        <span className="demo-note">
          Если в системе включено уменьшение движения, пример откроется в режиме «Без анимации». В Figma сравните две версии перехода: Dissolve за 120 мс и Instant.
        </span>
      </div>
    </DemoCard>
  );
}
