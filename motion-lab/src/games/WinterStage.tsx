import "../styles/games.css";
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { useReducedMotion } from 'framer-motion';
import { bindAction } from './engine';
import { WINTER, drawSnow, drawWinterSky, hudText, makeSnow, type Flake } from './art';
import type { Frame } from './engine';

type StageProps = {
  title: string; status: string; buttonLabel: string; canvasRef: RefObject<HTMLCanvasElement | null>;
  action: () => void; controls?: ReactNode; onDirection?: (direction: -1 | 1) => void; actionEnabled?: boolean;
};

export function WinterStage({ title, status, buttonLabel, canvasRef, action, controls, onDirection, actionEnabled = true }: StageProps) {
  const panel = useRef<HTMLDivElement>(null);
  const state = useRef({ action, onDirection, actionEnabled });
  state.current = { action, onDirection, actionEnabled };
  const id = useId();
  useEffect(() => {
    const target = panel.current;
    const unbind = bindAction(panel, () => { if (state.current.actionEnabled) state.current.action(); });
    const onKey = (e: KeyboardEvent) => {
      if (!state.current.onDirection || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
      e.preventDefault();
      if (!e.repeat) state.current.onDirection(e.key === 'ArrowLeft' ? -1 : 1);
    };
    target?.addEventListener('keydown', onKey);
    return () => { unbind(); target?.removeEventListener('keydown', onKey); };
  }, []);
  return (
    <div className="winter-run">
      <div className="game-stage" ref={panel} tabIndex={0} role="button" aria-label={title} aria-describedby={id} aria-disabled={!actionEnabled}>
        <canvas ref={canvasRef} aria-hidden="true" />
      </div>
      <p className="winter-run-status" id={id} role="status">{status}</p>
      <div className="winter-controls">
        {controls}
        <button type="button" className="winter-control is-primary" onClick={action} disabled={!actionEnabled}>{buttonLabel}</button>
      </div>
    </div>
  );
}

export function Choice({ items, value, disabled, onChange, label }: {
  items: string[]; value: number; disabled: boolean; onChange: (i: number) => void; label: string;
}) {
  return (
    <div role="group" aria-label={label} className="winter-control-group">
      {items.map((title, i) => <button key={title} type="button" className="winter-control" aria-pressed={i === value} disabled={disabled}
        onClick={() => onChange(i)}>{title}</button>)}
    </div>
  );
}

export function useWinterScenery() {
  const reduce = useReducedMotion();
  const flakes = useRef<Flake[]>([]);
  const dimensions = useRef<[number, number]>([0, 0]);
  return (frame: Frame, dt: number) => {
    const { ctx, w, h } = frame;
    drawWinterSky(ctx, w, h);
    if (!reduce) {
      if (dimensions.current[0] !== w || dimensions.current[1] !== h) {
        dimensions.current = [w, h];
        flakes.current = makeSnow(w < 500 ? 16 : 28, w, h);
      }
      drawSnow(ctx, flakes.current, dt, w, h);
    }
  };
}

export function drawMeter(frame: Frame, value: number, ideal: number, halfWidth: number, label: string) {
  const { ctx, w, h } = frame;
  const x = Math.max(19, w * 0.13), bw = w - x * 2, y = h - 36;
  ctx.fillStyle = WINTER.white;
  ctx.fillRect(x, y, bw, 10);
  ctx.strokeStyle = WINTER.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, bw, 10);
  const from = Math.max(0, ideal - halfWidth), to = Math.min(1, ideal + halfWidth);
  ctx.fillStyle = WINTER.red;
  ctx.globalAlpha = 0.35;
  ctx.fillRect(x + from * bw, y, (to - from) * bw, 10);
  ctx.globalAlpha = 1;
  ctx.fillStyle = WINTER.ink;
  ctx.fillRect(x + value * bw - 2, y - 5, 4, 20);
  hudText(ctx, label, w / 2, y - 10, { size: 12, align: 'center', color: WINTER.ink });
}

