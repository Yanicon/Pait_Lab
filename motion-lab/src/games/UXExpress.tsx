import { useMemo, useRef, useState } from 'react';
import { canMerge, PERSONAS, rateUX, simulateUX, STEPS, UX_CHAPTERS, UX_LEVELS, type UXFlow, type UXLevel } from './uxExpressData';
import './uxExpress.css';

type Props = {
  onReward: (milestone: string, stars: number, coins: number) => void;
  progress: Record<string, number>;
  coins: number;
  profileId?: string;
};

const normalizeStars = (value: number | undefined) => Number.isFinite(value) ? Math.min(3, Math.max(0, Math.floor(value ?? 0))) : 0;
const iconStars = (value: number) => '★'.repeat(value) + '☆'.repeat(3 - value);

function Puzzle({ level, best, reward }: { level: UXLevel; best: number; reward: (stars: number) => void }) {
  const initial = () => level.start.map(step => [step]);
  const [history, setHistory] = useState<UXFlow[]>(() => [initial()]);
  const [hint, setHint] = useState(false);
  const [submitted, setSubmitted] = useState<ReturnType<typeof rateUX> | null>(null);
  const [change, setChange] = useState('');
  const flow = history[history.length - 1];
  const moves = history.length - 1;
  const stats = useMemo(() => simulateUX(flow, level.persona), [flow, level.persona]);
  const persona = PERSONAS[level.persona];
  const baseline = useMemo(() => simulateUX(level.start.map(step => [step]), level.persona), [level.start, level.persona]);
  const canEdit = moves < level.limit;
  const commit = (next: UXFlow, announcement: string) => {
    if (!canEdit) return;
    setHistory(h => [...h, next]);
    setSubmitted(null);
    setChange(announcement);
  };
  const move = (i: number, j: number) => {
    if (j === i || j < 0 || j >= flow.length) return;
    const updated = [...flow];
    updated.splice(j, 0, ...updated.splice(i, 1));
    commit(updated, 'Блок на позиции ' + (j + 1));
  };
  const merge = (i: number) => {
    if (!flow[i + 1] || !canMerge(flow[i], flow[i + 1])) return;
    commit([...flow.slice(0, i), [...flow[i], ...flow[i + 1]], ...flow.slice(i + 2)], 'Два блока объединены');
  };
  const check = () => {
    const result = rateUX(level, flow, moves);
    setSubmitted(result);
    if (result.stars > best) reward(result.stars);
  };

  return (
    <div className="uxe-puzzle">
      <div className="uxe-brief">
        <p className="uxe-kicker">ЗАКАЗ {level.id.replace('level-', '').padStart(2, '0')} / {UX_LEVELS.length}</p>
        <h3>{level.name}</h3>
        <p>{level.scenario}</p>
        <p><b>{persona.name}</b> · {persona.detail}</p>
      </div>
      <dl className="uxe-metrics" aria-label="Прогноз и цели уровня">
        <div><dt>Время заказа</dt><dd className={stats.time > level.target.time ? 'uxe-over' : ''}>{stats.time} / ≤ {level.target.time} с</dd></div>
        <div><dt>Риск ошибок</dt><dd className={stats.risk > level.target.risk ? 'uxe-over' : ''}>{stats.risk} / ≤ {level.target.risk} балл.</dd></div>
        <div><dt>Правки</dt><dd>{moves} / {level.limit}</dd></div>
      </dl>
      <p className="uxe-mini"><b>Модель завершения заказа: {baseline.completion}% → {stats.completion}%.</b> Не реальные данные магазина.</p>
      <p className="uxe-mini">Для трёх звёзд: ≤ {level.perfect.time} с, ≤ {level.perfect.risk} балл. риска и ≤ {level.par} правок.</p>
      <p className="uxe-mini">Поставь шаги в нужном порядке. Необязательный блок можно убрать, короткие соседние блоки — объединить. Оплата, проверка и подтверждение остаются отдельными.</p>
      <ol className="uxe-flow" aria-label="Редактор заказа">
        {flow.map((group, i) => {
          const label = group.map(s => STEPS[s].name).join(' + ');
          const hasRequired = group.some(s => level.required.includes(s));
          return (
            <li className="uxe-step" key={group.join(',')}>
              <span className="uxe-index" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <div className="uxe-copy">
                <strong>{label}</strong>
                <small>{group.map(s => STEPS[s].note).join(' ')}</small>
                <span className={hasRequired ? 'uxe-lock' : 'uxe-option'}>
                  {group.length > 1 ? 'Один экран · ' : ''}{hasRequired ? 'Обязательно' : 'Необязательно'}
                </span>
              </div>
              <div className="uxe-row-actions" aria-label={`Действия: ${label}`}>
                <button type="button" disabled={!canEdit || i===0} onClick={() => move(i,i-1)} aria-label={`Поднять: ${label}`}>↑</button>
                <button type="button" disabled={!canEdit || i===flow.length-1} onClick={() => move(i,i+1)} aria-label={`Опустить: ${label}`}>↓</button>
                {flow.length > 4 && <select aria-label={`Переместить на позицию: ${label}`} value="" disabled={!canEdit} onChange={(e) => {if (e.target.value !== '') move(i, Number(e.target.value));}}>
                  <option value="" disabled>К позиции</option>
                  {flow.map((_, n) => n===i ? null : <option key={n} value={n}>{n+1}</option>)}
                </select>}
                <button type="button" disabled={!canEdit || !flow[i+1] || !canMerge(group, flow[i+1])} onClick={() => merge(i)} aria-label={`Объединить со следующим: ${label}`}>Объединить ↓</button>
                <button type="button" disabled={!canEdit || hasRequired} onClick={() => commit(flow.filter((_, n) => n !== i), 'Необязательный блок удалён')} aria-label={`Убрать: ${label}`}>Убрать</button>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="uxe-sr" role="status">{change}</div>
      {stats.orderErrors.length > 0 && <p className="uxe-note"><b>Порядок:</b> {stats.orderErrors[0]}.</p>}
      {stats.overload > 0 && <p className="uxe-note"><b>Перегрузка:</b> для этого покупателя лучше разделить хотя бы один большой блок.</p>}
      <div className="uxe-controls">
        <button type="button" className="uxe-main" onClick={check}>Проверить заказ</button>
        <button type="button" disabled={moves === 0} onClick={() => {setHistory(h => h.slice(0,-1));setSubmitted(null);setChange('Последняя правка отменена');}}>Отменить правку</button>
        <button type="button" disabled={moves === 0} onClick={() => {setHistory([initial()]);setSubmitted(null);setChange('Сценарий сброшен');}}>Начать заново</button>
        <button type="button" aria-expanded={hint} onClick={() => setHint(v => !v)}>{hint ? 'Скрыть подсказку' : 'Подсказка'}</button>
      </div>
      {hint && <p className="uxe-hint">{level.hint}</p>}
      {submitted && (
        <div className="uxe-result" role="status">
          {submitted.stars ? (
            <><b>Заказ оформлен: {submitted.stars} из 3 звёзд.</b>{submitted.stars < 3 && ' Попробуй улучшить результат по времени, риску или числу правок.'}</>
          ) : (
            <><b>Заказ ещё не готов.</b>{submitted.missing.length > 0 && ' Верни обязательные шаги.'}
              {submitted.result.orderErrors.length > 0 && ' Исправь порядок.'}
              {submitted.result.time > level.target.time && ' Ускорь оформление.'}
              {submitted.result.risk > level.target.risk && ' Уменьши риск ошибок.'}
              {moves > level.limit && ' Сократи число правок.'}</>
          )}
        </div>
      )}
    </div>
  );
}

function UXExpressShell({ onReward, progress, coins }: Props) {
  const rewardFloor = useRef<Record<string, number>>({});
  const starsFor = (id: string) => Math.max(normalizeStars(progress[id]), rewardFloor.current[id] ?? 0);
  const unlocked = (index: number) => index === 0 || starsFor(UX_LEVELS[index - 1].id) > 0;
  const start = () => {
    const unfinished = UX_LEVELS.findIndex((l,i) => unlocked(i) && starsFor(l.id) === 0);
    return unfinished < 0 ? 29 : unfinished;
  };
  const [active, setActive] = useState(start);
  const [visibleChapter, setVisibleChapter] = useState(() => Math.floor(start()/5));
  const [, bumpRevision] = useState(0);
  const level = UX_LEVELS[active];
  const total = UX_LEVELS.reduce((n,l) => n + starsFor(l.id),0);
  const go = (i: number) => {
    if (!unlocked(i)) return;
    setActive(i);
    setVisibleChapter(Math.floor(i/5));
  };

  return (
    <section className="uxe" aria-label="UX Express">
      <div className="uxe-top">
        <div><p className="uxe-kicker">PAIT LAB / ЗИМНЯЯ ДОСТАВКА</p><h2>UX Express</h2><p>Спроектируй маршрут подарка от выбора до подтверждения.</p></div>
        <div className="uxe-totals" aria-label="Прогресс игры"><span>★ {total} / 90</span><span>{coins} мон.</span></div>
      </div>
      <nav className="uxe-chapters" aria-label="Главы игры">
        {UX_CHAPTERS.map((name, chapter) => (
          <button type="button" key={name} onClick={() => setVisibleChapter(chapter)} aria-pressed={visibleChapter === chapter}>
            <span>{chapter+1}.</span> {name}
          </button>
        ))}
      </nav>
      <nav className="uxe-levels" aria-label="Заказы главы">
        {UX_LEVELS.slice(visibleChapter*5, visibleChapter*5+5).map((l, offset) => {
          const i = visibleChapter*5 + offset, stars = starsFor(l.id);
          return <button type="button" key={l.id} disabled={!unlocked(i)} aria-current={i===active ? 'step':undefined} aria-label={`Заказ ${i+1}: ${l.name}${unlocked(i) ? `, ${stars} звёзд` : ', закрыт'}`} onClick={() => go(i)}>
            <b>{i+1}</b><span aria-hidden="true">{unlocked(i) ? iconStars(stars) : 'Закрыт'}</span>
          </button>;
        })}
      </nav>
      <Puzzle key={level.id} level={level} best={starsFor(level.id)} reward={(stars) => {
        const previous = starsFor(level.id);
        if (stars <= previous) return;
        rewardFloor.current[level.id] = stars;
        onReward(level.id, stars, (stars - previous) * 3 + (previous === 0 ? 2 : 0));
        bumpRevision(n => n + 1);
      }}/>
      {active < UX_LEVELS.length - 1 && unlocked(active + 1) && starsFor(level.id) > 0 && (
        <button className="uxe-main uxe-next" type="button" onClick={() => go(active + 1)}>Следующий заказ →</button>
      )}
    </section>
  );
}
export default function UXExpress(props: Props) {
  return <UXExpressShell key={props.profileId ?? 'local'} {...props} />;
}
