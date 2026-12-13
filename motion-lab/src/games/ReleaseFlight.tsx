import { useRef, useState } from 'react';
import { drawFlag, hudText, WINTER } from './art';
import { useGameLoop, type Frame } from './engine';
import { drawMeter, useWinterScenery, WinterStage } from './WinterStage';
import { advanceFlight, launchQuality, startFlight, swingValue, tryHop, type FlightState } from './ReleasePhysics';
import type { FlightResult, FlightTrack, TrackObject, UpgradeLevels } from './releaseTypes';

type Props = { track: FlightTrack; upgrades: UpgradeLevels; onFinish: (result: FlightResult) => void };
type Phase = 'ready' | 'swing' | 'flight' | 'done';
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const READY = 'Начните замах. Поймайте оранжевую отметку на шкале, чтобы ударить сильнее.';

function mockup(ctx: CanvasRenderingContext2D, x: number, y: number, tilt: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
  ctx.strokeStyle = WINTER.ink; ctx.fillStyle = WINTER.snow; ctx.lineWidth = 2;
  ctx.fillRect(-18, -13, 36, 26); ctx.strokeRect(-18, -13, 36, 26);
  ctx.fillStyle = WINTER.red; ctx.fillRect(-18, -13, 36, 6);
  ctx.fillStyle = WINTER.ink; ctx.fillRect(-13, -2, 10, 9); ctx.fillRect(1, -2, 12, 2); ctx.fillRect(1, 3, 10, 2);
  ctx.restore();
}

function launcher(ctx: CanvasRenderingContext2D, x: number, floor: number, batAngle: number) {
  ctx.save(); ctx.translate(x, floor);
  ctx.strokeStyle = WINTER.ink; ctx.fillStyle = WINTER.ink; ctx.lineWidth = 2;
  ctx.fillRect(-10, -31, 20, 19);
  ctx.fillRect(-8, -14, 5, 14); ctx.fillRect(4, -14, 5, 14);
  ctx.fillStyle = WINTER.snow; ctx.beginPath(); ctx.arc(0, -40, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = WINTER.red;
  ctx.beginPath(); ctx.moveTo(-10, -44); ctx.lineTo(-1, -60); ctx.lineTo(9, -44); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = WINTER.snow; ctx.fillRect(-10, -45, 20, 4);
  ctx.fillStyle = WINTER.ink; ctx.fillRect(3, -41, 2, 2);
  ctx.translate(8, -28); ctx.rotate(batAngle); ctx.fillRect(-3, -24, 6, 25); ctx.fillRect(-5, -31, 10, 15);
  ctx.restore();
}

function ornament(ctx: CanvasRenderingContext2D, o: TrackObject, x: number, y: number, floor: number) {
  ctx.save();
  ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 2; ctx.fillStyle = WINTER.red;
  if (o.kind === 'coin') {
    ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = WINTER.white; ctx.fillRect(x - 1, y - 5, 2, 10);
  } else if (o.kind === 'boost') {
    ctx.fillRect(x - 15, y - 12, 30, 24); ctx.strokeRect(x - 15, y - 12, 30, 24);
    ctx.strokeStyle = WINTER.white;
    for (const shift of [-5, 3]) {
      ctx.beginPath(); ctx.moveTo(x + shift - 3, y - 5); ctx.lineTo(x + shift + 2, y); ctx.lineTo(x + shift - 3, y + 5); ctx.stroke();
    }
  } else if (o.kind === 'enemy') {
    ctx.fillStyle = WINTER.snow;
    ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(x - 15, y + 13); ctx.lineTo(x + 15, y + 13); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = WINTER.red; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 3); ctx.stroke();
    ctx.fillStyle = WINTER.red; ctx.fillRect(x - 1, y + 6, 2, 2);
  } else {
    ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.moveTo(x, floor); ctx.lineTo(x, floor - 97); ctx.stroke();
    ctx.setLineDash([]); drawFlag(ctx, x, floor - 63, 'КТ');
  }
  ctx.restore();
}

function decor(ctx: CanvasRenderingContext2D, w: number, floor: number, camera: number, track: FlightTrack) {
  ctx.save(); ctx.fillStyle = WINTER.ice; ctx.strokeStyle = WINTER.iceShadow; ctx.lineWidth = 1.5;
  let start = -((camera * .38) % 145);
  for (let i = 0; start + i * 145 < w + 160; i++) {
    const x = start + i * 145;
    if (track.scenery === 'village') {
      ctx.beginPath(); ctx.moveTo(x, floor - 40); ctx.lineTo(x + 25, floor - 91); ctx.lineTo(x + 50, floor - 40); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(x + 6, floor - 40, 35, 40);
    } else if (track.scenery === 'rail') {
      for (let j = 0; j < 5; j++) ctx.fillRect(x + 22 * j, floor - 28, 12, 4);
      ctx.fillRect(x + 90, floor - 85, 4, 58); ctx.fillRect(x + 88, floor - 89, 11, 12);
    } else if (track.scenery === 'factory') {
      ctx.fillRect(x + 20, floor - 83, 12, 78); ctx.fillRect(x + 14, floor - 51, 76, 49);
      for (let j = 0; j < 3; j++) ctx.strokeRect(x + 38 + 14 * j, floor - 40, 8, 8);
    } else {
      ctx.fillRect(x + 15, floor - 111, 35, 111); ctx.fillRect(x + 58, floor - 74, 30, 74);
      for (let j = 1; j < 8; j++) ctx.strokeRect(x + 25, floor - j * 13, 11, 4);
    }
  }
  ctx.restore();
}

function playfield(frame: Frame, track: FlightTrack, phase: Phase, meter: number, s: FlightState | null) {
  const { ctx, w, h } = frame;
  const px = w < 475 ? 57 : Math.min(w * .18, 110);
  const x = s?.x ?? 0;
  const showEnd = phase === 'done';
  const camera = Math.max(0, x + px - Math.min(w * .31, 230));
  const floor = Math.round(h * .78);
  const heightScale = clamp((floor - 65) / 250, .55, 1);
  decor(ctx, w, floor, camera, track);
  ctx.fillStyle = WINTER.snow; ctx.fillRect(0, floor, w, h - floor);
  ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, floor); ctx.lineTo(w, floor); ctx.stroke();
  ctx.strokeStyle = WINTER.iceShadow; ctx.lineWidth = 1;
  for (let tick = Math.max(0, Math.floor((camera - px) / 50) * 50); tick < camera + w + 100; tick += 50) {
    const sx = tick - camera + px;
    ctx.beginPath(); ctx.moveTo(sx, floor); ctx.lineTo(sx, floor + (tick % 100 ? 6 : 12)); ctx.stroke();
    if (tick % 100 === 0) hudText(ctx, String(tick), sx, floor + 24, { align: 'center', size: 10, color: WINTER.inkSoft });
  }
  const courseObjects = s?.objects ?? track.objects;
  courseObjects.forEach((o, i) => {
    const sx = o.x - camera + px;
    if (!s?.collected.has(i) && sx >= -30 && sx <= w + 30) ornament(ctx, o, sx, floor - 13 - o.y * heightScale, floor);
  });
  const finishX = track.distance - camera + px;
  if (finishX > -8 && finishX < w + 24) {
    ctx.strokeStyle = WINTER.red; ctx.lineWidth = 3; ctx.strokeRect(finishX - 10, floor - 67, 20, 67);
    hudText(ctx, 'РЕЛИЗ', finishX - 2, floor - 76, { align: 'center', size: 11, color: WINTER.ink });
  }

  const launcherX = px - camera - 32;
  if (launcherX > -35) launcher(ctx, launcherX, floor, phase === 'swing' ? -.94 + meter * 1.9 : s ? 1.5 : -.58);
  mockup(ctx, x - camera + px, floor - 13 - (s?.y ?? 0) * heightScale,
    s && !showEnd ? clamp(s.vy / 640, -.48, .48) : 0);

  const label = Math.min(track.distance, Math.floor(x)) + ' / ' + track.distance + ' м';
  const barW = w - 32;
  ctx.fillStyle = WINTER.ice; ctx.fillRect(16, 15, barW, 5);
  ctx.fillStyle = WINTER.red; ctx.fillRect(16, 15, barW * clamp(x / track.distance, 0, 1), 5);
  hudText(ctx, label, 16, 40, { size: 11, color: WINTER.ink });
  hudText(ctx, 'МОНЕТЫ ' + (s?.coins ?? 0) + ' · ПРЫЖКИ ' + (s?.hops ?? 3), w - 16, 40, { align: 'right', size: w < 370 ? 9 : 11, color: WINTER.ink });
  if (phase === 'swing') drawMeter(frame, meter, .79, .085, 'УДАР · ПОЙМАЙТЕ МЕТКУ');
}

export function ReleaseFlight({ track, upgrades, onFinish }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const winter = useWinterScenery();
  const machine = useRef<{ phase: Phase; t: number; meter: number; flight: FlightState | null }>({ phase: 'ready', t: 0, meter: 0, flight: null });
  const [phase, setPhase] = useState<Phase>('ready');
  const [status, describe] = useState(READY);
  const set = (p: Phase) => { machine.current.phase = p; setPhase(p); };
  const act = () => {
    const s = machine.current;
    if (s.phase === 'ready' || s.phase === 'done') {
      s.t = 0; s.meter = 0; s.flight = null; set('swing');
      describe('Метка в движении. Нажмите «Удар» у оранжевой отметки.');
    } else if (s.phase === 'swing') {
      const quality = launchQuality(s.meter);
      s.flight = startFlight(upgrades, quality, track); set('flight');
      describe('Удар: ' + Math.round(quality * 100) + '%. Собирайте монеты и ускорители; используйте три прыжка.');
    } else if (s.flight && tryHop(s.flight)) {
      describe(s.flight.event?.label ?? 'Прыжок');
    } else if (s.flight?.hops === 0) {
      describe('Все три прыжка использованы. Макет движется по инерции.');
    }
  };
  useGameLoop(canvas, (frame, dt) => {
    const s = machine.current;
    if (s.phase === 'swing') {
      s.t += dt;
      s.meter = swingValue(s.t);
    } else if (s.phase === 'flight' && s.flight) {
      const event = advanceFlight(s.flight, track, upgrades, dt);
      if (event) describe(event.label);
      if (s.flight.result) {
        const r = s.flight.result;
        set('done');
        describe((r.released ? 'Макет в релизе!' : 'Макет не дошёл до релиза.') + ' Дальность: ' + r.distance + ' м, монеты: ' + r.coins + '.');
        onFinish(r);
      }
    }
    winter(frame, dt);
    playfield(frame, track, s.phase, s.meter, s.flight);
  });
  return (
    <WinterStage title="Макет в релиз: пробел, Enter или нажатие по полю" canvasRef={canvas} action={act}
      status={status} buttonLabel={phase === 'swing' ? 'Удар' : phase === 'flight' ? 'Прыжок' : phase === 'done' ? 'Ещё попытка' : 'Замах'} />
  );
}
