import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const text = await readFile(new URL('../src/christmas/airlines/physics.ts',import.meta.url), 'utf8');
const js = ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {
  BIOMES, MISSIONS, PRICES, START, STEP, createRun, tick, tryJump, chunk, ground, isObstacle,
  reward,
}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));

const max={power:10,speed:10,sliding:10};
function simulate({upgrades=START,angle=30,quality=.97,seed=1,endless=false,controller=()=>{}}={}) {
  const r=createRun(angle,quality,upgrades,seed,endless);
  for(let n=0;n<120*421&&!r.done;n++){controller(r); tick(r);}
  assert.ok(r.done||endless,'campaign run terminates');
  return r;
}
const lower=simulate({upgrades:START,angle:17,quality:.55});
const medium=simulate({upgrades:START,angle:19,quality:.70});
assert.ok(reward(lower,0).total>0&&reward(medium,Math.floor(lower.x)).total>0,'even a bad run earns coins');
let bank=0,record=0,attempt=0;
while(bank<PRICES[2]&&attempt<5){
 const starter=simulate({angle:15,quality:.65,seed:1,controller:r=>{if(r.x>=22&&r.stats.jumps===0)tryJump(r);}});
 bank+=reward(starter,record).total;record=Math.max(record,Math.floor(starter.x));attempt++;
}
assert.ok(attempt>=2&&attempt<=4,'a modest, repeated starter launch earns the first upgrade in 2–4 starts');
const training = simulate({angle:15,controller:r=>{if(r.x>=22&&r.stats.jumps===0)tryJump(r);}});
assert.equal(training.marks[0],3,'first mission has a 3-star win with starting upgrades');

const attempted=new Set();
const gold=simulate({upgrades:max,angle:15,controller:r=>{
  if(r.x>=48&&!attempted.has('early')){tryJump(r);attempted.add('early');}
  const i=Math.floor(r.x/100), items=chunk(r.track,i).concat(chunk(r.track,i+1));
  const barrier=items.find(a=>isObstacle(a.kind)&&!attempted.has(a.id)&&a.x-r.x>4&&a.x-r.x<=26&&a.y<=3&&r.y-ground(r.x)<4);
  if(barrier&&tryJump(r))attempted.add(barrier.id);
}});
assert.equal(gold.release,true);
assert.deepEqual(gold.marks,MISSIONS.map(()=>3));
assert.ok(gold.stats.legacy>=1 && gold.stats.glide>=200 && gold.stats.cups>=10);
assert.ok(gold.stats.bumps<=3);
assert.ok(gold.stats.jumps>3,'recharging yields more than initial charges without holding');
const risky=simulate({upgrades:{power:7,speed:7,sliding:7},angle:15});
assert.ok(risky.stats.bugs>=3,'three bug collisions in one actual run are possible');
const endless=simulate({upgrades:max,angle:15,endless:true});
assert.ok(endless.x>5000&&!endless.release,'endless continues beyond Production');
assert.ok(endless.marks.every(x=>x===0),'endless never pays campaign stars');
assert.equal(new Set([...gold.hit]).size,gold.hit.size);
assert.equal(PRICES[10],1000);
assert.deepEqual(BIOMES.map(v=>v.from),[0,250,750,1500,2500,3500,5000]);

// Progression assumes no externally seeded currency: calibrate modest first tries, three
// alternating track timings, and actual purchases from rewards with a shallow-hit strategy.
let levelUp={...START},funds=0,paid=0,unlockedAt=0,maxedAt=0;
for(let launches=1;launches<=28;launches++){
 const ids=new Set(), seed=(launches-1)%3===0?1:1+(launches-1)%2;
 const r=simulate({upgrades:levelUp,angle:15,quality:launches<=3?.65:.97,seed,controller:r=>{
   if(r.x>=(launches<=3?22:48)&&!ids.has('early')){tryJump(r);ids.add('early');}
   const cell=Math.floor(r.x/100), visible=chunk(r.track,cell).concat(chunk(r.track,cell+1));
   const hazard=visible.find(a=>isObstacle(a.kind)&&!ids.has(a.id)&&a.x-r.x>4&&a.x-r.x<=26&&a.y<=3&&r.y-ground(r.x)<4);
   if(hazard&&tryJump(r))ids.add(hazard.id);
 }});
 if(r.release&&!unlockedAt)unlockedAt=launches;
 funds+=reward(r,paid).total;paid=Math.max(paid,Math.floor(r.x));
 while(true){
   const next=Object.keys(levelUp).sort((a,b)=>levelUp[a]-levelUp[b]).find(id=>levelUp[id]<10&&funds>=PRICES[levelUp[id]+1]);
   if(!next)break;
   funds-=PRICES[levelUp[next]+1];levelUp={...levelUp,[next]:levelUp[next]+1};
 }
 if(Object.values(levelUp).every(v=>v===10)){maxedAt=launches;break;}
}
assert.ok(unlockedAt>0&&unlockedAt<=14,'release reachable from an empty wallet and starting upgrades');
assert.ok(maxedAt>0&&maxedAt<=28,'legitimate earnings buy all 27 upgrades without lengthy grinding');
console.log('Airlines economy: first upgrade at',attempt,'; Production at',unlockedAt,'; maximum all upgrades at',maxedAt);

function clean(levels,{angle=22,quality=1}={}) {
 const r=createRun(angle,quality,levels,1);
 for(let i=0;i<20;i++)r.track.chunks.set(i,[]);
 for(let i=0;!r.done&&i<120*100;i++)tick(r);
 return r;
}
const origin=clean(START);
const power=clean({...START,power:5});
const speed=clean({...START,speed:8});
const slide=clean({...START,sliding:10});
assert.ok(power.x>origin.x+25);
assert.ok(speed.x>origin.x+2);
assert.ok(slide.stats.glide>origin.stats.glide+10);
const upper=createRun(15,1,{power:10,speed:1,sliding:1},1);
assert.ok(upper.cap>=upper.vx&&upper.vx>40,'power is never clipped by the speed ceiling');
upper.track.chunks.set(0,[]);
assert.ok(tryJump(upper));
assert.ok(!tryJump(upper),'jump cooldown prevents double-use');
for(let i=0;i<84;i++)tick(upper);
assert.ok(tryJump(upper));
assert.equal(upper.charges,1);

function frameReplay(hz){
 const r=createRun(22,.88,START,1); let acc=0;
 for(let f=0;f<hz*10;f++){acc+=1/hz;while(acc+1e-10>=STEP){tick(r);acc-=STEP;}}
 return r;
}
const a=frameReplay(60), b=frameReplay(144);
assert.equal(a.x,b.x);assert.deepEqual(a.stats,b.stats);
const content=chunk(createRun(22,.88,START,1).track,0);
assert.equal(new Set(content.map(x=>x.id)).size,content.length);
assert.ok(!content.some(x=>x.x<0));
const swept=createRun(15,1,max,1);
swept.x=10;swept.y=1.05+ground(10);swept.grounded=true;swept.vx=75;
swept.track.chunks.set(0,[{id:'coin-1',kind:'gold',x:10.45,y:1.05,half:.03,height:.12}]);
for(let i=0;i<24;i++)tick(swept);
assert.equal(swept.stats.coins,10,'swept pickup at max speed is not missed or repeated');
assert.equal(reward(gold,4991).record,0);
assert.equal(reward(gold,4990).record,20);
console.log('Airlines: starter gold, all ten gold missions, 5000m, endless, named achievements, independent upgrades, timestep and swept items passed.');
