/* ============================================================
   PAIT Lab — Зимние игры. «Бросок пингвина».
   Дань уважения Yeti Sports Pingu Throw: йети замахивается
   дубинкой, пингвин летит и катится по снегу — дальность в метрах.
   Один клик запускает замах, второй — удар: тайминг решает всё.
   ============================================================ */

import { useEffect, useRef, useState } from 'react';
import {
  WINTER,
  type Flake,
  drawFlag,
  drawPenguin,
  drawSnow,
  drawYeti,
  hudText,
  makeSnow,
} from './art';
import { bindAction, loadBest, saveBest, useGameLoop } from './engine';

const PX_PER_M = 12;
const GROUND_PAD = 74;
const START_X = 96;
const SWING_TIME = 0.72; // длительность замаха, с
const CONTACT = 0.62; // идеальный момент удара (доля замаха)
const G = 1300;

interface State {
  phase: 'ready' | 'swing' | 'fly' | 'done';
  swingT: number;
  clicked: boolean;
  penguin: { x: number; y: number; vx: number; vy: number };
  trail: Array<{ x: number; y: number; life: number }>;
  puffs: Array<{ x: number; y: number; life: number; r: number }>;
  camX: number;
  distance: number;
  arm: number;
}

export function PenguinThrow() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const areaRef = useRef<HTMLDivElement | null>(null);
  const flakes = useRef<Flake[]>([]);
  const st = useRef<State>({
    phase: 'ready',
    swingT: 0,
    clicked: false,
    penguin: { x: START_X, y: 0, vx: 0, vy: 0 },
    trail: [],
    puffs: [],
    camX: 0,
    distance: 0,
    arm: -1.15,
  });
  const [best, setBest] = useState(() => loadBest('penguin'));
  const bestRef = useRef(best);
  bestRef.current = best;

  const act = useRef<() => void>(() => undefined);
  act.current = () => {
    const s = st.current;
    if (s.phase === 'ready' || s.phase === 'done') {
      s.phase = 'swing';
      s.swingT = 0;
      s.clicked = false;
      s.distance = 0;
      s.trail = [];
      s.puffs = [];
      s.camX = 0;
      s.penguin = { x: START_X, y: 0, vx: 0, vy: 0 };
    } else if (s.phase === 'swing') {
      s.clicked = true; // второй клик — удар в текущей точке замаха
    }
  };

  useEffect(() => bindAction(areaRef, () => act.current()), []);

  useGameLoop(canvasRef, ({ ctx, w, h }, dt) => {
    const s = st.current;
    if (flakes.current.length === 0) flakes.current = makeSnow(70, w, h);
    const groundY = h - GROUND_PAD;
    s.penguin.y = s.penguin.y || groundY - 16;

    /* ---------- Логика ---------- */
    if (s.phase === 'swing') {
      s.swingT += dt / SWING_TIME;
      const t = s.swingT;
      // замах: назад (0..0.42), потом резкий разворот вперёд (0.42..0.8)
      if (t < 0.42) {
        s.arm = -0.5 - (t / 0.42) * 1.15;
      } else {
        const k = Math.min(1, (t - 0.42) / 0.38);
        s.arm = -1.65 + k * k * 2.9;
      }
      const fired = s.clicked || t >= 1;
      if (fired) {
        const err = Math.max(-1, Math.min(1, (t - CONTACT) / 0.3));
        const quality = 1 - Math.min(1, Math.abs(t - CONTACT) / 0.32);
        const angleDeg = 42 + err * 30;
        const speed = 560 + 470 * quality;
        const rad = (angleDeg * Math.PI) / 180;
        s.penguin.x = START_X + 34;
        s.penguin.y = groundY - 30;
        s.penguin.vx = Math.cos(rad) * speed;
        s.penguin.vy = -Math.sin(rad) * speed;
        s.phase = 'fly';
      }
    }

    if (s.phase === 'fly') {
      const p = s.penguin;
      p.vy += G * dt;
      p.vx *= 1 - 0.06 * dt; // лёгкое сопротивление воздуха
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      s.trail.push({ x: p.x, y: p.y, life: 0.8 });
      if (s.trail.length > 90) s.trail.shift();
      // камера следует за пингвином
      s.camX = Math.max(0, p.x - w * 0.42);
      // контакт со снегом
      if (p.y >= groundY - 16) {
        p.y = groundY - 16;
        if (Math.abs(p.vy) > 140) {
          p.vy = -p.vy * 0.55;
          p.vx *= 0.78;
          s.puffs.push({ x: p.x, y: groundY, life: 0.5, r: 10 });
        } else {
          p.vy = 0;
          p.vx *= 1 - 2.6 * dt; // качение с трением
          if (Math.abs(p.vx) < 24) {
            p.vx = 0;
            s.phase = 'done';
            s.distance = (p.x - START_X) / PX_PER_M;
            if (s.distance > bestRef.current) {
              setBest(Math.round(s.distance * 10) / 10);
              saveBest('penguin', s.distance);
              bestRef.current = s.distance;
            }
          }
        }
      }
    }

    for (const tr of s.trail) tr.life -= dt;
    for (const pf of s.puffs) pf.life -= dt;

    /* ---------- Отрисовка ---------- */
    // небо
    ctx.fillStyle = WINTER.sky;
    ctx.fillRect(0, 0, w, h);
    // далёкие холмы с параллаксом
    ctx.fillStyle = WINTER.ice;
    const hillShift = -(s.camX * 0.25) % 420;
    for (let i = -1; i < 4; i++) {
      const hx = hillShift + i * 420;
      ctx.beginPath();
      ctx.ellipse(hx + 120, groundY, 210, 64, 0, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(hx + 330, groundY, 160, 40, 0, Math.PI, 0);
      ctx.fill();
    }
    // снег
    ctx.fillStyle = WINTER.snow;
    ctx.fillRect(0, groundY, w, h - groundY);
    ctx.strokeStyle = WINTER.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();

    // мир со сдвигом камеры
    ctx.save();
    ctx.translate(-s.camX, 0);

    // флажки дистанции каждые 25 м
    const maxFlagM = Math.ceil(((s.camX + w) / PX_PER_M) / 25) * 25;
    for (let m = 25; m <= maxFlagM; m += 25) {
      drawFlag(ctx, START_X + m * PX_PER_M, groundY, `${m}`);
    }
    // стартовая линия
    ctx.strokeStyle = WINTER.red;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(START_X, groundY);
    ctx.lineTo(START_X, groundY - 120);
    ctx.stroke();
    ctx.setLineDash([]);

    // йети и пингвин
    drawYeti(ctx, START_X - 26, groundY, 1.05, s.arm);
    if (s.phase === 'ready' || s.phase === 'swing') {
      drawPenguin(ctx, START_X + 16, groundY - 16, 15);
    } else {
      const p = s.penguin;
      const velAngle = Math.atan2(p.vy, p.vx);
      // в полёте пингвин слегка ныряет клювом по направлению
      const tilt = Math.max(-0.5, Math.min(0.9, velAngle * 0.55));
      drawPenguin(ctx, p.x, p.y, 15, tilt);
    }

    // след полёта
    for (const tr of s.trail) {
      if (tr.life <= 0) continue;
      ctx.globalAlpha = tr.life * 0.55;
      ctx.fillStyle = WINTER.ink;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // снежные пыхи от ударов
    for (const pf of s.puffs) {
      if (pf.life <= 0) continue;
      ctx.globalAlpha = pf.life * 1.6;
      ctx.fillStyle = WINTER.white;
      ctx.strokeStyle = WINTER.iceShadow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pf.x, pf.y - 6, pf.r + (0.5 - pf.life) * 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // падающий снег (в экранных координатах)
    drawSnow(ctx, flakes.current, dt, w, h);

    /* ---------- HUD ---------- */
    hudText(ctx, `РЕКОРД ${bestRef.current.toFixed(1)} м`, 16, 26, { size: 12, color: WINTER.inkSoft });
    if (s.phase === 'fly' || s.phase === 'done') {
      const live = Math.max(0, (s.penguin.x - START_X) / PX_PER_M);
      hudText(ctx, `${live.toFixed(1)} м`, w / 2, 34, {
        size: 26,
        align: 'center',
        weight: '700',
      });
    }
    if (s.phase === 'ready') {
      hudText(ctx, 'Клик или пробел — замах', w / 2, h - 24, {
        size: 13,
        align: 'center',
        color: WINTER.inkSoft,
      });
    }
    if (s.phase === 'swing') {
      hudText(ctx, 'Клик — удар!', w / 2, h - 24, {
        size: 13,
        align: 'center',
        color: WINTER.red,
        weight: '700',
      });
    }
    if (s.phase === 'done') {
      const d = s.distance;
      const isBest = d >= bestRef.current - 0.05;
      hudText(ctx, isBest ? 'НОВЫЙ РЕКОРД!' : 'Результат', w / 2, h - 52, {
        size: 14,
        align: 'center',
        color: isBest ? WINTER.red : WINTER.inkSoft,
        weight: '700',
      });
      hudText(ctx, 'Клик или пробел — снова', w / 2, h - 24, {
        size: 13,
        align: 'center',
        color: WINTER.inkSoft,
      });
    }
  });

  return (
    <div className="game-stage" ref={areaRef} tabIndex={0} role="button" aria-label="Бросок пингвина: пробел или Enter — действие">
      <canvas ref={canvasRef} />
    </div>
  );
}
