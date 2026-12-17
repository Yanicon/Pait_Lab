import { parseGamesRoute } from '../../../games/winterRoutes';

const isMap = () => parseGamesRoute(location.hash)?.screen === 'catalog';
let inMap = isMap();
// Direct entry uses the same navigation time origin as the static HTML loader.
let startedAt: number | null = inMap ? 0 : null;

function syncRoute() {
  const nowInMap = isMap();
  if (nowInMap !== inMap) {
    inMap = nowInMap;
    startedAt = nowInMap ? performance.now() : null;
  }
}

window.addEventListener('hashchange', syncRoute);
window.addEventListener('popstate', syncRoute);

// Someone reading the nickname prompt isn't waiting for map downloads.
export function restartMapLoadingClock() {
  if (isMap()) startedAt = performance.now();
}

export function mapLoaderRemaining() {
  syncRoute();
  const delay = Number(document.documentElement.dataset.mapLoaderDelay ?? 1200);
  return Math.max(0, delay - (performance.now() - (startedAt ?? performance.now())));
}
