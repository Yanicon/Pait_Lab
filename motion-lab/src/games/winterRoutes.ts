import { useSyncExternalStore } from 'react';
import { GAME_IDS, type GameId } from './winterProgress';

export const GAMES_URL = '#/games';
export const COURSE_URL = '#';
export type GamesRoute = { screen: 'catalog' } | { screen: 'game'; game: GameId };

export const gameURL = (game: GameId) => `${GAMES_URL}/${game}`;

export function parseGamesRoute(hash: string): GamesRoute | null {
  const clean = hash.replace(/\/+$/, '');
  if (clean === GAMES_URL) return { screen: 'catalog' };
  const id = GAME_IDS.find(game => gameURL(game) === clean);
  if (id) return { screen: 'game', game: id };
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
