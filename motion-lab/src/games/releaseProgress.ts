import { storage } from '../storage';
import { RELEASE_RUSH } from './releaseWorlds';
import { milestones, WINTER_GAMES } from './winterCatalog';
import type { FlightResult, UpgradeLevels, WorldId } from './releaseTypes';

type TrackRecord = { best: number; attempts: number; released: boolean };
type MilestoneGame = keyof typeof milestones;
export type ReleaseProgress = {
  coins: number;
  upgrades: UpgradeLevels;
  runs: Partial<Record<string, TrackRecord>>;
  games: Record<MilestoneGame, Record<string, number>>;
};
export const UPGRADE_CAP = 5;
const storageKey = (profile: string) => 'pait-release-map-v1/' + encodeURIComponent(profile);
const money = (x: unknown, limit = 100000) => typeof x === 'number' && Number.isFinite(x)
  ? Math.min(limit, Math.max(0, Math.floor(x))) : 0;
const milestoneGames = Object.keys(milestones) as MilestoneGame[];
const empty = (): ReleaseProgress => ({
  coins: 0, upgrades: { power: 0, speed: 0, slide: 0 }, runs: {},
  games: { 'santa-startup': {}, 'ux-express': {}, 'design-factory': {} },
});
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
    for (const { id } of RELEASE_RUSH.tracks) {
      const row = raw.runs?.[id];
      if (row && typeof row === 'object') clean.runs[id] = {
        best: money(row.best),
        attempts: money(row.attempts),
        released: row.released === true,
      };
    }
    for (const game of milestoneGames) {
      for (const id of milestones[game]) {
        const stars = money(raw.games?.[game]?.[id], 3);
        if (stars) clean.games[game][id] = stars;
      }
    }
  } catch { /* Corrupted or unavailable storage starts a fresh local profile. */ }
  return clean;
}
function persist(profile: string, value: ReleaseProgress) {
  storage.setItem(storageKey(profile), JSON.stringify(value));
  return value;
}
export function earnMilestone(profile: string, game: MilestoneGame, id: string, stars: number, coins: number) {
  const data = loadRelease(profile);
  const index = milestones[game].indexOf(id);
  const records = data.games[game];
  if (index < 0 || (index > 0 && !records[milestones[game][index - 1]])) return data;
  const best = money(stars, 3);
  if (best <= (records[id] ?? 0)) return data;
  records[id] = best;
  data.coins = Math.min(100000, data.coins + money(coins, 100));
  return persist(profile, data);
}
export function trackUnlocked(progress: ReleaseProgress, index: number) {
  return index >= 0 && index < RELEASE_RUSH.tracks.length
    && (index === 0 || Boolean(progress.runs[RELEASE_RUSH.tracks[index - 1].id]?.released));
}
export function saveFlight(profile: string, index: number, result: FlightResult) {
  const data = loadRelease(profile);
  const track = RELEASE_RUSH.tracks[index];
  if (!track || !trackUnlocked(data, index)) return data;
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
export function gameProgress(progress: ReleaseProgress, id: WorldId) {
  if (id === 'release-rush') {
    const tracks = RELEASE_RUSH.tracks;
    return { complete: tracks.filter(t => progress.runs[t.id]?.released).length, total: tracks.length };
  }
  return { complete: milestones[id].filter(m => progress.games[id][m] > 0).length, total: milestones[id].length };
}
export function mapProgress(progress: ReleaseProgress) {
  const nodes = WINTER_GAMES.map(game => gameProgress(progress, game.id));
  const finished = nodes.filter(node => node.complete === node.total).length;
  return { finished, percent: Math.floor(100 * nodes.reduce((sum, node) => sum + node.complete / node.total, 0) / nodes.length) };
}
