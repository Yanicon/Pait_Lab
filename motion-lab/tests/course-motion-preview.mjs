import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const shots=process.env.PAIT_MOTION_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const failures=[];page.on('pageerror',e=>failures.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))failures.push(r.url())});
  const artwork=page.getByRole('region',{name:'Как устроен курс'});
  await page.goto(base);
  await artwork.scrollIntoViewIfNeeded();
  await artwork.and(page.locator('[data-step="3"][data-motion-state=idle]')).waitFor({timeout:7000});
  assert.equal(await artwork.getByText('Соберите два состояния в Figma.').count(),1);
  await artwork.getByRole('button',{name:'Повторить демо',exact:true}).click();
  await artwork.and(page.locator('[data-step="1"][data-motion-state=playing]')).waitFor();
  await artwork.getByRole('button',{name:'Остановить демо'}).click();
  await artwork.and(page.locator('[data-step="1"][data-motion-state=idle]')).waitFor();
  assert.equal(await artwork.locator('.motion-preview-stage').getAttribute('data-still'),'yes');
  await artwork.getByRole('button',{name:'Настроить',exact:true}).press('Enter');
  await artwork.and(page.locator('[data-step="2"][data-motion-state=idle]')).waitFor();
  await page.waitForTimeout(1620);
  assert.equal(await artwork.getAttribute('data-step'),'2','manual selection stays put');
  await page.locator('.gate-form input').fill('Motion preview QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.getByRole('heading',{name:'Движение в интерфейсах',level:1}).waitFor();
  await page.locator(".program").waitFor();
  assert.equal(await page.locator('.program .lesson-row').count(),30);
  for(const [w,h] of [[1440,900],[1024,768],[768,980],[390,844],[320,568]]){
    await page.setViewportSize({width:w,height:h});
    await page.evaluate(()=>document.fonts.ready);
    await artwork.getByRole('button',{name:'Сравнить',exact:true}).click();
    const before=await artwork.boundingBox();
    await artwork.getByRole('button',{name:'Настроить',exact:true}).click();
    const during=await artwork.boundingBox();
    await artwork.getByRole('button',{name:'Повторить',exact:true}).click();
    const after=await artwork.boundingBox();
    assert.ok([during,after].every(r=>Math.abs(r.height-before.height)<1),w+' banner height is stable');
    const fit=await artwork.evaluate(el=>{
      const section=el.getBoundingClientRect();
      return {within:[...el.querySelectorAll('button')].every(b=>{
        const r=b.getBoundingClientRect();return r.left>=section.left&&r.right<=section.right+.3&&b.scrollWidth<=b.clientWidth+1;
      }),scroll:document.documentElement.scrollWidth-innerWidth};
    });
    assert.ok(fit.within&&fit.scroll<=1,w+': '+JSON.stringify(fit));
    if(shots&&[1440,390].includes(w)){
      await artwork.getByRole('button',{name:'Сравнить',exact:true}).click();
      await page.waitForTimeout(940);
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:join(shots,w+'-hero.png')});
      await artwork.getByRole('button',{name:'Настроить',exact:true}).click();
      await page.waitForTimeout(940);
      await artwork.screenshot({path:join(shots,w+'-curve.png')});
    }
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await artwork.and(page.locator('[data-step="1"][data-motion-state=reduced]')).waitFor();
  const animate=await artwork.locator('.motion-heart-smooth').evaluate(e=>getComputedStyle(e).animationName);
  assert.equal(animate,'none');
  await artwork.getByRole('button',{name:'Повторить',exact:true}).press('Enter');
  assert.equal(await artwork.getAttribute('data-step'),'3');
  await artwork.getByRole('button',{name:'Вернуться к началу демо'}).click();
  assert.equal(await artwork.getAttribute('data-step'),'1');
  await page.getByRole('button',{name:'Начать первый урок',exact:true}).click();
  await page.locator('.lesson-flow').waitFor();
  assert.deepEqual(failures,[]);
  console.log('Finite three-step motion, replay and pause, five widths, reduced motion and lesson launch verified.');
}finally{await browser.close();await new Promise(r=>host.httpServer.close(r));}
