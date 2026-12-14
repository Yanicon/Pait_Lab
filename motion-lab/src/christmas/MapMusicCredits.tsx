import { MAP_MUSIC } from './mapMusicTracks';

export function MapMusicCredits() {
  if (!MAP_MUSIC.length) return null;
  return (
    <details className="town-music-credits">
      <summary>Мелодии и лицензии</summary>
      <ul>
        {MAP_MUSIC.map(track => (
          <li key={track.filename}>
            <a href={track.source} target="_blank" rel="noopener noreferrer">{track.title}</a>
            {' · '}{track.author}{' · '}
            <a href={track.licenseUrl} target="_blank" rel="noopener noreferrer">{track.license}</a>
          </li>
        ))}
      </ul>
      <p className="x-small">Записи перекодированы для сайта; громкость выровнена.</p>
    </details>
  );
}
