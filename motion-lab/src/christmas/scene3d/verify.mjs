/** Isolated browser smoke: native shader pixels, changing frames, static reduced motion, context loss and no-WebGL. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../../../',import.meta.url));
const local = fileURLToPath(new URL('.',import.meta.url));
const assets=(await build({
  stdin:{contents:`
    import React from 'react';import {createRoot} from 'react-dom/client';import Scene3D from './index';
    const u=new URLSearchParams(location.search);
    createRoot(document.querySelector('#root')).render(<main style={{position:'relative',width:'100vw',height:'100vh'}}><Scene3D motion location={u.get('scene')||'map'} quality='low'/></main>);
  `,resolveDir:local,loader:'tsx'},
  jsx:'automatic',bundle:true,format:'esm',write:false,outdir:'verify',define:{'import.meta.env.BASE_URL':JSON.stringify('/')},
})).outputFiles;
const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PAIT geometry</title><style>body{margin:0}</style><link rel="stylesheet" href="/stdin.css"><div id="root"></div><script type="module" src="/stdin.js"></script>';
const server=createServer(async (req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(path==='/native-stage-check'){res.setHeader('content-type','text/html');res.end(html);return;}
  if(path==='/stdin.js'||path==='/stdin.css'){
    res.setHeader('content-type',path.endsWith('.js')?'text/javascript':'text/css');res.end(assets.find(a=>a.path.endsWith(path))?.contents);return;
  }
  if(/^\/christmas\/art\/[a-z\d-]+\.webp$/.test(path)){
    try{const img=await readFile(root+'public'+path);res.setHeader('content-type','image/webp');res.end(img);return;}catch{}
  }
  res.writeHead(404);res.end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port+'/native-stage-check';
const browser=await chromium.launch({
  executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
async function open(page,kind){
  await page.goto(url+'?scene='+kind);
  await page.locator('.x-scene3d').waitFor();
}
try{
  const page=await browser.newPage({viewport:{width:980,height:600}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(String(e));console.log('pageerror:',e.message)});
  const out=process.env.PAIT_SCENE_SHOTS;
  if(out)await mkdir(out,{recursive:true});
  for(const kind of ['map','santa','ux','factory','airlines']){
    await open(page,kind);await page.locator('[data-renderer=webgl]').waitFor({timeout:8000});
    await page.waitForTimeout(110);
    const canvas=page.locator('canvas');
    const before=await canvas.screenshot({path:out?out+'/'+kind+'.png':undefined});
    await page.waitForTimeout(360);
    const after=await canvas.screenshot();
    assert.notEqual(before.toString('base64'),after.toString('base64'),kind+' is actually drawing changing frames.');
    assert.ok(before.length>4800, kind+' screenshot contains more than a blank canvas.');
  }
  await page.setViewportSize({width:1440,height:940});
  await open(page,'map');await page.locator('[data-renderer=webgl]').waitFor({timeout:8000});
  await page.waitForTimeout(280);
  const perf=await page.locator('.x-scene3d').evaluate(async el=>{
    const f0=Number(el.dataset.frames), canvas=el.querySelector('canvas'), start=performance.now();
    const gaps=[];
    await new Promise(resolve=>{
      let prev=start;
      const tick=t=>{gaps.push(t-prev);prev=t;if(t-start>=1100)resolve();else requestAnimationFrame(tick);};
      requestAnimationFrame(tick);
    });
    const data=gaps.slice(1).sort((a,b)=>a-b);
    return {backend:el.dataset.backend,resolution:[canvas.width,canvas.height],paintDelta:Number(el.dataset.frames)-f0,raf:data.length,
      medianMs:Math.round(data[Math.floor(data.length/2)]||0),sampleMs:Math.round(performance.now()-start)};
  });
  assert.ok(perf.raf>10,'animation must not starve the browser main thread: '+JSON.stringify(perf));
  assert.ok(perf.paintDelta>=8,'at least 8 measured actual paints: '+JSON.stringify(perf));
  if(perf.backend==='software')assert.ok(perf.resolution[0]*perf.resolution[1]<=88_000,'software backing cap');
  console.log('1440×940 stage performance:',JSON.stringify(perf));
  await page.emulateMedia({reducedMotion:'reduce'});await open(page,'map');
  await page.locator('[data-renderer=webgl]').waitFor({timeout:8000});
  await page.waitForTimeout(180);
  const c=page.locator('canvas'), a=await c.screenshot();
  await page.waitForTimeout(350);
  assert.deepEqual(await c.screenshot(),a,'reduced motion is static');
  await c.evaluate(el=>{window.paitContextLoss=el.getContext('webgl').getExtension('WEBGL_lose_context');window.paitContextLoss.loseContext();});
  await page.locator('[data-renderer=raster]').waitFor();
  assert.ok(await c.isHidden());
  await page.evaluate(()=>window.paitContextLoss.restoreContext());
  await page.locator('[data-renderer=webgl]').waitFor({timeout:8000});
  assert.deepEqual(errors,[]);
  const unsupported=await browser.newPage({viewport:{width:390,height:720}});
  await unsupported.addInitScript(()=>{
    const gc=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){
      return name==='webgl'||name==='webgl2'?null:gc.call(this,name,...args);
    };
  });
  await open(unsupported,'santa');await unsupported.locator('[data-renderer=raster]').waitFor();
  assert.ok(await unsupported.locator('canvas').isHidden());
  const bg=await unsupported.locator('.x-scene3d').evaluate(el=>getComputedStyle(el).backgroundImage);
  assert.match(bg,/santa-office\.webp/);
  assert.equal((await unsupported.request.get(new URL('/christmas/art/santa-office.webp',url).href)).ok(),true);
  console.log('5 animated native WebGL scenes; reduced motion, context loss/restore and 390px no-WebGL fallback verified');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
