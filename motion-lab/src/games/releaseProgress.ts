import { storage } from '../storage';
import { RELEASE_WORLDS } from './releaseWorlds';
import type { FlightResult, UpgradeLevels, WorldId } from './releaseTypes';

type TrackRecord = { best: number; attempts: number; released: boolean };
export type ReleaseProgress = {
  coins: number;
  upgrades: UpgradeLevels;
  runs: Partial<Record<string, TrackRecord>>;
};
export const UPGRADE_CAP = 5;
export const RELEASE_COUNT = RELEASE_WORLDS.reduce((total, world) => total + world.tracks.length, 0);
const storageKey = (profile: string) => 'pait-release-map-v1/' + encodeURIComponent(profile);
const money = (x: unknown, limit = 100000) => typeof x === 'number' && Number.isFinite(x)
  ? Math.min(limit, Math.max(0, Math.floor(x))) : 0;
const empty = (): ReleaseProgress => ({ coins: 0, upgrades: { power: 0, speed: 0, slide: 0 }, runs: {} });
const trackIds = new Set(RELEASE_WORLDS.flatMap(w => w.tracks.map(t => t.id)));
export const upgradeCost = (level: number) => 8 + level * 6;

export function loadRelease(profile: string): ReleaseProgress {
  const clean = empty();
  try {
    const raw = JSON.parse(storage.getItem(storageKey(profile)) ?? 'null');
    if (!raw || typeof raw !== 'object') return clean;
    clean.coins = money(raw.coins);
    for (const id of ['power', 'speed', 'slide'] as const) {
      clean.upgrades[id] = money(raw.upgrades?.[id], UPGRADE_CAP);
    }
    for (const id of trackIds) {
      const row = raw.runs?.[id];
      if (row && typeof row === 'object') clean.runs[id] = {
        best: money(row.best),
        attempts: money(row.attempts),
        released: row.released === true,
      };
    }
  } catch { /* Corrupted or unavailable storage starts a fresh local profile. */ }
  return clean;
}
function persist(profile: string, value: ReleaseProgress) {
  storage.setItem(storageKey(profile), JSON.stringify(value));
  return value;
}
export function trackUnlocked(progress: ReleaseProgress, worldId: WorldId, index: number) {
  const world = RELEASE_WORLDS.find(w => w.id === worldId);
  return Boolean(world && index >= 0 && index < world.tracks.length
    && (index === 0 || progress.runs[world.tracks[index - 1].id]?.released));
}
export function saveFlight(profile: string, worldId: WorldId, index: number, result: FlightResult) {
  const data = loadRelease(profile);
  const track = RELEASE_WORLDS.find(w => w.id === worldId)?.tracks[index];
  if (!track || !trackUnlocked(data, worldId, index)) return data;
  const old = data.runs[track.id];
  const released = result.released && result.distance >= track.distance && result.gates >= (track.gateCount ?? 0);
  data.runs[track.id] = {
    attempts: (old?.attempts ?? 0) + 1,
    released: released || (old?.released ?? false),
    best: Math.max(old?.best ?? 0, money(result.distance)),
  };
  const earned = money(result.coins, track.objects.filter(item => item.kind === 'coin').length);
  data.coins = Math.min(100000, data.coins + earned + (released && !old?.released ? 5 : 0));
  return persist(profile, data);
}
export function buyUpgrade(profile: string, id: keyof UpgradeLevels) {
  const data = loadRelease(profile);
  const level = data.upgrades[id], price = upgradeCost(level);
  if (level >= UPGRADE_CAP || data.coins < price) return { data, bought: false };
  data.coins -= price;
  data.upgrades[id] += 1;
  return { data: persist(profile, data), bought: true };
}
export function releasedCount(progress: ReleaseProgress, worldId?: WorldId) {
  const tracks = worldId ? RELEASE_WORLDS.find(w => w.id === worldId)?.tracks ?? [] : RELEASE_WORLDS.flatMap(w => w.tracks);
  return tracks.filter(t => progress.runs[t.id]?.released).length;
}
