import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const metrics=window.snowMetrics={frames:0,fills:0,maxFills:0};
    const clear=CanvasRenderingContext2D.prototype.clearRect,fill=CanvasRenderingContext2D.prototype.fill;
    CanvasRenderingContext2D.prototype.clearRect=function(...a){
      if(this.canvas.classList.contains('town-snowfall')){metrics.frames++;metrics.fills=0;}
      return clear.apply(this,a);
    };
    CanvasRenderingContext2D.prototype.fill=function(...a){
      if(this.canvas.classList.contains('town-snowfall'))metrics.maxFills=Math.max(metrics.maxFills,++metrics.fills);
      return fill.apply(this,a);
    };
  });
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Snow check');
  await page.locator('.gate-form button[type=submit]').click();
  const town=page.locator('.winter-night[data-city-ready=yes]');
  const layer=town.locator('.town-snowfall');await layer.waitFor();
  const sample=()=>layer.evaluate(c=>{
    const pix=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    let lit=0,checksum=0;
    for(let i=3;i<pix.length;i+=4){if(pix[i]>8)lit++;checksum=(checksum+pix[i]*i)%1000000007;}
    return {lit,checksum,coverage:lit/(c.width*c.height),size:c.width*c.height};
  });
  const control=labels=>page.getByRole('button',{name:labels,exact:true});
  for(const [width,height] of [[320,568],[390,844],[568,320],[768,1024],[980,700],[1440,900],[2048,1080]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(180);
    const a=await sample();await page.waitForTimeout(150);const b=await sample();
    assert.ok(a.lit>=8 && a.coverage<.008 && a.size<=872000,[width,a]);
    assert.notEqual(a.checksum,b.checksum);
    assert.deepEqual(await layer.evaluate(el=>[getComputedStyle(el).pointerEvents,el.getAttribute('aria-hidden')]),['none','true']);
    const hit=town.getByRole('button',{name:'Дом Санты',exact:true});const rect=await hit.boundingBox();
    assert.ok(await hit.evaluate((e,{x,y})=>e.contains(document.elementFromPoint(x,y)),{x:rect.x+rect.width/2,y:rect.y+rect.height/2}));
  }
  assert.equal(await page.evaluate(()=>snowMetrics.maxFills),6,'three inexpensive pairs of snow fill calls');
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const concealed=await sample(),framesHidden=await page.evaluate(()=>snowMetrics.frames);
  await page.waitForTimeout(300);
  assert.deepEqual(await sample(),concealed);
  assert.equal(await page.evaluate(()=>snowMetrics.frames),framesHidden,'hidden map does not draw frames');
  await page.evaluate(()=>{
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction(n=>snowMetrics.frames>n,framesHidden);
  await page.waitForTimeout(140);
  assert.notEqual((await sample()).checksum,concealed.checksum);
  await page.setViewportSize({width:1440,height:900});
  const pause=control('Приостановить анимацию города'),resume=control('Возобновить анимацию города');
  await pause.click();await resume.waitFor();await page.waitForTimeout(100);
  const held=await sample();await page.waitForTimeout(300);assert.deepEqual(await sample(),held);
  await resume.click();await pause.waitFor();await page.waitForTimeout(200);assert.notEqual((await sample()).checksum,held.checksum);
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('.winter-night')?.dataset.cityMotion==='reduced');
  assert.equal((await sample()).lit,0);
  await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>document.querySelector('.winter-night')?.dataset.cityMotion==='animated');assert.ok((await sample()).lit>=8);
  await town.getByRole('button',{name:'Дом Санты',exact:true}).click();
  await page.waitForURL(/santa-house$/);assert.equal(await page.locator('.town-snowfall').count(),0);
  await page.getByRole('link',{name:'К карте',exact:true}).click();await town.waitFor();
  assert.ok((await sample()).lit>=8);
  assert.deepEqual(errors,[]);
  console.log('Snowfall: drifting at 7 viewports, stable pause and hidden-tab guard, immediate system reduced motion, no intercepted clicks, back restores snow.');
}finally{await browser.close();await new Promise(r=>host.httpServer.close(r));}
