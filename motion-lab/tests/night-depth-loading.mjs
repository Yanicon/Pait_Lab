import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {writeFile} from 'node:fs/promises';

const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
function barrier(){
  let open,announce;
  const opened=new Promise(r=>open=r),requested=new Promise(r=>announce=r);
  return {open,requested,handle:async r=>{announce();await opened;await r.continue();}};
}
async function inspectPins(page){
  const flags=await page.locator('.town-pin').evaluateAll(nodes=>nodes.map(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5));
  }));
  assert.deepEqual(flags,[true,true,true,true]);
}
async function createPage(seed=36){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:process.env.PAIT_GATE_ACTIVE==='1'?'no-preference':'reduce'});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(stars=>{
    if(stars)localStorage.setItem('pait-lab-next:winter-town/score-v1/flyby-motion-check',JSON.stringify({sense:{best:24,attempts:5}}));
    const native=CanvasRenderingContext2D.prototype.drawImage;
    const copies=new WeakMap(),seen=window.loadingTrainProof=[];
    CanvasRenderingContext2D.prototype.drawImage=function(src,...a){
      if(src.src?.includes('/train-night')&&a.length===8)copies.set(this.canvas,true);
      if(copies.get(src)){
        if(this.canvas.classList.contains('town-actors')){
          const town=this.canvas.closest('.winter-night');
          seen.push({state:town?.dataset.trainOcclusion,depth:town?.dataset.trainDepth??null,stars:town?.dataset.cityStars,at:performance.now()});
        }else copies.set(this.canvas,true);
      }
      return native.call(this,src,...a);
    };
  },seed);
  return page;
}
async function enter(page){
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Flyby motion check');
  await page.locator('.gate-form button[type=submit]').click();
}
try{
  const p=await createPage(),staticTall=barrier(),staticWide=barrier(),vehicle=barrier(),color=barrier();
  await p.route('**/train-depth-v3-3-tall-full.bin.gz',staticTall.handle);
  await p.route('**/train-depth-v3-3-wide-full.bin.gz',staticWide.handle);
  await p.route('**/train-vehicle-depth.bin.gz',vehicle.handle);
  await p.route('**/train-night-64.webp',color.handle);
  await enter(p);
  const city=p.locator('.winter-night[data-city-ready=yes][data-city-stars="36"]');
  await city.and(p.locator('[data-train-occlusion=loading]')).waitFor();
  // Both data layers start without waiting for the still-blocked color request.
  await Promise.all([staticTall.requested,vehicle.requested,color.requested]);
  await inspectPins(p);
  assert.deepEqual(await p.evaluate(()=>loadingTrainProof),[]);
  color.open();
  await city.and(p.locator('[data-train-headings="64"][data-train-occlusion=loading]')).waitFor();
  assert.deepEqual(await p.evaluate(()=>loadingTrainProof),[]);
  staticTall.open();
  await city.and(p.locator('[data-train-depth="3-tall"][data-train-occlusion=loading]')).waitFor();
  assert.deepEqual(await p.evaluate(()=>loadingTrainProof),[]);
  vehicle.open();
  await city.and(p.locator('[data-train-occlusion=native]')).waitFor();
  await p.waitForFunction(()=>loadingTrainProof.length>0);
  const portrait=await p.evaluate(()=>loadingTrainProof);
  assert.ok(portrait.every(x=>x.state==='native'&&x.depth==='3-tall'));
  await p.setViewportSize({width:1440,height:900});
  await staticWide.requested;
  await city.and(p.locator('[data-train-occlusion=loading]')).waitFor();
  const before=await p.evaluate(()=>loadingTrainProof.length);
  await inspectPins(p);
  await p.waitForTimeout(140);
  assert.equal(await p.evaluate(()=>loadingTrainProof.length),before,'no old-aspect or unmasked train during resize');
  staticWide.open();
  await city.and(p.locator('[data-train-depth="3-wide"][data-train-occlusion=native]')).waitFor();
  await p.waitForFunction(n=>loadingTrainProof.length>n,before);
  const landscape=await p.evaluate(n=>loadingTrainProof.slice(n),before);
  assert.ok(landscape.every(x=>x.state==='native'&&x.depth==='3-wide'));
  await p.close();
  const fallback=await createPage(0);
  await fallback.route('**/train-depth-v3-0-tall-full.bin.gz',r=>r.abort('failed'));
  await fallback.route('**/train-vehicle-depth.bin.gz',r=>r.abort('failed'));
  await enter(fallback);
  await fallback.locator('.winter-night[data-city-ready=yes][data-city-stars="0"][data-train-occlusion=fallback]').waitFor();
  await fallback.waitForFunction(()=>loadingTrainProof.length>0);
  const recovered=await fallback.evaluate(()=>loadingTrainProof);
  assert.ok(recovered.every(x=>x.state==='fallback'&&x.depth===null&&x.stars==='0'));
  await inspectPins(fallback);
  assert.deepEqual(errors,[]);
  console.log('PASS withheld both plate-specific and vehicle depth; no wrong frames; rail visible without another click. No stale aspect frame on resize. Real failed 0-star requests fall back.');
  if(process.env.PAIT_GATE_QA)await writeFile(process.env.PAIT_GATE_QA,JSON.stringify({portrait,landscape,recovered,errors},null,2));
}finally{await browser.close();await new Promise(r=>host.httpServer.close(r));}
