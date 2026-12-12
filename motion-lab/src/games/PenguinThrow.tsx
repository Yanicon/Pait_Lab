import { useRef, useState } from 'react';
import { drawFlag, drawPenguin, drawYeti, hudText, WINTER } from './art';
import { useGameLoop } from './engine';
import { Choice, drawMeter, useWinterScenery, WinterStage } from './WinterStage';
import { clamp, type GameProps, type Medal } from './winterProgress';

const ROUTES = [
  { target: 54, wind: 0, tolerance: 10, speed: 0.53 },
  { target: 78, wind: 9, tolerance: 8, speed: 0.62 },
  { target: 87, wind: -10, tolerance: 6, speed: 0.72 },
];
const MODES = ['Низкая дуга', 'Средняя дуга', 'Высокая дуга'];
type Phase = 'ready' | 'aim' | 'fly' | 'done';
type Flight = { elapsed: number; power: number; distance: number; shown: number; from: number; fromT: number; usedBrake: boolean };
const blank = (): Flight => ({ elapsed: 0, power: 0, distance: 0, shown: 0, from: 0, fromT: 0, usedBrake: false });

export function PenguinThrow({ level, onFinish }: GameProps) {
  const config = ROUTES[level];
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useWinterScenery();
  const state = useRef<{ phase: Phase; flight: Flight }>({ phase: 'ready', flight: blank() });
  const [phase, setPhase] = useState<Phase>('ready');
  const [gear, setGear] = useState(0);
  const [braked, setBraked] = useState(false);
  const [status, setStatus] = useState('Выберите дугу и нажмите «Зарядить». Мощность ходит туда-обратно; остановите её в отмеченной зоне.');
  const set = (p: Phase) => { state.current.phase = p; setPhase(p); };
  const predicted = (power: number) => 14 + power * 67 + gear * 12 + config.wind;
  const ideal = clamp((config.target - 14 - gear * 12 - config.wind) / 67);
  const action = () => {
    const s = state.current;
    const f = s.flight;
    if (s.phase === 'ready' || s.phase === 'done') {
      s.flight = blank();
      setBraked(false);
      set('aim');
      setStatus('Нажмите в отмеченной зоне мощности. Если прогноз перелетает флажок, затормозите один раз в воздухе.');
    } else if (s.phase === 'aim') {
      f.distance = predicted(f.power);
      f.elapsed = 0;
      set('fly');
      setStatus('Прогноз ' + Math.round(f.distance) + ' м. Торможение один раз уменьшит оставшуюся дистанцию.');
    } else if (s.phase === 'fly' && !f.usedBrake) {
      f.usedBrake = true;
      f.from = f.shown;
      f.fromT = f.elapsed;
      f.distance = Math.max(f.shown + 1, f.distance - (5 + gear * 4) * Math.max(0.35, 1 - f.elapsed));
      setBraked(true);
      setStatus('Торможение использовано. Новый прогноз — ' + Math.round(f.distance) + ' м.');
    }
  };

  useGameLoop(canvas, (frame, dt) => {
    const { ctx, w, h } = frame;
    const s = state.current, f = s.flight;
    if (s.phase === 'aim') {
      f.elapsed += dt * config.speed;
      f.power = 1 - Math.abs(f.elapsed % 2 - 1);
    }
    const duration = 1.65 + gear * 0.39;
    if (s.phase === 'fly') {
      f.elapsed += dt;
      const t = clamp((f.elapsed - f.fromT) / (duration - f.fromT));
      f.shown = f.from + (f.distance - f.from) * (1 - (1 - t) ** 1.22);
      if (f.elapsed >= duration) {
        const distance = Math.round(f.distance);
        const error = Math.abs(distance - config.target);
        const medal: Medal = error <= 2 ? 3 : error <= Math.ceil(config.tolerance / 2) ? 2 : error <= config.tolerance ? 1 : 0;
        const detail = 'Финиш ' + distance + ' м · ошибка ' + error + ' м.';
        set('done'); setStatus(detail + (medal ? ' Доставка выполнена.' : ' Попробуйте другую дугу или точнее поймайте шкалу.'));
        onFinish({ score: Math.max(0, 100 - error), medal, detail });
      }
    }

    scene(frame, dt);
    const ground = h * 0.75;
    const ruler = (metres: number) => w * (0.10 + clamp(metres / 115) * 0.80);
    ctx.fillStyle = WINTER.snow; ctx.fillRect(0, ground, w, h - ground);
    ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(w, ground); ctx.stroke();
    ctx.fillStyle = WINTER.red; ctx.globalAlpha = 0.22;
    ctx.fillRect(ruler(config.target - config.tolerance), ground - 8, ruler(config.target + config.tolerance) - ruler(config.target - config.tolerance), 8);
    ctx.globalAlpha = 1;
    drawFlag(ctx, ruler(config.target), ground, String(config.target));
    drawYeti(ctx, w * 0.11, ground - 6, w < 380 ? 0.58 : 0.8, s.phase === 'aim' ? f.power * 1.9 - 1.35 : -0.65);

    const flying = s.phase === 'fly';
    const onCourse = flying || s.phase === 'done';
    const t = flying ? clamp(f.elapsed / duration) : 0;
    const y = ground - 17 - (flying ? Math.sin(t * Math.PI) * h * (0.24 + gear * 0.06) : 0);
    drawPenguin(ctx, onCourse ? ruler(f.shown) : w * 0.19, y, w < 400 ? 14 : 18, flying ? t * 1.25 - 0.55 : 0);
    hudText(ctx, 'ЦЕЛЬ ' + config.target + ' М  ±' + config.tolerance, 16, 25, { size: 12, color: WINTER.ink });
    if (s.phase === 'aim') drawMeter(frame, f.power, ideal, config.tolerance / 67, 'ПРОГНОЗ ' + Math.round(predicted(f.power)) + ' М');
    if (onCourse) hudText(ctx, Math.round(f.shown) + ' м', w / 2, 60, { size: 27, align: 'center', weight: '700' });
  });

  return <WinterStage title="Доставка подарков: пробел или Enter — действие" status={status} canvasRef={canvas} action={action}
    buttonLabel={phase === 'aim' ? 'Пуск' : phase === 'fly' ? 'Тормоз' : phase === 'done' ? 'Новая попытка' : 'Зарядить'}
    actionEnabled={phase !== 'fly' || !braked}
    controls={<Choice label="Дуга полёта" items={MODES} value={gear} onChange={setGear} disabled={phase === 'aim' || phase === 'fly'} />} />;
}

