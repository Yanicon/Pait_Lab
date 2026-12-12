import { useRef, useState } from 'react';
import { drawOrca, drawPenguin, drawTarget, hudText, WINTER } from './art';
import { useGameLoop } from './engine';
import { Choice, drawMeter, useWinterScenery, WinterStage } from './WinterStage';
import { clamp, levelMedal, type GameProps } from './winterProgress';

const CONFIG = [
  { rate: 0.95, window: 0.14, bronze: 150, silver: 265, gold: 410 },
  { rate: 1.24, window: 0.111, bronze: 230, silver: 340, gold: 460 },
  { rate: 1.55, window: 0.092, bronze: 300, silver: 420, gold: 540 },
];
const SHOTS = 5;
type Phase = 'aim' | 'power' | 'flight' | 'between' | 'done';
type State = { phase: Phase; time: number; target: number; aim: number; power: number; throwN: number; score: number; combo: number; hit: number; safe: number };
const fresh = (): State => ({ phase: 'aim', time: 0, target: 0.63, aim: 0.25, power: 0, throwN: 1, score: 0, combo: 0, hit: 0, safe: 0 });

export function OrcaSlap({ level, onFinish }: GameProps) {
  const config = CONFIG[level];
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useWinterScenery();
  const state = useRef<State>(fresh());
  const [phase, setPhase] = useState<Phase>('aim');
  const [risk, setRisk] = useState(0);
  const [status, setStatus] = useState('Совместите метку с буем и зафиксируйте прицел. Затем остановите мощность в выделенной зоне.');
  const set = (p: Phase) => { state.current.phase = p; state.current.time = 0; setPhase(p); };
  const action = () => {
    const s = state.current;
    if (s.phase === 'aim') {
      s.power = 0;
      set('power');
      setStatus('Прицел зафиксирован. Теперь нажмите в зоне мощности; красный режим сложнее, зато даёт больше очков.');
    } else if (s.phase === 'power') {
      const ideal = risk ? 0.73 : 0.59;
      const window = config.window * (risk ? 0.67 : 1);
      const error = Math.hypot((s.aim - s.target) / window, (s.power - ideal) / (risk ? 0.175 : 0.25));
      const points = error <= 0.39 ? 100 : error <= 0.71 ? 65 : error <= 1 ? 35 : 0;
      s.combo = points ? s.combo + 1 : 0;
      s.hit = points ? Math.round(points * (risk ? 1.38 : 1)) + Math.min(24, (s.combo - 1) * 8) : 0;
      s.safe = points;
      set('flight');
      setStatus('Бросок в полёте.');
    } else if (s.phase === 'between') {
      s.throwN++;
      set('aim');
      setStatus('Бросок ' + s.throwN + ' из 5. Выберите режим и совместите метку с буем.');
    } else if (s.phase === 'done') {
      state.current = fresh();
      set('aim');
      setStatus('Новый раунд. Совместите метку с буем.');
    }
  };

  useGameLoop(canvas, (frame, dt) => {
    const { ctx, w, h } = frame, s = state.current;
    s.time += dt;
    if (s.phase === 'aim') {
      s.aim = 0.15 + (1 - Math.cos(s.time * 2.85 * config.rate)) * 0.35;
      s.target = 0.52 + Math.sin(s.time * config.rate * 1.34 + s.throwN * 0.74) * (0.08 + level * 0.058);
    } else if (s.phase === 'power') {
      s.power = 1 - Math.abs((s.time * (risk ? 1.5 : 1.03)) % 2 - 1);
    } else if (s.phase === 'flight' && s.time >= 0.88) {
      s.score += s.hit;
      const info = s.hit ? (s.safe === 100 ? 'В центр!' : 'Попадание.') + ' +' + s.hit + ' очк. Серия: ' + s.combo + '.' : 'Мимо. Уточните прицел и мощность.';
      if (s.throwN === SHOTS) {
        const medal = levelMedal(s.score, config.bronze, config.silver, config.gold);
        const detail = 'За 5 бросков: ' + s.score + ' очк.';
        set('done'); setStatus(info + ' ' + detail);
        onFinish({ medal, score: s.score, detail });
      } else {
        set('between'); setStatus(info + ' Счёт: ' + s.score + '.');
      }
    }

    scene(frame, dt);
    const water = h * 0.78;
    ctx.fillStyle = WINTER.ice; ctx.fillRect(0, water, w, h - water);
    ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, water); ctx.lineTo(w, water); ctx.stroke();
    drawOrca(ctx, w * 0.21, water, w < 380 ? 0.7 : 0.95, 0.53);
    const centerY = h * 0.33, r = clamp(w * (risk ? 0.058 : 0.076), 17, 41);
    ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 1; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(w * 0.12, centerY); ctx.lineTo(w * 0.88, centerY); ctx.stroke(); ctx.setLineDash([]);
    drawTarget(ctx, w * s.target, centerY, r, s.phase === 'between' && s.hit ? Math.max(0, 0.65 - s.time) : 0);
    if (s.phase === 'aim' || s.phase === 'power') {
      ctx.fillStyle = WINTER.red;
      ctx.fillRect(s.aim * w - 2, centerY - r - 12, 4, r * 2 + 24);
      hudText(ctx, s.phase === 'aim' ? 'ПРИЦЕЛ' : 'ЗАФИКСИРОВАНО', s.aim * w, centerY + r + 28, { size: 10, align: 'center', color: WINTER.ink });
    }
    if (s.phase === 'flight') {
      const t = clamp(s.time / 0.88), px = w * (0.21 + (s.aim - 0.21) * t);
      const py = water - 31 + (centerY - water + 31) * t - Math.sin(Math.PI * t) * 38 + (s.hit ? 0 : t * 38);
      drawPenguin(ctx, px, py, w < 410 ? 12 : 16, t - 0.5);
    }
    hudText(ctx, 'БРОСОК ' + s.throwN + '/5', 16, 25, { size: 12, color: WINTER.ink });
    hudText(ctx, 'СЧЁТ ' + s.score, w - 16, 25, { size: 12, color: WINTER.ink, align: 'right' });
    if (s.phase === 'power') drawMeter(frame, s.power, risk ? 0.73 : 0.59, risk ? 0.175 : 0.25, risk ? 'РИСК ×1,38' : 'ТОЧНЫЙ БРОСОК');
  });

  return <WinterStage title="Полярный тир: пробел или Enter — действие" status={status} canvasRef={canvas} action={action} actionEnabled={phase !== 'flight'}
    buttonLabel={phase === 'aim' ? 'Зафиксировать' : phase === 'power' ? 'Бросить' : phase === 'between' ? 'Следующий бросок' : 'Новый раунд'}
    controls={<Choice label="Сложность броска" items={['Точный', 'Риск ×1,38']} value={risk} onChange={setRisk} disabled={phase !== 'aim'} />} />;
}

