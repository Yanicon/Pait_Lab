import { useEffect, useRef, useState } from 'react';
import { storage } from '../storage';
import { ending, incident, LABELS, MILESTONES, newCampaign, PAYOUT, rank, resolve, scoreStats, START, STATS,
  type Campaign, type Delta, type Stat, type Stats } from './SantaStartupCampaign';
import './SantaStartup.css';

export type SantaStartupProps = {
  onReward: (milestone: string, stars: number, coins: number) => void;
  progress: Record<string, number>;
  coins: number;
  profileId?: string;
};

const key = (profile: string) => 'pait-santa-startup-v1/' + encodeURIComponent(profile);
const contains = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const int = (v: unknown, min: number, max: number, fallback = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
const STAR_LABELS = ['Без звёзд', 'Бронза', 'Серебро', 'Золото'];

function fromStorage(profile: string): Campaign {
  let raw: unknown;
  try { raw = JSON.parse(storage.getItem(key(profile)) ?? 'null'); } catch { return newCampaign(); }
  if (!contains(raw)) return newCampaign();
  const day = int(raw.day, 0, 30);
  const a = raw.stats;
  const stats = contains(a) ? Object.fromEntries(STATS.map(id => [id, int(a[id], 0, id === 'budget' || id === 'debt' ? 999 : 100, START[id])])) as Stats : { ...START };
  const earned: Record<string, number> = {};
  const oldEarned = raw.earned;
  if (contains(oldEarned)) {
    for (const n of MILESTONES) earned['day-' + n] = int(oldEarned['day-' + n], 0, 3);
  }
  const log = Array.isArray(raw.log) ? raw.log.slice(0, day).flatMap(r => {
    if (!contains(r) || typeof r.title !== 'string' || typeof r.choice !== 'string') return [];
    const oldEffects = r.effects;
    const effects = contains(oldEffects) ? Object.fromEntries(STATS.map(id => [id, int(oldEffects[id], -999, 999)])) as Delta : {};
    return [{ title: r.title.slice(0, 100), choice: r.choice.slice(0, 150), effects, note: typeof r.note === 'string' ? r.note.slice(0, 300) : '' }];
  }) : [];
  return { day, stats, log, earned };
}

function Changes({ delta }: { delta: Delta }) {
  const values = STATS.filter(id => !!delta[id]);
  if (!values.length) return <span className="santa-change is-neutral">Без изменения</span>;
  return <span className="santa-changes">{values.map(id => {
    const n = delta[id] ?? 0;
    const better = id === 'debt' ? n < 0 : n > 0;
    return <span className={'santa-change' + (better ? ' is-good' : ' is-bad')} key={id}>{LABELS[id]} {n > 0 ? '+' : '−'}{Math.abs(n)}</span>;
  })}</span>;
}

const statHint: Record<Stat, string> = {
  budget: 'Деньги мастерской, не монеты карты',
  happiness: 'Насколько горожане довольны',
  trust: 'Верят ли горожане обещанным срокам',
  debt: 'Чем меньше, тем лучше',
  health: 'Запас сил у эльфов',
};

function Board({ stats }: { stats: Stats }) {
  return <dl className="santa-stats" aria-label="Состояние мастерской">{STATS.map(id => {
    const max = id === 'budget' || id === 'debt' ? 160 : 100;
    const danger = id === 'debt' ? stats[id] >= 75 : id === 'budget' ? stats[id] < 15 : stats[id] < 30;
    return <div className={'santa-stat' + (danger ? ' is-danger' : '')} key={id}>
      <dt>{LABELS[id]}</dt><dd>{stats[id]}<span aria-hidden="true">{max === 100 ? ' / 100' : ''}</span></dd>
      <div className="santa-meter" aria-hidden="true"><i style={{ width: Math.min(100, stats[id] * 100 / max) + '%' }} /></div>
      <small>{statHint[id]}</small>
    </div>;
  })}</dl>;
}

export default function SantaStartup(props: SantaStartupProps) {
  const profile = props.profileId ?? 'guest';
  return <SantaCampaign key={profile} {...props} profile={profile} />;
}

function SantaCampaign({ profile, onReward, progress, coins }: SantaStartupProps & { profile: string }) {
  const [c, save] = useState<Campaign>(() => fromStorage(profile));
  const live = useRef(c);
  const offered = useRef<Record<string, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const choose = (index: number) => {
    if (live.current.day !== c.day) return;
    const next = resolve(live.current, index);
    if (next === live.current) return;
    live.current = next;
    storage.setItem(key(profile), JSON.stringify(next));
    save(next);
    window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };
  const restart = () => {
    const next = newCampaign(c.earned);
    live.current = next;
    storage.setItem(key(profile), JSON.stringify(next));
    save(next);
    window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    for (const n of MILESTONES) {
      const id = 'day-' + n;
      const stars = int(c.earned[id], 0, 3);
      const old = Math.max(int(progress[id], 0, 3), offered.current[id] ?? 0);
      if (stars <= old) continue;
      offered.current[id] = stars;
      onReward(id, stars, PAYOUT[stars] - PAYOUT[old]);
    }
  }, [c.earned, onReward, progress]);

  const finished = c.day === 30;
  const day = Math.min(30, c.day + 1);
  const stage = day <= 10 ? 'Запуск мастерской' : day <= 20 ? 'Большие заказы' : 'Подготовка к релизу';
  const event = incident(c);
  const last = c.log[c.log.length - 1];
  const final = ending(c.stats);

  return (
    <section className="santa-startup" aria-label="Управление новогодней мастерской Santa Startup">
      <div className="santa-intro">
        <img src={import.meta.env.BASE_URL + 'winter/gift.svg'} alt="" width="58" height="58" />
        <div><p className="santa-eyebrow">01 / SANTA STARTUP</p>
          <p>Одно решение в день. Сохраните доверие города и запас сил этой зимой.</p></div>
        <span className="santa-wallet">Монеты карты: <strong>{coins}</strong></span>
      </div>
      <div className="santa-calendar">
        <div><strong>{stage}</strong><span>Пройдено дней: {c.day} из 30</span></div>
        <div className="santa-calendar-days" aria-hidden="true">{Array.from({ length: 30 }, (_, i) =>
          <span key={i} className={(i < c.day ? 'is-past' : i === c.day ? 'is-today' : '') + ((i + 1) % 10 === 0 ? ' is-checkpoint' : '')} />)}</div>
        <ul className="santa-checkpoints" aria-label="Контрольные дни и награды">
          {MILESTONES.map(n => {
            const stars = Math.max(c.earned['day-' + n] ?? 0, int(progress['day-' + n], 0, 3));
            return <li key={n}>День {n} · {stars ? STAR_LABELS[stars] : 'награда впереди'}</li>;
          })}
        </ul>
      </div>

      <Board stats={c.stats} />

      {finished ? (
        <div className="santa-incident santa-ending">
          <p className="santa-eyebrow">СЕЗОН ЗАВЕРШЁН · РАНГ {STAR_LABELS[rank(c.stats)].toUpperCase()}</p>
          <h3 ref={heading} tabIndex={-1}>{final.title}</h3>
          <p>{final.note}</p>
          <p className="santa-ending-score">Устойчивость мастерской: {Math.max(0, scoreStats(c.stats))} / 100</p>
          <button type="button" className="btn btn-primary" onClick={restart}>Новый сезон</button>
        </div>
      ) : (
        <div className="santa-incident">
          <p className="santa-eyebrow">ДЕНЬ {String(day).padStart(2, '0')} / 30</p>
          <h3 ref={heading} tabIndex={-1}>{event.title}</h3>
          <p>{event.scene}</p>
          <div className="santa-decisions" aria-label="Выберите одно решение">
            {event.decisions.map((choice, n) => <button key={choice.label} type="button" className="santa-decision" onClick={() => choose(n)}>
              <span className="santa-decision-n" aria-hidden="true">0{n + 1}</span>
              <span className="santa-decision-main"><strong>{choice.label}</strong><span>{choice.detail}</span><Changes delta={choice.delta} /></span>
              <span aria-hidden="true" className="santa-decision-arrow">↗</span>
            </button>)}
          </div>
        </div>
      )}

      <div className="santa-latest" role="status" aria-atomic="true">
        {last && <><strong>Последнее решение: {last.choice}</strong><Changes delta={last.effects} />{last.note && <small>{last.note}</small>}</>}
      </div>
      <details className="santa-rules">
        <summary>Как устроена мастерская</summary>
        <p>Отметки возле решений показывают прямые изменения, а итог под карточкой учитывает проценты и бонусы доверия. Каждые 5 дней на долг начисляется 7%. Нехватка бюджета оплачивается в долг. При высоком доверии и хорошем состоянии команды повторные заказы дают +3 к бюджету, а сильная усталость снижает доверие.</p>
        <p>На 10, 20 и 30 дне система оценивает все пять показателей. Чем устойчивее дела, тем выше награда. Монеты с карты и деньги мастерской не смешиваются. Пройденную награду можно улучшить, но не получить повторно.</p>
      </details>
      {c.log.length > 1 && <details className="santa-rules">
        <summary>Журнал решений ({c.log.length})</summary>
        <ol className="santa-log">{c.log.map((item, index) => <li key={index}><strong>День {index + 1} · {item.title}</strong><span>{item.choice}</span><Changes delta={item.effects} /></li>)}</ol>
      </details>}
    </section>
  );
}
