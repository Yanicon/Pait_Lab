import { useEffect, useSyncExternalStore } from 'react';
export const GAMES_URL = '#/games';
export const COURSE_URL = '#';
export const TOWN_LOCATIONS = {
  santa: { slug: 'santa-house', title: 'Дом Санты', site: 'Гостиная Санты · 01' },
  sense: { slug: 'color-sense', title: 'Color Sense', site: 'Мастерская цвета · 02' },
  gessr: { slug: 'color-gessr', title: 'Color Gessr', site: 'Обсерватория · 03' },
  airlines: { slug: 'figma-airlines', title: 'Figma Airlines', site: 'Аэродром · 04' },
} as const;
export type TownDestination = keyof typeof TOWN_LOCATIONS;
export type GamesRoute = { screen: 'catalog' } | { screen: 'game'; game: TownDestination };
export const gameURL = (game: TownDestination) => GAMES_URL + '/' + TOWN_LOCATIONS[game].slug;
export function parseGamesRoute(hash: string): GamesRoute | null {
  const clean = hash.replace(/\/+$/, '');
  if (clean === GAMES_URL) return { screen:'catalog' };
  if (!clean.startsWith(GAMES_URL + '/')) return null;
  const slug = clean.slice(GAMES_URL.length + 1);
  const game = (Object.keys(TOWN_LOCATIONS) as TownDestination[]).find(id => TOWN_LOCATIONS[id].slug === slug);
  if (game) return { screen:'game', game };
  if (slug === 'release-rush' || slug === 'airlines') return { screen:'game', game:'airlines' };
  return { screen:'catalog' };
}
function subscribe(notify: () => void) {
  window.addEventListener('hashchange', notify); window.addEventListener('popstate', notify);
  return () => { window.removeEventListener('hashchange', notify); window.removeEventListener('popstate', notify); };
}
const getHash = () => window.location.hash;
export const useAppHash = () => useSyncExternalStore(subscribe,getHash,()=>'');
export function useGamesRoute() {
  const hash=useAppHash(), route=parseGamesRoute(hash);
  const target=route?.screen==='game'?gameURL(route.game):route?GAMES_URL:null;
  useEffect(()=>{
    if(target&&hash!==target&&window.location.hash===hash){
      history.replaceState(null,'',target);
      window.dispatchEvent(new Event('hashchange'));
    }
  },[hash,target]);
  return route;
}
