import { useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ReleaseFlight } from './ReleaseFlight';
import { RELEASE_WORLDS } from './releaseWorlds';
import { buyUpgrade, loadRelease, RELEASE_COUNT, releasedCount, saveFlight, trackUnlocked, UPGRADE_CAP, upgradeCost, type ReleaseProgress } from './releaseProgress';
import { COURSE_URL, GAMES_URL, gameURL, type GamesRoute } from './winterRoutes';
import type { FlightResult, ReleaseWorld, UpgradeLevels } from './releaseTypes';

const UPGRADES: { id: keyof UpgradeLevels; name: string; detail: string }[] = [
  { id: 'power', name: 'Сила удара', detail: 'Добавляет импульс при запуске.' },
  { id: 'speed', name: 'Скорость полёта', detail: '+9% к стартовой горизонтальной скорости за уровень.' },
  { id: 'slide', name: 'Скольжение', detail: 'Каждый уровень снижает торможение на земле на 10% от базового.' },
];

function Workshop({ profile, progress, onProgress }: {
  profile: string; progress: ReleaseProgress; onProgress: (next: ReleaseProgress) => void;
}) {
  const [notice, setNotice] = useState('');
  return <section className="release-shop" aria-labelledby="release-shop-title">
    <div><span className="winter-kicker">МАСТЕРСКАЯ</span><h2 id="release-shop-title">Улучшения</h2>
      <p>Потратьте монеты здесь. Улучшения работают во всех четырёх играх.</p>
    </div>
    <div className="release-upgrades">
      {UPGRADES.map(({ id, name, detail }) => {
        const level = progress.upgrades[id], price = upgradeCost(level), max = level >= UPGRADE_CAP;
        return <div key={id} className="release-upgrade">
          <div className="release-upgrade-head"><h3>{name}</h3><span>{level} / {UPGRADE_CAP}</span></div>
          <p>{detail}{id === 'slide' && level > 0 ? ' Сейчас: −' + level * 10 + '%.' : ''}</p>
          <button type="button" className="winter-control" disabled={max || progress.coins < price}
            aria-label={name + (max ? ': максимум' : ': улучшить за ' + price + ' монет')}
            onClick={() => {
              const { data, bought } = buyUpgrade(profile, id);
              onProgress(data);
              if (bought) setNotice(name + ': уровень ' + data.upgrades[id] + ' из ' + UPGRADE_CAP + '.');
            }}>{max ? 'Максимум' : 'Улучшить · ' + price + ' монет'}</button>
        </div>;
      })}
    </div>
    <p className="winter-sr" role="status">{notice}</p>
  </section>;
}

function ReleaseMap({ profile, progress, onProgress }: {
  profile: string; progress: ReleaseProgress; onProgress: (next: ReleaseProgress) => void;
}) {
  const total = releasedCount(progress);
  return <>
    <div className="release-overview">
      <div>
        <span className="winter-kicker">ЛИЧНЫЙ ЗАЧЁТ / НА ЭТОМ УСТРОЙСТВЕ</span>
        <p>Запустите макет, соберите монеты и доведите его до разработки. Все четыре игры открыты; релиз на трассе открывает следующую трассу. За первый релиз на каждой трассе — 5 дополнительных монет.</p>
      </div>
      <div className="release-review-stat"><span>В релизе</span><strong aria-label={total + ' из ' + RELEASE_COUNT + ' макетов в релизе'}>{total} / {RELEASE_COUNT}</strong></div>
      <div className="release-review-stat"><span>Монеты</span><strong>{progress.coins}</strong></div>
      <progress aria-label="Общий прогресс экспедиции" value={total} max={RELEASE_COUNT} />
    </div>
    <ol className="release-map" aria-label="Карта из четырёх игр">
      {RELEASE_WORLDS.map((world, index) => {
        const complete = releasedCount(progress, world.id);
        const icon = 'winter/' + world.icon + '.svg';
        return <li className="release-stop" key={world.id}>
          <div aria-hidden="true" className="release-stop-number">{String(index + 1).padStart(2, '0')}</div>
          <a className="winter-card release-card" href={gameURL(world.id)} data-winter-game={world.id}>
            <span className="winter-card-art release-card-art" data-stage={index + 1}>
              <span className="winter-card-index">{world.subtitle}</span>
              <img alt="" className="winter-asset" src={import.meta.env.BASE_URL + icon} />
            </span>
            <span className="winter-card-name">{world.name}</span>
            <span className="winter-card-note">{world.description}</span>
            <span className="winter-card-best"><span>{complete} / {world.tracks.length} в релизе</span>
              <span className="winter-card-play">{complete === world.tracks.length ? 'Переиграть ↗' : complete ? 'Продолжить ↗' : 'Играть ↗'}</span>
            </span>
          </a>
        </li>;
      })}
    </ol>
    <Workshop profile={profile} progress={progress} onProgress={onProgress} />
    <div className="winter-credits"><a href={import.meta.env.BASE_URL + 'winter/ASSETS.md'} target="_blank" rel="noopener noreferrer">Источники иллюстраций</a></div>
  </>;
}

function WorldScreen({ world, profile, progress, onProgress }: {
  world: ReleaseWorld; profile: string; progress: ReleaseProgress; onProgress: (next: ReleaseProgress) => void;
}) {
  const [index, setIndex] = useState(() => {
    const next = world.tracks.findIndex((t, i) => !progress.runs[t.id]?.released && trackUnlocked(progress, world.id, i));
    return next < 0 ? 0 : next;
  });
  const [result, setResult] = useState<FlightResult | null>(null);
  const track = world.tracks[index];
  const choose = (i: number) => {
    if (i !== index && trackUnlocked(progress, world.id, i)) { setResult(null); setIndex(i); }
  };
  return <div className="winter-game">
    <div className="winter-game-meta">
      <span className="winter-origin">{world.subtitle}</span>
      <span className="winter-best">Монеты: {progress.coins}</span>
    </div>
    <div className="winter-game-layout">
      <div className="winter-round">
        <div className="winter-run-goals"><strong>{track.name} · {track.distance} м до релиза</strong><span>{track.goal}</span></div>
        <ReleaseFlight key={track.id} track={track} upgrades={progress.upgrades} onFinish={flight => {
          setResult(flight);
          onProgress(saveFlight(profile, world.id, index, flight));
        }} />
        {result && <div className="winter-run-result" data-released={result.released} aria-label="Итог последней попытки" role="status">
          <div><strong>{result.released ? 'Макет в релизе!' : 'Макет не дошёл до релиза'}</strong>
            <p>{Math.round(result.distance)} м · монеты за попытку: {result.coins}{track.gateCount ? ' · проверки: ' + result.gates + ' / ' + track.gateCount : ''}</p>
          </div>
          {result.released && index < world.tracks.length - 1
            ? <button className="winter-control is-primary" type="button" onClick={() => choose(index + 1)}>Следующая трасса →</button>
            : <a className="winter-close" href={GAMES_URL}>К карте и улучшениям</a>}
        </div>}
      </div>
      <aside className="winter-level-panel">
        <h2>Трассы</h2>
        <div className="winter-levels" role="group" aria-label="Трассы игры">
          {world.tracks.map((t, i) => {
            const lock = !trackUnlocked(progress, world.id, i);
            const stat = progress.runs[t.id];
            return <button type="button" className="winter-level" key={t.id} aria-pressed={i === index}
              disabled={lock} onClick={() => choose(i)}>
              <strong>{i + 1}. {t.name}</strong>
              <span>{lock ? 'Нужен релиз предыдущей трассы' : stat?.released ? 'В релизе' : stat ? 'Рекорд: ' + stat.best + ' м' : 'Готова к запуску'}</span>
            </button>;
          })}
        </div>
        <div className="release-control-key"><h3>Управление</h3><p><kbd>Пробел</kbd> или кнопка: замах, удар и прыжок.</p>
          <p>Монеты остаются даже после неудачного запуска. Ускорители помогают, препятствия гасят скорость.</p></div>
      </aside>
    </div>
  </div>;
}

function WinterScreen({ route, profile }: { route: GamesRoute; profile: string }) {
  const [progress, setProgress] = useState(() => loadRelease(profile));
  const title = useRef<HTMLHeadingElement>(null);
  const world = route.screen === 'game' ? RELEASE_WORLDS.find(w => w.id === route.game) : undefined;
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    title.current?.focus({ preventScroll: true });
  }, [world?.id]);
  return <section className="winter-page release-page" data-screen={world ? 'game' : 'catalog'} aria-labelledby="winter-page-title">
    <nav className="winter-page-nav" aria-label="Навигация по играм">
      <a className="winter-close" href={world ? GAMES_URL : COURSE_URL}>{world ? '← К карте' : '← К курсу'}</a>
    </nav>
    <header className="winter-head release-hero">
      <div className="winter-head-title">
        <span className="winter-badge" aria-hidden="true">✳</span>
        <div><span className="winter-kicker">PAIT LAB / НОВОГОДНИЕ ИГРЫ</span>
          <h1 className="winter-title" id="winter-page-title" ref={title} tabIndex={-1}>{world ? world.name : 'Путь в релиз'}</h1>
          <p>{world ? world.description : 'Четыре игры для дизайнеров. Один маршрут от макета до разработки.'}</p>
        </div>
      </div>
    </header>
    {world ? <WorldScreen key={world.id} world={world} profile={profile} progress={progress} onProgress={setProgress} />
      : <ReleaseMap profile={profile} progress={progress} onProgress={setProgress} />}
  </section>;
}

export function WinterGames({ route }: { route: GamesRoute }) {
  const { user } = useAuth();
  const profile = user?.id ?? 'guest';
  return <WinterScreen key={profile} route={route} profile={profile} />;
}
