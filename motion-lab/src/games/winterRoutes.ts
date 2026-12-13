import { useSyncExternalStore } from 'react';
import { LOCATIONS } from '../christmas/locations';
import type { GameId } from '../christmas/contract';
export const GAMES_URL = '#/games';
export const COURSE_URL = '#';
export type GamesRoute = { screen: 'catalog' } | { screen: 'game'; game: GameId };
export const gameURL = (game: GameId) => GAMES_URL + '/' + LOCATIONS.find(location => location.id === game)!.slug;
export function parseGamesRoute(hash: string): GamesRoute | null {
  const clean = hash.replace(/\/+$/, '');
  if (clean === GAMES_URL) return { screen:'catalog' };
  const slug = clean.slice(GAMES_URL.length + 1);
  if (!clean.startsWith(GAMES_URL + '/')) return null;
  const game = LOCATIONS.find(location => location.slug === slug)?.id;
  if (game) return { screen:'game', game };
  if (slug === 'release-rush') return { screen:'game', game:'airlines' };
  return { screen:'catalog' };
}
function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify); window.addEventListener('popstate', notify);
  return () => { window.removeEventListener('hashchange', notify); window.removeEventListener('popstate', notify); };
}
const getHash = () => window.location.hash;
export function useGamesRoute() { return parseGamesRoute(useSyncExternalStore(subscribe, getHash, () => '')); }
