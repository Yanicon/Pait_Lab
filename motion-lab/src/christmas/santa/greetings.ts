import { storage, storageKey } from '../../storage';
import source from './greetings.json';

export interface SantaGreeting {
  id: string;
  title: string;
  greeting: string;
  art: string;
  motion: string;
  image: string;
}

export const santaAsset = (path: string) => import.meta.env.BASE_URL + 'christmas/santa/' + path;
export const GREETINGS: readonly SantaGreeting[] = source.map((card, index) => ({
  ...card,
  image: santaAsset('cards/' + String(index + 1).padStart(2, '0') + '.webp'),
}));

const cursorKey = (profile: string) => 'santa-house/greeting-v1/' + encodeURIComponent(profile);
const visitKey = (profile: string) => storageKey('santa-house/visit-v1/' + encodeURIComponent(profile));
const memoryVisits = new Map<string, string>();

function getVisit(profile: string) {
  try { return window.sessionStorage.getItem(visitKey(profile)); }
  catch { return memoryVisits.get(profile) ?? null; }
}

function saveVisit(profile: string, id: string) {
  try { window.sessionStorage.setItem(visitKey(profile), id); }
  catch { memoryVisits.set(profile, id); }
}

export function endSantaVisit(profile: string) {
  try { window.sessionStorage.removeItem(visitKey(profile)); }
  catch { memoryVisits.delete(profile); }
}

export function santaDeck(profile: string): readonly SantaGreeting[] {
  let seed = 0x811c9dc5;
  for (const character of profile) seed = Math.imul(seed ^ character.codePointAt(0)!, 0x01000193);
  seed ||= 1;
  const order = [...GREETINGS];
  for (let i = order.length - 1; i > 0; i--) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const j = (seed >>> 0) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** One draw per room visit. Reload and StrictMode must not consume extra cards.
 *  This cursor lives outside the score and quest records. */
export function beginSantaVisit(profile: string): SantaGreeting {
  const active = getVisit(profile);
  const drawn = GREETINGS.find(card => card.id === active);
  if (drawn) return drawn;
  const order = santaDeck(profile);
  const raw = Number(storage.getItem(cursorKey(profile)) ?? 0);
  const cursor = Number.isSafeInteger(raw) && raw >= 0 ? raw % order.length : 0;
  const card = order[cursor];
  storage.setItem(cursorKey(profile), String((cursor + 1) % order.length));
  saveVisit(profile, card.id);
  return card;
}
