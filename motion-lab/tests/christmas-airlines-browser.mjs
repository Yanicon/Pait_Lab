import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
const reserve=createServer();
reserve.listen(0,'127.0.0.1');await once(reserve,'listening');
const port=String(reserve.address().port);
await new Promise(r=>reserve.close(r));
const base='http://127.0.0.1:'+port+'/';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',port,'--strictPort'],{stdio:'ignore'});
let b;
try{
 let ready=false;
 for(let i=0;i<80;i++){try{ready=(await fetch(base)).ok;}catch{}
   if(ready)break;await new Promise(r=>setTimeout(r,150));}
 assert.ok(ready);
 const modelKeys = ['airfield','production','designer','developer','coin','star','coffee','spring','shield','reindeer','pine',
   ...Array.from({length:7},(_,i)=>'biome-'+i), ...Array.from({length:9},(_,i)=>'obstacle-'+i),
   ...Array.from({length:6},(_,i)=>'bat-'+i), ...Array.from({length:5},(_,i)=>'skin-'+i)];
 for(const name of modelKeys){
   const response=await fetch(base+'christmas/art/'+name+'.webp',{method:'HEAD'});
   assert.ok(response.ok&&/image\/webp/.test(response.headers.get('content-type')||''),name+' is a real bundled WebP');
 }

 b=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,headless:true,args:['--no-sandbox']});
 const page=await b.newPage({viewport:{width:1280,height:950},reducedMotion:'reduce',hasTouch:true});
 const issues=[]; page.on('pageerror',e=>issues.push(e.message));
 page.on('response',x=>{if(x.status()>=400&&x.url().includes('/christmas/art/'))issues.push(x.status()+' '+x.url());});
 await page.clock.install();
 await page.goto(base);
 await page.locator('.gate-form input').fill('Airlines QA');
 await page.locator('.gate-form button[type=submit]').click();
 await page.getByRole('link',{name:'Зимние игры'}).click();
 await page.locator('.x-location[data-id=airlines]').first().click();
 await page.getByRole('link',{name:'Играть →'}).click();
 const game=page.locator('.ai-game');
 await game.waitFor();
 assert.equal(page.url(),base+'#/games/figma-airlines');
 assert.equal(await page.locator('dialog[open]').count(),0);
 await page.clock.pauseAt(new Date(Date.now()+2500));
 const field=page.locator('.ai-stage');
 await field.focus();
 async function runUntil(fn,frames=160,dt=16) {
  for(let i=0;i<frames;i++){if(await fn())return;await page.clock.runFor(dt);}
  assert.fail('Failed to reach measured state');
 }
 const value=async()=>parseInt(await page.locator('.ai-aim .x-meter b').textContent(),10);
 await runUntil(async()=>{const v=await value(); return v>=44&&v<=46;});
 await field.focus();
 assert.equal(await field.evaluate(e=>document.activeElement===e),true,'canvas group receives keyboard focus');
 await page.keyboard.press('Space');
 await runUntil(async()=>await game.getAttribute('data-phase')==='power',6,16);
 await runUntil(async()=>await value()>=97);
 await page.keyboard.press('Space');
 await runUntil(async()=>await game.getAttribute('data-phase')==='launch',6,16);
 await runUntil(async()=>['airborne','bounce','slide'].includes(await game.getAttribute('data-phase')));
 const distance=async()=>parseInt(await page.locator('.ai-hud > div').first().locator('strong').textContent(),10);
 await runUntil(async()=>await distance()>=38,120,25);
 const d=await distance();assert.ok(d>=38);
 await page.keyboard.press('Escape');
 await runUntil(async()=>await game.getAttribute('data-phase')==='pause',6,16);
 await page.clock.runFor(450);
 assert.equal(await distance(),d);
 await page.keyboard.press('Escape');
 await runUntil(async()=>['airborne','bounce','slide'].includes(await game.getAttribute('data-phase')),6,16);
 const beforeHidden=await distance();
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));});
 await page.clock.runFor(480);
 assert.equal(await distance(),beforeHidden,'hidden tab does not advance flight');
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});

 await page.keyboard.press('Space');
 await page.clock.runFor(20);
 assert.match(await page.locator('.ai-update').textContent(),/На чистом энтузиазме|Прыжок/);
 await runUntil(async()=>await game.getAttribute('data-phase')==='finished',160,160);
 const stats=page.locator('.ai-results');
 assert.ok(await stats.isVisible());
 assert.match(await stats.textContent(),/Награда: .+ монет/);
 assert.ok(await page.locator('.ai-missions li').first().getByLabel('3 из 3 звёзд').isVisible());
 const serialized=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
 assert.match(serialized,/airlines_perfect/);
 assert.match(serialized,/airlines_launches/);
 await page.reload();await game.waitFor();
 assert.ok(await page.locator('.ai-missions li').first().getByLabel('3 из 3 звёзд').isVisible());
 assert.equal(await page.getByRole('button',{name:'Бесконечный полёт'}).isDisabled(),true);
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:900});
  await page.clock.runFor(90);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'no overflows @'+width);
 }
 await page.getByRole('button',{name:/Мастерская ·/}).tap().catch(()=>page.getByRole('button',{name:/Мастерская ·/}).click());
 assert.ok(await page.getByLabel('Мастерская улучшений').isVisible());
 await page.getByRole('button',{name:'Закрыть мастерскую'}).tap();
 await page.setViewportSize({width:320,height:900});
 await page.locator('.ai-stage canvas').tap();
 await runUntil(async()=>await game.getAttribute('data-phase')==='power',6,16);
 assert.deepEqual(issues,[]);
 console.log('Airlines browser: map to standalone game, keyboard launch and jump, pause, 3-star result, achievements, reload and responsive shop passed.');
} finally { await b?.close();server.kill(); }
