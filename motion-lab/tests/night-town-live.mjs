import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const b=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[],missing=[];
try{
  const page=await b.newPage({viewport:{width:1440,height:900}});
  page.on('pageerror',e=>errors.push(e.message));page.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)missing.push(x.url());});
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Christmas Eve release');
  await page.locator('.gate-form button[type=submit]').click();
  const town=page.locator('.winter-night[data-city-ready=yes][data-train-art=blender]');
  await town.waitFor();
  const frame=()=>town.locator('canvas.town-actors').evaluate(c=>c.toDataURL());
  await page.waitForFunction(()=>Number(document.querySelector('.winter-night')?.dataset.cityFrames)>=8);
  const a=await frame();await page.waitForTimeout(380);
  assert.notEqual(await frame(),a,'live train and village effects are moving');
  await page.getByRole('button',{name:'Приостановить анимацию города'}).click();
  await town.and(page.locator('[data-city-motion=reduced]')).waitFor();
  await page.waitForTimeout(110);
  const frozen=await frame();await page.waitForTimeout(400);assert.equal(await frame(),frozen,'pause stops live overlays');
  await page.getByRole('button',{name:'Возобновить анимацию города'}).click();
  await page.waitForTimeout(300);assert.notEqual(await frame(),frozen);
  const counter=await page.getByLabel('0 из 120 звёзд').textContent();
  for(const [name,slug] of [['Дом Санты','santa-house'],['Color Sense','color-sense'],['Color Gessr','color-gessr'],['Figma Airlines','figma-airlines']]){
    await page.getByRole('button',{name,exact:true}).press('Enter');
    await page.getByRole('heading',{name,level:1,exact:true}).waitFor();
    assert.ok(new URL(page.url()).hash.endsWith('/'+slug));
    if(slug==='santa-house'){
      await page.getByRole('heading',{name:'С Новым годом и Рождеством!',exact:true}).waitFor();
      await page.getByRole('heading',{name:'Совет дизайнерам на 2027 год',exact:true}).waitFor();
      assert.equal(await page.locator('.town-house button,.town-house input,.town-house dialog,.town-house canvas').count(),0);
      const cabin=page.locator('.town-house-bg[data-renderer=blender-cycles] img');
      await cabin.evaluate(image=>image.decode());
      assert.match(await cabin.evaluate(image=>image.currentSrc),/santa-cabin-night-wide\.webp$/);
    }
    await page.getByRole('link',{name:'К карте',exact:true}).click();
    await town.waitFor();
  }
  assert.equal(await page.getByLabel('0 из 120 звёзд').textContent(),counter,'entering the cabin does not alter progress');
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector('.night-plate')?.currentSrc.includes('night-village-tall-clean.webp')&&document.querySelector('.winter-night').dataset.cityReady==='yes');
  await page.getByRole('button',{name:'Дом Санты',exact:true}).press('Enter');
  const portrait=page.locator('.town-house-bg img');
  await portrait.evaluate(image=>image.decode());
  assert.match(await portrait.evaluate(image=>image.currentSrc),/santa-cabin-night-tall\.webp$/);
  await page.getByRole('heading',{name:'С Новым годом и Рождеством!',exact:true}).waitFor();
  await page.getByRole('link',{name:'К карте',exact:true}).click();
  await town.waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  await town.and(page.locator('[data-city-motion=reduced]')).waitFor();
  await page.waitForTimeout(110);
  const reduced=await frame();await page.waitForTimeout(380);assert.equal(await frame(),reduced);
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
  console.log('Night plate, Blender train, pause and reduced-motion behavior, portrait plate, four destinations and the responsive Cycles Santa greeting all verified.');
}finally{await b.close();await new Promise(r=>host.httpServer.close(r));}
