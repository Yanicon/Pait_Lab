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
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)errors.push(x.url());});
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Village UI QA');
  await page.locator('.gate-form button[type=submit]').click();
  const town=page.locator('.winter-night[data-city-ready=yes]');
  await town.waitFor();
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(170);
    const result=await town.evaluate(el=>{
      const all=[...el.querySelectorAll('.town-pin,.town-progress-panel')],b=el.getBoundingClientRect();
      const p=all.map(n=>n.getBoundingClientRect()),errors=[];
      const buttons=[...el.querySelectorAll('button,a[href],summary,[tabindex="0"]')];
      const labels=buttons.map(n=>n.getAttribute('aria-label'));
      if(el.querySelector('.easter-compact,[data-easter],[data-stall],.town-pause'))errors.push('retired control in DOM');
      if(el.querySelectorAll('[role=progressbar]').length!==1)errors.push('expected one shared progress');
      for(let i=0;i<p.length;i++){
        const r=p[i];
        if(r.left<b.left-.5||r.top<b.top-.5||r.right>b.right+.5||r.bottom>b.bottom+.5)errors.push(['clipped',i]);
        if(all[i].matches('.town-pin')&&!all[i].contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)))errors.push(['occluded',i]);
        for(let j=i+1;j<p.length;j++){
          const s=p[j];
          if(r.left<s.right-.1&&s.left<r.right-.1&&r.top<s.bottom-.1&&s.top<r.bottom-.1)errors.push(['overlap',i,j]);
        }
      }
      return {labels,errors};
    });
    assert.deepEqual(result.labels,['Дом Санты','Color Sense','Color Gessr','Figma Airlines']);
    assert.deepEqual(result.errors,[],width+'×'+height+' hitboxes');
    assert.equal(await page.getByRole('button',{name:'Меню',exact:true}).count(),0);
    if(process.env.PAIT_EGGS_SHOTS){
      await mkdir(process.env.PAIT_EGGS_SHOTS,{recursive:true});
      await page.screenshot({path:process.env.PAIT_EGGS_SHOTS+'/map-'+width+'x'+height+'.png'});
    }
  }
  assert.equal(await town.getAttribute('data-city-stars'),'0');
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('night-station-53-'))),false);
  assert.deepEqual(errors,[]);
  console.log('Only four destination controls and shared progress; '+sizes.length+' non-overlapping hitbox layouts, no Easter menu or station overlays.');
}finally{
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
