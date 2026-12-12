import { useRef, useState } from 'react';
import { drawSealHead, hudText, WINTER } from './art';
import { useGameLoop } from './engine';
import { Choice, drawMeter, useWinterScenery, WinterStage } from './WinterStage';
import { clamp, type GameProps, type Medal } from './winterProgress';

const CONFIG = [
  { path: [0, -1, 1], beat: 1.65, window: 0.23 },
  { path: [1, -1, 0, 1, 0], beat: 1.52, window: 0.19 },
  { path: [-1, 0, 1, -1, 1, 0, -1], beat: 1.38, window: 0.165 },
];
const LANES = ['Лево', 'Центр', 'Право'];
const IDEAL = 0.64;
type Phase = 'ready' | 'aim' | 'climb' | 'done';
type State = { phase: Phase; time: number; step: number; mistakes: number; perfect: number; lane: number; from: number; position: number };
const fresh = (): State => ({ phase: 'ready', time: 0, step: 0, mistakes: 0, perfect: 0, lane: 0, from: 0, position: 0 });

export function SealBounce({ level, onFinish }: GameProps) {
  const config = CONFIG[level];
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useWinterScenery();
  const state = useRef<State>(fresh());
  const [phase, setPhase] = useState<Phase>('ready');
  const [lane, setLane] = useState(0);
  const [status, setStatus] = useState('Выберите дорожку активного карниза и нажмите «Прыгнуть» в отмеченной зоне шкалы. Две страховки на маршрут.');
  const set = (p: Phase) => { state.current.phase = p; state.current.time = 0; setPhase(p); };
  const announce = () => {
    const s = state.current;
    setStatus('Ярус ' + (s.step + 1) + ' из ' + config.path.length + ': ' + LANES[config.path[s.step] + 1].toLowerCase() + '. Страховок: ' + (2 - s.mistakes) + '.');
  };
  const steer = (n: number) => {
    const s = state.current;
    if (s.phase !== 'ready' && s.phase !== 'aim') return;
    s.lane = clamp(n, -1, 1);
    setLane(s.lane);
  };
  const finish = (cleared: boolean) => {
    const s = state.current;
    const medal: Medal = cleared ? s.mistakes === 0 ? 3 : s.mistakes === 1 ? 2 : 1 : 0;
    const detail = 'Ярусы: ' + s.step + '/' + config.path.length + ' · точных прыжков: ' + s.perfect + '.';
    set('done'); setStatus((cleared ? 'Вершина взята! ' : 'Страховки закончились. ') + detail);
    onFinish({ medal, score: s.step * 100 + s.perfect * 10, detail });
  };
  const fail = (why: string) => {
    const s = state.current;
    s.mistakes++;
    if (s.mistakes > 2) { finish(false); return; }
    s.time = 0;
    setStatus(why + ' Повторите ярус ' + (s.step + 1) + '. Страховок: ' + (2 - s.mistakes) + '.');
  };
  const action = () => {
    const s = state.current;
    if (s.phase === 'ready' || s.phase === 'done') {
      state.current = { ...fresh(), lane, position: lane, from: lane };
      set('aim'); announce();
    } else if (s.phase === 'aim') {
      if (s.lane !== config.path[s.step]) {
        fail('Нужная дорожка: ' + LANES[config.path[s.step] + 1].toLowerCase() + '.');
        return;
      }
      const beat = s.time / config.beat;
      if (Math.abs(beat - IDEAL) > config.window) { fail(beat < IDEAL ? 'Слишком рано.' : 'Слишком поздно.'); return; }
      if (Math.abs(beat - IDEAL) < config.window / 2) s.perfect++;
      s.step++; s.from = s.position;
      set('climb'); setStatus('Ярус пройден · ' + s.step + ' из ' + config.path.length + '.');
    }
  };

  useGameLoop(canvas, (frame, dt) => {
    const { ctx, w, h } = frame, s = state.current;
    s.time += dt;
    if (s.phase === 'aim' && s.time > config.beat * 1.1) fail('Шкала закончилась.');
    if (s.phase === 'climb' && s.time >= 0.56) {
      s.position = s.lane;
      if (s.step === config.path.length) finish(true);
      else { set('aim'); announce(); }
    }

    scene(frame, dt);
    const x = (n: number) => w * (0.50 + n * 0.265);
    const laneW = w * 0.215, floor = h * 0.76;
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = WINTER.ink; ctx.globalAlpha = i === s.lane ? 0.7 : 0.23;
      ctx.strokeRect(x(i) - laneW / 2, h * 0.23, laneW, floor - h * 0.23);
      ctx.globalAlpha = 1;
    }
    const step = config.path[Math.min(s.step, config.path.length - 1)];
    const ledgeY = h * 0.32;
    ctx.fillStyle = WINTER.red;
    ctx.fillRect(x(step) - laneW / 2, ledgeY, laneW, 8);
    hudText(ctx, LANES[step + 1].toUpperCase(), x(step), ledgeY - 12, { size: 11, align: 'center', color: WINTER.ink });
    const t = s.phase === 'climb' ? clamp(s.time / 0.56) : 0;
    drawSealHead(ctx, x(s.phase === 'climb' ? s.from + (s.lane - s.from) * t : s.phase === 'aim' ? s.lane : s.position), floor - 18 - Math.sin(Math.PI * t) * h * 0.39, w < 415 ? 18 : 23);
    hudText(ctx, 'ЯРУСЫ ' + s.step + '/' + config.path.length, 16, 25, { size: 12, color: WINTER.ink });
    hudText(ctx, 'СТРАХОВКИ ' + Math.max(0, 2 - s.mistakes), w - 16, 25, { size: 12, color: WINTER.ink, align: 'right' });
    if (s.phase === 'aim') drawMeter(frame, clamp(s.time / config.beat), IDEAL, config.window, 'ПРЫЖОК В ЗОНЕ');
  });

  return <WinterStage title="Ледяная башня: стрелки выбирают дорожку, пробел или Enter — действие" status={status} canvasRef={canvas}
    action={action} actionEnabled={phase !== 'climb'} onDirection={d => steer(state.current.lane + d)}
    buttonLabel={phase === 'aim' ? 'Прыгнуть' : phase === 'climb' ? 'Подъём' : phase === 'done' ? 'Новая попытка' : 'На старт'}
    controls={<Choice label="Дорожка" items={LANES} value={lane + 1} disabled={phase === 'climb' || phase === 'done'} onChange={i => steer(i - 1)} />} />;
}

