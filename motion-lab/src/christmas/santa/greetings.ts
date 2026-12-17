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

const priorCursorKey = (profile: string) => 'santa-house/greeting-v1/' + encodeURIComponent(profile);
const priorVisitKey = (profile: string) => storageKey('santa-house/visit-v1/' + encodeURIComponent(profile));
const deliveryKey = (profile: string) => 'santa-house/delivery-v1/' + encodeURIComponent(profile);
export const santaDeliveryStorageKey = (profile: string) => storageKey(deliveryKey(profile));

export interface SantaDelivery {
  greeting: SantaGreeting;
  opened: boolean;
}

export function readSantaDelivery(profile: string): SantaDelivery | undefined {
  try {
    const raw = JSON.parse(storage.getItem(deliveryKey(profile)) ?? 'null');
    const greeting = GREETINGS.find(card => card.id === raw?.id);
    if (greeting && typeof raw.opened === 'boolean') return { greeting, opened: raw.opened };
  } catch { /* Invalid previous save. */ }
}

function saveDelivery(profile: string, delivery: SantaDelivery) {
  storage.setItem(deliveryKey(profile), JSON.stringify({ id: delivery.greeting.id, opened: delivery.opened }));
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

/** Reserve one profile-specific postcard. The previous flow displayed cards
 * automatically, so reuse the last card without claiming the envelope was opened. */
export function beginSantaDelivery(profile: string): SantaDelivery {
  const saved = readSantaDelivery(profile);
  if (saved) return saved;
  let previous: string | null = null;
  try { previous = window.sessionStorage.getItem(priorVisitKey(profile)); }
  catch { /* Disabled session storage. */ }
  const order = santaDeck(profile);
  const cursor = storage.getItem(priorCursorKey(profile));
  const index = Number(cursor);
  const last = cursor !== null && Number.isSafeInteger(index) && index >= 0
    ? order[((index % order.length) + order.length - 1) % order.length]
    : order[0];
  const delivery = { greeting: GREETINGS.find(card => card.id === previous) ?? last, opened: false };
  saveDelivery(profile, delivery);
  return delivery;
}

export function openSantaDelivery(profile: string): { delivery: SantaDelivery; first: boolean } {
  const current = beginSantaDelivery(profile);
  if (current.opened) return { delivery: current, first: false };
  const delivery = { ...current, opened: true };
  saveDelivery(profile, delivery);
  return { delivery, first: true };
}
