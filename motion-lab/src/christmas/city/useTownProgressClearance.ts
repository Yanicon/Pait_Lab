import { useLayoutEffect, type RefObject } from 'react';

/** Keep the destination hit targets above the real, responsive progress panel. */
export function useTownProgressClearance(town: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const root = town.current;
    const progress = root?.querySelector<HTMLElement>('.town-progress-panel');
    if (!root || !progress) return;
    const pins = [...root.querySelectorAll<HTMLElement>('.town-pin')];
    const measure = () => {
      const dockTop = progress.getBoundingClientRect().top - root.getBoundingClientRect().top;
      const pinHeight = Math.max(0, ...pins.map(pin => pin.getBoundingClientRect().height));
      root.style.setProperty('--town-progress-top', dockTop + 'px');
      root.style.setProperty('--town-pin-block', pinHeight + 'px');
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [root, progress, ...pins]) observer.observe(element);
    return () => observer.disconnect();
  }, [town]);
}
