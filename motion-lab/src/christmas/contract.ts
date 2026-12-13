export type GameId = 'santa' | 'ux' | 'factory' | 'airlines';
export type Settings = { sound: boolean; music: boolean; motion: boolean; quality: 'auto' | 'low' | 'high' };
export type Mark = { stars: number; score: number };
export type GameCommit = {
  runId: string; marks?: (Mark & { stage: number })[]; award?: string[];
  counters?: Record<string, number>; coins?: number; gears?: number;
  bestDistance?: number; endlessDistance?: number; records?: Record<string, number>;
};
export type ChristmasProgress = {
  schemaVersion: number; playerId: string; marks: Record<GameId, Mark[]>;
  achievements: Record<string, string>; counters: Record<string, number>;
  coins: number; gears: number; upgrades: { factory: Record<string, number>; airlines: Record<string, number> };
  drafts: Partial<Record<GameId, unknown>>; settings: Settings; bestDistance: number; endlessDistance: number;
  records: Record<string, number>; legacy?: { version: number; nominalCoins: number; airlinesBest: number; awardedStages: number };
};
export const CUES = ['select','confirm','error','reward','unlock','coin','jump','hit','boost','collision',
  'train','arrive','pack','deliver','purchase','final'] as const;
export type SoundCue = typeof CUES[number];
export type ChristmasGameProps = {
  profileId: string; progress: ChristmasProgress; settings: Settings; paused?: boolean;
  draft: unknown; saveDraft: (value: unknown) => void; commit: (result: GameCommit) => void;
  buy: (id: string) => boolean; sound: (cue: SoundCue) => void;
};
