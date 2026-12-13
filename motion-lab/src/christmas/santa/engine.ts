import {
  CAMPAIGN_EVENTS, COMMON, CRISES, FOLLOW, GOALS, NAMES, STARTS, TURNS,
  type Chain, type Choice, type Incident, type Resources,
} from './events';

const ZERO: Resources = [0, 0, 0, 0, 0];
export const METRICS = ['Бюджет', 'Счастье', 'Доверие', 'Энергия', 'Техдолг'] as const;
export type ToolId = 'research' | 'analytics' | 'ab' | 'review' | 'negotiate';
export const TOOL_IDS: ToolId[] = ['research', 'analytics', 'ab', 'review', 'negotiate'];
export const TOOLS = {
  research: { label: 'Исследование', price: 4, limit: 2, info: 'Раскрывает скрытые эффекты этого события; через два дня приходят результаты интервью.' },
  analytics: { label: 'Аналитика', price: 3, limit: 2, info: 'Показывает полный прогноз с учётом обслуживания мастерской и уже запланированных эффектов.' },
  ab: { label: 'А/B-тест', price: 4, limit: 1, info: 'Станет видно, как решения повлияют на счастье. Следующий выбор получает +3 к счастью; пробная группа — без большого выпуска.' },
  review: { label: 'Дизайн-ревью', price: 4, limit: 2, info: 'Проверяет реализацию: уменьшает техдолг на 7, следующий выбор экономит 4 энергии.' },
  negotiate: { label: 'Переговоры', price: 2, limit: 1, info: 'Открывает четвёртое решение: пробный объём вместо полного обещания.' },
} as const;
export type End = { stars: number; score: number; title: string; why: string; sold: boolean };
type Pending = { id: string; due: number; type: Chain; delta: Resources; note: string };
export type Log = { day: number; incident: string; choice: string; note: string; actual: Resources; risk: boolean };
type Spend = { id: string; research: boolean };
export type State = {
  version: 1; stage: number; run: string; seed: number; day: number; r: Resources; card: string;
  seen: string[]; active: Pending[]; inbox: string[]; log: Log[]; available: Record<ToolId, number>;
  spent: Spend[]; todayTools: ToolId[]; ready: string[]; sold: boolean; end?: End;
};

const index = new Map([...CAMPAIGN_EVENTS.flat(), ...COMMON, ...CRISES, ...Object.values(FOLLOW)].map(item => [item.id, item]));
const chain: Record<Chain, { after: number; delta: Resources; note: string }> = {
  interviews: { after: 2, delta: [0, 3, 3, -1, 0], note: 'Результаты интервью: яснее, что действительно нужно семьям.' },
  support: { after: 2, delta: [-4, -3, -2, -4, 2], note: 'Обещание догнало поддержку: очередь и ручная работа выросли.' },
  contract: { after: 3, delta: [5, 0, 3, -2, 0], note: 'Партнёр подписал условия, появился резерв на рейс.' },
  pilot: { after: 2, delta: [0, 3, 4, -1, -2], note: 'Пилот дал проверяемый сигнал, не ломая весь релиз.' },
  refactor: { after: 3, delta: [-1, 0, 2, 5, -5], note: 'Переиспользование компонентов улучшило сопровождение.' },
  sale: { after: 2, delta: [9, -5, -2, 0, 4], note: 'Передали правила выдачи партнёру; выручка выросла, свобода решения — нет.' },
};

const bound = (x: number) => Math.min(100, Math.max(0, Math.round(x)));
const hash = (x: number) => {
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d); x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
};
const pick = <T>(a: T[], seed: number) => a[seed % a.length];
const sum = (...values: Resources[]) => ZERO.map((_, i) => values.reduce((all, v) => all + v[i], 0)) as unknown as Resources;
const between = (a: Resources, b: Resources) => a.map((n, i) => n - b[i]) as unknown as Resources;
const normalize = (a: Resources) => a.map(bound) as unknown as Resources;

function nextCard(s: State): string {
  const available = (a: Incident[]) => a.filter(i => !s.seen.includes(i.id));
  const ready = s.ready.find(id => !s.seen.includes(id));
  if (ready) return ready;
  const r = s.r, danger = r[0] < 23 ? 0 : r[1] < 24 ? 1 : r[2] < 24 ? 2 : r[3] < 24 ? 3 : r[4] > 78 ? 4 : -1;
  if (danger >= 0 && !s.seen.includes(CRISES[danger].id)) return CRISES[danger].id;
  const stage = available(CAMPAIGN_EVENTS[s.stage]), office = available(COMMON);
  const seed = hash(s.seed ^ Math.imul(s.day, 0x45d9f3b));
  if (s.day === 1) return stage[0].id;
  if (stage.length && (s.day % 3 !== 2 || !office.length)) return pick(stage, seed).id;
  if (office.length) return pick(office, seed).id;
  if (stage.length) return pick(stage, seed).id;
  throw new Error('Santa event pool exhausted');
}

export function start(stage: number, seed: number, run: string): State {
  if (!Number.isInteger(stage) || stage < 0 || stage >= NAMES.length) throw new RangeError('Stage out of range');
  const s: State = {
    version: 1, stage, run, seed: seed >>> 0, day: 1, r: STARTS[stage], card: '', seen: [], active: [],
    inbox: [], log: [], available: Object.fromEntries(TOOL_IDS.map(id => [id, TOOLS[id].limit])) as State['available'],
    spent: [], todayTools: [], ready: [], sold: false,
  };
  s.card = nextCard(s);
  s.seen.push(s.card);
  return s;
}

export function currentCard(s: State): Incident {
  const base = index.get(s.card);
  if (!base) throw new Error('Saved Santa event not recognized');
  const shift = hash(s.seed ^ Math.imul(s.day, 0x119de1f3)) % base.choices.length;
  const order = [...base.choices.slice(shift), ...base.choices.slice(0, shift)];
  if (!s.todayTools.includes('negotiate') || base.choices.length === 4) return { ...base, choices: order };
  return { ...base, choices: [...order, {
    label: 'Ограниченный договор',
    delta: [7, 4, 9, 3, -1],
    why: 'Перенесли спорное обязательство в обратимый пилот на одной группе.',
    chain: 'contract',
  }] };
}

function queue(s: State, type: Chain, id: string): Pending[] {
  return [...s.active, { type, id, due: s.day + chain[type].after, delta: chain[type].delta, note: chain[type].note }];
}

export function spend(s: State, id: ToolId): State {
  const active = s.todayTools;
  if (s.end || active.length >= 2 || active.includes(id) || s.available[id] < 1 || s.r[0] <= TOOLS[id].price
    || (id === 'negotiate' && currentCard(s).choices.length === 4)) return s;
  const effect: Resources = [-TOOLS[id].price, 0, 0, 0, id === 'review' ? -7 : 0];
  const stamp = s.run + '-tool-' + (s.spent.length + 1);
  return { ...s,
    r: normalize(sum(s.r, effect)),
    active: id === 'research' ? queue(s, 'interviews', stamp) : s.active,
    available: { ...s.available, [id]: s.available[id] - 1 },
    spent: [...s.spent, { id: stamp, research: id === 'research' || id === 'analytics' || id === 'ab' }],
    todayTools: [...active, id],
  };
}

export function hidden(s: State, choice: Choice): Resources {
  if (choice.hidden) return choice.hidden;
  let d: Resources = ZERO;
  const q = choice.delta;
  // Pressure matters, but it never turns a positive preview into a surprise knockout.
  if (q[3] <= -7 && s.r[3] < 50) d = sum(d, [0, -2, 0, 0, 2]);
  if (q[4] >= 5 && s.r[4] > 48) d = sum(d, [-2, 0, -2, 0, 0]);
  if (q[2] >= 9 && q[1] >= 5 && s.r[2] > 69) d = sum(d, [2, 1, 0, 0, 0]);
  if (s.todayTools.includes('ab')) d = sum(d, [0, 3, 0, 0, 0]);
  if (s.todayTools.includes('review')) d = sum(d, [0, 0, 0, 4, 0]);
  return d;
}
function upkeep(s: State, next: Resources): Resources {
  const late = s.stage >= 5;
  let out: Resources = [next[2] >= 71 ? -2 : -4, late ? -3 : -2, late ? -3 : -2, late ? -5 : -3, late && s.day % 2 === 0 ? 2 : 1];
  if (s.stage >= 4 && s.day % 5 === 0) out = sum(out, [-3, 0, 0, -1, 0]);
  if (next[4] >= 71) out = sum(out, [-1, 0, 0, -2, 0]);
  if (next[3] <= 24) out = sum(out, [0, -2, -2, 0, 0]);
  return out;
}
const floorHidden = (base: Resources, x: Resources) =>
  x.map((n, i) => i === 4 ? (base[i] < 100 ? Math.min(n, 99) : n) : base[i] > 0 ? Math.max(n, 1) : n) as unknown as Resources;

export function estimate(s: State, choice: Choice): Resources {
  const base = sum(s.r, choice.delta);
  const ceiling = choice.delta.map((n, i) => i < 4 && n > 0 && s.r[i] > 80 ? -Math.ceil(n * .34) : 0) as unknown as Resources;
  const x = sum(base, hidden(s, choice), upkeep(s, base), ceiling);
  return normalize(floorHidden(base, x));
}

export function meetsStage(stage: number, r: Resources): boolean {
  return GOALS[stage].every(([i, target, type]) => type === 'min' ? r[i] >= target : r[i] <= target);
}
function report(s: State, r: Resources): End | undefined {
  const score = Math.max(0, Math.round((r[0] + r[1] + r[2] + r[3] + 100 - r[4]) / 5));
  const lost = [r[0] <= 0, r[1] <= 0, r[2] <= 0, r[3] <= 0, r[4] >= 100];
  const first = lost.indexOf(true);
  if (first >= 0) {
    return { stars: 0, score, sold: false,
      title: ['Банкротство', 'Город перестал ждать', 'Доверие потеряно', 'Команда ушла на каникулы', 'Контур выдачи остановился'][first],
      why: ['Бюджет исчерпан.', 'Счастье горожан упало до нуля.', 'Бизнес перестал финансировать выпуск.', 'Сил команды не осталось.', 'Техдолг достиг 100.'][first] };
  }
  if (s.day < TURNS[s.stage]) return;
  const goal = meetsStage(s.stage, r), balanced = r.slice(0, 4).every(n => n > 40) && r[4] < 60;
  const stars = goal ? (balanced ? 3 : 2) : 1;
  return { stars, score, sold: s.sold, title: s.sold ? 'Мастерская продана Грину' : stars === 3 ? 'Релиз, которому верят' : stars === 2 ? 'Цель выполнена' : 'Зима пережита',
    why: goal ? (balanced ? 'Цель выполнена, все четыре ресурса выше 40, техдолг ниже 60.' : 'Цель выполнена, но ресурсов для устойчивого выпуска не хватило.') : 'Кампания завершена без банкротства. Цель не выполнена — можно переиграть.' };
}

export function choose(s: State, n: number): State {
  const card = currentCard(s), choice = card.choices[n];
  if (s.end || !choice) return s;
  // Preview-driven bankruptcy is a real choice, not a random hidden instant loss.
  const projected = estimate(s, choice);
  const log = [...s.log, { day: s.day, incident: card.title, choice: choice.label, note: choice.why, actual: between(projected, s.r), risk: choice.delta[3] <= -8 || choice.delta[4] >= 6 }];
  const active = choice.chain ? queue(s, choice.chain, s.run + '-decision-' + s.day) : s.active;
  const sold = s.sold || choice.chain === 'sale';
  const next = { ...s, r: projected, log, active, sold };
  next.end = report(next, projected);
  if (next.end) return next;
  const day = next.day + 1;
  const due = active.filter(x => x.due <= day);
  // Effects already queued on a specific day cannot become lethal months later.
  const r = normalize(floorHidden(projected, sum(projected, ...due.map(x => x.delta))));
  const triggered = due.map(x => FOLLOW[x.type]?.id).filter((id): id is string => !!id);
  const ready = [...new Set([...s.ready.filter(id => id !== card.id), ...triggered])];
  const post = { ...next, day, r, active: active.filter(x => x.due > day), inbox: due.map(x => x.note), todayTools: [], ready };
  post.card = nextCard(post);
  post.seen = [...s.seen, post.card];
  return post;
}

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function restore(v: unknown): State | null {
  if (!object(v) || v.version !== 1 || typeof v.stage !== 'number' || !Number.isInteger(v.stage) || v.stage < 0 || v.stage > 9
      || typeof v.run !== 'string' || !/^santa-[a-z0-9-]{5,100}$/.test(v.run) || typeof v.seed !== 'number' || !Number.isInteger(v.seed)
      || typeof v.day !== 'number' || !Number.isInteger(v.day) || v.day < 1 || v.day > TURNS[v.stage]
      || typeof v.card !== 'string' || !index.has(v.card)) return null;
  const boundedR = (r: unknown): r is Resources => Array.isArray(r) && r.length === 5 && r.every(n => Number.isInteger(n) && n >= 0 && n <= 100);
  if (!boundedR(v.r) || !Array.isArray(v.seen) || v.seen.length !== v.day || v.seen.length !== new Set(v.seen).size
      || v.seen.at(-1) !== v.card || !v.seen.every(id => typeof id === 'string' && index.has(id))
      || !Array.isArray(v.log) || v.log.length !== (v.end ? v.day : v.day - 1)
      || !Array.isArray(v.active) || !Array.isArray(v.ready) || !Array.isArray(v.spent) || !Array.isArray(v.todayTools)
      || !Array.isArray(v.inbox) || !object(v.available) || typeof v.sold !== 'boolean') return null;
  const avail = v.available;
  if (!TOOL_IDS.every(id => typeof avail[id] === 'number' && Number.isInteger(avail[id]) && Number(avail[id]) >= 0 && Number(avail[id]) <= TOOLS[id].limit)
      || v.spent.length > 8 || v.todayTools.length > 2 || !v.todayTools.every(id => TOOL_IDS.includes(id))
      || v.ready.length > 5 || !v.ready.every(id => typeof id === 'string' && index.has(id))) return null;
  const state = v as unknown as State;
  if (!state.log.every(x => object(x) && typeof x.note === 'string' && typeof x.incident === 'string' && typeof x.choice === 'string' && Array.isArray(x.actual) && x.actual.length === 5 && x.actual.every(Number.isFinite))
      || !state.active.every(x => object(x) && typeof x.type === 'string' && Object.hasOwn(chain, x.type) && typeof x.due === 'number' && Number.isInteger(x.due) && x.due > state.day && typeof x.note === 'string' && Array.isArray(x.delta) && x.delta.length === 5 && x.delta.every(Number.isFinite))
      || !state.spent.every((x, i) => object(x) && x.id === state.run + '-tool-' + (i + 1) && typeof x.research === 'boolean')
      || !state.inbox.every(x => typeof x === 'string')) return null;
  return { ...state, end: state.end ? report(state, state.r) : undefined };
}

export function finishAwards(s: State): string[] {
  const e = s.end;
  if (!e?.stars) return [];
  return [
    ...(s.stage === 0 ? ['santa_first_campaign'] : []),
    ...(s.r[0] >= 70 ? ['santa_budget'] : []),
    ...(s.r[3] >= 80 ? ['santa_team'] : []),
    ...(s.stage === 9 && e.stars === 3 ? ['santa_final_three'] : []),
  ];
}
