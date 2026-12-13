const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const compile = ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname, 'engine.ts'), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod = {exports:{}};
Function('module','exports',compile)(mod,mod.exports);
const {LIMITS,lightnessDelta,colorAt,generateBoard,begin,answer,moveGrid}=mod.exports;
const random = () => .27109;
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
  assert.equal(r.maxGrid,Math.min(3+i,8));
  assert.equal(r.board.size,r.maxGrid);
  assert.ok(Math.abs(r.board.base-r.board.target)<=Math.abs(before.board.base-before.board.target));
  assert.ok(Math.abs(r.board.base-r.board.target)>=LIMITS.minLightnessDelta);
  if(before.board.size===8) assert.notEqual(before.board.odd,r.board.odd);
}
assert.equal(answer(r,r.board.odd,r.deadline,random),null);
assert.equal(answer(r,-1,125,random),null);
const last=answer(r,(r.board.odd+1)%64,r.deadline-1,random);
assert.equal(last.run.deadline,r.deadline-1);
for (let x=0;x<100;x++) for(const p of [()=>0,()=>.999999,Math.random]){
  const b=generateBoard(x,p);
  assert.ok(b.odd>=0 && b.odd<b.size**2 && b.hue>=0 && b.hue<360);
  assert.ok(b.target>=19&&b.target<=81);
  assert.equal(Math.abs(b.target-b.base),lightnessDelta(x));
}
assert.deepEqual(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Home','End'].map(k=>moveGrid(0,8,k)),[56,8,1,63,0,63]);
console.log('Color Sense engine: four through 64 tiles, one target, 15s/+5s/−3s, monotone contrast floor, no time extension after expiry, stable mistakes, 8×8 rotation, keyboard.');
