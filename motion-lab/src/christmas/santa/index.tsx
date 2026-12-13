import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { ChristmasGameProps } from '../contract';
import { GameArt, GameButton, GameDialog, Meter, Panel, ResultPanel, Stars } from '../kit';
import { GOALS, NAMES, ROLES, TURNS, type Resources, type Role } from './events';
import { choose, currentCard, estimate, finishAwards, hidden, METRICS, restore, spend, start, TOOL_IDS, TOOLS, type State, type ToolId } from './engine';
import './santa.css';

const CAST: Record<Role, string> = { santa: 'santa', elf: 'developer', ivy: 'stakeholder', deer: 'analyst', snow: 'support' };
const describe = (n: number) => n > 0 ? '+' + n : '−' + Math.abs(n);
const gap = (a: Resources, b: Resources) => a.map((n, i) => n - b[i]) as unknown as Resources;
const stageSummary = (stage: number) => GOALS[stage].map(([i, n, sign]) => METRICS[i] + ' ' + (sign === 'min' ? '≥' : '≤') + ' ' + n).join(' · ');
const unlocked = (p: ChristmasGameProps['progress'], n: number) => n === 0 || p.marks.santa[n - 1].stars > 0;
const newSeed = () => {
  const values = new Uint32Array(2);
  globalThis.crypto?.getRandomValues(values);
  return [values[0] || (Math.random() * 2 ** 32) >>> 0, values[1] || (Math.random() * 2 ** 32) >>> 0];
};
function DeltaLabels({ values, mode = 'exact', alternative }: { values: Resources; mode?: 'exact' | 'direction' | 'split'; alternative?: number }) {
  const nonzero = values.map((n, i) => [n, i]).filter(([n]) => n);
  if (!nonzero.length) return <small>Без изменения показателей</small>;
  return <span className="x-santa-changes">{nonzero.map(([n, i]) => {
    const good = i === 4 ? n < 0 : n > 0;
    const value = mode === 'direction' || (mode === 'split' && alternative !== i)
      ? (n > 0 ? '↑' : '↓') : describe(n);
    return <span className="x-santa-chip" data-good={good} key={i}>{METRICS[i]} {value}</span>;
  })}</span>;
}

function Office({ state, stage, role, animated }: { state: State | null; stage: number; role: Role; animated: boolean }) {
  const alert = state && state.r[4] >= 55;
  const tired = state && state.r[3] <= 40;
  const cheer = state && state.r[1] >= 75;
  return <figure className="x-santa-office" data-motion={animated} data-alert={!!alert} data-tired={!!tired} data-cheer={!!cheer}
    aria-label="Новогодний офис: состояние команды отражается в окружении">
    <GameArt name="santa-office" eager className="x-santa-office-bg" />
    <div className="x-santa-glow" aria-hidden="true" />
    <div className="x-santa-snow" aria-hidden="true">{Array.from({ length: 10 }, (_, i) =>
      <i key={i} style={{ left: (i * 13 + 19) % 98 + '%', animationDelay: -i * .53 + 's', animationDuration: 4 + i % 4 + 's' }} />)}</div>
    <GameArt name="elf" className="x-santa-elf" />
    <GameArt name="gift" className="x-santa-gift" />
    <GameArt key={role} name={CAST[role]} className="x-santa-speaker" />
    <figcaption className="x-santa-office-card">
      <b>{state ? ROLES[role] : 'Штаб Деда Мороза'}</b>
      <span>{state ? (tired ? 'Команда устала' : alert ? 'Сбой в мастерской' : cheer ? 'Город ждёт рейс' : 'Смена в работе') : NAMES[stage]}</span>
    </figcaption>
  </figure>;
}

function CampaignList({ active, p, onOpen, continueRun }: {
  active: State | null; p: ChristmasGameProps; onOpen: (n: number) => void; continueRun: () => void;
}) {
  return <Panel title="Кампании мастерской" kicker="10 ГЛАВ · ДО 30 ЗВЁЗД" className="x-santa-library">
    {active && <div className="x-santa-resume">
      <span><b>{NAMES[active.stage]}</b> · {active.end ? 'Итоги' : 'День ' + active.day + ' из ' + TURNS[active.stage]}</span>
      <GameButton primary onClick={continueRun}>{active.end ? 'Открыть итоги' : 'Продолжить'}</GameButton>
    </div>}
    <ul className="x-santa-grid">{NAMES.map((title, i) => {
      const open = unlocked(p.progress, i), state = p.progress.marks.santa[i];
      return <li key={title}>
        <GameButton className="x-santa-campaign" onClick={() => onOpen(i)} disabled={!open || p.paused}>
          <span className="x-santa-chapter">ГЛАВА {String(i + 1).padStart(2, '0')} · {TURNS[i]} ДНЕЙ</span>
          <b>{title}</b><span>{stageSummary(i)}</span>
          {open ? <Stars count={state.stars}/> : <small>Откроется после завершения предыдущей главы</small>}
        </GameButton>
      </li>;
    })}</ul>
  </Panel>;
}

export default function SantaStartup(props: ChristmasGameProps) {
  return <Startup key={props.profileId} {...props} />;
}
function Startup(p: ChristmasGameProps) {
  const [s, set] = useState<State | null>(() => {
    const v = restore(p.draft);
    return v && unlocked(p.progress, v.stage) ? v : null;
  });
  const stateRef = useRef(s);
  const [catalog, showCatalog] = useState(!s);
  const [ask, setAsk] = useState<number | null>(null);
  const [showRules, setRules] = useState(false);
  const motionReduced = useReducedMotion();
  const animate = p.settings.motion && !motionReduced && !p.paused;
  const eventTitle = useRef<HTMLHeadingElement>(null);
  const current = s && currentCard(s);
  const completed = s?.end;
  const sent = useRef(new Set<string>());
  const triggerFocus = useRef(false);
  useEffect(() => {
    if (!s || catalog || !triggerFocus.current) return;
    triggerFocus.current = false;
    eventTitle.current?.focus({ preventScroll: true });
    const pos = eventTitle.current?.getBoundingClientRect();
    if (pos && (pos.top < 0 || pos.bottom > window.innerHeight)) {
      eventTitle.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }, [s?.day, s?.run, completed, catalog]);

  useEffect(() => {
    if (!s) return;
    for (const item of s.spent) if (!sent.current.has(item.id)) {
      sent.current.add(item.id);
      p.commit({ runId: item.id, counters: { santa_tools: 1, ...(item.research ? { santa_research_tools: 1 } : {}) } });
    }
    const finish = s.run + '-finish';
    if (s.end && !sent.current.has(finish)) {
      sent.current.add(finish);
      p.commit({ runId: finish, marks: s.end.stars ? [{ stage: s.stage, stars: s.end.stars, score: s.end.score }] : [],
        award: finishAwards(s), counters: { santa_campaign_runs: 1 } });
    }
  }, [s, p.commit]);

  const save = (next: State) => {
    stateRef.current = next;
    p.saveDraft(next);
    set(next);
  };
  const play = (stage: number, same = false) => {
    if (p.paused || !unlocked(p.progress, stage)) return;
    const [seed, entropy] = newSeed();
    const id = 'santa-' + Date.now().toString(36) + '-' + entropy.toString(36);
    p.sound('select');
    save(start(stage, same && s ? s.seed : seed, id));
    triggerFocus.current = true;
    setAsk(null); showCatalog(false);
  };
  const open = (stage: number) => {
    if (s?.stage === stage && !s.end) { showCatalog(false); return; }
    if (s && !s.end && s.log.length) setAsk(stage);
    else play(stage);
  };
  const useTool = (id: ToolId) => {
    if (!s || stateRef.current !== s || p.paused) return;
    const next = spend(s, id);
    if (next === s) return;
    p.sound('select');
    save(next);
  };
  const decide = (i: number) => {
    if (!s || stateRef.current !== s || p.paused) return;
    const next = choose(s, i);
    if (next === s) return;
    p.sound(next.end ? (next.end.stars ? 'reward' : 'error') : 'confirm');
    triggerFocus.current = true;
    save(next);
  };
  if (catalog || !s || !current) return (
    <div className="x-santa" data-motion={animate}>
      <Office state={s} stage={s?.stage ?? 0} role="santa" animated={animate} />
      <CampaignList active={s} p={p} onOpen={open} continueRun={() => showCatalog(false)} />
      {ask !== null && <GameDialog title="Начать другую кампанию?" onClose={() => setAsk(null)}>
        <p>Текущая незавершённая попытка заменится. Уже полученные звёзды и достижения останутся.</p>
        <div className="x-actions"><GameButton primary onClick={() => play(ask)}>Начать новую</GameButton><GameButton onClick={() => setAsk(null)}>Оставить текущую</GameButton></div>
      </GameDialog>}
    </div>
  );

  const latest = s.log.at(-1), precise = s.todayTools.includes('analytics'), reviewed = s.todayTools.includes('research'), tested = s.todayTools.includes('ab');
  return <div className="x-santa" data-motion={animate}>
    <div className="x-santa-top">
      <GameButton onClick={() => showCatalog(true)}>Все кампании</GameButton>
      <div><p className="x-kicker">ГЛАВА {s.stage + 1} / 10 · ДЕНЬ {s.day} / {TURNS[s.stage]}</p><b>{NAMES[s.stage]}</b></div>
      <GameButton onClick={() => setRules(true)}>Как играть</GameButton>
    </div>
    <div className="x-santa-meters" aria-label="Ресурсы мастерской">{s.r.map((v, i) => <Meter key={METRICS[i]} label={METRICS[i]} value={v} max={100}
      tone={i === 4 ? (v >= 60 ? 'warn' : 'normal') : (v <= 30 ? 'warn' : v >= 75 ? 'success' : 'normal')} />)}</div>
    <div className="x-santa-goal">Цель главы: <strong>{stageSummary(s.stage)}</strong></div>
    <Office state={s} stage={s.stage} role={current.role} animated={animate} />

    {completed ? <>
      <h2 className="x-santa-sr" ref={eventTitle} tabIndex={-1}>Итог кампании</h2>
      <ResultPanel title={completed.title} stars={completed.stars} retry={() => play(s.stage, true)}
        next={completed.stars > 0 && s.stage < 9 && unlocked(p.progress, s.stage + 1) ? () => play(s.stage + 1) : undefined}>
        <p>{completed.why}</p>
        <p>Качество управления: <strong>{completed.score} / 100</strong> · решено событий: <strong>{s.log.length}</strong>.</p>
      </ResultPanel>
      <GameButton onClick={() => play(s.stage)}>Повторить с новым порядком событий</GameButton>
    </> : <div className="x-santa-play">
      <Panel kicker={ROLES[current.role]} className="x-santa-incident">
        <div className="x-santa-event" key={s.card}>
          <h2 ref={eventTitle} tabIndex={-1}>{current.title}</h2><p>{current.scene}</p>
          <ul className="x-santa-options" aria-label="Решения">
            {current.choices.map((choice, i) => {
              const shown = precise ? gap(estimate(s, choice), s.r) : reviewed ? choice.delta.map((n, a) => n + hidden(s, choice)[a]) as unknown as Resources : choice.delta;
              return <li key={choice.label}><GameButton className="x-santa-choice" onClick={() => decide(i)} disabled={p.paused}>
                <span className="x-santa-chapter">0{i + 1}</span><b>{choice.label}</b>
                <DeltaLabels values={shown} mode={precise || reviewed ? 'exact' : tested ? 'split' : 'direction'} alternative={1}/>
                {precise && <small>Прогноз включает обслуживание и нагрузку после решения.</small>}
                {choice.chain && <small>Возможен отложенный эффект</small>}
              </GameButton></li>;
            })}
          </ul>
        </div>
      </Panel>
      <Panel title="Инструменты" className="x-santa-toolbox">
        <p>До двух на день. Стоимость списывается сразу.</p>
        <ul className="x-santa-tools">{TOOL_IDS.map(id => {
          const tool = TOOLS[id], disabled = p.paused || s.todayTools.length >= 2 || s.todayTools.includes(id)
            || s.available[id] < 1 || s.r[0] <= tool.price || (id === 'negotiate' && current.choices.length === 4);
          return <li key={id}><GameButton onClick={() => useTool(id)} disabled={disabled}>
            <strong>{tool.label}</strong><span>−{tool.price} бюджета · осталось {s.available[id]}</span>
          </GameButton><small>{tool.info}</small></li>;
        })}</ul>
      </Panel>
    </div>}
    <div className="x-santa-feedback" role="status" aria-atomic="true">
      {latest && <div><b>День {latest.day}: {latest.choice}</b><p>{latest.note}</p><DeltaLabels values={latest.actual} /></div>}
      {s.inbox.map((text, i) => <p key={i}><strong>Отложенный эффект:</strong> {text}</p>)}
    </div>
    <div className="x-santa-bottom">
      <Panel title="Ожидаемые последствия"><p>События с применением к конкретному дню. Одно последствие срабатывает только один раз.</p>
        {s.active.length ? <ul>{s.active.map(x => <li key={x.id}><strong>День {x.due}</strong>: {precise ? x.note : 'Ожидаем последствие принятого решения'}</li>)}</ul> : <p>Запланированных последствий нет.</p>}
      </Panel>
      <Panel title="Журнал решений"><p>Записи не исчезают при обновлении страницы.</p>
        {s.log.length ? <ol className="x-santa-journal">{[...s.log].reverse().map(x => <li key={x.day}><b>День {x.day} · {x.incident}</b><span>{x.choice}. {x.note}</span><DeltaLabels values={x.actual}/></li>)}</ol> : <p>Примите первое решение.</p>}
      </Panel>
    </div>

    {showRules && <GameDialog title="Правила Santa Startup" onClose={() => setRules(false)}>
      <p>Проводите каждый день мастерской, выбирая одно решение. Стрелки показывают прямые изменения, фактические показатели также зависят от загрузки и технического долга. При значении 0 в бюджете, счастье, доверии или энергии либо техдолге 100 кампания заканчивается.</p>
      <p>1 звезда — пережить весь срок. 2 — выполнить цель главы. 3 — выполнить цель, сохранить бюджет, счастье, доверие и энергию выше 40, а техдолг ниже 60. Следующая глава открывается с одной звезды.</p>
      <p>Инструменты расходуют бюджет. Аналитика даёт полный прогноз, исследования вскрывают причины, а отложенные эффекты видны в отдельном списке. Данные в сценариях вымышлены.</p>
    </GameDialog>}
  </div>;
}
