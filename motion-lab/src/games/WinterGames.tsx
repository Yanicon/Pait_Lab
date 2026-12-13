import { useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { PenguinThrow } from './PenguinThrow';
import { OrcaSlap } from './OrcaSlap';
import { SealBounce } from './SealBounce';
import { GAME_IDS, LEVELS, MEDALS, isUnlocked, loadWinter, medalCount, saveRun, type GameId, type RunResult } from './winterProgress';
import { COURSE_URL, GAMES_URL, gameURL, type GamesRoute } from './winterRoutes';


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


function GameRound({ game, profile, progress, onProgress }: {
  game: GameId;
  profile: string;
  progress: ReturnType<typeof loadWinter>;
  onProgress: (next: ReturnType<typeof loadWinter>) => void;
}) {
  const current = GAMES[game];
  const [level, setLevel] = useState(() => {
    const next = progress[game].findIndex((r, i) => r.medal === 0 && isUnlocked(progress, game, i));
    return next < 0 ? 0 : next;
  });
  const [result, setResult] = useState<RunResult | null>(null);
  const chooseLevel = (i: number) => {
    if (!isUnlocked(progress, game, i) || i === level) return;
    setResult(null);
    setLevel(i);
  };
  const finish = (r: RunResult) => {
    setResult(r);
    onProgress(saveRun(profile, game, level, r));
  };
  return (
    <div className="winter-game">
      <div className="winter-game-meta">
        <span className="winter-origin">{current.genre}</span>
        <span className="winter-best">Личный зачёт: {progress[game][level].best}</span>
      </div>
      <div className="winter-game-layout">
        <div className="winter-round">
          <div className="winter-run-goals">
            <strong>{LEVELS[game][level].goal}</strong>
            <span>{LEVELS[game][level].gold}</span>
          </div>
          <current.Component key={level} level={level} onFinish={finish} />
          {result && (
            <div className="winter-run-result" data-medal={result.medal} aria-label="Итог последней попытки">
              <div><strong>{MEDALS[result.medal]}</strong><p>{result.detail}</p></div>
              {result.medal > 0 && level < LEVELS[game].length - 1 &&
                <button type="button" className="winter-control is-primary" onClick={() => chooseLevel(level + 1)}>Следующий уровень →</button>}
            </div>
          )}
          <p className="winter-hint">Управляйте кнопками или нажимайте пробел / Enter на поле. Прогресс хранится на этом устройстве.</p>
        </div>
        <div className="winter-level-panel">
          <h2>Маршруты</h2>
          <div className="winter-levels" role="group" aria-label="Маршруты игры">
            {LEVELS[game].map((item, i) => {
              const lock = !isUnlocked(progress, game, i);
              const rec = progress[game][i];
              return <button type="button" className="winter-level" key={item.name} aria-pressed={i === level}
                disabled={lock} onClick={() => chooseLevel(i)}>
                <strong>{i + 1}. {item.name}</strong>
                <span>{lock ? 'Нужна медаль предыдущего уровня' : MEDALS[rec.medal]}</span>
              </button>;
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function WinterScreen({ route, profile }: { route: GamesRoute; profile: string }) {
  const [progress, setProgress] = useState(() => loadWinter(profile));
  const title = useRef<HTMLHeadingElement>(null);
  const game = route.screen === 'game' ? route.game : null;
  const completedRoutes = medalCount(progress);
  const goldRoutes = GAME_IDS.reduce((sum, id) => sum + progress[id].filter(r => r.medal === 3).length, 0);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    title.current?.focus({ preventScroll: true });
  }, [game]);

  return (
    <section className="winter-page" data-screen={game ? 'game' : 'catalog'} aria-labelledby="winter-page-title">
      <nav className="winter-page-nav" aria-label="Навигация по играм">
        <a className="winter-close" href={game ? GAMES_URL : COURSE_URL}>{game ? '← К играм' : '← К курсу'}</a>
      </nav>
      <header className="winter-head">
        <div className="winter-head-title">
          <span className="winter-badge" aria-hidden="true">✳</span>
          <div>
            <span className="winter-kicker">PAIT LAB / WINTER FEST ’27</span>
            <h1 className="winter-title" id="winter-page-title" ref={title} tabIndex={-1}>{game ? GAMES[game].name : 'Зимняя экспедиция'}</h1>
          </div>
        </div>
      </header>
      {game ? <GameRound key={game} game={game} profile={profile} progress={progress} onProgress={setProgress} /> : (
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
              return <a key={id} href={gameURL(id)} className="winter-card" data-winter-game={id}>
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
              </a>;
            })}
          </div>
          <div className="winter-credits"><a href={import.meta.env.BASE_URL + 'winter/ASSETS.md'} target="_blank" rel="noopener noreferrer">Источники иллюстраций</a></div>
        </>
      )}
    </section>
  );
}

export function WinterGames({ route }: { route: GamesRoute }) {
  const { user } = useAuth();
  const profile = user?.id ?? 'guest';
  return <WinterScreen key={profile} route={route} profile={profile} />;
}
