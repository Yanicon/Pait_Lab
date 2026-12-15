import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',build:{outDir:process.env.PAIT_DIST||'dist'},preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
const sizes=[[1440,900],[2048,1000],[1024,1200],[1024,768],[820,680],[768,900],[768,1024],[700,300],[640,368],[568,320],[430,680],[390,844],[375,667],[320,568],[320,256],[460,256],[530,266],[560,286]];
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
  assert.equal(await town.locator('[data-easter]').count(),4,'All extras are reachable, on-model or in overflow');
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
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(280);
    await page.waitForFunction(()=>document.querySelector('.winter-night[data-city-ready=yes]')?.querySelectorAll('[data-easter]').length===4);
    assert.equal(await town.locator('[data-easter]').count(),4,width+'×'+height);
    const result=await town.evaluate(el=>{
      const all=[...el.querySelectorAll('.town-pin,.market-stall,.easter-stall,.town-progress-panel,.easter-compact summary')],b=el.getBoundingClientRect();
      const ids=[...el.querySelectorAll('[data-easter]')].map(e=>e.dataset.easter);
      const p=all.map(n=>n.getBoundingClientRect()),errors=[];
      if(new Set(ids).size!==4||ids.length!==4)errors.push(['missing or duplicated action',ids]);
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
      return errors;
    });
    assert.deepEqual(result,[],width+'×'+height+' hitboxes');
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(180);
  const palette=await show('baubles');
  await palette.tap();assert.equal(await egg('baubles').getAttribute('aria-pressed'),'false');
  if(await overflow.count())await closeOverflow();
  await page.setViewportSize({width:320,height:256});
  await town.locator('summary').waitFor();
  await town.locator('summary').click();
  const compact=town.locator('[data-easter-compact]').first();
  await compact.focus();const before=await compact.getAttribute('aria-pressed');
  await page.keyboard.press('Space');assert.notEqual(await compact.getAttribute('aria-pressed'),before);
  await town.locator('summary').click();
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
  console.log('Four unique live Easter actions (world or compact menu), 18 hitbox layouts, pause/reduce and 0 stars verified. Hoof timeline has its own lifecycle test.');
}finally{
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
