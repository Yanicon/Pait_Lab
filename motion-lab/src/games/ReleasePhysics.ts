import type { FlightResult, FlightTrack, TrackObject, UpgradeLevels } from './releaseTypes';

type Point = { x: number; y: number };
export type FlightEvent = { kind: TrackObject['kind'] | 'hop' | 'miss'; label: string };
export type FlightState = {
  x: number; y: number; vx: number; vy: number; t: number; cooldown: number; hops: number;
  coins: number; gates: number; collected: Set<number>; objects: TrackObject[]; event: FlightEvent | null; result: FlightResult | null;
};
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const upgrade = (n: number) => clamp(Number.isFinite(n) ? n : 0, 0, 5);
const gravity = 480;
const fixedStep = 1 / 120;

export function swingValue(t: number): number {
  return 1 - Math.abs((Math.max(0, t) * 1.22) % 2 - 1);
}
export function launchQuality(value: number): number {
  return clamp(1 - Math.abs(value - 0.79) / 0.78, 0, 1);
}
export function startFlight(upgrades: UpgradeLevels, quality: number, track: FlightTrack): FlightState {
  const q = clamp(quality, 0, 1);
  return {
    x: 0, y: 18, vx: (455 + 56 * upgrade(upgrades.power) + q * 230) * (1 + 0.09 * upgrade(upgrades.speed)),
    vy: 209 + 21 * upgrade(upgrades.power) + q * 104,
    t: 0, cooldown: 0.33, hops: 3, coins: 0, gates: 0, collected: new Set(), objects: [...track.objects].sort((a, b) => a.x - b.x),
    event: null, result: null,
  };
}
export function tryHop(s: FlightState): boolean {
  if (s.result || s.hops <= 0 || s.cooldown > 0) return false;
  s.hops--;
  s.cooldown = 0.44;
  s.y = Math.max(s.y, 3);
  s.vy = Math.max(s.vy, s.y > 45 ? 125 : 153);
  s.vx += 34;
  s.event = { kind: 'hop', label: 'Подпрыгнули · осталось ' + s.hops };
  return true;
}
function collision(s: FlightState, from: Point, index: number, o: TrackObject) {
  if (s.collected.has(index)) return;
  const radius = o.kind === 'coin' ? 23 : o.kind === 'boost' ? 33 : o.kind === 'enemy' ? 28 : 0;
  if (s.x < o.x - radius || from.x > o.x + radius) return;
  const k = s.x === from.x ? 0 : clamp((o.x - from.x) / (s.x - from.x), 0, 1);
  const approxY = from.y + k * (s.y - from.y);
  if (o.kind !== 'gate' && Math.abs(approxY - o.y) > (o.kind === 'coin' ? 31 : o.kind === 'boost' ? 52 : 33)) return;
  s.collected.add(index);
  switch (o.kind) {
    case 'coin':
      s.coins += 1;
      s.event = { kind: 'coin', label: '+1 монета · собрано ' + s.coins };
      break;
    case 'boost':
      s.vx += 178;
      s.vy = Math.max(s.vy, 112);
      s.event = { kind: 'boost', label: o.label ? o.label + ' · ускорение' : 'Ускоритель · скорость выросла' };
      break;
    case 'enemy':
      s.vx *= 0.57;
      s.vy = Math.min(s.vy, -44);
      s.event = { kind: 'enemy', label: o.label ? o.label + ' · замедление' : 'Препятствие · скорость упала' };
      break;
    case 'gate':
      s.gates += 1;
      s.event = { kind: 'gate', label: (o.label || 'Этап пройден') + ' · точек ' + s.gates };
      break;
  }
}
function tick(s: FlightState, track: FlightTrack, upgrades: UpgradeLevels, dt: number) {
  const from = { x: s.x, y: s.y };
  s.t += dt;
  s.cooldown = Math.max(0, s.cooldown - dt);
  const air = s.y > 0.01 || s.vy > 0;
  const drag = clamp(track.drag, .65, 1.65), wind = clamp(track.wind, -120, 120);
  if (air) {
    s.vx = Math.max(0, s.vx + (wind - s.vx * 0.205 * drag) * dt);
    s.vy -= gravity * dt;
    s.y += s.vy * dt;
    if (s.y < 0) { s.y = 0; s.vy = 0; s.vx *= 0.88; }
  } else {
    s.vx = Math.max(0, s.vx - 472 * drag * (1 - 0.1 * upgrade(upgrades.slide)) * dt);
  }
  s.x += s.vx * dt;
  for (let i = 0; i < s.objects.length; i++) {
    const o = s.objects[i];
    if (o.x > s.x + 33) break;
    if (o.x >= from.x - 33) collision(s, from, i, o);
  }
  const reached = s.x >= track.distance;
  const stopped = s.vx < 15 && s.y === 0;
  if (reached || stopped || s.t > 22) {
    s.result = {
      coins: s.coins,
      distance: Math.floor(Math.min(track.distance, s.x)),
      released: reached && s.gates >= (track.gateCount ?? 0),
      gates: s.gates,
    };
  }
}
export function advanceFlight(s: FlightState, track: FlightTrack, upgrades: UpgradeLevels, dt: number): FlightEvent | null {
  s.event = null;
  let remaining = clamp(dt, 0, .08);
  while (remaining > .00001 && !s.result) {
    const step = Math.min(fixedStep, remaining);
    tick(s, track, upgrades, step);
    remaining -= step;
  }
  return s.event;
}
