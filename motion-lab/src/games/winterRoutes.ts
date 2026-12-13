import { useSyncExternalStore } from 'react';
import { RELEASE_WORLDS } from './releaseWorlds';
import type { WorldId } from './releaseTypes';

export const GAMES_URL = '#/games';
export const COURSE_URL = '#';
export type GamesRoute = { screen: 'catalog' } | { screen: 'game'; game: WorldId };

export const gameURL = (game: WorldId) => `${GAMES_URL}/${game}`;

export function parseGamesRoute(hash: string): GamesRoute | null {
  const clean = hash.replace(/\/+$/, '');
  if (clean === GAMES_URL) return { screen: 'catalog' };
  const world = RELEASE_WORLDS.find(({ id }) => gameURL(id) === clean);
  if (world) return { screen: 'game', game: world.id };
  return clean.startsWith(GAMES_URL + '/') ? { screen: 'catalog' } : null;
}

function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify);
  window.addEventListener('popstate', notify);
  return () => {
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('popstate', notify);
  };
}
const getHash = () => window.location.hash;

export function useGamesRoute() {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  return parseGamesRoute(hash);
}
