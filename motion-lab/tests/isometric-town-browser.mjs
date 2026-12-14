import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const sizes=[[2048,1000],[1440,900],[1024,768],[768,900],[390,844],[320,568],[568,320],[320,256]];
const shots=process.env.PAIT_ISO_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
try {
  for(const mode of ['night','raster']){
    const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    if(mode==='raster'){
      await page.route('**/christmas/night/night-village-*.webp',r=>r.abort());
      await page.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null});
    }
    await page.goto(base+'#/games');
    await page.locator('.gate-form input').fill('Isometric QA');
    await page.locator('.gate-form button[type=submit]').click();
    const town=page.locator('.winter-town[data-city-renderer="'+(mode==='night'?'blender-plate':'raster')+'"]');
    await town.waitFor();
    if(mode==='night')await town.and(page.locator('[data-city-ready=yes][data-train-art=blender]')).waitFor();
    for(const [w,h] of sizes){
      await page.setViewportSize({width:w,height:h});
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      });
      const overlaps=await town.evaluate(el=>{
        const nodes=[...el.querySelectorAll('.town-pin'),el.querySelector('.town-progress-panel')];
        const vp=el.getBoundingClientRect();
        const rects=nodes.map(node=>node.getBoundingClientRect());
        const outside=rects.map((r,i)=>[r,i]).filter(([r])=>r.top<vp.top-.5||r.bottom>vp.bottom+.5||r.left<vp.left-.5||r.right>vp.right+.5).map(([,i])=>i);
        const collisions=[];
        for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
          const a=rects[i],b=rects[j];
          if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)collisions.push([i,j]);
        }
        const css=getComputedStyle(el), png=css.backgroundImage.match(/url\("(.*)"\)/);
        return {outside,collisions,art:png?.[1]??el.querySelector('.night-plate')?.currentSrc};
      });
      assert.deepEqual(overlaps.outside,[],mode+' '+w+'×'+h+' clipped destinations');
      assert.deepEqual(overlaps.collisions,[],mode+' '+w+'×'+h+' overlapping controls');
      assert.ok((await page.request.get(overlaps.art)).ok(),mode+' '+w+'×'+h+' missing backdrop');
      if(shots&&[1440,390,568,320].includes(w))await town.screenshot({path:join(shots,w+'x'+h+'-'+mode+'.png')});
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('The four destinations and progress panel fit eight viewport sizes in the baked night city and offline raster.');
} finally {
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
