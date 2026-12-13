import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
const cwd=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const {outputFiles}=await build({
  stdin:{contents:`export * from './src/christmas/factory/data'; export * from './src/christmas/factory/engine';`,resolveDir:cwd},
  bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',
});
const { catalogue, orders, shifts, capTitles, createFactory, factoryAwards, updateFactory, restoreFactory, starsFor, inspect, configFor, visibleJobs }=
  await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

assert(catalogue.length>=30);
assert(orders.length>=40);
assert.equal(new Set(orders.map(o=>o.id)).size,orders.length);
assert.equal(new Set(shifts.flatMap(s=>s.orderIDs)).size,orders.length);
assert.equal(shifts.length,10);
let positiveClean=false,positivePixel=false,tenCombo=false;

const simulate=(index, upgrades={})=>{
 let s=createFactory(index,upgrades,'factory-test-'+index);
 const doneOrBusy=new Set(['assembling','checking','packing','sent','expired']);
 const enter=(a,dt=.42)=>{s=updateFactory(s,a);s=updateFactory(s,{type:'tick',dt});};
 let maxActive=0;
 for(let iterations=0;s.status==='playing'&&iterations<1e4;iterations++){
   const pending=visibleJobs(s);
   const usable=pending.filter(j=>!doneOrBusy.has(j.phase)).sort((a,b)=>a.due-b.due);
   maxActive=Math.max(maxActive,pending.filter(j=>['assembling','checking','packing'].includes(j.phase)).length);
   const capacity=Math.min(5,(index===8?1:index===0?1:2)+(upgrades.belt??0));
   let changed=false;
   for(const j of usable){
      if(j.phase==='packed'){enter({type:'send',job:j.id});changed=true;break;}
      if(j.phase==='checked'){
       if(pending.filter(q=>['assembling','checking','packing'].includes(q.phase)).length<capacity){enter({type:'station',station:'pack',job:j.id});changed=true;break;}
      }
      if(j.phase==='qa-ready'){
       if(s.now>=s.outageUntil&&pending.filter(q=>['assembling','checking','packing'].includes(q.phase)).length<capacity){enter({type:'station',station:'qa',job:j.id});changed=true;break;}
      }
      if(j.phase==='draft'){
       const o=configFor(j), parts=o.required.map(need=>catalogue.find(c=>c.system===undefined&&c.includes.length===1&&c.includes.includes(need))?.id);
       assert(parts.every(Boolean),'Coverage missing for '+o.title+'/'+o.required.map(x=>capTitles[x]).join(','));
       // Each solver action consumes a physical decision / tap equivalent. Drafts are revisited after incidents.
       if(j.items.join(',')!==parts.join(',')){
        if(j.items.length>0){enter({type:'remove',job:j.id,index:j.items.length-1});changed=true;break;}
        for(const part of parts)enter({type:'add',job:j.id,part},.72);
        changed=true;break;
       }
       const flags={spacing:j.revisedSpacing??o.spacing,layout:j.revisedLayout?'stack':o.layout,mobile:o.mobile,labels:true,strong:true,focus:true,hover:j.extraHover,linked:true};
       const wrongEntry=Object.entries(flags).find(([key,value])=>j[key]!==value);
       if(wrongEntry){enter({type:'set',job:j.id,key:wrongEntry[0],value:wrongEntry[1]},.65);changed=true;break;}
       if(pending.filter(q=>['assembling','checking','packing'].includes(q.phase)).length<capacity){
        enter({type:'station',station:'assembly',job:j.id});changed=true;break;
       }
      }
   }
   if(!changed){
     if(upgrades.coffee&&!s.usedCoffee&&s.now>30){enter({type:'coffee'});}
     else s=updateFactory(s,{type:'tick',dt:.5});
   }
 }
 return {s,maxActive};
};

for(let i=0;i<10;i++){
 const {s,maxActive}=simulate(i);
 const stars=starsFor(s);
 console.log(i+1,shifts[i].title,'sent',s.sent,'misses',s.misses,'score',s.score,'quality',s.sent?s.quality/s.sent:0,'stars',stars,'maxActive',maxActive);
 assert.equal(s.status,'done');
 assert.equal(stars,3,`Shift ${i+1} is not gold without upgrades`);
 assert.equal(s.incident,shifts[i].events.filter(x=>x.at<=s.now).length);
 if(i===7){
   assert(maxActive>=2);
   assert(factoryAwards(s,0).includes('factory_first_try'));
   assert(!factoryAwards(s,1).includes('factory_first_try'));
 }
 if(i===9)assert.deepEqual(factoryAwards(s,0),['factory_clean','factory_pixel','factory_first_try','factory_combo','factory_final_three']);
 positiveClean ||= s.clean; positivePixel ||= s.pixel; tenCombo ||= s.peakCombo>=10;
}
assert(positiveClean&&positivePixel&&tenCombo);
const stronger={belt:3,layout:3,pack:3,qa:3,coffee:3,system:3};
assert.equal(starsFor(simulate(9,stronger).s),3);
let s=createFactory(0,{},'factory-errors');
const j=s.jobs[0];
assert(inspect(j).errors.length>0);
assert.equal(updateFactory(s,{type:'send',job:j.id}).score,0);
s=updateFactory(s,{type:'add',job:j.id,part:'cta'});
s=updateFactory(s,{type:'station',job:j.id,station:'assembly'});
s=updateFactory(s,{type:'tick',dt:6});
s=updateFactory(s,{type:'station',job:j.id,station:'qa'});
s=updateFactory(s,{type:'tick',dt:5});
assert.equal(s.jobs[0].phase,'draft');
assert.equal(s.jobs[0].corrections,1);
assert.equal(s.score,0);
const p=restoreFactory(s);
assert.equal(p.status,'paused');
assert.equal(updateFactory(p,{type:'tick',dt:300}).now,p.now);
assert.equal(restoreFactory({version:1}),null);
let w=simulate(0).s;
const previous=w.score;
w=updateFactory(w,{type:'send',job:w.jobs[0].id});
assert.equal(w.score,previous);
console.log('Factory: 10 gold routes, parallel stations, events, achievements, failure, pause and idempotent delivery passed');
