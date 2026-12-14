import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const shots=process.env.PAIT_COVER_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const failures=[];page.on('pageerror',e=>failures.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))failures.push(r.url())});
  const cover=page.locator('.motion-cover'), video=cover.locator('video');
  await page.goto(base);
  await cover.scrollIntoViewIfNeeded();
  assert.match(await cover.getAttribute('aria-label'), /«Анимация»/);
  assert.match(await cover.locator('img').getAttribute('src'), /motion-loop\.webp\?v=neutral-wheel-animation$/);
  await page.waitForFunction(()=>document.querySelector('.motion-cover')?.dataset.motionCover==='playing');
  for(const [index,ext] of ['webm','mp4'].entries())
    assert.ok((await video.locator('source').nth(index).getAttribute('src')).endsWith('motion-loop.'+ext+'?v=neutral-wheel-animation'));
  const ready=await video.evaluate(v=>({muted:v.muted,loop:v.loop,inline:v.playsInline,duration:v.duration}));
  assert.ok(ready.muted&&ready.loop&&ready.inline&&ready.duration>=2&&ready.duration<=10);
  await video.evaluate(v=>{v.currentTime=v.duration-.20;});
  await page.waitForFunction(()=>{const v=document.querySelector('.motion-cover video');return v&&!v.seeking&&!v.paused&&v.currentTime<.6;});
  await cover.getByRole('button',{name:'Остановить анимацию баннера'}).click();
  await page.waitForFunction(()=>document.querySelector('.motion-cover video')?.paused);
  const stopped=await video.evaluate(v=>v.currentTime);
  await page.waitForTimeout(380);
  assert.ok(Math.abs((await video.evaluate(v=>v.currentTime))-stopped)<.025);
  await cover.getByRole('button',{name:'Включить анимацию баннера'}).press('Enter');
  await page.waitForFunction(()=>document.querySelector('.motion-cover')?.dataset.motionCover==='playing');
  await page.locator('.gate-form input').fill('Motion cover QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.program').waitFor();
  await cover.and(page.locator('[data-motion-cover=playing]')).waitFor();
  assert.equal(await page.locator('.motion-preview').count(),0);
  assert.equal(await page.locator('.lesson-row').count(),30);
  for(const [w,h] of [[1440,900],[1024,768],[768,980],[390,844],[320,568]]){
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(()=>document.fonts.ready);
    const fit=await cover.evaluate(e=>{
      const r=e.getBoundingClientRect();
      return {within:r.left>=0&&r.right<=innerWidth+.5,ratio:r.width/r.height,scroll:document.documentElement.scrollWidth-innerWidth};
    });
    assert.ok(fit.within&&fit.scroll<=1&&fit.ratio>1.3&&fit.ratio<5,w+': '+JSON.stringify(fit));
    if(shots&&[1440,390].includes(w)){
      await cover.scrollIntoViewIfNeeded();
      await page.screenshot({path:join(shots,w+'-cover.png')});
    }
  }
  const motionOff=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const media=[];motionOff.on('request',r=>{if(/\.(webm|mp4)(?:\?|$)/.test(r.url()))media.push(r.url());});
  await motionOff.goto(base);
  const still=motionOff.locator('.motion-cover[data-motion-cover=still]');
  await still.scrollIntoViewIfNeeded();
  await still.locator('img').evaluate(img=>img.decode());
  assert.equal(await still.locator('video').count(),0);
  assert.deepEqual(media,[]);
  await page.getByRole('button',{name:'Начать первый урок',exact:true}).click();
  await page.locator('.lesson-flow').waitFor();
  assert.deepEqual(failures,[]);
  console.log('Silent seamless video loop, pause/replay, five widths, reduced motion with no video download, and lesson launch verified.');
}finally{await browser.close();await new Promise(r=>host.httpServer.close(r));}
