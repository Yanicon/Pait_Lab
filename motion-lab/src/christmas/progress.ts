import { storage } from '../storage';
import { winterProgressKey as key, winterProgressVersion } from './mapMusicIntro';
import type { ChristmasProgress, GameCommit, GameId, Settings } from './contract';

export const GAME_IDS = ['santa', 'ux', 'factory', 'airlines'] as const satisfies readonly GameId[];
export const STAGE_COUNT = 10;
export const WORLD_STAR_MAX = GAME_IDS.length * STAGE_COUNT * 3;
export const PROGRESS_VERSION = winterProgressVersion;
export const AIRLINE_COSTS = [50, 80, 120, 180, 260, 370, 520, 720, 1000] as const;
export const FACTORY_COSTS = [20, 40, 70] as const;
export const AIRLINE_UPGRADES = ['power', 'speed', 'sliding'] as const;
export const FACTORY_UPGRADES = ['layout', 'system', 'qa', 'belt', 'pack', 'coffee'] as const;
export const LEVELS = [
  [0, 'Junior Elf'], [100, 'Auto Layout Apprentice'], [250, 'Middle Snow Designer'],
  [450, 'Senior Snow Designer'], [700, 'Lead of Presents'], [1000, 'Head of Christmas'],
  [1400, 'Release Wizard'], [1900, 'Design Architect'], [2500, 'Christmas Design Director'],
  [3200, 'Chief Ho-Ho-Ho Officer'],
] as const;
export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, motion: true, quality: 'auto' };
type Rule = { id: string; name: string; condition: string; game: GameId | 'all'; hidden: boolean };
const award = (game: Rule['game'], id: string, name: string, condition: string, hidden = false): Rule =>
  ({ id, name, condition, game, hidden });

export const ACHIEVEMENTS = [
  award('santa', 'santa_first_campaign', 'Наш слоняра', 'Заверши первую кампанию.'),
  award('santa', 'santa_budget', 'Бюджет не резиновый', 'Заверши кампанию с бюджетом не ниже 70.'),
  award('santa', 'santa_research', 'Исследования были', 'Используй 10 инструментов исследования.'),
  award('santa', 'santa_team', 'Не трогайте работающую команду', 'Заверши кампанию с энергией команды не ниже 80.'),
  award('santa', 'santa_final_three', 'Всё по ТЗ', 'Получи три звезды в кампании 10.'),
  award('ux', 'ux_undo', 'Легенда Ctrl + Z', 'Отмени суммарно 20 изменений.', true),
  award('ux', 'ux_first_three', 'Без пересадок', 'Получи три звезды на первом уровне.'),
  award('ux', 'ux_return_time', 'Поезд не ждёт', 'Уложись в норматив времени на уровне 5.'),
  award('ux', 'ux_perfect_delivery', 'Ни одного потерянного подарка', 'Доставь подарки 100% пользователей в симуляции с 50 или более участниками.', true),
  award('ux', 'ux_final_three', 'UX-магистраль', 'Получи три звезды на уровне 10.'),
  award('factory', 'factory_clean', 'Без единой правки', 'Отправь заказ без ошибок проверки.'),
  award('factory', 'factory_pixel', 'Пиксель в пиксель', 'Собери заказ с качеством 100%.'),
  award('factory', 'factory_first_try', 'Согласовали с первого раза', 'Получи три звезды с первой попытки на смене 8, 9 или 10.', true),
  award('factory', 'factory_combo', 'Конвейер горит', 'Выполни серию из 10 успешных заказов.'),
  award('factory', 'factory_final_three', 'Head of Production', 'Получи три звезды на смене 10.'),
  award('airlines', 'airlines_5000', 'Дальше только космос', 'Достигни отметки 5000 м.'),
  award('airlines', 'airlines_coffee', 'На чистом кофеине', 'Собери 10 чашек кофе за один полёт.', true),
  award('airlines', 'airlines_launches', 'FINAL_final_v28', 'Запусти макет 28 раз.'),
  award('airlines', 'airlines_bugs', 'Это не баг, это фича', 'Переживи три столкновения с багами за один полёт.', true),
  award('airlines', 'airlines_perfect', 'Perfect Release', 'Запусти макет с силой 95% или больше.'),
  award('airlines', 'airlines_slide', 'Каток имени Auto Layout', 'Проскользи суммарно 200 м за одну попытку.', true),
  award('airlines', 'airlines_max', 'Максимальная комплектация', 'Прокачай все три характеристики до десятого уровня.'),
  award('all', 'world_holiday', 'Ура, каникулы!', 'Получи хотя бы по одной звезде во всех 40 заданиях.'),
  award('all', 'world_perfect', 'Можно не трогать?', 'Собери все 120 звёзд.'),
] as const;
const AWARD_IDS = new Map(ACHIEVEMENTS.map(item => [item.id, item]));

type Legacy = { version: number; nominalCoins: number; airlinesBest: number; awardedStages: number };
type Saved = ChristmasProgress & {
  schemaVersion: number; playerId: string; transactions: string[];
  legacy?: Legacy; purchaseAt: Record<string, number>;
};
const PROFILE_INDEX = 'christmas-release/index-v1';
const MAX_AMOUNT = 1_000_000_000;
const asInt = (input: unknown, max = MAX_AMOUNT) =>
  typeof input === 'number' && Number.isFinite(input) ? Math.min(max, Math.max(0, Math.floor(input))) : 0;
const asScore = (input: unknown) =>
  typeof input === 'number' && Number.isFinite(input) ? Math.min(MAX_AMOUNT, Math.max(0, input)) : 0;
const obj = (input: unknown): Record<string, unknown> =>
  input !== null && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : {};
const parse = (input: string | null): Record<string, unknown> => {
  try { return obj(JSON.parse(input ?? 'null')); } catch { return {}; }
};
const isGame = (value: string): value is GameId => GAME_IDS.some(id => id === value);
const tagged = (tag: string, k: string) => k.startsWith(tag + '_') && /^[a-z0-9_]{3,88}$/.test(k);
const cleanName = (value: unknown) => typeof value === 'string'
  ? value.trim().replace(/[\x00-\x1f\x7f]/g, '').slice(0, 60) : '';
const mapGames = <T>(fn: (game: GameId) => T): Record<GameId, T> =>
  Object.fromEntries(GAME_IDS.map(id => [id, fn(id)])) as Record<GameId, T>;

function empty(profile: string): Saved {
  return {
    schemaVersion: PROGRESS_VERSION, playerId: profile,
    marks: mapGames(() => Array.from({ length: STAGE_COUNT }, () => ({ stars: 0, score: 0 }))),
    achievements: {}, counters: {}, records: {}, drafts: {}, transactions: [], purchaseAt: {},
    upgrades: { factory: Object.fromEntries(FACTORY_UPGRADES.map(id => [id, 0])), airlines: { power: 1, speed: 1, sliding: 1 } },
    coins: 0, gears: 0, bestDistance: 0, endlessDistance: 0, settings: { ...DEFAULT_SETTINGS },
  };
}

/** The preview awarded incompatible marks and used one wallet. Keep both old storage keys
 * untouched; expose only historical counts/results, never inflate the new star board. */
function legacySummary(profile: string): Legacy | undefined {
  const suffix = encodeURIComponent(profile);
  const old = parse(storage.getItem('pait-release-map-v1/' + suffix));
  const winter = parse(storage.getItem('pait-winter-progress-v1/' + suffix));
  if (!Object.keys(old).length && !Object.keys(winter).length) return;
  const runs = Object.entries(obj(old.runs));
  const priorWorld = Object.values(obj(old.games)).flatMap(v => Object.values(obj(v)));
  const oldMedals = Object.values(winter).flatMap(v => Array.isArray(v) ? v : []);
  const previousBest = runs.filter(([id]) => id.startsWith('release-rush-'))
    .reduce((best, [, data]) => Math.max(best, asInt(obj(data).best)), 0);
  return {
    version: Object.keys(old).length ? 1 : 0,
    nominalCoins: asInt(old.coins), airlinesBest: previousBest,
    awardedStages: priorWorld.filter(n => asInt(n) > 0).length + runs.filter(([, r]) => obj(r).released === true).length
      + oldMedals.filter(entry => asInt(obj(entry).medal) > 0).length,
  };
}

function normalizedSettings(value: unknown): Settings {
  const data = obj(value);
  return {
    sound: typeof data.sound === 'boolean' ? data.sound : DEFAULT_SETTINGS.sound,
    music: typeof data.music === 'boolean' ? data.music : DEFAULT_SETTINGS.music,
    motion: typeof data.motion === 'boolean' ? data.motion : DEFAULT_SETTINGS.motion,
    quality: data.quality === 'low' || data.quality === 'high' ? data.quality : 'auto',
  };
}

function cleanDate(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 8640000000000000
    ? Math.floor(value) : 0;
}

function achievementDate(value: unknown): string | undefined {
  const date = cleanDate(typeof value === 'string' ? Date.parse(value) : value);
  return date ? new Date(date).toISOString() : undefined;
}

function read(profile: string): Saved {
  const raw = parse(storage.getItem(key(profile)));
  const clean = empty(profile);
  if (raw.schemaVersion !== PROGRESS_VERSION || raw.playerId !== profile) {
    clean.legacy = legacySummary(profile);
    return clean;
  }
  clean.coins = asInt(raw.coins);
  clean.gears = asInt(raw.gears);
  clean.settings = normalizedSettings(raw.settings);
  const upstreamDrafts = obj(raw.drafts);
  for (const id of GAME_IDS) {
    const source = obj(raw.marks)[id];
    const list = Array.isArray(source) ? source : [];
    for (let i = 0; i < STAGE_COUNT; i++) {
      if (i > 0 && clean.marks[id][i - 1].stars === 0) break;
      const row = obj(list[i]);
      clean.marks[id][i] = { stars: asInt(row.stars, 3), score: asScore(row.score) };
    }
    if (Object.hasOwn(upstreamDrafts, id)) clean.drafts[id] = upstreamDrafts[id];
  }
  for (const [k, v] of Object.entries(obj(raw.counters))) {
    if (GAME_IDS.some(id => tagged(id, k))) clean.counters[k] = asInt(v);
  }
  for (const [k, v] of Object.entries(obj(raw.records))) {
    if (GAME_IDS.some(id => tagged(id, k))) clean.records[k] = asScore(v);
  }
  const upgrades = obj(raw.upgrades);
  for (const id of FACTORY_UPGRADES) clean.upgrades.factory[id] = asInt(obj(upgrades.factory)[id], 3);
  for (const id of AIRLINE_UPGRADES) clean.upgrades.airlines[id] = Math.max(1, asInt(obj(upgrades.airlines)[id], 10));
  for (const [id, earned] of Object.entries(obj(raw.achievements))) {
    const date = achievementDate(earned);
    if (AWARD_IDS.has(id) && date) clean.achievements[id] = date;
  }
  clean.bestDistance = Math.max(asScore(raw.bestDistance), clean.records.airlines_best_campaign ?? 0);
  clean.endlessDistance = Math.max(asScore(raw.endlessDistance), clean.records.airlines_best_endless ?? 0);
  const legacy = obj(raw.legacy);
  clean.legacy = Object.keys(legacy).length ? {
    version: asInt(legacy.version, 1), nominalCoins: asInt(legacy.nominalCoins),
    airlinesBest: asInt(legacy.airlinesBest), awardedStages: asInt(legacy.awardedStages),
  } : undefined;
  clean.transactions = Array.isArray(raw.transactions)
    ? [...new Set(raw.transactions.filter((id): id is string => typeof id === 'string' && id.length <= 204 && GAME_IDS.some(g => id.startsWith(g + '/'))))]
    : [];
  for (const [id, v] of Object.entries(obj(raw.purchaseAt))) {
    const date = cleanDate(v);
    if (date && /^(airlines|factory)\/[a-z_]+$/.test(id)) clean.purchaseAt[id] = date;
  }
  // Recover derivable awards in imports and reloads without granting them twice.
  derivedAwards(clean);
  return clean;
}

function writable(profile: string) {
  const current = parse(storage.getItem(key(profile)));
  return (current.schemaVersion === undefined || current.schemaVersion === PROGRESS_VERSION)
    && (current.playerId === undefined || current.playerId === profile);
}
function persist(profile: string, progress: Saved): Saved {
  if (writable(profile)) storage.setItem(key(profile), JSON.stringify(progress));
  return progress;
}
export function loadProgress(profile: string): ChristmasProgress {
  return read(profile);
}

export function storeDraft(profile: string, game: GameId, value: unknown): ChristmasProgress {
  const p = read(profile);
  if (!isGame(game) || !writable(profile)) return p;
  if (value === undefined || value === null) delete p.drafts[game];
  else {
    try {
      const encoded = JSON.stringify(value);
      if (!encoded || encoded.length > 200_000) return p;
      p.drafts[game] = JSON.parse(encoded);
    } catch { return p; }
  }
  return persist(profile, p);
}

export function storeSettings(profile: string, patch: Partial<Settings>): ChristmasProgress {
  const p = read(profile);
  if (!writable(profile)) return p;
  p.settings = normalizedSettings({ ...p.settings, ...patch });
  return persist(profile, p);
}

export function isUnlocked(progress: ChristmasProgress, game: GameId, stage: number) {
  return isGame(game) && Number.isInteger(stage) && stage >= 0 && stage < STAGE_COUNT
    && (stage === 0 || progress.marks[game][stage - 1].stars > 0);
}

export function summarize(progress: ChristmasProgress) {
  const games = GAME_IDS.map(id => progress.marks[id]);
  const all = games.flat();
  const completed = all.filter(s => s.stars > 0).length;
  const completedGames = games.filter(m => m.every(s => s.stars > 0)).length;
  const stars = all.reduce((n, m) => n + m.stars, 0);
  const xp = 20 * stars + 50 * ACHIEVEMENTS.filter(r => achievementDate(progress.achievements[r.id])).length;
  let index = 0;
  while (index + 1 < LEVELS.length && xp >= LEVELS[index + 1][0]) index++;
  return {
    stars, xp, level: index + 1, title: LEVELS[index][1], nextXP: LEVELS[index + 1]?.[0] ?? null,
    completed, completedGames, percent: Math.floor(stars * 100 / WORLD_STAR_MAX),
    perfect: stars === WORLD_STAR_MAX, finale: completed === GAME_IDS.length * STAGE_COUNT,
    stage: Math.min(4, Math.floor(stars / 30)),
  };
}

const addAward = (p: Saved, id: string, now: number) => {
  if (!p.achievements[id] && AWARD_IDS.has(id)) p.achievements[id] = new Date(now).toISOString();
};
function derivedAwards(p: Saved, now = Date.now()) {
  if (p.marks.santa[0].stars) addAward(p, 'santa_first_campaign', now);
  if (Math.max(p.counters.santa_research ?? 0, p.counters.santa_research_tools ?? 0) >= 10) addAward(p, 'santa_research', now);
  if (p.marks.santa[9].stars === 3) addAward(p, 'santa_final_three', now);
  if (Math.max(p.counters.ux_undo ?? 0, p.counters.ux_undos ?? 0) >= 20) addAward(p, 'ux_undo', now);
  if (p.marks.ux[0].stars === 3) addAward(p, 'ux_first_three', now);
  if (p.marks.ux[9].stars === 3) addAward(p, 'ux_final_three', now);
  if (p.marks.factory[9].stars === 3) addAward(p, 'factory_final_three', now);
  if (p.marks.airlines[9].stars > 0 || Math.max(p.bestDistance, p.endlessDistance) >= 5000) {
    addAward(p, 'airlines_5000', now);
  }
  if ((p.counters.airlines_launches ?? 0) >= 28) addAward(p, 'airlines_launches', now);
  if (AIRLINE_UPGRADES.every(id => p.upgrades.airlines[id] === 10)) addAward(p, 'airlines_max', now);
  const summary = summarize(p);
  if (summary.finale) addAward(p, 'world_holiday', now);
  if (summary.perfect) addAward(p, 'world_perfect', now);
}

/** One synchronous read-modify-write, scoped to a player. A replay uses its original run ID. */
export function commitGame(profile: string, game: GameId, result: GameCommit): ChristmasProgress {
  const progress = read(profile);
  if (!isGame(game) || !writable(profile) || typeof result?.runId !== 'string'
    || !result.runId.trim() || result.runId.length > 190) return progress;
  const tx = game + '/' + result.runId.trim();
  if (progress.transactions.includes(tx)) return progress;
  const incoming = Array.isArray(result.marks) ? result.marks.filter(m => m && Number.isInteger(m.stage)) : [];
  incoming.sort((a, b) => a.stage - b.stage);
  for (const m of incoming) {
    if (!isUnlocked(progress, game, m.stage)) continue;
    const current = progress.marks[game][m.stage];
    current.stars = Math.max(current.stars, asInt(m.stars, 3));
    current.score = Math.max(current.score, asScore(m.score));
  }
  if (game === 'airlines') progress.coins = asInt(progress.coins + asInt(result.coins));
  if (game === 'factory') progress.gears = asInt(progress.gears + asInt(result.gears));
  for (const [k, v] of Object.entries(obj(result.counters))) {
    if (tagged(game, k)) progress.counters[k] = asInt((progress.counters[k] ?? 0) + asInt(v));
  }
  for (const [k, v] of Object.entries(obj(result.records))) {
    if (tagged(game, k)) progress.records[k] = Math.max(progress.records[k] ?? 0, asScore(v));
  }
  if (game === 'airlines') {
    progress.bestDistance = Math.max(progress.bestDistance, asScore(result.bestDistance), progress.records.airlines_best_campaign ?? 0);
    progress.endlessDistance = Math.max(progress.endlessDistance, asScore(result.endlessDistance), progress.records.airlines_best_endless ?? 0);
    if (progress.bestDistance) progress.records.airlines_best_campaign = progress.bestDistance;
    if (progress.endlessDistance) progress.records.airlines_best_endless = progress.endlessDistance;
  }
  const now = Date.now();
  if (Array.isArray(result.award)) {
    for (const id of result.award) if (AWARD_IDS.get(id)?.game === game) addAward(progress, id, now);
  }
  derivedAwards(progress, now);
  progress.transactions.push(tx);
  persist(profile, progress);
  // Makes scores visible on this device only. Preserve the display nickname if already registered.
  if (!Object.hasOwn(profileIndex(), profile)) registerPlayer(profile, profile);
  return progress;
}

export function upgradePrice(game: GameId, id: string, currentLevel: number): number | null {
  if (!Number.isInteger(currentLevel)) return null;
  if (game === 'airlines' && AIRLINE_UPGRADES.some(x => id === x)) return AIRLINE_COSTS[currentLevel - 1] ?? null;
  if (game === 'factory' && FACTORY_UPGRADES.some(x => id === x)) return FACTORY_COSTS[currentLevel] ?? null;
  return null;
}
export function buyUpgrade(profile: string, game: GameId, id: string, expectedLevel?: number) {
  const progress = read(profile);
  const fail = { progress, bought: false };
  if ((game !== 'airlines' && game !== 'factory') || !writable(profile)) return fail;
  const levels: Record<string, number> = progress.upgrades[game];
  const level = levels[id];
  const price = upgradePrice(game, id, level);
  const amount = game === 'airlines' ? 'coins' : 'gears';
  const stamp = game + '/' + id, now = Date.now();
  const last = progress.purchaseAt[stamp] ?? -Infinity;
  if (price === null || progress[amount] < price || (now >= last && now - last < 350)
    || (expectedLevel !== undefined && expectedLevel !== level)) return fail;
  progress[amount] -= price;
  levels[id] = level + 1;
  progress.purchaseAt[stamp] = now;
  derivedAwards(progress, now);
  return { progress: persist(profile, progress), bought: true };
}

const profileIndex = () => parse(storage.getItem(PROFILE_INDEX));
export const registeredPlayers = () => Object.entries(profileIndex()).flatMap(([profileId, label]) => {
  const name = cleanName(label);
  return name ? [{ profileId, name }] : [];
});
export function registerPlayer(profile: string, name: string) {
  const label = cleanName(name);
  if (!label || !profile || profile === 'guest' || profile.length > 128) return;
  const players = profileIndex();
  if (Object.hasOwn(players, profile) && players[profile] === label) return;
  const updated = Object.fromEntries([...Object.entries(players).filter(([id]) => id !== profile), [profile, label]]);
  storage.setItem(PROFILE_INDEX, JSON.stringify(updated));
}

export type LeaderboardEntry = {
  profileId: string; name: string; rank: number; stars: number; xp: number; score: number;
  mode?: 'endless' | 'campaign';
};
export function localLeaderboard(game: GameId | 'all'): LeaderboardEntry[] {
  if (game !== 'all' && !isGame(game)) return [];
  const rows = Object.entries(profileIndex()).flatMap(([profileId, label]) => {
    const name = cleanName(label);
    if (!name) return [];
    const progress = read(profileId), summary = summarize(progress);
    if (game === 'all') return summary.stars || summary.xp ? [{
      profileId, name, rank: 0, stars: summary.stars, xp: summary.xp, score: summary.stars,
    }] : [];
    const marks = progress.marks[game];
    const stars = marks.reduce((n, m) => n + m.stars, 0), xp = summary.xp;
    const total = marks.reduce((n, m) => n + m.score, 0);
    const fallback = marks.reduce((n, m) => Math.max(n, m.score), 0);
    const endless = game === 'airlines' ? progress.endlessDistance : 0;
    const mode: LeaderboardEntry['mode'] = game === 'airlines' ? (endless > 0 ? 'endless' : 'campaign') : undefined;
    const campaign = Math.max(progress.bestDistance, fallback);
    const score = game === 'airlines' ? (endless || campaign) : total;
    return score || stars ? [{ profileId, name, rank: 0, stars, xp, score, mode }] : [];
  }) as LeaderboardEntry[];
  const byId = (a: string, b: string) => a === b ? 0 : a < b ? -1 : 1;
  rows.sort((a, b) => {
    if (game === 'all') return b.stars - a.stars || b.xp - a.xp || byId(a.profileId, b.profileId);
    if (game === 'airlines' && a.mode !== b.mode) return a.mode === 'endless' ? -1 : 1;
    return b.score - a.score || b.stars - a.stars || byId(a.profileId, b.profileId);
  });
  let group = 0;
  return rows.map((row, i) => {
    if (i > 0 && row.mode !== rows[i - 1].mode) group = i;
    return { ...row, rank: i + 1 - group };
  });
}
