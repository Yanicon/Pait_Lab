import { easeInOut, lerp } from './motion';

/**
 * Explicit comparison keyframes for Basics and Blocks. The comparison path
 * hits the same endpoints as the good path; interior keys add visible detours.
 */
export function extraMotionAt(t: number, keys: ReadonlyArray<readonly [number, number]>): number {
  const first = keys[0];
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const [end, to] = keys[i];
    if (t <= end) {
      const [start, from] = keys[i - 1];
      return lerp(from, to, easeInOut((t - start) / (end - start)));
    }
  }
  return keys[keys.length - 1][1];
}

// Arrive in stages, backing away twice before the final clean landing.
export const EXTRA_BACKTRACK = [
  [0, 0], [.10, 0], [.42, .84], [.58, .42], [.78, .96], [.88, .80], [1, 1],
] as const;
