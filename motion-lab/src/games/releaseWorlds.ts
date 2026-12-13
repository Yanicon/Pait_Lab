import type { FlightTrack, ReleaseWorld, TrackObject } from './releaseTypes';

const coins = (start: number, step: number, heights: readonly number[]): TrackObject[] =>
  heights.map((y, i) => ({ kind: 'coin', x: start + i * step, y }));
const boost = (x: number, y: number, label: string): TrackObject => ({ kind: 'boost', x, y, label });
const enemy = (x: number, y: number, label: string): TrackObject => ({ kind: 'enemy', x, y, label });
const gate = (x: number, label: string): TrackObject => ({ kind: 'gate', x, y: 0, label });

function track(
  id: string, name: string, distance: number, goal: string,
  scenery: FlightTrack['scenery'], drag: number, wind: number, objects: TrackObject[],
): FlightTrack {
  // Everything is ordered along the direction of flight for drawing and collision passes.
  const gateCount = objects.filter((o) => o.kind === 'gate').length;
  return { id, name, distance, goal, scenery, drag, wind, objects: [...objects].sort((a, b) => a.x - b.x), ...(gateCount ? { gateCount } : {}) };
}

export const RELEASE_RUSH: ReleaseWorld = {
    id: 'release-rush',
    name: 'Release Rush',
    subtitle: 'Релиз перед полуночью',
    description: 'Комбинация ветра, QA и препятствий. Планируй прыжки и трать монеты на удар, скорость и скольжение.',
    icon: 'release',
    tracks: [
      track('release-rush-1', 'Кандидат в релиз', 1340, 'Пройди одни ворота и сохрани скорость на финишной прямой. Один из трёх разгонов доступен без прыжка.', 'release', 1.04, -10, [
        ...coins(105, 66, [40, 63, 85, 67]), boost(389, 35, 'Горячая сборка'), enemy(529, 84, 'Чужой фикс'),
        gate(629, 'QA · Стабильная сборка'), ...coins(696, 60, [13, 19, 42]), enemy(886, 18, 'Регрессия'),
        boost(974, 48, 'Ветка релиза'), ...coins(1050, 59, [58, 39, 19]), boost(1267, 20, 'Разрешение на выпуск'),
      ]),
      track('release-rush-2', 'Последний фикс', 1510, 'Пройди двое ворот. Сохрани прыжок на второй низкий барьер; ранний разгон доступен и в полёте, и после приземления.', 'release', 1.06, -18, [
        ...coins(107, 59, [41, 72, 92, 68]), boost(350, 47, 'Сняли блокер'), gate(470, 'QA · Проверка сценария'),
        enemy(575, 19, 'Бэклог'), ...coins(643, 57, [70, 81, 61]), boost(837, 55, 'Ускоренная проверка'),
        enemy(959, 100, 'Ревью сверху'), gate(1050, 'QA · Готово к релизу'), ...coins(1117, 60, [12, 12, 30]),
        enemy(1301, 15, 'Низкий барьер'), boost(1414, 38, 'Зелёный коридор'),
      ]),
      track('release-rush-3', 'Бой курантов', 1680, 'Доставь макет через трое ворот. Для длинного финала выгодно прокачать скольжение; направляй прыжки на низкие барьеры, а не на верхние ловушки.', 'release', 1.08, -22, [
        ...coins(110, 63, [42, 72, 96, 71]), boost(379, 44, 'Быстрый старт'), gate(494, 'QA · Входной контроль'),
        enemy(614, 16, 'Блокер'), ...coins(682, 58, [66, 83, 54]), boost(870, 60, 'Первая зелёная сборка'),
        enemy(990, 92, 'Подвесные правки'), gate(1083, 'QA · Регрессия'), ...coins(1150, 58, [14, 17, 40]),
        boost(1348, 33, 'Релизный разгон'), enemy(1461, 19, 'Последний баг'),
        gate(1570, 'QA · Допуск к релизу'), ...coins(1619, 43, [51, 28]),
      ]),
    ],
  };
