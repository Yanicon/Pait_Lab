// Keep the app usable when browser storage is blocked or full.
const fallback = new Map<string, string | null>();
// GitHub Pages project sites share one origin, so isolate the new version.
export const storageKey = (key: string) => `pait-lab-next:${key}`;
export const storage = {
  getItem(key: string): string | null {
    if (fallback.has(key)) return fallback.get(key) ?? null;
    try { return window.localStorage.getItem(storageKey(key)); } catch { return null; }
  },
  setItem(key: string, value: string): void {
    try { window.localStorage.setItem(storageKey(key), value); fallback.delete(key); }
    catch { fallback.set(key, value); }
  },
  removeItem(key: string): void {
    try { window.localStorage.removeItem(storageKey(key)); fallback.delete(key); }
    catch { fallback.set(key, null); }
  },
};
