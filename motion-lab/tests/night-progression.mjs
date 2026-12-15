import { strict as assert } from 'node:assert';
import { mkdir, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { preview } from 'vite';

// Use a temporary browser context per profile. No application shortcuts or
// fabricated counts: replay real Color Sense, CIEDE2000 and Airlines engines.
const src = (await build({
  stdin: { contents: `
    export * from './src/christmas/townProgress';
    export * from './src/christmas/progress';
    export * from './src/christmas/city/nightProgress';
    export * from './src/christmas/city/nightProjection';
    export * as flight from './src/christmas/airlines/physics';
    export * as sense from './src/christmas/colorSense/engine';
    export * as gessr from './src/christmas/colorGessr/color';
    export {authAdapter as localAuth} from './src/auth/adapters/localAuth';
  `,resolveDir:process.cwd()}, bundle:true,format:'esm',write:false
})).outputFiles[0].text;

async function play({src,mid}){
  const u=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
  const game=await import(u);URL.revokeObjectURL(u);
  const p=game.localAuth.getSession().id;
  const summary=()=>game.townSummary(game.loadTown(p),game.loadProgress(p));
  const ledger=[summary().stars];
  let seed=975;
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function senseRun(n){
    let gameState=game.sense.begin(0,rng);
    for(let i=1;i<=n;i++)gameState=game.sense.answer(gameState,gameState.board.odd,i*1250,rng).run;
    if(game.sense.answer(gameState,gameState.board.odd,gameState.deadline,rng)!==null)throw Error('deadline');
    game.storeSense(p,gameState);ledger.push(summary().stars);
  }
  senseRun(1);
  const launches=[];
  if(mid){
    senseRun(8);senseRun(12);
    seed=975;
    const guesses=['#BAAF1A','#ADF786','#B53A6B','#DAF095','#081A13','#0D0D12','#56BF36','#D68CDB','#BABD0B','#25402A','#160D61','#60BA00','#583CB5','#A1AD13','#1F8D99'];
    const rounds=game.gessr.palette(rng).map((target,i)=>game.gessr.judge(target,guesses[i]));
    game.storeGessr(p,{score:rounds.reduce((sum,r)=>sum+r.score,0),rounds});
    ledger.push(summary().stars);
    for(const [angle,quality,jumpAt] of [[29,.95,22],[15,.85,44]]){
      const progress=game.loadProgress(p);
      const n=progress.counters.airlines_launches??0;
      const run=game.flight.createRun(angle,quality,progress.upgrades.airlines,n%3===0?1:1+n%2);
      const id='flight-'+n;
      game.commitGame(p,'airlines',{runId:id+'/launch',counters:{airlines_launches:1},award:quality>=.95?['airlines_perfect']:[]});
      for(let j=0;j<120*421&&!run.done;j++){
        if(run.x>=jumpAt&&!run.stats.jumps)game.flight.tryJump(run);
        game.flight.tick(run);
      }
      if(!run.done)throw Error('non-terminating flight');
      const score=Math.floor(run.x), marks=run.marks.flatMap((stars,stage)=>stars?[{stars,stage,score}]:[]);
      const flight={runId:id+'/finish',marks,coins:game.flight.reward(run,progress.bestDistance).total,bestDistance:score};
      game.commitGame(p,'airlines',flight);
      game.commitGame(p,'airlines',flight); // the same finish cannot pay twice
      launches.push({score,marks:run.marks.slice(0,2)});
      ledger.push(summary().stars);
    }
    senseRun(8);
    game.storeGessr(p,{score:0,rounds:rounds.map(r=>game.gessr.judge(r.target,null))});
    ledger.push(summary().stars);
  }
  const state=summary();
  const tiers=[0,1,11,12,29,30,59,60,89,90,119,120].map(points=>{
    const level=game.nightStage(points);return {points,level,...game.progressDetails(level)};
  });
  const canvas=document.createElement('canvas');canvas.width=1440;canvas.height=828;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  const f=game.nightFrame(canvas.width,canvas.height);
  const atlas=new Image();atlas.src=new URL('christmas/night/festival-atlas.webp',document.baseURI);await atlas.decode();
  function paint(time,stage,light){
    c.clearRect(0,0,1440,828);
    if(light)game.paintFirLights(c,f,time,stage);
    else game.paintProgressVisitors(c,f,atlas,time,stage);
    const data=c.getImageData(0,0,1440,828).data;
    let opaque=0,stamp=0;
    for(let i=3;i<data.length;i+=4)if(data[i]>80){opaque++;stamp=(stamp+data[i]*(i-1))%1000000007;}
    return [opaque,stamp];
  }
  const moving=[];
  for(let stage=0;stage<=6;stage++){
    moving.push({stage,peopleAtStart:paint(0,stage,false),peopleInMotion:paint(1.7,stage,false),lights:paint(0,stage,true)});
  }
  return {state,ledger,launches,tiers,moving,book:game.loadTown(p),isolated:game.townSummary(game.loadTown('unrelated'),game.loadProgress('unrelated')).stars};
}

const {nightFrame}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const dir=process.env.PAIT_PROGRESS_SHOTS;
if(dir)await mkdir(dir,{recursive:true});
const host=await preview({configFile:false,base:'/Pait_Lab/',build:{outDir:process.env.PAIT_DIST||'dist'},preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[], report=[];
const fallbackTest=!!process.env.PAIT_PROGRESS_FALLBACK;
try {
  for(const stars of [1,36]){
    const ctx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
    const page=await ctx.newPage();
    if(fallbackTest)await page.route('**/night-village-53-stage3-*.webp',route=>route.abort('failed'));
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400&&!(fallbackTest&&x.url().includes('stage3-')))errors.push(x.url());});
    await page.goto(base+'#/games');
    await page.locator('.gate-form input').fill('Village QA '+stars);
    await page.locator('.gate-form button[type=submit]').click();
    const town=page.locator('.winter-night[data-city-ready=yes][data-train-art=blender]');
    await town.waitFor();
    assert.equal(await town.getAttribute('data-city-stars'),'0');
    const {state,ledger,launches,book,tiers,moving,isolated}=await page.evaluate(play,{src,mid:stars===36});
    assert.equal(isolated,0);
    assert.deepEqual(tiers.map(x=>x.level),[0,1,1,2,2,3,3,4,4,5,5,6]);
    assert.deepEqual(tiers.filter((t,i,arr)=>!i||t.level!==arr[i-1].level).map(t=>[t.extraFirs,t.extraPeople]),[[0,0],[2,0],[5,2],[12,6],[16,8],[21,10],[27,12]]);
    assert.equal(moving[1].peopleAtStart[0],0);
    for(let stage=2;stage<=6;stage++){
      assert.ok(moving[stage].peopleAtStart[0]>moving[stage-1].peopleAtStart[0]);
      assert.notDeepEqual(moving[stage].peopleAtStart,moving[stage].peopleInMotion);
      if(stage!==3)assert.ok(moving[stage].lights[0]>moving[stage-1].lights[0]);
    }
    assert.equal(state.stars,stars);
    assert.equal(book.sense.best,stars===1?1:12);
    if(stars===36){
      assert.deepEqual([state.sense,state.gessr,state.airlines],[18,13,5]);
      assert.deepEqual(ledger,[0,1,12,18,31,34,36,36,36]);
      assert.equal(book.gessr.best,4300);
      assert.deepEqual(launches,[{score:216,marks:[3,0]},{score:318,marks:[2,2]}]);
    }
    await page.reload();
    await town.locator('[data-stall=cocoa]').waitFor();
    await page.getByLabel(stars+' из 120 звёзд').waitFor();
    assert.equal(await town.getAttribute('data-city-stage'),stars===1?'1':'3');
    assert.equal(await town.getAttribute('data-city-gatherings'),stars===1?'':'walk gift pack');
    assert.equal(await town.getAttribute('data-city-visitors'),stars===1?'0':'6');
    assert.equal(await town.locator('.town-next-star').textContent(),'До нового этапа: '+(stars===1?11:24)+'\u00a0★');
    const frame=()=>town.locator('.town-actors').evaluate(c=>c.toDataURL());
    const sizes=[];
    for(const [width,height] of [[1440,900],[390,844],[320,568],[568,320],[768,1024],[2048,1080]]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(230);
      await town.waitFor();
      const bounds=await town.evaluate(el=>{
        const area=el.getBoundingClientRect();
        const all=[...el.querySelectorAll('.town-pin,.market-stall,.easter-stall,.town-progress-panel')];
        const rs=all.map(n=>n.getBoundingClientRect()),errors=[];
        for(const [i,r] of rs.entries()){
          if(r.left<area.left-.5||r.top<area.top-.5||r.right>area.right+.5||r.bottom>area.bottom+.5)errors.push('clipped '+i);
          for(let j=i+1;j<rs.length;j++){
            const s=rs[j];if(r.left<s.right-.1&&s.left<r.right-.1&&r.top<s.bottom-.1&&s.top<r.bottom-.1)errors.push('overlap '+i+' '+j);
          }
        }
        const img=el.querySelector('img.night-plate');
        return {plate:img.currentSrc.split('/').pop(),errors,area:[area.width,area.height],pins:[...el.querySelectorAll('.town-pin')].map(n=>n.getAttribute('aria-label')),scroll:document.documentElement.scrollHeight>innerHeight+1};
      });
      assert.deepEqual(bounds.errors,[],width+'x'+height);
      assert.equal(bounds.scroll,false);
      assert.deepEqual(bounds.pins,['Дом Санты','Color Sense','Color Gessr','Figma Airlines']);
      const expectPlate='night-village-53-'+(stars===36&&!fallbackTest?'stage3-':'')+(nightFrame(...bounds.area).plate.width===750?'tall':'wide')+'-full.webp';
      assert.equal(bounds.plate,expectPlate);
      const held=await frame();await page.waitForTimeout(95);
      assert.equal(await frame()===held,true,'Reduced motion must be still');
      if(dir&&[1440,390,320,568].includes(width))await page.screenshot({path:dir+'/PAIT-'+stars+'-stars-'+width+'.png'});
      sizes.push({width,height,plate:bounds.plate});
    }
    await page.setViewportSize({width:1440,height:900});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await town.locator('.town-pause').waitFor();
    await page.waitForTimeout(200);
    const run=await frame();await page.waitForTimeout(265);
    assert.equal(run!==await frame(),true,'moving scene');
    await town.locator('.town-pause').click();await page.waitForTimeout(160);
    const hold=await frame();await page.waitForTimeout(235);assert.equal(hold===await frame(),true,'hold');
    await town.locator('.town-pause').click();await page.waitForTimeout(255);assert.equal(hold!==await frame(),true,'resume');
    await page.reload();await town.waitFor();
    assert.equal(await town.getAttribute('data-city-stars'),String(stars));
    report.push({stars,ledger,launches,state,tiers,moving,sizes});
    await ctx.close();
  }
  // A true first run through the UI, independent of both replay profiles.
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Village UI');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.winter-night[data-city-stars="0"] .town-pin[data-destination="first"]').click();
  await page.locator('.x-csense-cta').click();
  const tiles=page.locator('.x-csense-tile');
  await tiles.first().waitFor();
  const odd=await tiles.evaluateAll(ns=>{const colors=ns.map(n=>getComputedStyle(n).backgroundColor);
    return colors.findIndex(c=>colors.filter(x=>x===c).length===1);});
  assert.ok(odd>=0);
  await tiles.nth(odd).click();
  await page.locator('.x-csense-board[data-size="3"]').waitFor();
  const miss=await tiles.evaluateAll(ns=>{const colors=ns.map(n=>getComputedStyle(n).backgroundColor);
    return colors.findIndex(c=>colors.filter(x=>x===c).length>1);});
  for(let i=0;i<7 && await tiles.count()>0;i++){
    await tiles.nth(miss).click();
    await page.waitForTimeout(145);
  }
  assert.equal(await page.locator('[data-test=sense-result-score]').textContent(),'1');
  await page.getByRole('link',{name:'К карте',exact:true}).click();
  await page.locator('.winter-night[data-city-stars="1"][data-city-stage="1"]').waitFor();
  await page.getByLabel('1 из 120 звёзд').waitFor();
  await page.reload();await page.getByLabel('1 из 120 звёзд').waitFor();
  await page.close();
  assert.deepEqual(errors,[]);
  if(dir)await writeFile(dir+'/progress-check.json', JSON.stringify({fallbackTest,uiFirstPlay:1,report,errors},null,2));
  console.log(JSON.stringify({fallbackTest,profiles:report.map(({stars,ledger,launches,state,sizes})=>({stars,ledger,launches,state,sizes})),movers:report[1].moving}));
} finally {await browser.close();await new Promise(r=>host.httpServer.close(r));}
