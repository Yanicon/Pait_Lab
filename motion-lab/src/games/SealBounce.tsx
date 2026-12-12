/* ============================================================
   PAIT Lab — Зимние игры. «Тюлень-батут».
   Дань уважения Yeti Sports Seal Bounce: пингвин подбрасывает
   тюленя вверх через ледяные ярусы с тюленями — каждый контакт
   подбрасывает дальше. Высота в метрах, рекорды сохраняются.
   ============================================================ */

import { useEffect, useRef, useState } from 'react';
import {
  WINTER,
  type Flake,
  drawPenguin,
  drawSealHead,
  drawSnow,
  hudText,
  makeSnow,
} from './art';
import { bindAction, loadBest, saveBest, useGameLoop } from './engine';

const PX_PER_M = 9;
const G = 1150;
const LEDGE_STEP = 96; // расстояние между ярусами
const BALL_R = 15;

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Ledge {
  x: number; // центр яруса
  y: number;
  side: -1 | 1; // откуда торчит тюлень
  hit: boolean;
}

interface State {
  phase: 'ready' | 'aim' | 'fly' | 'done';
  aimT: number;
  power: number;
  ball: Body;
  ledges: Ledge[];
  camY: number;
  maxY: number;
  startScreenY: number;
  heightResult?: number;
  puffs: Array<{ x: number; y: number; life: number }>;
}

function buildLedges(count: number, firstY: number): Ledge[] {
  const ledges: Ledge[] = [];
  for (let i = 0; i < count; i++) {
    ledges.push({
      x: 0.5 + (i % 2 === 0 ? 0.22 : -0.22),
      y: firstY - i * LEDGE_STEP,
      side: i % 2 === 0 ? 1 : -1,
      hit: false,
    });
  }
  return ledges;
}

export function SealBounce() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const areaRef = useRef<HTMLDivElement | null>(null);
  const flakes = useRef<Flake[]>([]);
  const st = useRef<State>({
    phase: 'ready',
    aimT: 0,
    power: 0,
    ball: { x: 0, y: 0, vx: 0, vy: 0 },
    ledges: [],
    camY: 0,
    maxY: 0,
    startScreenY: 0,
    puffs: [],
  });
  const [best, setBest] = useState(() => loadBest('seal'));
  const bestRef = useRef(best);
  bestRef.current = best;

  const act = useRef<() => void>(() => undefined);
  act.current = () => {
    const s = st.current;
    if (s.phase === 'ready' || s.phase === 'done') {
      s.phase = 'aim';
      s.aimT = 0;
      s.maxY = 99999; // «ещё не поднимался»: любое реальное y ниже
      s.camY = 0;
      s.puffs = [];
      s.heightResult = undefined;
      s.ball = { x: 0.5, y: 0, vx: 0, vy: 0 };
      // startScreenY НЕ сбрасываем: он уже проставлен в кадре ready,
      // и от него строятся ярусы при следующем клике
    } else if (s.phase === 'aim') {
      const power = s.power; // 0..1 captured
      const s0 = s.startScreenY;
      s.ball = {
        x: 0.5 + 0.14 * (Math.random() < 0.5 ? -1 : 1),
        y: s0 - 26,
        vx: (Math.random() - 0.5) * 0.12,
        vy: -(680 + 760 * power),
      };
      s.ledges = buildLedges(26, s0 - LEDGE_STEP * 1.6);
      s.phase = 'fly';
    }
  };

  useEffect(() => bindAction(areaRef, () => act.current()), []);

  useGameLoop(canvasRef, ({ ctx, w, h }, dt) => {
    const s = st.current;
    if (flakes.current.length === 0) flakes.current = makeSnow(60, w, h);

    const waterY = h - 78;
    if (s.phase === 'ready') s.startScreenY = waterY - 40;
    const s0 = s.startScreenY || waterY - 40;
    const ballX = (x: number) => x * w;

    /* ---------- Логика ---------- */
    if (s.phase === 'aim') {
      s.aimT += dt;
      s.power = (Math.sin(s.aimT * Math.PI * 1.5) + 1) / 2;
    }

    if (s.phase === 'fly') {
      const b = s.ball;
      b.vy += G * dt;
      b.x += b.vx * dt; // vx в долях ширины за секунду
      b.y += b.vy * dt;
      s.maxY = Math.min(s.maxY, b.y);
      // пухи
      for (const pf of s.puffs) pf.life -= dt;

      // столкновения с тюленями на ярусах (только при подъёме)
      if (b.vy < 0) {
        for (const l of s.ledges) {
          if (l.hit) continue;
          const lx = ballX(l.x) - l.side * 46;
          const ly = l.y - 10;
          if (Math.hypot(ballX(b.x) - lx, b.y - ly) < BALL_R + 20) {
            l.hit = true;
            b.vy = -Math.abs(b.vy) * 0.94 - 150;
            b.vx = (b.x > l.x ? -1 : 1) * (0.06 + Math.random() * 0.06);
            s.puffs.push({ x: lx, y: ly, life: 0.5 });
            break;
          }
        }
      }
      // камера следует вверх: мяч держим на 42% высоты экрана;
      // camY ≥ 0 — насколько мир смещён вниз (поднялись выше старта)
      const targetCam = Math.max(0, h * 0.42 - b.y);
      s.camY += (targetCam - s.camY) * Math.min(1, dt * 6);

      // возвращение в воду
      if (b.vy > 0 && b.y > s0 - BALL_R) {
        s.phase = 'done';
        const heightM = ((s0 - s.maxY) / PX_PER_M) - 0; // уже в пикселях
        const h1 = Math.round(heightM * 10) / 10;
        if (h1 > bestRef.current) {
          setBest(h1);
          saveBest('seal', h1);
          bestRef.current = h1;
        }
        s.heightResult = h1;
      }
    }

    /* ---------- Отрисовка ---------- */
    ctx.fillStyle = WINTER.sky;
    ctx.fillRect(0, 0, w, h);

    // мировая система: сдвиг по камере (camY ≥ 0 — поднялись выше старта)
    ctx.save();
    ctx.translate(0, s.camY);

    // ярусы с тюленями
    if (s.ledges.length > 0) {
      for (const l of s.ledges) {
        // отсечение: screen_y = l.y + camY, видимы ярусы в диапазоне [0, h]
        if (l.y + s.camY < -60 || l.y + s.camY > h + 60) continue;
        const lx = ballX(l.x);
        // ледяной карниз
        ctx.fillStyle = WINTER.ice;
        ctx.strokeStyle = WINTER.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (l.side === 1) {
          ctx.rect(lx + 26, l.y - 6, w / 2, 12);
        } else {
          ctx.rect(0, l.y - 6, lx - 26, 12);
        }
        ctx.fill();
        ctx.stroke();
        // тюлень, высунувшийся из карниза
        drawSealHead(ctx, lx - l.side * 46, l.y - 10, 20, l.side === 1);
        if (l.hit) {
          ctx.globalAlpha = 0.8;
          ctx.strokeStyle = WINTER.red;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lx - l.side * 46, l.y - 10, 26, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }

    // вода внизу
    ctx.fillStyle = WINTER.iceShadow;
    ctx.fillRect(0, s0 + BALL_R, w, h);
    ctx.strokeStyle = WINTER.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, s0 + BALL_R + 6);
    ctx.lineTo(w, s0 + BALL_R + 6);
    ctx.stroke();

    // пингвин-бросающий на стартовой льдине
    drawPenguin(ctx, w / 2, s0 + BALL_R, 16);

    // мяч-тюлень (в полёте)
    if (s.phase === 'fly') {
      const b = s.ball;
      // силуэт тюленя-шара
      ctx.fillStyle = '#5d6a72';
      ctx.beginPath();
      ctx.arc(ballX(b.x), b.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8fa3ad';
      ctx.beginPath();
      ctx.arc(ballX(b.x), b.y - 4, BALL_R * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = WINTER.ink;
      ctx.beginPath();
      ctx.arc(ballX(b.x) + BALL_R * 0.35, b.y - 3, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // пыхи при отскоках
    for (const pf of s.puffs) {
      if (pf.life <= 0) continue;
      ctx.globalAlpha = pf.life * 1.6;
      ctx.strokeStyle = WINTER.red;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pf.x, pf.y, 26 + (0.5 - pf.life) * 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // падающий снег (экранные координаты)
    drawSnow(ctx, flakes.current, dt, w, h);

    /* ---------- HUD ---------- */
    if (s.phase === 'fly' || s.phase === 'done') {
      const live = Math.max(0, (s0 - Math.min(s.ball.y, s0)) / PX_PER_M);
      hudText(ctx, `${(s.phase === 'done' ? (s.heightResult ?? live) : live).toFixed(1)} м`, w / 2, 36, {
        size: 26,
        align: 'center',
        weight: '700',
      });
    }
    hudText(ctx, `РЕКОРД ${bestRef.current.toFixed(1)} м`, 16, 26, { size: 12, color: WINTER.inkSoft });

    if (s.phase === 'aim') {
      // шкала мощности
      const barW = Math.min(220, w * 0.5);
      const bx = w / 2 - barW / 2;
      ctx.fillStyle = WINTER.white;
      ctx.strokeStyle = WINTER.ink;
      ctx.lineWidth = 2;
      ctx.fillRect(bx, h - 52, barW, 16);
      ctx.strokeRect(bx, h - 52, barW, 16);
      ctx.fillStyle = WINTER.red;
      ctx.fillRect(bx, h - 52, barW * s.power, 16);
      hudText(ctx, 'Клик — бросок с этой силой', w / 2, h - 62, {
        size: 13,
        align: 'center',
        color: WINTER.inkSoft,
      });
    } else if (s.phase === 'ready') {
      hudText(ctx, 'Клик или пробел — зарядить бросок', w / 2, h - 30, {
        size: 13,
        align: 'center',
        color: WINTER.inkSoft,
      });
    } else if (s.phase === 'done') {
      const h1 = s.heightResult ?? 0;
      const isBest = h1 >= bestRef.current - 0.05;
      hudText(ctx, isBest ? 'НОВЫЙ РЕКОРД!' : 'Тюлень вернулся в воду', w / 2, h - 56, {
        size: 14,
        align: 'center',
        color: isBest ? WINTER.red : WINTER.inkSoft,
        weight: '700',
      });
      hudText(ctx, 'Клик или пробел — снова', w / 2, h - 30, {
        size: 13,
        align: 'center',
        color: WINTER.inkSoft,
      });
    }
  });

  return (
    <div className="game-stage" ref={areaRef} tabIndex={0} role="button" aria-label="Тюлень-батут: пробел или Enter — действие">
      <canvas ref={canvasRef} />
    </div>
  );
}
