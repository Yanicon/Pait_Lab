// Run after npm run build. PAIT_MATERIAL_SHOTS may point to a local capture directory.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const errors=[], shots=process.env.PAIT_MATERIAL_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
async function enter(page,route) {
  await page.goto(base+route);
  await page.locator('.gate-form input').fill('Material QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.x-immersive').waitFor();
}
async function winter(withTextures) {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  page.setDefaultTimeout(45000);
  page.on('pageerror',err=>errors.push(err.message));
  const delivered=new Set();
  page.on('response',r=>{
    if(r.ok()&&r.url().includes('/christmas/materials/')) delivered.add(new URL(r.url()).pathname.split('/').at(-1));
  });
  // Exercise live material loading in the legacy renderer retained for a missing baked plate.
  await page.route('**/christmas/night/night-village-*.webp',r=>r.abort());
  const canvas=page.locator('.winter-town[data-city-plaza="three"] .town-plaza3d');
  if(!withTextures)await page.route('**/christmas/materials/*',r=>r.abort());
  await enter(page,'#/games');
  await canvas.waitFor();
  if(withTextures) {
    await page.locator('.winter-town[data-snow-material="polyhaven"]').waitFor();
    await page.locator('.town-plaza3d[data-snow-texture="polyhaven"][data-wood-texture="polyhaven"][data-environment="snowy-forest-path-02"]').waitFor();
    await page.waitForFunction(()=>['oak-roughness.webp','snow-normal.webp'].every(name=>
      performance.getEntriesByType('resource').some(r=>r.name.endsWith(name)&&r.decodedBodySize>0)));
  }
  await page.evaluate(()=>document.fonts.ready);
  const ground=await page.locator('.town-ground').screenshot(shots?{path:resolve(shots,withTextures?'snow-map.png':'snow-fallback.png')}:undefined);
  if(shots)await page.screenshot({path:resolve(shots,withTextures?'map.png':'map-fallback.png')});
  await page.getByRole('button',{name:'Дом Санты',exact:true}).click();
  const room=page.locator('.town-house-bg[data-renderer="blender-cycles"] img');
  await room.waitFor();
  await room.evaluate(image=>image.decode());
  assert.equal(await page.locator('.town-house canvas').count(),0);
  const house=await room.screenshot(shots?{path:resolve(shots,withTextures?'cycles-house.png':'cycles-house-offline-materials.png')}:undefined);
  if(shots)await page.screenshot({path:resolve(shots,withTextures?'house.png':'house-fallback.png')});
  await page.getByRole('heading',{name:'С Новым годом и Рождеством!',exact:true}).waitFor();
  await page.getByRole('heading',{name:'Совет дизайнерам на 2027 год',exact:true}).waitFor();
  assert.equal(await page.locator('.town-house button').count(),0);
  if(withTextures)assert.deepEqual([...delivered].sort(),['oak-diffuse.webp','oak-roughness.webp','snow-diffuse.webp','snow-normal.webp','snowy-forest-light.hdr']);
  else assert.equal(delivered.size,0);
  await page.close();
  return {ground,house};
}
try {
  const rendered=await winter(true), fallback=await winter(false);
  assert.notDeepEqual(rendered.ground,fallback.ground,'Snow texture actually changes the ground pixels');
  assert.deepEqual(rendered.house,fallback.house,'The complete Cycles cabin is baked; blocking live materials does not change it');
  for(const [route,title,className] of [
    ['#/games/color-sense','Color Sense','.x-csense'],
    ['#/games/color-gessr','Color Gessr','.cg-root'],
  ]) {
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const materials=[];
    page.on('request',r=>{if(r.url().includes('/christmas/materials/'))materials.push(r.url());});
    await enter(page,route);
    await page.getByRole('heading',{name:title,level:1,exact:true}).waitFor();
    const game=page.locator(className).first();
    await game.waitFor();
    const style=await game.evaluate(el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).backgroundImage,el.querySelectorAll('canvas').length]);
    assert.deepEqual(style,['rgb(241, 241, 241)','none',0],title);
    assert.deepEqual(materials,[],title+' does not load winter materials');
    await page.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Poly Haven: actual ground pixels, HDR environment, fallbacks and the baked Cycles Santa cabin; two flat color games load no materials.');
}finally{
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
