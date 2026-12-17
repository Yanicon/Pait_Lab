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
  const overflow=town.locator('.easter-compact');
  const summary=overflow.locator('summary');
  const closeOverflow=async()=>{if(await overflow.getAttribute('open').catch(()=>null)!==null)await summary.click();};
  const show=async id=>{
    const btn=egg(id);await btn.waitFor({state:'attached'});
    if(await btn.getAttribute('data-easter-compact')!==null){
      if(await overflow.getAttribute('open')===null)await summary.click();
    }else if(await overflow.count()&&await overflow.getAttribute('open')!==null)await summary.click();
    await btn.waitFor({state:'visible'});return btn;
  };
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
    const btn=await show(id);
    if(await btn.getAttribute('data-easter-compact')===null)assert.equal(await btn.textContent(),'','No permanent label in the scene');
    else assert.ok((await btn.textContent()).trim().length>0,'Overflow option has a visible label');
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
  if(await overflow.count())await closeOverflow();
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
  let workshopOnlyCount=0;
  for(const [width,height] of sizes){
    await layoutPage.setViewportSize({width,height});
    await layoutPage.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height]);
    await layoutPage.waitForFunction(()=>document.querySelector('.winter-night[data-city-ready=yes]')?.querySelectorAll('[data-easter]').length>=3);
    await layoutPage.waitForTimeout(170);
    const result=await layoutTown.evaluate(el=>{
      const all=[...el.querySelectorAll('.town-pin,.market-stall,.easter-stall,.town-progress-panel,.easter-compact summary')],b=el.getBoundingClientRect();
      const ids=[...el.querySelectorAll('[data-easter]')].map(e=>e.dataset.easter);
      const world=[...el.querySelectorAll('.easter-stall')].map(e=>e.dataset.easter);
      const menu=[...el.querySelectorAll('[data-easter-compact]')].map(e=>e.dataset.easter);
      const hasMenu=Boolean(el.querySelector('.easter-compact'));
      const other=['baubles','postcard','type'];
      const expected=other.filter(id=>!world.includes(id));
      const p=all.map(n=>n.getBoundingClientRect()),errors=[];
      if(new Set(ids).size!==ids.length||other.some(id=>!ids.includes(id)))errors.push(['missing or duplicated action',ids]);
      if(menu.includes('easing')||hasMenu!==(expected.length>0)||menu.join()!==expected.join())errors.push(['unexpected compact menu',menu,expected]);
      for(let i=0;i<p.length;i++){
        const r=p[i];if(r.left<b.left-.5||r.top<b.top-.5||r.right>b.right+.5||r.bottom>b.bottom+.5)errors.push(['clipped',i]);
        if(all[i].matches('.easter-stall,.market-stall,summary')){
          if(r.width<43.9||r.height<43.9)errors.push(['size',i]);
          if(!all[i].contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)))errors.push(['occluded',i]);
        }
        for(let j=i+1;j<p.length;j++){
          const s=p[j];if(r.left<s.right-.1&&s.left<r.right-.1&&r.top<s.bottom-.1&&s.top<r.bottom-.1)errors.push(['overlap',i,j]);
        }
      }
      return {errors, workshopOnlyMissing:!world.includes('easing')&&expected.length===0};
    });
    assert.deepEqual(result.errors,[],width+'×'+height+' hitboxes');
    if(result.workshopOnlyMissing){
      workshopOnlyCount++;
      console.log(width+'×'+height+': workshop offscreen, no empty compact menu');
      if(process.env.PAIT_EGGS_SHOTS)await layoutPage.screenshot({path:process.env.PAIT_EGGS_SHOTS+'/no-menu-'+width+'x'+height+'.png'});
    }
  }
  assert.ok(workshopOnlyCount>0,'An actual viewport lacks only the workshop and does not render a compact menu');
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(180);
  const palette=await show('baubles');
  await palette.tap();assert.equal(await egg('baubles').getAttribute('aria-pressed'),'false');
  if(await overflow.count())await closeOverflow();
  for(const [width,height] of [[320,256],[530,266]]){
    await layoutPage.setViewportSize({width,height});
    await layoutTown.locator('[data-easter-compact][data-easter=type]').waitFor({state:'attached'});
    const trigger=layoutTown.locator('.easter-compact > summary');
    await trigger.focus();
    await layoutPage.keyboard.press('Enter');
    const menu=layoutTown.locator('.easter-compact[open] > [role=group]');
    await menu.waitFor();
    assert.equal(await menu.evaluate(panel=>{
      const r=panel.getBoundingClientRect(), map=panel.closest('.winter-town').getBoundingClientRect();
      return r.left>=map.left&&r.right<=map.right&&r.top>=map.top&&r.bottom<=map.bottom&&panel.scrollHeight>panel.clientHeight;
    }),true,width+'×'+height+' popup stays within map and scrolls inside');
    await layoutPage.keyboard.press('Tab');
    assert.equal(await menu.evaluate(el=>document.activeElement===el),true);
    for(const action of await menu.getByRole('button').all()){
      await layoutPage.keyboard.press('Tab');
      assert.equal(await action.evaluate(el=>{
        const r=el.getBoundingClientRect(),view=el.parentElement.getBoundingClientRect();
        return document.activeElement===el&&r.top>=view.top-1&&r.bottom<=view.bottom+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }),true,width+'×'+height+' scrolled option is focused and clickable');
      const before=await action.getAttribute('aria-pressed');
      await layoutPage.keyboard.press('Space');
      assert.notEqual(await action.getAttribute('aria-pressed'),before);
    }
    await layoutPage.keyboard.press('Escape');
    await menu.waitFor({state:'hidden'});
    assert.equal(await trigger.evaluate(el=>document.activeElement===el),true);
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
  console.log('World-only workshop and the other Easter actions, 19 hitbox layouts, pause/reduce and 0 stars verified. Hoof timeline has its own lifecycle test.');
}finally{
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
