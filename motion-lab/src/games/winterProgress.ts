import { storage } from '../storage';

export type GameId = 'penguin' | 'orca' | 'seal';
export type Level = { name: string; goal: string; gold: string };
export type Medal = 0 | 1 | 2 | 3;
export type LevelRecord = { best: number; medal: Medal; runs: number };
export type WinterProgress = Record<GameId, LevelRecord[]>;
export type RunResult = { score: number; medal: Medal; detail: string };
export type GameProps = { level: number; onFinish: (result: RunResult) => void };

export const GAME_IDS: GameId[] = ['penguin', 'orca', 'seal'];
export const MEDALS = ['Без медали', 'Бронза', 'Серебро', 'Золото'] as const;
export const LEVELS: Record<GameId, Level[]> = {
  penguin: [
    { name: 'Почтовый маршрут', goal: 'Остановитесь в пределах 10 м от отметки 54 м.', gold: 'Золото: ошибка не больше 2 м.' },
    { name: 'Попутный ветер', goal: 'Остановитесь в пределах 8 м от отметки 78 м. Ветер удлиняет полёт.', gold: 'Золото: ошибка не больше 2 м.' },
    { name: 'Снежная буря', goal: 'Остановитесь в пределах 6 м от отметки 87 м. Ветер мешает набору дальности.', gold: 'Золото: ошибка не больше 2 м.' },
  ],
  orca: [
    { name: 'Учебные буи', goal: 'Наберите 150 очков за 5 бросков.', gold: 'Золото: 410 очков.' },
    { name: 'Льдины в движении', goal: 'Наберите 230 очков за 5 бросков. Буи движутся быстрее.', gold: 'Золото: 460 очков.' },
    { name: 'Полярный финал', goal: 'Наберите 300 очков за 5 бросков. Окно попадания уже.', gold: 'Золото: 540 очков.' },
  ],
  seal: [
    { name: 'Первый ярус', goal: 'Успешно оттолкнитесь от 3 ярусов.', gold: 'Золото: достигните вершины без потери страховки.' },
    { name: 'Двойной карниз', goal: 'Успешно оттолкнитесь от 5 ярусов. Направление меняется.', gold: 'Золото: достигните вершины без потери страховки.' },
    { name: 'Северная башня', goal: 'Пройдите 7 ярусов. Времени на решение меньше.', gold: 'Золото: достигните вершины без потери страховки.' },
  ],
};

const empty = (): LevelRecord => ({ best: 0, medal: 0, runs: 0 });
const key = (profile: string) => 'pait-winter-progress-v1/' + encodeURIComponent(profile);
const validInt = (n: unknown) => typeof n === 'number' && Number.isFinite(n) ? Math.min(1_000_000, Math.max(0, Math.round(n))) : 0;
const record = (v: unknown): LevelRecord => {
  if (!v || typeof v !== 'object') return empty();
  const r = v as Partial<LevelRecord>;
  return { best: validInt(r.best), medal: Math.min(3, validInt(r.medal)) as Medal, runs: validInt(r.runs) };
};
export function loadWinter(profile: string): WinterProgress {
  let obj: Partial<WinterProgress> = {};
  try {
    const raw = JSON.parse(storage.getItem(key(profile)) ?? 'null');
    if (raw && typeof raw === 'object') obj = raw;
  } catch { /* Corrupted cache: start with empty progress. */ }
  const game = (id: GameId) => LEVELS[id].map((_, i) => record(Array.isArray(obj[id]) ? obj[id]![i] : undefined));
  return { penguin: game('penguin'), orca: game('orca'), seal: game('seal') };
}
export function saveRun(profile: string, id: GameId, level: number, result: RunResult): WinterProgress {
  const progress = loadWinter(profile);
  const old = progress[id][level];
  if (!old || !isUnlocked(progress, id, level)) return progress;
  progress[id][level] = {
    best: Math.max(old.best, validInt(result.score)),
    medal: Math.max(old.medal, Math.min(3, validInt(result.medal))) as Medal,
    runs: Math.min(1_000_000, old.runs + 1),
  };
  storage.setItem(key(profile), JSON.stringify(progress));
  return progress;
}

export function isUnlocked(progress: WinterProgress, id: GameId, level: number): boolean {
  return Number.isInteger(level) && level >= 0 && level < LEVELS[id].length && (level === 0 || progress[id][level - 1].medal > 0);
}
export function medalCount(progress: WinterProgress): number {
  return GAME_IDS.reduce((sum, id) => sum + progress[id].filter(r => r.medal > 0).length, 0);
}

export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
export const levelMedal = (score: number, bronze: number, silver: number, gold: number): Medal =>
  score >= gold ? 3 : score >= silver ? 2 : score >= bronze ? 1 : 0;

