/* ============================================================
   PAIT Lab — Зимние игры. Мини-движок: canvas с учётом DPR,
   игровой цикл на requestAnimationFrame и хранение рекордов.
   ============================================================ */

import { useEffect, useRef, type RefObject } from 'react';
import { storage } from '../storage';

export interface Frame {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
}

/**
 * Держит canvas в размере контейнера (с учётом devicePixelRatio)
 * и гоняет игровой цикл. draw вызывается каждый кадр с dt в секундах
 * (клампится, чтобы пауза вкладки не телепортировала объекты).
 */
export function useGameLoop(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  draw: (frame: Frame, dt: number) => void,
): void {
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const parent = canvas.parentElement;
    let w = 0;
    let h = 0;

    const resize = () => {
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = parent.clientWidth;
      h = parent.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    if (parent) ro.observe(parent);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      if (w > 0 && h > 0) {
        ctx.clearRect(0, 0, w, h);
        drawRef.current({ ctx, w, h }, dt);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
    // draw передаётся как колбэк; игра хранит состояние в ref, поэтому
    // достаточно одного подключения на монтирование.
  }, [canvasRef]);
}

/* ---------- Рекорды (localStorage) ---------- */

export function loadBest(key: string): number {
  try {
    const raw = storage.getItem(`pait-winter-${key}`);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) ? n : 0;
  } catch {
    return 0;
  }
}

export function saveBest(key: string, value: number): void {
  try {
    storage.setItem(`pait-winter-${key}`, String(Math.round(value * 10) / 10));
  } catch {
    /* приватный режим — рекорды просто не сохраняются */
  }
}

/** Одноразовый обработчик клика/тапа и клавиш на игровом поле */
export function bindAction(
  area: RefObject<HTMLElement | null>,
  onAction: () => void,
): () => void {
  const el = area.current;
  if (!el) return () => undefined;
  const pointer = (e: Event) => {
    e.preventDefault();
    el.focus({ preventScroll: true });
    onAction();
  };
  const key = (e: KeyboardEvent) => {
    if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      onAction();
    }
  };
  // click fires for a deliberate tap, not for swiping the scrollable game dialog.
  el.addEventListener('click', pointer);
  el.addEventListener('keydown', key);
  return () => {
    el.removeEventListener('click', pointer);
    el.removeEventListener('keydown', key);
  };
}
