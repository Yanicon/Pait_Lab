import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const text=await readFile(new URL('../src/christmas/mapProgress.ts',import.meta.url),'utf8');
const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {cityProgress,CELEBRATION_STEPS}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
assert.deepEqual(CELEBRATION_STEPS,[1,12,30,60,90,120]);
assert.equal(cityProgress(0).ornaments,0);
assert.equal(cityProgress(1).ornaments,1);
for(const [i,t] of CELEBRATION_STEPS.entries()){
 assert.equal(cityProgress(t-1).level,i);
 assert.equal(cityProgress(t).level,i+1);
 assert.ok(cityProgress(t).ornaments>0);
}
assert.equal(cityProgress(120).next,null);
assert.equal(cityProgress(120).ornaments,30);
assert.equal(cityProgress(Infinity).level,0);
assert.equal(cityProgress(-10).level,0);
console.log('Map celebration milestones, first reward, and maximum ornaments passed.');
