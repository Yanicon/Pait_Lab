import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';

const host=await preview({configFile:false,base:'/Pait_Lab/',build:{outDir:process.env.PAIT_DIST||'dist'},preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const script=(await build({stdin:{contents:"export * from './src/christmas/city/nightProjection';export * from './src/christmas/city/easterArt';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})).outputFiles[0].text;
try{
 for(const [w,h,aspect] of [[1440,900,'wide'],[390,844,'tall']]){
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Hoof story QA');
  await page.locator('.gate-form button[type=submit]').click();
  const map=page.locator('.winter-night[data-city-ready=yes][data-train-occlusion="native"]');
  await map.waitFor();
  await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('night-hoof-53-')));
  const samples=await page.evaluate(async ({script,aspect})=>{
    const ref=URL.createObjectURL(new Blob([script],{type:'text/javascript'}));
    const {nightFrame,paintHoofLogo,sceneGeometry}=await import(ref);URL.revokeObjectURL(ref);
    const m=document.querySelector('.winter-night'), f=nightFrame(m.clientWidth,m.clientHeight),g=sceneGeometry(f).hoof;
    const im=new Image();im.src=new URL('christmas/night/night-hoof-53-'+aspect+'.webp',document.baseURI);await im.decode();
    const cvs=document.createElement('canvas');cvs.width=f.w;cvs.height=f.h;
    const c=cvs.getContext('2d',{willReadFrequently:true});
    const futureX=f.left+(g.box[0]+(g.box[2]-g.box[0])*.65)*f.s;
    const snap=(time,ready=true,still=false)=>{
      c.clearRect(0,0,f.w,f.h);
      const feet=[];paintHoofLogo(c,f,ready?im:undefined,time,still,(x,y,face)=>feet.push([+x.toFixed(5),+y.toFixed(5),face]));
      const d=c.getImageData(0,0,f.w,f.h).data;
      let marked=0,future=0,solid=0,thinning=0;
      for(let j=3;j<d.length;j+=4){
        const a=d[j];marked+=a;
        if(((j-3)/4)%f.w>futureX)future+=a;
        if(a>180)solid++;else if(a>20&&a<85)thinning++;
      }
      return {marked,future,solid,thinning,feet};
    };
    // Decode after the route has been open for 5 seconds: there must not
    // be a half-painted word or jumped deer on that first available paint.
    const unavailable=snap(3,false);
    return {unavailable,initial:snap(5,true,true),lead:snap(5.8),partial:snap(8.7),
      full:snap(16.4),hold:snap(31.04),burial:snap(33.1),further:snap(34.1),
      buried:snap(35.4),repeat:snap(37.4),repeatPartial:snap(41.1)};
  },{script,aspect});
  const q=samples;
  assert.equal(q.unavailable.marked,0);assert.deepEqual(q.initial,q.unavailable);assert.equal(q.lead.marked,0);
  assert.notDeepEqual(q.partial.feet,q.initial.feet);
  assert.ok(q.partial.marked>0&&q.partial.marked<q.full.marked,JSON.stringify(q));
  assert.equal(q.partial.future,0,'No glyph ahead of the stag before the pass');
  assert.ok(q.full.future>0,'far glyphs eventually revealed');
  assert.equal(q.full.marked,q.hold.marked,'15 seconds of unchanged finished relief');
  assert.ok(q.hold.marked>q.burial.marked&&q.burial.marked>q.further.marked&&q.further.marked>0,JSON.stringify(q));
  assert.equal(q.buried.marked,0);
  assert.deepEqual(q.repeat,q.initial,'Full loop returns to clean snow without a foot-jump');
  assert.deepEqual(q.repeatPartial,q.partial,'Next run draws the same traveled path');
  const actor=map.locator('.town-actors');
  const still=await actor.evaluate(n=>n.toDataURL());await page.waitForTimeout(100);
  assert.equal(await actor.evaluate(n=>n.toDataURL()),still,'Actual reduced-motion map remains still');
  assert.deepEqual(errors,[]);
  console.log(aspect,JSON.stringify(q));await page.close();
 }
}finally{await browser.close();await new Promise(r=>host.httpServer.close(r));}
