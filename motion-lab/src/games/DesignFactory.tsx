import { useEffect, useReducer, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { inspect, parts, scoreShift, shifts, stations } from './designFactoryData';
import type { Order, Piece, Shift } from './designFactoryData';
import './designFactory.css';

type Props = {
  onReward: (milestone: string, stars: number, coins: number) => void;
  progress: Record<string, number>;
  coins: number;
  profileId?: string;
};
type Phase = 'ready' | 'working' | 'paused' | 'done';
type State = {
  shift: Shift; phase: Phase; deadline: number; left: number; queue: readonly Order[];
  activeId: string; cursor: number; draft: (Piece | null)[]; spacing: number | null;
  passed: boolean; done: number; errors: number; combo: number; bestCombo: number;
  bonus: number; helper: boolean; bad: number[]; badSpacing: boolean; note: string;
};
type Action =
  | { type: 'start'; shift: Shift; now: number }
  | { type: 'tick' | 'pause' | 'resume' | 'check' | 'deliver'; now: number }
  | { type: 'finish' | 'helper' }
  | { type: 'open'; id: string }
  | { type: 'station'; station: number }
  | { type: 'piece'; piece: Piece }
  | { type: 'spacing'; spacing: number };
const WARNING_SECONDS = 12;
const ASSIST_REQUIRED = 60;
const empty = (length: number) => Array<Piece | null>(length).fill(null);
const currentOrder = (state: State) => state.queue.find(o => o.id === state.activeId);
function initial(shift: Shift): State {
  return {
    shift, phase: 'ready', deadline: 0, left: shift.seconds * 1000, queue: shift.orders,
    activeId: shift.orders[0].id, cursor: 0, draft: empty(shift.orders[0].parts.length),
    spacing: null, passed: false, done: 0, errors: 0, combo: 0, bestCombo: 0,
    bonus: 0, helper: false, bad: [], badSpacing: false, note: '',
  };
}
const finish = (state: State): State => ({ ...state, phase: 'done' });
function activate(state: State, order: Order): State {
  return {
    ...state, activeId: order.id, cursor: 0, draft: empty(order.parts.length),
    spacing: null, passed: false, bad: [], badSpacing: false, note: '',
  };
}
function reducer(state: State, action: Action): State {
  if (action.type === 'start') {
    return { ...initial(action.shift), phase: 'working', deadline: action.now + action.shift.seconds * 1000 };
  }
  if (action.type === 'resume' && state.phase === 'paused') return { ...state, phase: 'working', deadline: action.now + state.left };
  if (state.phase !== 'working') return state;
  if ('now' in action) {
    const left = Math.max(0, state.deadline - action.now);
    state = { ...state, left };
    if (left === 0) return finish(state);
  }
  const order = currentOrder(state);
  if (!order) return finish(state);
  switch (action.type) {
    case 'tick': return state;
    case 'pause': return { ...state, phase: 'paused' };
    case 'finish': return state.done >= state.shift.goal ? finish(state) : state;
    case 'open': {
      const proposed = state.queue.slice(0, 3).find(o => o.id === action.id);
      if (!proposed || proposed.id === order.id) return state;
      return activate(state, proposed);
    }
    case 'station':
      return action.station < 0 || action.station >= order.parts.length ? state : { ...state, cursor: action.station };
    case 'piece': {
      if (!(parts[state.cursor] as readonly Piece[]).includes(action.piece)) return state;
      const draft = [...state.draft];
      draft[state.cursor] = action.piece;
      const next = draft.findIndex((value, i) => value === null && i > state.cursor);
      return {
        ...state, draft, cursor: next === -1 ? state.cursor : next, passed: false,
        bad: state.bad.filter(i => i !== state.cursor), note: '',
      };
    }
    case 'spacing':
      return ![8, 16, 24].includes(action.spacing) ? state : { ...state, spacing: action.spacing, passed: false, badSpacing: false, note: '' };
    case 'helper': {
      if (state.helper || state.passed) return state;
      return {
        ...state, helper: true, draft: [...order.parts], spacing: order.spacing, passed: false,
        bad: [], badSpacing: false, note: 'Линтер собрал один заказ. Проверьте макет в QA.',
      };
    }
    case 'check': {
      if (state.passed) return state;
      if (state.draft.some(value => value === null) || state.spacing === null) {
        return { ...state, note: 'Добавьте детали во все слоты и выберите отступ. За незаконченный макет штрафа нет.' };
      }
      const result = inspect(order, state.draft, state.spacing);
      if (result.wrong.length || result.wrongSpacing) {
        const left = Math.max(0, state.left - 3000);
        const failed: State = {
          ...state, badSpacing: result.wrongSpacing,
          bad: result.wrong, left, deadline: state.deadline - 3000, errors: state.errors + 1,
          combo: 0, cursor: result.wrong[0] ?? state.cursor,
          note: 'QA вернул макет. Исправьте отмеченные позиции. Штраф: 3 секунды.',
        };
        return left === 0 ? finish(failed) : failed;
      }
      return { ...state, passed: true, bad: [], badSpacing: false, note: 'QA пройден. Отправьте макет разработчикам.' };
    }
    case 'deliver': {
      if (!state.passed) return state;
      const queue = state.queue.filter(item => item.id !== order.id);
      const bonus = order.priority !== undefined && state.left >= (state.shift.seconds - order.priority) * 1000 ? 1 : 0;
      const combo = state.combo + 1;
      const completed: State = {
        ...state, queue, done: state.done + 1, bonus: state.bonus + bonus, combo,
        bestCombo: Math.max(state.bestCombo, combo),
      };
      if (!queue.length) return finish(completed);
      return {
        ...activate(completed, queue[0]),
        note: bonus ? 'Макет в разработке. Срочный заказ сдан вовремя!' : 'Макет в разработке. На ленте следующий заказ.',
      };
    }
    default: return state;
  }
}
function clock(ms: number) {
  const secs = Math.max(0, Math.ceil(ms / 1000));
  return '0' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
}
function Stars({ count }: { count: number }) {
  return <span className="df-stars" aria-label={`Звёзды: ${count} из 3`}>{'★'.repeat(count)}<span aria-hidden="true">{'☆'.repeat(3 - count)}</span></span>;
}

export default function DesignFactory({ onReward, progress, coins, profileId }: Props) {
  const [picked, setPicked] = useState(0);
  const [state, dispatch] = useReducer(reducer, shifts[0], initial);
  const run = useRef(0);
  const paidRun = useRef(-1);
  const board = useRef<HTMLDivElement>(null);
  const finishTitle = useRef<HTMLHeadingElement>(null);
  const shift = shifts[picked];
  const order = currentOrder(state);
  const stars = scoreShift(state.shift.goal, state.done, state.errors, state.bestCombo);
  const canAssist = coins >= ASSIST_REQUIRED || Boolean(progress['shift-1']);
  const working = state.phase === 'working';
  const full = state.phase === 'working' || state.phase === 'paused';
  const next = shifts[picked + 1];
  const unlocked = (index: number) => index === 0 || Boolean(progress[shifts[index - 1].id]) || (state.phase === 'done' && stars > 0 && state.shift === shifts[index - 1]);
  const start = (index: number) => {
    if (!unlocked(index)) return;
    run.current += 1;
    setPicked(index);
    dispatch({ type: 'start', shift: shifts[index], now: performance.now() });
  };

  useEffect(() => {
    if (!working) return;
    const interval = window.setInterval(() => dispatch({ type: 'tick', now: performance.now() }), 180);
    return () => window.clearInterval(interval);
  }, [working]);

  useEffect(() => { if (working) board.current?.focus(); }, [working]);
  useEffect(() => {
    if (state.phase !== 'done') return;
    finishTitle.current?.focus();
    if (paidRun.current === run.current || !stars || stars <= (progress[state.shift.id] ?? 0)) return;
    paidRun.current = run.current;
    onReward(state.shift.id, stars, (6 + state.bonus) * stars);
  }, [state, stars, onReward, progress]);

  const keyboard = (event: KeyboardEvent) => {
    if (!working || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.code === 'KeyQ') {
      event.preventDefault();
      dispatch({ type: 'check', now: performance.now() });
    } else if (event.code === 'KeyE') {
      event.preventDefault();
      dispatch({ type: 'deliver', now: performance.now() });
    } else if (event.code === 'KeyP') {
      event.preventDefault();
      dispatch({ type: 'pause', now: performance.now() });
    } else if (/^Digit[123]$/.test(event.code)) {
      event.preventDefault();
      dispatch({ type: 'piece', piece: parts[state.cursor][Number(event.code.at(-1)) - 1] });
    } else if (/^Digit[456]$/.test(event.code)) {
      event.preventDefault();
      dispatch({ type: 'spacing', spacing: [8, 16, 24][Number(event.code.at(-1)) - 4] });
    }
  };

  return (
    <section className="df-game" aria-label="Design Factory" data-running={full}>
      <header className="df-hero">
        <div>
          <div className="df-index"><span>❄</span> ЗИМНЯЯ СМЕНА · СБОРОЧНАЯ ЛИНИЯ</div>
          <h2>Design Factory</h2>
          <p>Пока не пробили куранты: соберите макеты по брифам, проверьте отступы и передайте заказы в разработку.</p>
        </div>
        <div className="df-hero-art" aria-hidden="true"><i /><i /><i /><i /><b>QA<br />✓</b></div>
      </header>

      {!full && <div className="df-shifts" aria-label="Выбрать смену">
        {shifts.map((item, index) => {
          const open = unlocked(index);
          return <button className="df-shift" type="button" key={item.id} disabled={!open} aria-pressed={picked === index}
            onClick={() => setPicked(index)}>
            <span className="df-index">СМЕНА 0{index + 1} {!open && '· ЗАКРЫТА'}</span>
            <b>{item.name}</b>
            <span>План: {item.goal} · {item.seconds} с</span>
            <Stars count={Math.max(progress[item.id] ?? 0, state.phase === 'done' && state.shift.id === item.id ? stars : 0)} />
          </button>;
        })}
      </div>}

      {!full && (state.phase === 'ready' || state.shift !== shift) && <div className="df-intro">
        <div><h3>{shift.name}</h3><p>{shift.detail}</p><p>Бриф → детали → отступ → QA → разработка.</p></div>
        <button className="df-primary" type="button" onClick={() => start(picked)}>Начать смену</button>
      </div>}

      {state.phase === 'done' && state.shift === shift && <div className="df-results" aria-live="polite">
        <div><div className="df-index">ТАБЕЛЬ · {state.shift.name.toUpperCase()}</div>
          <h3 tabIndex={-1} ref={finishTitle}>{stars ? 'Смена закрыта' : 'План не выполнен'}</h3>
          <Stars count={stars} />
          <p>В разработке: {state.done}/{state.shift.goal} · Ошибок QA: {state.errors} · Рекорд серии: {state.bestCombo}</p>
          <p>{stars ? 'Монеты начисляются за новый лучший результат смены.' : 'Сверяйтесь с брифом. QA подскажет, какие позиции исправить.'}</p>
        </div>
        <div className="df-results-actions">
          <button type="button" onClick={() => start(picked)}>Повторить смену</button>
          {next && unlocked(picked + 1) && <button className="df-primary" type="button" onClick={() => start(picked + 1)}>Следующая смена →</button>}
        </div>
      </div>}

      {full && order && <div className="df-board" ref={board} tabIndex={-1} onKeyDown={keyboard}>
        <div className="df-dashboard">
          <div><span className="df-index">ТАЙМЕР</span><strong className={state.left < WARNING_SECONDS * 1000 ? 'df-urgent' : ''}>{clock(state.left)}</strong></div>
          <div><span className="df-index">В РАЗРАБОТКЕ</span><strong>{state.done}<small>/{state.shift.goal}</small></strong></div>
          <div><span className="df-index">СЕРИЯ</span><strong>×{state.combo}<small> · QA {state.errors}</small></strong></div>
          {working ? (
            <button type="button" aria-label="Поставить смену на паузу"
              onClick={() => dispatch({ type: 'pause', now: performance.now() })}>Пауза</button>
          ) : <span className="df-index">ПАУЗА</span>}
        </div>

        {!working ? <div className="df-paused">
          <h3>Лента остановлена</h3><p>Время и макет сохранены до продолжения.</p>
          <button type="button" className="df-primary" onClick={() => dispatch({ type: 'resume', now: performance.now() })}>Продолжить смену</button>
        </div> : <>
          <div className="df-queue-head"><span className="df-index">ЛЕНТА · {state.queue.length} НА ОЧЕРЕДИ</span><span className="df-index">МАКЕТЫ СОБИРАЮТСЯ ПО ОДНОМУ</span></div>
          <div className="df-queue" aria-label="Ближайшие заказы">
            {state.queue.slice(0, 3).map(item => {
              const isUrgent = item.priority !== undefined && state.left >= (state.shift.seconds - item.priority) * 1000;
              const canSwitch = item.id === order.id || (state.draft.every(value => value === null) && state.spacing === null);
              return <button key={item.id} className="df-ticket" type="button" aria-pressed={item.id === order.id} disabled={!canSwitch}
                onClick={() => dispatch({ type: 'open', id: item.id })}>
                <span className="df-index">{item.id} · {item.team}</span>
                <b>{item.title}</b>
                {isUrgent && <span className="df-urgent">Срочно · {Math.ceil((state.left - (state.shift.seconds - item.priority!) * 1000) / 1000)} с</span>}
              </button>;
            })}
          </div>

          <div className="df-workbench">
            <aside className="df-brief" aria-labelledby="df-order-heading">
              <div className="df-index">01 / БРИФ · {order.id}</div>
              <h3 id="df-order-heading">{order.title}</h3>
              <dl>{order.parts.map((piece, i) => <div key={stations[i]}><dt>{stations[i]}</dt><dd>{piece}</dd></div>)}
                <div><dt>Отступ</dt><dd>{order.spacing} px</dd></div>
              </dl>
            </aside>

            <div className="df-assembly">
              <div className="df-index">02 / СБОРКА · ВЫБЕРИТЕ СЛОТ И ДЕТАЛЬ</div>
              <div className="df-slots" aria-label="Слоты макета">
                {order.parts.map((_, i) => <button key={stations[i]} type="button" aria-pressed={state.cursor === i}
                  className={state.bad.includes(i) ? 'df-bad' : ''} onClick={() => dispatch({ type: 'station', station: i })}>
                  <span>{stations[i]}</span><b>{state.draft[i] ?? 'Пусто'}</b>
                  {state.bad.includes(i) && <span>Исправить</span>}
                </button>)}
              </div>

              <fieldset><legend>{stations[state.cursor]}: детали</legend>
                <div className="df-options">
                  {parts[state.cursor].map((piece, i) => <button key={piece} type="button" aria-pressed={state.draft[state.cursor] === piece}
                    onClick={() => dispatch({ type: 'piece', piece })}><kbd>{i + 1}</kbd>{piece}</button>)}
                </div>
              </fieldset>
              <fieldset className={state.badSpacing ? 'df-spacing df-bad' : 'df-spacing'}><legend>Отступ {state.badSpacing && '· исправить'}</legend>
                <div className="df-options">{[8, 16, 24].map((spacing, i) => <button type="button" key={spacing} aria-pressed={state.spacing === spacing}
                  onClick={() => dispatch({ type: 'spacing', spacing })}><kbd>{i + 4}</kbd>{spacing} px</button>)}</div>
              </fieldset>
              <div className="df-proof" aria-hidden="true">
                <span className="df-index">ОТПЕЧАТОК МАКЕТА</span>
                <div className="df-inkproof" style={{ gap: (state.spacing ?? 8) / 2 }}>
                  {state.draft.map((piece, i) => <span key={stations[i]} className={piece ? 'df-printed' : ''} data-part={i}>{piece ?? stations[i]}</span>)}
                </div>
                {state.passed && <b className="df-stamp">QA ✓</b>}
              </div>
              {canAssist && <button className="df-helper" type="button" disabled={state.helper || state.passed}
                onClick={() => dispatch({ type: 'helper' })}>{state.helper ? 'Линтер использован' : 'Линтер · собрать один заказ'}</button>}
            </div>
          </div>

          <footer className="df-console">
            <div><div className="df-index">03 / QA И ПЕРЕДАЧА</div><p role="status">{state.note || 'Проверьте макет, затем передайте его в разработку.'}</p></div>
            <div className="df-actions">
              <button type="button" disabled={state.passed} onClick={() => dispatch({ type: 'check', now: performance.now() })}>Проверить QA <kbd>Q</kbd></button>
              <button className="df-primary" type="button" disabled={!state.passed} onClick={() => dispatch({ type: 'deliver', now: performance.now() })}>В разработку <kbd>E</kbd></button>
              {state.done >= state.shift.goal && <button type="button" onClick={() => dispatch({ type: 'finish' })}>Закрыть смену</button>}
            </div>
          </footer>
        </>}
      </div>}

      <details className="df-rules">
        <summary>Как играть и за что дают звёзды</summary>
        <ul>
          <li>Берите один из трёх видимых брифов. Читайте список деталей и отступ. Выбрав деталь, вы автоматически переходите к следующему пустому слоту. Для исправления нажмите на нужный слот.</li>
          <li>Ошибка QA отнимает 3 секунды и сбрасывает серию. Срочный бриф даёт бонус к монетам, если доставить его вовремя.</li>
          <li>★ — выполнен план. ★★ — план и не более двух ошибок. ★★★ — план плюс один заказ, серия от трёх, без ошибок.</li>
          <li>Следующая смена открывается после первой звезды. После первой смены или при {ASSIST_REQUIRED} монетах доступен линтер: один готовый макет за смену, без списания монет.</li>
          <li>Горячие клавиши внутри игры: 1–3 — детали, 4–6 — отступ, Q — QA, E — отправка, P — пауза. Все действия доступны через Tab и Enter или касание.</li>
        </ul>
      </details>
      <span className="df-player-tag df-index">PAIT LAB · WINTER ARCADE{profileId ? ' · ПРОГРЕСС ИГРОКА' : ''}</span>
    </section>
  );
}
