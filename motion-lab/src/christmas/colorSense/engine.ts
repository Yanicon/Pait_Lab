import { deltaE2000, hexToLab } from '../colorGessr/color';
export const LIMITS = { start: 15_000, correct: 5_000, wrong: 3_000, maxGrid: 8, minimumPerceptualDelta: 5.3 } as const;
export type Board = { size: number; odd: number; hue: number; saturation: number; base: number; target: number };
export type ColorSenseResult = { score: number; maxGrid: number; wrong: number };
export type Run = ColorSenseResult & { board: Board; deadline: number };
export function desiredDelta(score: number) {
  return Math.max(LIMITS.minimumPerceptualDelta, 16 - 1.28 * score);
}
// Convert the game's HSL values to the same sRGB gamut used for the rendered tiles.
function hslHex(h:number,s:number,l:number){
  const k=(n:number)=>(n+h/30)%12, a=s/100*Math.min(l/100,1-l/100);
  const channel=(n:number)=>Math.round(255*(l/100-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1)))).toString(16).padStart(2,'0');
  return '#'+channel(0)+channel(8)+channel(4);
}
export const perceptualDelta=(b:Board)=>deltaE2000(hexToLab(hslHex(b.hue,b.saturation,b.base)),hexToLab(hslHex(b.hue,b.saturation,b.target)));
function calibratedTarget(h:number,s:number,l:number,aim:number,direction:number){
  const from=hexToLab(hslHex(h,s,l));
  const compare=(v:number)=>deltaE2000(from,hexToLab(hslHex(h,s,v)));
  const seek=(dir:number)=>{
    let a=0,b=dir>0?91-l:l-9, best=l+dir*b, gap=Math.abs(compare(best)-aim);
    for(let i=0;i<11;i++){
      const m=(a+b)*.5,v=l+dir*m,delta=compare(v),err=Math.abs(delta-aim);
      if(err<gap){best=v;gap=err;}
      if(delta<aim)a=m;else b=m;
    }
    return {best,gap};
  };
  const first=seek(direction);
  return first.gap<=.62?first.best:seek(-direction).best;
}
export function generateBoard(score: number, random = Math.random, previous?: Board): Board {
  const size = Math.min(LIMITS.maxGrid, 2 + score), count = size * size;
  const roll = (range: number) => Math.min(range - 1, Math.max(0, Math.floor(random() * range)));
  let odd = roll(count);
  if (previous?.size === size && previous.odd === odd) odd = (odd + 1 + roll(count - 1)) % count;
  const hue = previous ? (previous.hue + 29 + roll(303)) % 360 : roll(360);
  const saturation = 49 + roll(33), base = 41 + roll(19);
  const target = calibratedTarget(hue,saturation,base,desiredDelta(score),roll(2)?1:-1);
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
