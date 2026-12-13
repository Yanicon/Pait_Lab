import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cp, mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const dist=await mkdtemp(join(tmpdir(),'pait-browser-build-')), mount='/Pait_Lab/';
await cp(resolve('dist'),dist,{recursive:true});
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
const b=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'],...(process.env.PAIT_CHROMIUM?{executablePath:process.env.PAIT_CHROMIUM}:{})});
const ids=['santa-startup','ux-express','design-factory','figma-airlines'];
const titles=['Santa Startup','UX Express','Design Factory','Figma Airlines: Flight to Release'];
const sizes=[[1440,940],[768,900],[390,844],[320,568],[740,390]];
const menu=async(page,label)=>{await page.getByRole('button',{name:'Меню',exact:true}).click();if(label)await page.getByRole('dialog',{name:'Игровое меню'}).getByRole('button',{name:label}).click();};
const noOverflow=async(page,where)=>{
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  const fit=await page.evaluate(()=>{
    const root=document.documentElement;
    const rect=document.querySelector('.x-immersive').getBoundingClientRect();
    const modal=document.querySelector('dialog[open]');
    const overlay=modal?{vert:modal.scrollHeight-modal.clientHeight,horiz:modal.scrollWidth-modal.clientWidth}:null;
    return {width:innerWidth,height:innerHeight,doc:[root.scrollWidth,root.scrollHeight],rect:[rect.x,rect.y,rect.width,rect.height],scroll:[scrollX,scrollY],overlay};
  });
  assert.ok(fit.doc[0]<=fit.width+2 && fit.doc[1]<=fit.height+2&&Math.abs(fit.rect[2]-fit.width)<2&&Math.abs(fit.rect[3]-fit.height)<2&&fit.scroll.every(x=>x===0),where+' '+JSON.stringify(fit));
  assert.ok(!fit.overlay||(fit.overlay.vert<=2&&fit.overlay.horiz<=2),where+' overlay '+JSON.stringify(fit.overlay));
};
try {
  const page=await b.newPage({viewport:{width:1440,height:940}});
  const errors=[],missing=[],consoleErrors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',message=>{if(message.type()==='error')consoleErrors.push(message.text());});
  page.on('response',resp=>{if(resp.status()>=400&&resp.url().startsWith(url))missing.push(resp.url());});
  await page.goto(url);
  await page.locator('.gate-form input').fill('Christmas Release QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.getByRole('link',{name:'Зимние игры'}).click();
  const scene=page.locator('.x-world-scene');
  await scene.waitFor();
  assert.equal(await scene.locator('button.x-location').count(),4);
  await scene.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(img=>img.decode())));
  const live=page.locator('.x-imm-scene [data-renderer="webgl"]');
  await live.waitFor();
  assert.ok(await live.locator('canvas').evaluate(canvas=>canvas.width>20&&canvas.height>20));
  for (const [width,height] of sizes){await page.setViewportSize({width,height});await noOverflow(page,'Map '+width+'×'+height);}
  await page.setViewportSize({width:1440,height:940});
  const frames=await page.evaluate(()=>new Promise(resolve=>{
    const time=[];let start=performance.now();
    const step=t=>{time.push(t);if (time.length>1&&t-start>=1000){const deltas=time.slice(1).map((v,i)=>v-time[i]).sort((a,b)=>a-b);resolve({frames:time.length,medianDelta:deltas[Math.floor(deltas.length/2)]});}else requestAnimationFrame(step);}; requestAnimationFrame(step);
  }));
  console.log('Map animation sample (headless render process, not device benchmark):',frames);
  await menu(page,'Настройки');
  const settings=page.getByRole('dialog',{name:'Настройки'});
  await settings.getByRole('checkbox',{name:'Декоративное движение'}).uncheck();
  await settings.getByRole('combobox',{name:'Качество декора'}).selectOption('low');
  await settings.getByRole('checkbox',{name:'Игровые звуки'}).uncheck();
  await settings.getByRole('button',{name:'Закрыть окно'}).click();
  await page.reload();
  assert.equal(await page.locator('.x-christmas').getAttribute('data-motion'),'low');
  assert.equal(await page.locator('.x-christmas').getAttribute('data-quality'),'low');
  await menu(page,'Настройки');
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
    assert.equal(await page.getByRole('heading', { name:'Не удалось загрузить игру', exact:true }).count(),0,slug+' game did not mount '+JSON.stringify({errors,missing,consoleErrors}));
    assert.equal(await page.locator('dialog[open]').count(),0);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});await page.mouse.wheel(0,600);
      await noOverflow(page,slug+':'+width+'×'+height);
      if (width===320||height===390){
        await menu(page,'Настройки');await noOverflow(page,slug+' settings '+width+'×'+height);
        await page.keyboard.press('Escape');
      }
    }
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
  await menu(page,'Рейтинг');
  const rank=page.getByRole('dialog',{name:'Рейтинг'});
  assert.equal(await rank.getByRole('group',{name:'Категории рейтинга'}).getByRole('button').count(),5);
  assert.ok(await rank.getByText('Пока нет завершённых попыток.').isVisible());
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:320,height:568});
  await menu(page,/Достижения/);
  const awards=page.getByRole('dialog',{name:'Достижения'});
  const names=[];
  for(let n=0;n<6;n++){
    await noOverflow(page,'Achievements page '+(n+1));
    assert.equal(await awards.locator('article').count(),4);
    names.push(...await awards.locator('article').evaluateAll(cards=>cards.map(x=>x.dataset.award)));
    if(n<5)await awards.getByRole('button',{name:'Следующая страница'}).click();
  }
  assert.equal(new Set(names).size,24);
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
  assert.equal(await scene.getAttribute('data-life-stage'),'6');
  assert.equal(await scene.locator('.x-living-decor').count(),30);
  assert.ok(await scene.locator('[data-life-action=walk]').count()>0);
  assert.ok(await scene.locator('[data-life-action=snowball]').count()>0);
  assert.ok(await scene.locator('[data-life-action=gift]').count()>0);
  assert.ok(await scene.locator('[data-life-action=flyby] .ml-lead-deer').count()>=3);
  assert.equal(await scene.locator('[data-life-action=gift-drop]').count(),3);
  await page.getByRole('button',{name:'Сцена и диплом'}).click();
  await noOverflow(page,'final at 320×568');
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'Скачать золотой диплом'}).click();
  assert.equal((await download).suggestedFilename(),'PAIT-Lab-Christmas-Release.svg');
  assert.deepEqual(errors,[],'JS runtime errors');
  assert.deepEqual(consoleErrors,[],'Browser console errors');
  assert.deepEqual(missing,[],'Missing build assets at subdirectory mount');
  console.log('Christmas browser: 4 routes, deep links, Back, settings, map art, local ranks, awards, 4 layouts and finale passed.');
} finally { await b.close(); await new Promise(r=>app.close(r)); await rm(dist,{recursive:true,force:true}); }
