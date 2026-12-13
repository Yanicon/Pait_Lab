import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import ts from 'typescript';

const pending=new Map();
function read(name) {
  if(pending.has(name))return pending.get(name);
  const output=ts.transpileModule(readFileSync(new URL('../src/christmas/ux/'+name+'.ts',import.meta.url),'utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText;
  const exports={};pending.set(name,exports);
  runInThisContext('(function(exports,require){'+output+'\n})')(exports,(id)=>read(id.replace(/^\.\//,'')));
  return exports;
}
const {UX_LEVELS}=read('levels');
const {replayMoves,simulate,validateGraph,simulateRating,uxAwards,applyMove,moveCost}=read('engine');
assert.equal(UX_LEVELS.length,10);
let perfect=0;
for(const [stage,l] of UX_LEVELS.entries()){
  assert(l.population>=50&&l.population<=150);
  const baseline=simulate(l,l.graph);
  const edited=replayMoves(l,l.reference);assert.equal(edited.error,undefined,l.name);
  assert(edited.spent<=l.threshold[3],l.name);
  const validation=validateGraph(l,edited.graph);
  assert.deepEqual(validation.invalid,[],l.name);
  const s=simulate(l,edited.graph);
  const second=simulate(l,edited.graph);
  assert.deepEqual(s,second,'same seed + graph must reproduce all service/travel/queue events');
  const stars=simulateRating(l,s,edited.spent,validation.invalid);
  assert.equal(stars,3,l.name);
  assert.equal(simulateRating(l,baseline,0,validateGraph(l,l.graph).invalid),0,l.name+' baseline');
  assert.equal(s.delivered+Object.values(s.reasons).reduce((a,b)=>a+b,0),l.population,l.name);
  assert.equal(s.roles.reduce((a,b)=>a+b.total,0),l.population,l.name);
  assert(s.travel.every(t=>t.start<t.end)&&s.waits.every(w=>w.start<=w.end),l.name);
  assert(s.events.every((e,i)=>!i||s.events[i-1].t<=e.t),l.name);
  assert(s.conversion>baseline.conversion,l.name+' reference improves delivery');
  assert.equal(simulateRating(l,s,l.threshold[3]+1,[]),2,l.name+' star time/actions threshold');
  const awards=uxAwards(stage,stars,s,l.threshold[2]);
  if(stage===0){assert(awards.includes('ux_first_three'));assert(awards.includes('ux_perfect_delivery'));}
  if(stage===4)assert(awards.includes('ux_return_time'));
  if(stage===9)assert(awards.includes('ux_final_three'));
  if(awards.includes('ux_perfect_delivery'))++perfect;
  console.log(`UX Express ${stage+1}: ${baseline.delivered} → ${s.delivered}/${s.population}, ${s.average.toFixed(1)} s, ${edited.spent} actions, 3★`);
}
assert(perfect>0);

// Require ordered, role-specific milestones even if a direct line is present.
const international=UX_LEVELS[7];
const direct={...international.graph,edges:[{from:'start',to:'finish'}]};
assert.deepEqual(validateGraph(international,direct).invalid,['local','abroad']);
assert.equal(simulate(international,direct).delivered,0);
const requiredRemoval=applyMove(international,international.graph,{type:'remove',id:'customs'});
assert(requiredRemoval.error&&requiredRemoval.graph===undefined);

// Reverting the history restores both track layout and exact spent budget.
const withTwo=replayMoves(UX_LEVELS[0],UX_LEVELS[0].reference);
const withOne=replayMoves(UX_LEVELS[0],UX_LEVELS[0].reference.slice(0,-1));
assert.equal(withTwo.spent-withOne.spent,moveCost(UX_LEVELS[0].reference.at(-1)));
assert.deepEqual(replayMoves(UX_LEVELS[0],[]).graph,UX_LEVELS[0].graph);
assert(Object.values(simulate(UX_LEVELS[8],UX_LEVELS[8].graph).reasons).some(n=>n>0));
console.log('UX Express: deterministic traces, order/role guards, all 10 paths, score and achievements validated.');
