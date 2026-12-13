import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import type { ChristmasGameProps } from '../contract';
import { GameArt, GameButton, Meter, Stars } from '../kit';
import { GAMES_URL } from '../../games/winterRoutes';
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

const RULES = [
  'Выбирайте одно решение в день. Стрелки показывают прямые изменения, итог также зависит от нагрузки и технического долга.',
  'При 0 бюджета, счастья, доверия или энергии либо при 100 техдолга кампания заканчивается. Переживите весь срок, чтобы получить первую звезду.',
  'Для двух звёзд выполните цель главы. Для трёх также сохраните бюджет, счастье, доверие и энергию выше 40, а техдолг ниже 60.',
  'Инструменты расходуют бюджет. Аналитика даёт полный прогноз, исследования раскрывают причины. Отложенные эффекты видны в отдельной вкладке.',
];
type View = 'story' | 'choice' | 'tools' | 'log' | 'queue' | 'rules';
function Stepper({ index, total, setIndex, label }: { index: number; total: number; setIndex: (i: number) => void; label: string }) {
  return <div className="x-santa-stepper" role="group" aria-label={label}
    onKeyDown={e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      setIndex(Math.max(0, Math.min(total - 1, index + (e.key === 'ArrowLeft' ? -1 : 1))));
    }}>
    <GameButton aria-label={label + ': назад'} disabled={index === 0} onClick={() => setIndex(index - 1)}>‹</GameButton>
    <output aria-live="polite" aria-label={label + ': позиция'}>{index + 1} / {total}</output>
    <GameButton aria-label={label + ': вперёд'} disabled={index >= total - 1} onClick={() => setIndex(index + 1)}>›</GameButton>
  </div>;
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
  const [view, setView] = useState<View>('story');
  const [page, setPage] = useState(0);
  const [chapter, setChapter] = useState(s?.stage ?? Math.max(0, p.progress.marks.santa.findIndex(m => !m.stars)));
  const switchView = (tab: View) => { setView(tab); setPage(0); };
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
    setAsk(null); switchView('story'); showCatalog(false);
  };
  const open = (stage: number) => {
    if (s?.stage === stage && !s.end) { switchView('story'); showCatalog(false); return; }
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
    switchView('story');
    save(next);
  };
  const atCatalog = catalog || !s || !current;
  const stage = atCatalog ? chapter : s.stage;
  const openChapter = unlocked(p.progress, stage);
  const title = NAMES[stage];
  const precise = !!s?.todayTools.includes('analytics');
  const reviewed = !!s?.todayTools.includes('research');
  const tested = !!s?.todayTools.includes('ab');
  const tab = (id: View, label: string) => <GameButton aria-pressed={view === id || (id === 'story' && view === 'choice')} onClick={() => switchView(id)}>{label}</GameButton>;
  const resume = () => { switchView('story'); showCatalog(false); };
  return <div className="x-santa" data-motion={animate} data-layout={atCatalog ? 'library' : 'active'}>
    <Office state={atCatalog ? null : s} stage={stage} role={atCatalog ? 'santa' : current.role} animated={animate} />
    <div className="x-santa-top">
      <div><p className="x-kicker">{atCatalog ? 'СЕВЕРНЫЙ ПОЛЮС · 01' : 'ГЛАВА ' + (stage + 1) + ' / 10 · ДЕНЬ ' + s.day + ' / ' + TURNS[stage]}</p><b>{atCatalog ? 'Santa Startup' : title}</b></div>
      {!atCatalog && <GameButton onClick={() => { setChapter(stage); setAsk(null); showCatalog(true); }}>Все кампании</GameButton>}
    </div>

    {!atCatalog && <div className="x-santa-meters" aria-label="Ресурсы мастерской">{s.r.map((v, i) => <Meter key={METRICS[i]} label={METRICS[i]} value={v} max={100} valueLabel={String(v)}
      tone={i === 4 ? (v >= 60 ? 'warn' : 'normal') : (v <= 30 ? 'warn' : v >= 75 ? 'success' : 'normal')} />)}</div>}

    <section className="x-santa-hud" aria-label={atCatalog ? 'Кампании мастерской' : 'Управление мастерской'}>
      {atCatalog ? <div className="x-santa-screen x-santa-library">
        {ask === null ? <>
          <div className="x-santa-plate"><span>АРХИВ ГЛАВ · {TURNS[stage]} ДНЕЙ</span><Stars count={p.progress.marks.santa[stage].stars}/></div>
          <div className="x-santa-copy" aria-live="polite"><h2>{title}</h2><p>{openChapter ? stageSummary(stage) : 'Откроется после завершения предыдущей главы.'}</p></div>
          <div className="x-santa-footer">
            <Stepper index={chapter} total={NAMES.length} setIndex={setChapter} label="Главы" />
            <GameButton className="x-santa-campaign" primary disabled={!openChapter || p.paused} onClick={() => open(stage)}>{!openChapter ? 'Закрыто' : s?.stage === stage && !s.end ? 'Продолжить' : 'Начать'}</GameButton>
            {s && s.stage !== stage && <GameButton onClick={resume}>К попытке</GameButton>}
          </div>
        </> : <>
          <div className="x-santa-copy"><h2>Начать другую кампанию?</h2><p>Новая попытка заменит текущую. Полученные звёзды и достижения останутся.</p></div>
          <div className="x-santa-footer"><GameButton primary onClick={() => play(ask)}>Начать новую</GameButton><GameButton onClick={() => setAsk(null)}>Отмена</GameButton></div>
        </>}
      </div> : completed ? <div className="x-santa-screen x-santa-result">
        <div className="x-santa-plate"><span>ИТОГ · {completed.score} / 100 · {s.log.length} СОБЫТИЙ</span><Stars count={completed.stars}/></div>
        <div className="x-santa-copy"><h2 ref={eventTitle} tabIndex={-1}>{completed.title}</h2><p>{completed.why}</p></div>
        <div className="x-santa-footer">
          <GameButton primary onClick={() => play(s.stage, true)}>Повторить</GameButton>
          <GameButton onClick={() => play(s.stage)}>Новый порядок</GameButton>
          {completed.stars > 0 && s.stage < 9 && unlocked(p.progress, s.stage + 1) && <GameButton onClick={() => play(s.stage + 1)}>Следующая глава</GameButton>}
          <a className="x-button" href={GAMES_URL}>На карту</a>
        </div>
      </div> : <>
        <nav className="x-santa-tabs" aria-label="Пульт мастерской">{tab('story','День')}{tab('tools','Методы')}{tab('log','Журнал')}{tab('queue','План')}{tab('rules','Правила')}</nav>
        {view === 'story' && <div className="x-santa-screen x-santa-incident">
          <div className="x-santa-plate"><span>{ROLES[current.role]}</span><span>{current.choices.length} решения</span></div>
          <div className="x-santa-copy x-santa-event" key={s.card}><h2 ref={eventTitle} tabIndex={-1}>{current.title}</h2><p>{current.scene}</p></div>
          <div className="x-santa-footer"><GameButton primary onClick={() => switchView('choice')}>Выбрать решение →</GameButton></div>
        </div>}
        {view === 'choice' && (() => {
          const choice = current.choices[page];
          const shown = precise ? gap(estimate(s, choice), s.r) : reviewed ? choice.delta.map((n, i) => n + hidden(s, choice)[i]) as unknown as Resources : choice.delta;
          return <div className="x-santa-screen">
            <div className="x-santa-plate"><span>{current.title}</span><span>{precise ? 'Полный прогноз' : reviewed ? 'После исследования' : 'Прямой эффект'}</span></div>
            <div className="x-santa-copy" aria-live="polite"><h2>{choice.label}</h2>
              <DeltaLabels values={shown} mode={precise || reviewed ? 'exact' : tested ? 'split' : 'direction'} alternative={1}/>
              {choice.chain && <small>Возможен отложенный эффект.</small>}
            </div>
            <div className="x-santa-footer"><Stepper index={page} total={current.choices.length} setIndex={setPage} label="Решения" />
              <GameButton className="x-santa-choice" primary onClick={() => decide(page)} disabled={p.paused}>Принять</GameButton>
              <GameButton onClick={() => switchView('story')}>К событию</GameButton>
            </div>
          </div>;
        })()}
        {view === 'tools' && (() => {
          const id = TOOL_IDS[page], tool = TOOLS[id];
          const disabled = p.paused || s.todayTools.length >= 2 || s.todayTools.includes(id) || s.available[id] < 1 || s.r[0] <= tool.price || (id === 'negotiate' && current.choices.length === 4);
          return <div className="x-santa-screen x-santa-toolbox">
            <div className="x-santa-plate"><span>−{tool.price} бюджета · осталось {s.available[id]}</span><span>{s.todayTools.length} / 2 сегодня</span></div>
            <div className="x-santa-copy" aria-live="polite"><h2>{tool.label}</h2><p>{tool.info}</p></div>
            <div className="x-santa-footer"><Stepper index={page} total={TOOL_IDS.length} setIndex={setPage} label="Методы" />
              <GameButton aria-label={tool.label} primary disabled={disabled} onClick={() => useTool(id)}>Применить</GameButton>
            </div>
          </div>;
        })()}
        {view === 'log' && (() => {
          const row = s.log.at(-1 - page);
          return <div className="x-santa-screen x-santa-journal">
            <div className="x-santa-plate"><span>ЖУРНАЛ РЕШЕНИЙ</span>{row && <span>День {row.day}</span>}</div>
            <div className="x-santa-copy" aria-live="polite">{row ? <><h2>{row.incident}</h2><p>{row.choice}. {row.note}</p><DeltaLabels values={row.actual}/></> : <h2>Пока нет записей</h2>}</div>
            {row && <div className="x-santa-footer"><Stepper index={page} total={s.log.length} setIndex={setPage} label="Записи" /></div>}
          </div>;
        })()}
        {view === 'queue' && (() => {
          const entries = [
            { title: 'Цель главы', text: stageSummary(stage) },
            ...s.inbox.map(text => ({ title: 'Отложенный эффект', text })),
            ...s.active.map(x => ({ title: 'Ожидается в день ' + x.due, text: precise ? x.note : 'Последствие принятого решения. Аналитика покажет подробности.' })),
          ];
          return <div className="x-santa-screen">
            <div className="x-santa-plate"><span>ПЛАН И ПОСЛЕДСТВИЯ</span></div>
            <div className="x-santa-copy" aria-live="polite"><h2>{entries[page].title}</h2><p>{entries[page].text}</p></div>
            <div className="x-santa-footer"><Stepper index={page} total={entries.length} setIndex={setPage} label="План" /></div>
          </div>;
        })()}
        {view === 'rules' && <div className="x-santa-screen">
          <div className="x-santa-plate"><span>ПАМЯТКА СМЕНЫ</span></div>
          <div className="x-santa-copy" aria-live="polite"><h2>Как играть</h2><p>{RULES[page]}</p></div>
          <div className="x-santa-footer"><Stepper index={page} total={RULES.length} setIndex={setPage} label="Правила" /></div>
        </div>}
      </>}
    </section>
  </div>;
}
