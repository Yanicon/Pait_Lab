import { storage } from '../storage';

const key = (profile: string) => 'snowball-quest.v1.' + profile;
export function restoredParts(profile: string) {
  const count = Number(storage.getItem(key(profile)));
  return Number.isInteger(count) ? Math.min(3, Math.max(0, count)) : 0;
}
export function keepParts(profile: string, count: number) {
  const saved = Math.max(restoredParts(profile), Math.max(0, Math.min(3, Math.floor(count))));
  storage.setItem(key(profile), String(saved));
  return saved;
}
