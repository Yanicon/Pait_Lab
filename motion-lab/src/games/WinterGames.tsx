import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../auth/AuthContext';
import { PenguinThrow } from './PenguinThrow';
import { OrcaSlap } from './OrcaSlap';
import { SealBounce } from './SealBounce';
import { GAME_IDS, LEVELS, MEDALS, isUnlocked, loadWinter, medalCount, saveRun, type GameId, type RunResult } from './winterProgress';

const GAMES = {
  penguin: {
    name: 'Доставка подарков', genre: 'ДАЛЬНОСТЬ / ТАЙМИНГ',
    note: 'Выберите дугу и мощность. Один воздушный тормоз поможет доставить груз точно к флажку.',
    Component: PenguinThrow,
  },
  orca: {
    name: 'Полярный тир', genre: 'ПРИЦЕЛ / СЕРИЯ',
    note: 'Зафиксируйте прицел, поймайте мощность и соберите серию. Риск даёт больше, но требует точности.',
    Component: OrcaSlap,
  },
  seal: {
    name: 'Ледяная башня', genre: 'МАРШРУТ / РИТМ',
    note: 'Выбирайте дорожку для следующего яруса и прыгайте в такт. Страховки ограничены.',
    Component: SealBounce,
  },
};

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

export function WinterGames({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const profile = user?.id ?? 'guest';
  const reduce = useReducedMotion();
  const [game, setGame] = useState<GameId | null>(null);
  const [level, setLevel] = useState(0);
  const [result, setResult] = useState<RunResult | null>(null);
  const [progress, setProgress] = useState(() => loadWinter(profile));
  const modal = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const previous = useRef<GameId | null>(null);
  const wasOpen = useRef(false);
  const route = useRef({ game, onClose });
  route.current = { game, onClose };

  useEffect(() => {
    if (!open) return;
    setProgress(loadWinter(profile));
  }, [open, profile]);

  useEffect(() => {
    if (!open) {
      if (wasOpen.current) trigger.current?.focus({ preventScroll: true });
      wasOpen.current = false;
      setGame(null); setLevel(0); setResult(null);
      return;
    }
    wasOpen.current = true;
    const launcher = document.activeElement?.closest<HTMLElement>('.winter-button');
    trigger.current = launcher ?? document.querySelector<HTMLElement>('.winter-button');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (route.current.game) { setGame(null); setResult(null); }
        else route.current.onClose();
        return;
      }
      if (e.key !== 'Tab' || !modal.current) return;
      const controls = [...modal.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(node => node.getClientRects().length > 0);
      if (!controls.length) { e.preventDefault(); title.current?.focus(); return; }
      const first = controls[0], last = controls[controls.length - 1];
      const active = document.activeElement;
      if (!active || !controls.includes(active as HTMLElement) || (e.shiftKey ? active === first : active === last)) {
        e.preventDefault(); (e.shiftKey ? last : first).focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (game) title.current?.focus({ preventScroll: true });
    else if (previous.current) {
      const card = modal.current?.querySelector<HTMLElement>('[data-winter-game="' + previous.current + '"]');
      (card ?? title.current)?.focus({ preventScroll: true });
      previous.current = null;
    } else title.current?.focus({ preventScroll: true });
  }, [open, game]);

  const current = game ? GAMES[game] : null;
  const completedRoutes = medalCount(progress);
  const goldRoutes = GAME_IDS.reduce((sum, id) => sum + progress[id].filter(r => r.medal === 3).length, 0);
  const choose = (next: GameId) => {
    previous.current = next;
    setGame(next); setResult(null);
    const first = progress[next].findIndex((r, i) => r.medal === 0 && isUnlocked(progress, next, i));
    setLevel(first < 0 ? 0 : first);
  };
  const changeLevel = (i: number) => {
    if (!game || !isUnlocked(progress, game, i) || i === level) return;
    setResult(null); setLevel(i);
  };
  const finish = (r: RunResult) => {
    if (!game) return;
    setResult(r);
    setProgress(saveRun(profile, game, level, r));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="winter-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.16 }}>
          <motion.div ref={modal} className="winter-modal" role="dialog" aria-modal="true" aria-label="Зимние игры PAIT Lab"
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
            transition={{ duration: reduce ? 0 : 0.18 }}>
            <header className="winter-head">
              <div className="winter-head-title">
                <span className="winter-badge" aria-hidden="true">✳</span>
                <div>
                  <span className="winter-kicker">PAIT LAB / WINTER FEST ’27</span>
                  <h2 className="winter-title" ref={title} tabIndex={-1}>{current?.name ?? 'Зимняя экспедиция'}</h2>
                </div>
              </div>
              <button type="button" className="winter-close" onClick={() => game ? setGame(null) : onClose()}
                aria-label={game ? 'Вернуться к списку игр' : 'Закрыть зимние игры'}>{game ? '← Игры' : '✕'}</button>
            </header>

            <div className="winter-scroll">
              {current && game ? (
                <div className="winter-game">
                  <div className="winter-game-meta">
                    <span className="winter-origin">{current.genre}</span>
                    <span className="winter-best">Личный зачёт: {progress[game][level].best}</span>
                  </div>
                  <div className="winter-levels" role="group" aria-label="Маршруты игры">
                    {LEVELS[game].map((item, i) => {
                      const lock = !isUnlocked(progress, game, i);
                      const rec = progress[game][i];
                      return <button type="button" className="winter-level" key={item.name} aria-pressed={i === level}
                        disabled={lock} onClick={() => changeLevel(i)}>
                        <strong>{i + 1}. {item.name}</strong>
                        <span>{lock ? 'Нужна медаль предыдущего уровня' : MEDALS[rec.medal]}</span>
                      </button>;
                    })}
                  </div>
                  <div className="winter-run-goals">
                    <strong>{LEVELS[game][level].goal}</strong>
                    <span>{LEVELS[game][level].gold}</span>
                  </div>
                  <current.Component key={game + ':' + level} level={level} onFinish={finish} />
                  {result && (
                    <div className="winter-run-result" data-medal={result.medal} aria-label="Итог последней попытки">
                      <div><strong>{MEDALS[result.medal]}</strong><p>{result.detail}</p></div>
                      {result.medal > 0 && level < LEVELS[game].length - 1 &&
                        <button type="button" className="winter-control is-primary" onClick={() => changeLevel(level + 1)}>Следующий уровень →</button>}
                    </div>
                  )}
                  <p className="winter-hint">Управляйте кнопками или нажимайте пробел / Enter на поле. Esc вернёт к играм. Прогресс хранится на этом устройстве.</p>
                </div>
              ) : (
                <>
                  <div className="winter-season">
                    <div><strong>{goldRoutes === 9 ? 'Золотая экспедиция завершена' : completedRoutes === 9 ? 'Экспедиция завершена' : 'Сезонный зачёт'}</strong>
                      <p>{goldRoutes === 9 ? 'Все девять маршрутов пройдены на золото.' : completedRoutes === 9 ? 'Все маршруты пройдены. Попробуйте улучшить медали до золотых.' : 'Возьмите медаль на каждом из девяти маршрутов. Любая медаль открывает следующий уровень игры.'}</p>
                    </div>
                    <span aria-label={completedRoutes + ' из 9 маршрутов пройдено'}>{completedRoutes} / 9</span>
                  </div>
                  <div className="winter-grid">
                    {GAME_IDS.map((id, index) => {
                      const g = GAMES[id], completed = progress[id].filter(r => r.medal > 0).length;
                      return <button key={id} type="button" className="winter-card" data-winter-game={id} onClick={() => choose(id)}>
                        <span className="winter-card-art" data-game={id}>
                          <span className="winter-card-index" aria-hidden="true">0{index + 1} / WINTER LAB</span>
                          <img alt="" className="winter-asset" src={import.meta.env.BASE_URL + 'winter/' + id + '.svg'} />
                        </span>
                        <span className="winter-card-name">{g.name}</span>
                        <span className="winter-card-origin">{g.genre}</span>
                        <span className="winter-card-note">{g.note}</span>
                        <span className="winter-card-best">
                          <span>{completed} / 3 маршрута</span>
                          <span className="winter-card-play">{completed ? 'Продолжить ↗' : 'Играть ↗'}</span>
                        </span>
                      </button>;
                    })}
                  </div>
                  <div className="winter-credits"><a href={import.meta.env.BASE_URL + 'winter/ASSETS.md'} target="_blank" rel="noopener noreferrer">Источники иллюстраций</a></div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

