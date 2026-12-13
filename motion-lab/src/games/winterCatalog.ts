import type { WorldId } from './releaseTypes';

type PuzzleId = Exclude<WorldId, 'release-rush'>;
export const milestones: Record<PuzzleId, readonly string[]> = {
  'santa-startup': ['day-10', 'day-20', 'day-30'],
  'ux-express': Array.from({ length: 30 }, (_, i) => 'level-' + (i + 1)),
  'design-factory': ['shift-1', 'shift-2', 'shift-3'],
};

export const WINTER_GAMES = [
  { id: 'santa-startup', name: 'Santa Startup', subtitle: 'Симулятор · Снежная деревня', description: 'У тебя 30 дней до праздника. Решай, что строить, и найди баланс между бюджетом, доверием и состоянием команды.', icon: 'gift', progressLabel: 'глав пройдено' },
  { id: 'ux-express', name: 'UX Express', subtitle: 'Головоломка · Зимняя станция', description: 'Перестрой путь заказа подарков. Убирай лишние экраны, объединяй шаги и проверяй, справятся ли разные покупатели.', icon: 'train', progressLabel: 'задач решено' },
  { id: 'design-factory', name: 'Design Factory', subtitle: 'Аркада на время · Мастерская', description: 'Собирай интерфейсы из компонентов, проверяй макеты и передавай их в разработку, пока не закончилась смена.', icon: 'workshop', progressLabel: 'смен пройдено' },
  { id: 'release-rush', name: 'Release Rush', subtitle: 'Аркада на дальность · Пусковая', description: 'Запусти макет к разработчикам. Перепрыгивай препятствия, собирай монеты и улучшай удар, скорость и скольжение.', icon: 'release', progressLabel: 'трасс пройдено' },
] as const satisfies readonly { id: WorldId; name: string; subtitle: string; description: string; icon: string; progressLabel: string }[];
export type WinterGame = typeof WINTER_GAMES[number];
