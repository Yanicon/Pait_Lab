export const LIMITS = { start: 15_000, correct: 5_000, wrong: 3_000, maxGrid: 8, minLightnessDelta: 6 } as const;
export type Board = { size: number; odd: number; hue: number; saturation: number; base: number; target: number };
export type ColorSenseResult = { score: number; maxGrid: number; wrong: number };
export type Run = ColorSenseResult & { board: Board; deadline: number };
export function lightnessDelta(score: number) {
  return Math.max(LIMITS.minLightnessDelta, 22 - 2 * score);
}
export function generateBoard(score: number, random = Math.random, previous?: Board): Board {
  const size = Math.min(LIMITS.maxGrid, 2 + score), count = size * size;
  const roll = (range: number) => Math.min(range - 1, Math.max(0, Math.floor(random() * range)));
  let odd = roll(count);
  if (previous?.size === size && previous.odd === odd) odd = (odd + 1 + roll(count - 1)) % count;
  const hue = previous ? (previous.hue + 29 + roll(303)) % 360 : roll(360);
  const saturation = 49 + roll(33), base = 41 + roll(19), delta = lightnessDelta(score);
  const target = base + (roll(2) ? delta : -delta);
  return { size, odd, hue, saturation, base, target };
}
export function colorAt(board: Board, index: number) {
  return `hsl(${board.hue} ${board.saturation}% ${index === board.odd ? board.target : board.base}%)`;
}
export function begin(now: number, random = Math.random): Run {
  return { score: 0, wrong: 0, maxGrid: 2, board: generateBoard(0, random), deadline: now + LIMITS.start };
}
export function answer(run: Run, index: number, now: number, random = Math.random): { run: Run; correct: boolean } | null {
  if (now >= run.deadline || !Number.isInteger(index) || index < 0 || index >= run.board.size ** 2) return null;
  if (index !== run.board.odd) return {
    run: { ...run, wrong: run.wrong + 1, deadline: Math.max(now, run.deadline - LIMITS.wrong) }, correct: false,
  };
  const score = run.score + 1, board = generateBoard(score, random, run.board);
  return { run: { ...run, score, board, maxGrid: Math.max(run.maxGrid, board.size), deadline: run.deadline + LIMITS.correct }, correct: true };
}
export function moveGrid(index: number, size: number, key: string) {
  if (key === 'ArrowRight') return (index + 1) % (size * size);
  if (key === 'ArrowLeft') return (index + size * size - 1) % (size * size);
  if (key === 'ArrowDown') return (index + size) % (size * size);
  if (key === 'ArrowUp') return (index + size * size - size) % (size * size);
  if (key === 'Home') return 0;
  if (key === 'End') return size * size - 1;
  return index;
}
