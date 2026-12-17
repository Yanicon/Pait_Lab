import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',build:{outDir:process.env.PAIT_DIST||'dist'},preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
const sizes=[[1440,900],[2048,1000],[1024,1200],[1024,768],[820,680],[768,900],[768,1024],[700,300],[640,368],[568,320],[430,680],[390,844],[375,667],[320,568],[320,256],[460,256],[530,266],[560,286],[1150,620]];
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)errors.push(x.url());});
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Village QA');
  await page.locator('.gate-form button[type=submit]').click();
  const town=page.locator('.winter-night[data-city-ready=yes][data-train-art=blender]');
  const frame=()=>town.locator('.town-actors').evaluate(c=>c.toDataURL());
  const ids=['baubles','postcard','easing','type'];
  const egg=id=>town.locator('[data-easter="'+id+'"]');
  await town.locator('[data-easter]').first().waitFor({state:'attached'});
  await page.waitForFunction(()=>performance.getEntriesByName(new URL('christmas/night/night-station-53-wide.webp',document.baseURI).href).length>0);
  assert.equal(await town.locator('[data-easter]').count(),4,'Desktop still offers all four Easter actions');
  assert.equal(await town.locator('.easter-stall[data-easter=easing]').count(),1,'The workshop is still active on the world');
  if(process.env.PAIT_EGGS_SHOTS){
    await mkdir(process.env.PAIT_EGGS_SHOTS,{recursive:true});
    await page.screenshot({path:process.env.PAIT_EGGS_SHOTS+'/desktop-initial.png'});
  }
  await town.getByRole('button',{name:'Приостановить анимацию города'}).click();
  await page.waitForTimeout(100);

  for(const [i,id] of ids.entries()){
    const btn=egg(id);
    assert.equal(await btn.textContent(),'','No permanent label in the scene');
    assert.equal(await btn.getAttribute('title'),null);
    const before=await frame();
    if(i===0){await btn.focus();await btn.press('Enter');}
    else if(i===1)await btn.tap();
    else if(i===2)await btn.press('Space');
    else await btn.click();
    assert.equal(await btn.getAttribute('aria-pressed'),'true');
    await page.waitForTimeout(65);
    const after=await frame();
    assert.notEqual(after,before,id+' must paint its own activation');
    await page.waitForTimeout(65);
    assert.equal(await frame(),after,id+' static on pause');
  }
  assert.equal(await town.getAttribute('data-city-stars'),'0');
  if(process.env.PAIT_EGGS_SHOTS){
    await mkdir(process.env.PAIT_EGGS_SHOTS,{recursive:true});
    await page.screenshot({path:process.env.PAIT_EGGS_SHOTS+'/desktop.png'});
  }
  // Use a clean, motion-reduced map for the adaptive hitbox matrix. The
  // desktop page above already verifies all four animated world interactions.
  const layoutPage=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  layoutPage.on('pageerror',e=>errors.push(e.message));
  await layoutPage.goto(base+'#/games');
  await layoutPage.locator('.gate-form input').fill('Village layout QA');
  await layoutPage.locator('.gate-form button[type=submit]').click();
  const layoutTown=layoutPage.locator('.winter-night[data-city-ready=yes]');
  await layoutTown.waitFor();
  let directCount=0;
  for(const [width,height] of sizes){
    await layoutPage.setViewportSize({width,height});
    await layoutPage.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
    await layoutPage.waitForFunction(()=>document.querySelector('.winter-night[data-city-ready=yes]')?.querySelector('[data-easter=postcard]'));
    await layoutPage.waitForTimeout(170);
    const result=await layoutTown.evaluate(el=>{
      const all=[...el.querySelectorAll('.town-pin,.market-stall,.easter-stall,.town-progress-panel')],b=el.getBoundingClientRect();
      const ids=[...el.querySelectorAll('[data-easter]')].map(e=>e.dataset.easter);
      const direct=[...el.querySelectorAll('[data-easter-marker]')].map(e=>e.dataset.easter);
      // On very short and narrow maps the mail takes priority over optional
      // decoration controls if there is not enough safe space for all three.
      const other=b.width<=340&&b.height<=230?['postcard']:['baubles','postcard','type'];
      const p=all.map(n=>n.getBoundingClientRect()),errors=[];
      if(new Set(ids).size!==ids.length||other.some(id=>!ids.includes(id)))errors.push(['missing or duplicated action',ids]);
      if(direct.includes('easing')||el.querySelector('.easter-compact,[data-easter-compact],summary'))errors.push(['unexpected menu or workshop marker']);
      for(const button of el.querySelectorAll('[data-easter-marker]')){
        if(!button.getAttribute('aria-label')||!button.querySelector('svg'))errors.push(['unlabeled marker',button.dataset.easter]);
      }
      for(let i=0;i<p.length;i++){
        const r=p[i];if(r.left<b.left-.5||r.top<b.top-.5||r.right>b.right+.5||r.bottom>b.bottom+.5)errors.push(['clipped',i]);
        if(all[i].matches('.easter-stall,.market-stall')){
          if(r.width<43.9||r.height<43.9)errors.push(['size',i]);
          if(!all[i].contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)))errors.push(['occluded',i]);
        }
        for(let j=i+1;j<p.length;j++){
          const s=p[j];if(r.left<s.right-.1&&s.left<r.right-.1&&r.top<s.bottom-.1&&s.top<r.bottom-.1)errors.push(['overlap',i,j]);
        }
      }
      return {errors,direct};
    });
    assert.deepEqual(result.errors,[],width+'×'+height+' hitboxes');
    directCount+=result.direct.length;
    console.log(width+'×'+height+': '+(result.direct.join(', ')||'all available stops on the scene')+'; no menu');
  }
  assert.ok(directCount>0,'Narrow layouts use the direct markers');
  await page.setViewportSize({width:390,height:844});
  const mail=egg('postcard');
  await town.locator('[data-easter-marker][data-easter=postcard]').waitFor();
  await mail.tap();
  assert.equal(await mail.getAttribute('aria-pressed'),'false');
  await mail.tap();
  assert.equal(await mail.getAttribute('aria-pressed'),'true');
  await town.getByRole('status').filter({hasText:'Пиксельная открытка доставлена на площадь'}).waitFor();
  for(const [width,height] of [[320,256],[530,266]]){
    await layoutPage.setViewportSize({width,height});
    const direct=layoutTown.locator('[data-easter-marker][data-easter=postcard]');
    await direct.waitFor();
    await direct.focus();
    await layoutPage.keyboard.press('Space');
    assert.equal(await direct.getAttribute('aria-pressed'),'true');
    await layoutPage.keyboard.press('Enter');
    assert.equal(await direct.getAttribute('aria-pressed'),'false');
  }
  await layoutPage.close();
  await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForTimeout(120);
  const a=await frame();await page.waitForTimeout(150);assert.equal(await frame(),a);
  if(process.env.PAIT_EGGS_SHOTS)await page.screenshot({path:process.env.PAIT_EGGS_SHOTS+'/mobile.png'});
  await page.evaluate(async () => {
    const paths=['night-village-53-wide-full','night-village-53-tall-full','night-hoof-53-wide','night-hoof-53-tall','night-station-53-wide','night-station-53-tall','snow-play-wide','snow-play-compact'];
    await Promise.all(paths.map(async path=>{
      const im=new Image();im.src=new URL('christmas/night/'+path+'.webp',document.baseURI);await im.decode();
    }));
  });
  assert.deepEqual(errors,[]);
  console.log('World-only workshop and direct responsive markers, 19 hitbox layouts, touch/keyboard postcard, pause/reduce and 0 stars verified. Hoof timeline has its own lifecycle test.');
}finally{
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
