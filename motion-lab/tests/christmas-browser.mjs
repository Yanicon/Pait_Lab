import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const dist=resolve('dist'), mount='/Pait_Lab/';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain','.png':'image/png'};
const app=createServer(async (req,res)=>{
  try {
    const url=new URL(req.url,'http://127.0.0.1');
    if(!url.pathname.startsWith(mount))throw new Error('Bad mount');
    const file=resolve(join(dist,decodeURIComponent(url.pathname.slice(mount.length))||'index.html'));
    if(!file.startsWith(dist+sep)||!(await stat(file)).isFile())throw new Error('Missing');
    res.setHeader('content-type',types[extname(file)]??'application/octet-stream');res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>app.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+app.address().port+mount;
const b=await chromium.launch({headless:true,args:['--disable-dev-shm-usage'],...(process.env.PAIT_CHROMIUM?{executablePath:process.env.PAIT_CHROMIUM}:{})});
const ids=['santa-startup','ux-express','design-factory','figma-airlines'];
const titles=['Santa Startup','UX Express','Design Factory','Figma Airlines: Flight to Release'];
const noOverflow=async(page,where)=>{
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),where);
};
try {
  const page=await b.newPage({viewport:{width:1440,height:940}});
  const errors=[],missing=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',resp=>{if(resp.status()>=400&&resp.url().startsWith(url))missing.push(resp.url());});
  await page.goto(url);
  await page.locator('.gate-form input').fill('Christmas Release QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.getByRole('link',{name:'Зимние игры'}).click();
  const scene=page.locator('.x-world-scene');
  await scene.waitFor();
  assert.equal(await scene.locator('button.x-location').count(),4);
  await scene.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
  const frames=await page.evaluate(()=>new Promise(resolve=>{
    const time=[];let start=performance.now();
    const step=t=>{time.push(t);if (time.length>1&&t-start>=1000){const deltas=time.slice(1).map((v,i)=>v-time[i]).sort((a,b)=>a-b);resolve({frames:time.length,medianDelta:deltas[Math.floor(deltas.length/2)]});}else requestAnimationFrame(step);}; requestAnimationFrame(step);
  }));
  console.log('Map animation sample (headless render process, not device benchmark):',frames);
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
  const settings=page.getByRole('dialog',{name:'Настройки'});
  await settings.getByRole('checkbox',{name:'Декоративное движение'}).uncheck();
  await settings.getByRole('combobox',{name:'Качество декора'}).selectOption('low');
  await settings.getByRole('checkbox',{name:'Игровые звуки'}).uncheck();
  await settings.getByRole('button',{name:'Закрыть окно'}).click();
  await page.reload();
  assert.equal(await page.locator('.x-christmas').getAttribute('data-motion'),'low');
  assert.equal(await page.locator('.x-christmas').getAttribute('data-quality'),'low');
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
  assert.ok(!(await settings.getByRole('checkbox',{name:'Игровые звуки'}).isChecked()));
  await page.keyboard.press('Escape');
  await settings.waitFor({state:'hidden'});
  for(const [i,slug] of ids.entries()){
    await scene.locator('button.x-location').nth(i).press('Enter');
    const play=page.getByRole('link',{name:/Играть|Продолжить/});
    await play.click();
    assert.ok(page.url().endsWith('#/games/'+slug));
    await page.getByRole('heading',{name:titles[i],level:1,exact:true}).waitFor();
    await page.locator('.x-game-wrap > :not(.x-game-load)').first().waitFor();
    assert.equal(await page.getByRole('heading', { name:'Не удалось загрузить игру', exact:true }).count(),0,slug+' game did not mount');
    assert.equal(await page.locator('dialog[open]').count(),0);
    for(const width of [1440,768,390,320]){await page.setViewportSize({width,height:900});await noOverflow(page,slug+':'+width);}
    await page.reload();
    await page.getByRole('heading',{name:titles[i],level:1,exact:true}).waitFor();
    await page.getByRole('link',{name:'← К карте',exact:true}).click();
    await scene.waitFor();
    assert.equal(await scene.locator('button.x-location').nth(i).getAttribute('aria-pressed'),'true');
    await page.goBack();
    await page.getByRole('heading',{name:titles[i],level:1,exact:true}).waitFor();
    await page.goForward();
    await scene.waitFor();
    await noOverflow(page,'map');
    await page.setViewportSize({width:1440,height:940});
  }
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics=async()=>{await cdp.send('HeapProfiler.collectGarbage');const data=await cdp.send('Performance.getMetrics');return Object.fromEntries(data.metrics.map(m=>[m.name,m.value]));};
  const settled=await metrics();
  for(let i=0;i<3;i++){
    await page.goto(url+'#/games/figma-airlines');
    await page.locator('.ai-game').waitFor();
    await page.getByRole('link',{name:'← К карте',exact:true}).click();
    await scene.waitFor();
  }
  const reentered=await metrics(), drift=reentered.JSHeapUsedSize-settled.JSHeapUsedSize;
  console.log('JS heap: map after warm routes',settled.JSHeapUsedSize,'bytes, delta after 3 route cycles',drift,'bytes (headless/GC)');
  assert.ok(drift<10*1024*1024,'Route cycling did not retain large JS heap');
  await cdp.detach();
  await page.goto(url+'#/games/release-rush');
  await page.getByRole('heading',{name:titles[3],level:1,exact:true}).waitFor();
  assert.match(page.url(),/#\/games\/figma-airlines$/);
  await page.getByRole('link',{name:'← К карте',exact:true}).click();
  await page.getByRole('button',{name:'Рейтинг',exact:true}).click();
  const rank=page.getByRole('dialog',{name:'Рейтинг'});
  assert.equal(await rank.getByRole('group',{name:'Категории рейтинга'}).getByRole('button').count(),5);
  assert.ok(await rank.getByText('Пока нет завершённых попыток.').isVisible());
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:/Достижения/}).click();
  const awards=page.getByRole('dialog',{name:'Достижения'});
  assert.equal(await awards.locator('article').count(),24);
  await page.keyboard.press('Escape');

  // Integration fixture seeds a completed profile to verify late-world UI, not gameplay results.
  await page.evaluate(()=>{
    const id='christmas-release-qa', k='pait-lab-next:christmas-release/save/'+id;
    const marks=Object.fromEntries(['santa','ux','factory','airlines'].map(name=>[name,Array.from({length:10},()=>({stars:3,score:100}))]));
    const prior=JSON.parse(localStorage.getItem(k)||'{}');
    localStorage.setItem(k,JSON.stringify({...prior,schemaVersion:1,playerId:id,marks}));
  });
  await page.reload();
  assert.equal(await scene.getAttribute('data-stage'),'4');
  await page.getByRole('button',{name:'Сцена и диплом'}).click();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Скачать золотой диплом'}).click();
  assert.equal((await download).suggestedFilename(),'PAIT-Lab-Christmas-Release.svg');
  assert.deepEqual(errors,[],'JS runtime errors');
  assert.deepEqual(missing,[],'Missing build assets at subdirectory mount');
  console.log('Christmas browser: 4 routes, deep links, Back, settings, map art, local ranks, awards, 4 layouts and finale passed.');
} finally { await b.close(); await new Promise(r=>app.close(r)); }
