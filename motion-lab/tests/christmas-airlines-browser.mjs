import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const shots=process.env.PAIT_AIRLINES_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
const reserve=createServer();
reserve.listen(0,'127.0.0.1');await once(reserve,'listening');
const port=String(reserve.address().port);
await new Promise(r=>reserve.close(r));
const base='http://127.0.0.1:'+port+'/';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js',...(process.env.PAIT_TEST_PREVIEW?['preview']:[]),'--host','127.0.0.1','--port',port,'--strictPort'],{stdio:'ignore'});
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

 const nightFiles=['depot','terminal','chalet','service','spruce','lantern','designer','developer','christmas-tree','train-profile'];
 for(const name of nightFiles){
   const response=await fetch(base+'christmas/night-airlines/profile/'+name+'.webp',{method:'HEAD'});
   assert.ok(response.ok&&/image\/webp/.test(response.headers.get('content-type')||''),name+' is an original night bake');
 }
 b=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await b.newPage({viewport:{width:800,height:580},reducedMotion:'reduce',hasTouch:true});
 page.setDefaultTimeout(16_000);
 const issues=[]; page.on('pageerror',e=>issues.push(e.message));
 page.on('response',x=>{if(x.status()>=400&&/\/christmas\/(art|night-airlines|night)\//.test(x.url()))issues.push(x.status()+' '+x.url());});
 await page.goto(base);
 await page.locator('.gate-form input').fill('Airlines QA');
 await page.locator('.gate-form button[type=submit]').click();
 await page.waitForFunction(()=>Boolean(localStorage.getItem('pait-lab-next:motionlab.session.v1')));
 await page.goto(base+'#/games/figma-airlines');

 const game=page.locator('.ai-game');
 await game.waitFor();
 assert.equal(page.url(),base+'#/games/figma-airlines');
 assert.ok(await page.getByRole('dialog',{name:'Перед вылетом'}).isVisible());
 await page.keyboard.press('Space');
 assert.equal(await game.getAttribute('data-phase'),'aim','dismissing brief does not lock the angle');
 assert.equal(await page.locator('dialog[open]').count(),0);
 const field=page.locator('.ai-stage');
 await field.focus();
 async function runUntil(fn,frames=160,dt=16) {
  for(let i=0;i<frames;i++){if(await fn())return;await page.waitForTimeout(dt);}
  assert.fail('Failed to reach measured state');
 }
 await runUntil(async()=>Boolean(await field.getAttribute('data-aircraft')),40,16);
 assert.equal(await field.getAttribute('data-aircraft'),'webgl','native WebGL draws the aircraft');
 assert.equal(await field.getAttribute('data-projection'),'side-orthographic');
 console.log('Airlines browser: WebGL side view active');
 if(shots){await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('train-profile.webp')));await page.screenshot({path:join(shots,'side-runway.png')});}
 const value=async()=>parseInt(await page.locator('.ai-aim .x-meter b').textContent(),10);
 await runUntil(async()=>{const v=await value(); return v>=40&&v<=47;});
 await field.focus();
 assert.equal(await field.evaluate(e=>document.activeElement===e),true,'canvas group receives keyboard focus');
 await page.keyboard.press('Space');
 await runUntil(async()=>await game.getAttribute('data-phase')==='power',6,16);
 await page.waitForFunction(()=>parseInt(document.querySelector('.ai-aim .x-meter b')?.textContent??'0',10)>=95,{},{timeout:20_000});
 await page.keyboard.press('Space');
 await runUntil(async()=>await game.getAttribute('data-phase')==='launch',6,16);
 await runUntil(async()=>['airborne','bounce','slide'].includes(await game.getAttribute('data-phase')));
 const distance=async()=>parseInt(await page.locator('.ai-hud > div').first().locator('strong').textContent(),10);
 await page.waitForFunction(()=>parseInt(document.querySelector('.ai-hud > div:first-child strong')?.textContent??'0',10)>=38,{},{timeout:25_000});
 assert.ok(await distance()>=38);
 if(shots)await page.screenshot({path:join(shots,'side-flight.png')});
 await page.keyboard.press('Escape');
 await runUntil(async()=>await game.getAttribute('data-phase')==='pause',6,16);
 const resumeButton=page.getByRole('button',{name:'Продолжить',exact:true});
 assert.equal(await resumeButton.evaluate(e=>e===document.activeElement),true,'pause moves focus to the visible Continue button');
 assert.equal(await field.evaluate(e=>e.inert),true,'dimmed flight stage cannot receive focus');
 assert.equal(await page.locator('.ai-top').evaluate(e=>e.inert),true,'dimmed flight menus cannot receive focus');
 const pausedDistance=await distance();
 await page.waitForTimeout(450);
 assert.equal(await distance(),pausedDistance,'paused flight holds its distance');
 await page.keyboard.press('Escape');
 await runUntil(async()=>['airborne','bounce','slide'].includes(await game.getAttribute('data-phase')),6,16);
 await runUntil(async()=>await distance()>pausedDistance,40,25);
 assert.equal(await field.evaluate(e=>e===document.activeElement),true,'resuming returns focus to the flight field');
 // Capture the aircraft and hide the tab atomically. The HUD is throttled
 // during flight, so read its exact distance when React commits the pause.
 const frozenPosition=await page.evaluate(()=>{
   const position=document.querySelector('.ai-volume').style.transform;
   Object.defineProperty(document,'hidden',{value:true,configurable:true});
   document.dispatchEvent(new Event('visibilitychange'));
   return position;
 });
 await page.locator('.x-christmas[data-inactive="true"]').waitFor({state:'attached'});
 const frozenDistance=await distance();
 await page.waitForTimeout(480);
 assert.equal(await distance(),frozenDistance,'hidden tab does not advance flight');
 assert.equal(await page.locator('.ai-volume').evaluate(el=>el.style.transform),frozenPosition,'aircraft stays in place while hidden');
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});

 await page.keyboard.press('Space');
 await page.waitForTimeout(20);
 assert.match(await page.locator('.ai-update').textContent(),/На чистом энтузиазме|Прыжок/);
 await page.locator('.ai-game[data-phase=finished]').waitFor({timeout:60_000});
 console.log('Airlines browser: flight completed');
 const stats=page.locator('.ai-results');
 assert.ok(await stats.isVisible());
 assert.match(await stats.textContent(),/Награда: .+ монет/);
 assert.ok(await page.getByRole('dialog',{name:'Полёт завершён'}).isVisible());
 const serialized=await page.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
 assert.match(serialized,/airlines_perfect/);
 assert.match(serialized,/airlines_launches/);
 await page.reload({waitUntil:'domcontentloaded'});
 await game.waitFor({timeout:25_000}).catch(async e=>{
   console.error('Reload fallback diagnostics:',page.url(),(await page.locator('body').innerText()).slice(0,600),issues);
   throw e;
 });

 const fits=async(label)=>assert.equal(await page.evaluate(()=>{
   const game=document.querySelector('.ai-game');
   if (!game) return 'game missing';
   if (document.documentElement.scrollWidth>innerWidth+2||document.documentElement.scrollHeight>innerHeight+2||window.scrollY) return 'document scrolls';
   const gr=game.getBoundingClientRect();
   if(gr.height<120||gr.y<-2||gr.bottom>innerHeight+2)return 'arena outside viewport '+JSON.stringify(gr.toJSON());
   for(const selector of ['.ai-head','.ai-quick-upgrades','.ai-hud','.ai-controls','.ai-sheet','.ai-sheet-body','.ai-pager']){
     const element=document.querySelector(selector);
     if(!element)continue;
     const r=element.getBoundingClientRect();
     if(r.left<gr.left-2||r.right>gr.right+2||r.top<gr.top-2||r.bottom>gr.bottom+2)return 'clipped '+selector;
     if(element.scrollHeight>element.clientHeight+3||element.scrollWidth>element.clientWidth+3)return 'overflowing '+selector;
   }
   return '';
 }),'',label);
 for(const [w,h] of [[320,568],[390,844],[568,320],[1440,900]]){
   await page.setViewportSize({width:w,height:h});
   await page.waitForTimeout(100);
   if(await page.getByRole('dialog',{name:'Перед вылетом'}).isVisible()){await fits('brief');await page.locator('[data-flight-start]').tap();}
   await fits('flight view at '+w+'×'+h);
   await page.getByRole('button',{name:'Открыть миссии',exact:true}).tap();
   await page.getByRole('button',{name:'Предыдущая страница',exact:true}).tap();
   assert.ok(await page.locator('.ai-missions').getByLabel('3 из 3 звёзд').isVisible());
   await fits('missions');
   await page.keyboard.press('Escape');
   await page.getByRole('button',{name:'Открыть ангар',exact:true}).tap();
   assert.equal(await page.getByRole('button',{name:'Бесконечный полёт'}).isDisabled(),true);
   for(let p=0;p<10;p++){
     await fits('hangar page '+p+' at '+w+'×'+h);
     if(p<9)await page.getByRole('button',{name:'Следующая страница',exact:true}).tap();
   }
   await page.keyboard.press('Escape');
   await page.getByRole('button',{name:'Открыть мастерскую'}).tap();
   assert.ok(await page.getByLabel('Мастерская улучшений').isVisible());
   for(let p=0;p<3;p++){
     await fits('shop page '+p+' at '+w+'×'+h);
     if(p<2)await page.getByRole('button',{name:'Следующая страница',exact:true}).tap();
   }
   await page.getByRole('button',{name:'Закрыть мастерскую'}).tap();
   console.log('Airlines viewport '+w+'×'+h+' passed');
 }
 await page.setViewportSize({width:320,height:568});await page.waitForTimeout(48);
 await page.locator('.ai-touch-launch').tap();
 await runUntil(async()=>await game.getAttribute('data-phase')==='power',6,16);
 assert.deepEqual(issues,[]);
 console.log('Airlines browser: WebGL airframe, full-screen tap/keyboard flight, paused/hidden, 3-star result, persisted mission and paged overlays at 320×568, 390×844, 568×320 and 1440×900.');
} finally { await b?.close();server.kill(); }
