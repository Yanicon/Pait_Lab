import { deltaE2000, hexToLab } from '../colorGessr/color';
export const LIMITS = { start: 15_000, correct: 1_000, wrong: 3_000, maxGrid: 8 } as const;
export type Board = { level: number; size: number; odd: number; hue: number; saturation: number; base: number; target: number };
export type ColorSenseResult = { score: number; maxGrid: number; wrong: number };
export type Run = ColorSenseResult & { board: Board; deadline: number };
export function desiredDelta(score: number) {
  return 2.6 + 9.8 * .85 ** Math.max(0, score);
}
// Calibrate in the same 8-bit RGB colors used to paint the tiles. In
// particular, two different lightness numbers must never produce equal tiles.
function hslHex(h:number,s:number,l:number){
  const k=(n:number)=>(n+h/30)%12, a=s/100*Math.min(l/100,1-l/100);
  const channel=(n:number)=>Math.round(255*(l/100-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1)))).toString(16).padStart(2,'0');
  return '#'+channel(0)+channel(8)+channel(4);
}
export const perceptualDelta=(b:Board)=>deltaE2000(hexToLab(hslHex(b.hue,b.saturation,b.base)),hexToLab(hslHex(b.hue,b.saturation,b.target)));
type Calibration = { lightness: number; delta: number };
function calibratedTarget(h:number,s:number,l:number,aim:number,ceiling:number,direction:number) {
  const from=hexToLab(hslHex(h,s,l));
  let best:Calibration|undefined;
  const consider=(lightness:number)=>{
    const delta=deltaE2000(from,hexToLab(hslHex(h,s,lightness)));
    if(delta>0&&delta<ceiling&&(!best||Math.abs(delta-aim)<Math.abs(best.delta-aim)))best={lightness,delta};
    return delta;
  };
  const seek=(dir:number)=>{
    let a=0, b=dir>0?91-l:l-9;
    for(let i=0;i<15;i++){
      const m=(a+b)*.5,delta=consider(l+dir*m);
      if(delta<aim&&delta<ceiling)a=m;else b=m;
    }
  };
  seek(direction);
  if(!best||Math.abs(best.delta-aim)>.16)seek(-direction);
  return best;
}
export function generateBoard(score: number, random = Math.random, previous?: Board): Board {
  const level=score+1, size = Math.min(LIMITS.maxGrid, 2 + score), count = size * size;
  const roll = (range: number) => Math.min(range - 1, Math.max(0, Math.floor(random() * range)));
  let odd = roll(count);
  if (previous?.size === size && previous.odd === odd) odd = (odd + 1 + roll(count - 1)) % count;
  const hue = previous ? (previous.hue + 29 + roll(303)) % 360 : roll(360);
  const saturation = 49 + roll(33), base = 41 + roll(19), direction=roll(2)?1:-1;
  const previousDelta=previous?perceptualDelta(previous):Infinity;
  // Make the rendered distance decrease even if RGB rounding or a new hue
  // would otherwise reverse two adjacent rounds. Leave a small but declining
  // step after the curve flattens so the large grids keep getting harder.
  const ceiling=previousDelta-.0001;
  const aim=Math.min(desiredDelta(score), previousDelta*.9975);
  let board:Board|undefined, gap=Infinity;
  for(let i=0;i<24;i++){
    const h=(hue+i*37)%360, s=49+(saturation-49+i*7)%33, l=41+(base-41+i*5)%19;
    const match=calibratedTarget(h,s,l,aim,ceiling,direction);
    if(!match)continue;
    const err=Math.abs(match.delta-aim);
    if(err<gap){board={level,size,odd,hue:h,saturation:s,base:l,target:match.lightness};gap=err;}
    if(gap<(aim<3.4?.025:.15))break;
  }
  if(board)return board;
  // At the limit of distinguishable 8-bit colors, keep the target visible
  // rather than returning an indistinguishable board.
  if(previous)return {...previous,level,size,odd};
  return {level,size,odd,hue,saturation,base,target:base+direction*3};
}
export function colorAt(board: Board, index: number) {
  return hslHex(board.hue,board.saturation,index === board.odd ? board.target : board.base);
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
