const assert = require('node:assert/strict');
const path = require('node:path');
const { buildSync } = require('esbuild');
const result=buildSync({entryPoints:[path.join(__dirname,'engine.ts')],format:'cjs',bundle:true,write:false});
const mod={exports:{}};
Function('module','exports',result.outputFiles[0].text)(mod,mod.exports);
const {LIMITS,desiredDelta,perceptualDelta,colorAt,generateBoard,begin,answer,moveGrid}=mod.exports;
const random = () => .27109;
assert.equal(LIMITS.correct,1000);
assert.equal(LIMITS.start,15000);
assert.equal(LIMITS.wrong,3000);
let r=begin(100,random);
assert.equal(r.deadline,15100);
assert.equal(r.board.size,2);
assert.equal(new Set(Array.from({length:4},(_,i)=>colorAt(r.board,i))).size,2);
assert.equal(Array.from({length:4},(_,i)=>colorAt(r.board,i)).filter(x=>x===colorAt(r.board,r.board.odd)).length,1);
let pick=answer(r,(r.board.odd+1)%4,101,random);
assert.equal(pick.correct,false);
assert.equal(pick.run.board,r.board);
assert.equal(pick.run.deadline,r.deadline-LIMITS.wrong);
assert.equal(pick.run.wrong,1);
r=pick.run;
for(let i=0;i<24;i++){
  const before=r, out=answer(r,r.board.odd,120+i,random);
  assert.equal(out.correct,true);
  r=out.run;
  assert.equal(r.wrong,1);
  assert.equal(r.score,i+1);
  assert.equal(r.deadline,before.deadline+LIMITS.correct);
  assert.equal(r.board.size,Math.min(3+i,8));
  assert.equal(r.board.level,i+2);
  assert.ok(perceptualDelta(r.board)<perceptualDelta(before.board));
  if(before.board.size===8)assert.notEqual(before.board.odd,r.board.odd);
}
assert.equal(answer(r,r.board.odd,r.deadline,random),null);
assert.equal(answer(r,-1,125,random),null);
const last=answer(r,(r.board.odd+1)%64,r.deadline-1,random);
assert.equal(last.run.deadline,r.deadline-1);
let state=76593;
const rng=()=>{state=(state*1664525+1013904223)>>>0;return state/0x100000000};
let error=0;
for(let i=0;i<12000;i++){
  const x=i%42,b=generateBoard(x,rng);
  assert.ok(b.odd>=0 && b.odd<b.size**2 && b.hue>=0 && b.hue<360);
  assert.ok(b.target>=9&&b.target<=91);
  error=Math.max(error,Math.abs(perceptualDelta(b)-desiredDelta(x)));
}
assert.ok(error<.7,'ΔE error '+error);
// Verify actual distinct RGB tile colors and strictly decreasing perceptual
// distance far beyond the 8×8 transition and the 30-round achievement.
for(let seed=0;seed<64;seed++){
  state=seed;
  let board=generateBoard(0,rng), previous=perceptualDelta(board);
  for(let score=1;score<=120;score++){
    const next=generateBoard(score,rng,board), delta=perceptualDelta(next);
    assert.ok(delta>0&&delta<previous,`seed ${seed}, round ${score}: ${previous} → ${delta}`);
    assert.notEqual(colorAt(next,next.odd),colorAt(next,(next.odd+1)%(next.size**2)));
    if(score===10)assert.ok(delta<5.3,'round 10 is harder than the previous difficulty floor');
    if(score===30)assert.ok(delta>2.3,'the achievement is not gated by nearly invisible differences');
    board=next;previous=delta;
  }
}
assert.deepEqual(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Home','End'].map(k=>moveGrid(0,8,k)),[56,8,1,63,0,63]);
console.log('Color Sense engine: grid, timing, one target, keyboard, 12000 perceptually calibrated samples; worst ΔE error',error.toFixed(3));
