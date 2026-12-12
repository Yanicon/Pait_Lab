/* ============================================================
   PAIT Lab — Зимние игры. «Удар касатки».
   Дань уважения Yeti Sports Orca Slap: касатка выбивает пингвина
   из лунки в сторону мишени-медведя. Маятник цели курсирует
   по дуге — клик в нужный момент задаёт угол запуска.
   5 бросков за раунд; кольца: 100 / 50 / 25 очков.
   ============================================================ */

import { useEffect, useRef, useState } from 'react';
import {
  WINTER,
  type Flake,
  drawOrca,
  drawPenguin,
  drawSnow,
  drawTarget,
  hudText,
  makeSnow,
} from './art';
import { bindAction, loadBest, saveBest, useGameLoop } from './engine';

const SLAPS = 5;
const G = 1150;
const V0 = 1020;

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface State {
  phase: 'aim' | 'fly' | 'between' | 'over';
  aimT: number;
  orcaRise: number;
  orcaX: number;
  orcaY: number;
  penguin: Body;
  ghost: Array<{ x: number; y: number }>;
  hitFlash: number;
  hitText: string;
  hitTextT: number;
  slap: number;
  score: number;
  roundScore: number;
}

export function OrcaSlap() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const areaRef = useRef<HTMLDivElement | null>(null);
  const flakes = useRef<Flake[]>([]);
  const st = useRef<State>({
    phase: 'aim',
    aimT: 0,
    orcaRise: 0.55,
    orcaX: 0,
    orcaY: 0,
    penguin: { x: 0, y: 0, vx: 0, vy: 0 },
    ghost: [],
    hitFlash: 0,
    hitText: '',
    hitTextT: 0,
    slap: 1,
    score: 0,
    roundScore: 0,
  });
  const [best, setBest] = useState(() => loadBest('orca'));
  const bestRef = useRef(best);
  bestRef.current = best;

  const act = useRef<() => void>(() => undefined);
  act.current = () => {
    const s = st.current;
    if (s.phase === 'aim') {
      // угол по маятнику: -18° .. +58°
      const theta = ((Math.sin(s.aimT * Math.PI * 1.35) + 1) / 2) * (76 * Math.PI) / 180 - (18 * Math.PI) / 180;
      const p = s.penguin;
      p.x = s.orcaX;
      p.y = s.orcaY - 96;
      p.vx = Math.cos(theta) * V0;
      p.vy = -Math.sin(theta) * V0;
      s.ghost = [];
      s.phase = 'fly';
    } else if (s.phase === 'between') {
      nextSlap();
    } else if (s.phase === 'over') {
      s.phase = 'aim';
      s.aimT = 0;
      s.slap = 1;
      s.score = 0;
      s.roundScore = 0;
      s.ghost = [];
    }
  };

  const nextSlap = () => {
    const s = st.current;
    s.slap += 1;
    s.aimT = 0;
    s.ghost = [];
    s.phase = s.slap > SLAPS ? 'over' : 'aim';
    if (s.phase === 'over') {
      if (s.score > bestRef.current) {
        setBest(s.score);
        saveBest('orca', s.score);
        bestRef.current = s.score;
      }
    }
  };

  useEffect(() => bindAction(areaRef, () => act.current()), []);

  useGameLoop(canvasRef, ({ ctx, w, h }, dt) => {
    const s = st.current;
    if (flakes.current.length === 0) flakes.current = makeSnow(64, w, h);

    /* Геометрия сцены */
    const waterY = h - 84;
    const orcaX = w * 0.32;
    const orcaY = waterY + 6;
    s.orcaX = orcaX;
    s.orcaY = orcaY;
    const targetX = w * 0.78;
    const targetY = h * 0.3;
    const targetR = 46;

    /* ---------- Логика ---------- */
    if (s.phase === 'aim') {
      s.aimT += dt;
      // касатка дышит в лунке
      s.orcaRise = 0.5 + Math.sin(s.aimT * 2.4) * 0.12;
    }

    if (s.phase === 'fly') {
      // три подшага — чтобы пингвин не «проскакивал» сквозь мишень
      const steps = 3;
      for (let i = 0; i < steps; i++) {
        const p = s.penguin;
        const sdt = dt / steps;
        p.vy += G * sdt;
        p.x += p.vx * sdt;
        p.y += p.vy * sdt;
        if (i === 0) {
          s.ghost.push({ x: p.x, y: p.y });
          if (s.ghost.length > 120) s.ghost.shift();
        }
        // попадание в мишень
        const dx = p.x - targetX;
        const dy = p.y - targetY;
        const dist = Math.hypot(dx, dy);
        if (dist < targetR) {
          s.hitFlash = 0.6;
          const ring = dist < targetR * 0.33 ? 100 : dist < targetR * 0.66 ? 50 : 25;
          s.score += ring;
          s.roundScore += ring;
          s.hitText = `+${ring}`;
          s.hitTextT = 1.1;
          s.phase = 'between';
          break;
        }
        if (p.y > waterY - 10 || p.x > w + 60 || p.x < -60) {
          s.hitText = 'мимо';
          s.hitTextT = 1.1;
          s.phase = 'between';
          break;
        }
      }
    }

    if (s.phase === 'between') {
      s.orcaRise = Math.max(0.3, s.orcaRise - dt * 0.8);
    } else {
      // касатка слегка «дышит» всегда
      s.orcaRise += ((s.phase === 'aim' ? 0.5 + Math.sin(s.aimT * 2.4) * 0.12 : s.orcaRise) - s.orcaRise) * 0.1;
    }

    s.hitFlash = Math.max(0, s.hitFlash - dt);
    s.hitTextT = Math.max(0, s.hitTextT - dt);

    /* ---------- Отрисовка ---------- */
    ctx.fillStyle = WINTER.sky;
    ctx.fillRect(0, 0, w, h);
    // льдины на заднем плане
    ctx.fillStyle = WINTER.ice;
    ctx.beginPath();
    ctx.ellipse(w * 0.12, waterY + 8, 130, 26, 0, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.9, waterY + 10, 110, 22, 0, Math.PI, 0);
    ctx.fill();

    // море
    ctx.fillStyle = WINTER.iceShadow;
    ctx.fillRect(0, waterY, w, h - waterY);
    ctx.strokeStyle = WINTER.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, waterY);
    ctx.lineTo(w, waterY);
    ctx.stroke();

    drawTarget(ctx, targetX, targetY, targetR, s.hitFlash);

    // касатка
    drawOrca(ctx, orcaX, orcaY, 1.15, Math.max(0.2, s.orcaRise));
    // лунка
    ctx.fillStyle = WINTER.sky;
    ctx.strokeStyle = WINTER.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(orcaX, waterY + 2, 58, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // призрак траектории
    ctx.fillStyle = WINTER.ink;
    for (let i = 0; i < s.ghost.length; i += 4) {
      const g = s.ghost[i];
      ctx.globalAlpha = 0.12 + (i / s.ghost.length) * 0.2;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // пингвин
    if (s.phase === 'aim' || s.phase === 'over' || s.phase === 'between') {
      if (s.phase === 'aim' || s.phase === 'over') {
        drawPenguin(ctx, orcaX, orcaY - Math.max(0.2, s.orcaRise) * 86 - 12, 13);
      }
    } else {
      const p = s.penguin;
      drawPenguin(ctx, p.x, p.y, 13, Math.max(-0.6, Math.min(0.9, Math.atan2(p.vy, p.vx) * 0.5)));
    }

    // маятник прицела
    if (s.phase === 'aim') {
      const theta = ((Math.sin(s.aimT * Math.PI * 1.35) + 1) / 2) * (76 * Math.PI) / 180 - (18 * Math.PI) / 180;
      const px = orcaX;
      const py = orcaY - Math.max(0.2, s.orcaRise) * 86 - 12;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-theta);
      ctx.strokeStyle = WINTER.red;
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(150, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = WINTER.red;
      ctx.beginPath();
      ctx.arc(150, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // падающий снег
    drawSnow(ctx, flakes.current, dt, w, h);

    /* ---------- HUD ---------- */
    hudText(ctx, `БРОСОК ${Math.min(s.slap, SLAPS)}/${SLAPS}`, 16, 26, { size: 12, color: WINTER.inkSoft });
    hudText(ctx, `СЧЁТ ${s.score}`, w - 16, 26, { size: 12, color: WINTER.inkSoft, align: 'right' });
    hudText(ctx, `РЕКОРД ${bestRef.current}`, 16, 46, { size: 11, color: WINTER.grey });

    if (s.hitTextT > 0 && s.hitText) {
      ctx.globalAlpha = Math.min(1, s.hitTextT * 2);
      hudText(ctx, s.hitText, targetX, targetY - targetR - 18, {
        size: 22,
        align: 'center',
        color: s.hitText === 'мимо' ? WINTER.grey : WINTER.red,
        weight: '700',
      });
      ctx.globalAlpha = 1;
    }

    if (s.phase === 'aim') {
      hudText(ctx, 'Ловите красный луч на мишени — клик', w / 2, h - 24, {
        size: 13,
        align: 'center',
        color: WINTER.inkSoft,
      });
    }
    if (s.phase === 'over') {
      const isBest = s.score >= bestRef.current && s.score > 0;
      hudText(ctx, isBest ? 'НОВЫЙ РЕКОРД!' : `Раунд: ${s.score} очков`, w / 2, h - 52, {
        size: 15,
        align: 'center',
        color: isBest ? WINTER.red : WINTER.ink,
        weight: '700',
      });
      hudText(ctx, 'Клик или пробел — новый раунд', w / 2, h - 24, {
        size: 13,
        align: 'center',
        color: WINTER.inkSoft,
      });
    }
  });

  return (
    <div className="game-stage" ref={areaRef} tabIndex={0} role="button" aria-label="Удар касатки: пробел или Enter — действие">
      <canvas ref={canvasRef} />
    </div>
  );
}
