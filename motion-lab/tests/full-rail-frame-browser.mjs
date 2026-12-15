import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {mkdir} from 'node:fs/promises';
import {scene,cropStats} from './rail-camera-measure.mjs';
const {wide,tall,plateArt}=scene;
function actualCamera(state,plate) {
  // Reconstruct from the actual DOM image location, not the expected fit.
  const art=plateArt(plate),s=state.image[2]/art.width;
  return {plate,s,left:state.image[0]-art.left*s,top:state.image[1]-art.top*s,w:state.frame[2],h:state.frame[3]};
}
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--no-sandbox','--disable-gpu']});
const output=process.env.PAIT_FRAME_PROOF,only=process.env.PAIT_FRAME_ONLY;
if(output)await mkdir(output,{recursive:true});
try {
  for(const [width,height,stars] of [[320,568,0],[390,844,36],[568,320,36],[960,540,36],[1024,600,0],[1280,720,36],[1440,900,0],[1920,1080,36]]){
    if(only&&only!==String(stars))continue;
    const c=await browser.newContext({viewport:{width,height},reducedMotion:'no-preference'});
    let reveal;
    const requestGate=new Promise(resolve=>{reveal=resolve;});
    try {
      const p=await c.newPage(),errors=[],resources=[];
      p.on('pageerror',err=>errors.push(err.message));
      p.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)errors.push(x.url());resources.push(x.url());});
      await c.addInitScript(stars=>{
        if(stars)localStorage.setItem('pait-lab-next:winter-town/score-v1/flyby-motion-check',JSON.stringify({sense:{best:24,attempts:5}}));
      },stars);
      const full=width/height<1.31?'tall':'wide';
      // Make the heavy plate arrive after the initial map loading paint.
      await p.route('**/night-village-53-*-full.webp',async r=>{await requestGate;await r.continue();});
      await p.goto(base+'#/games');
      await p.locator('.gate-form input').fill('Flyby motion check');
      await p.locator('.gate-form button[type=submit]').click();
      const town=p.locator('.winter-night');
      await town.locator('.night-plate-preview').waitFor();
      await p.waitForFunction(()=>{const image=document.querySelector('.night-plate-preview');return image?.complete&&image.src.startsWith('data:image/webp');});
      reveal();
      await town.and(p.locator('[data-city-ready=yes][data-city-stars="'+stars+'"]')).waitFor();
      await town.locator('[data-stall]').first().waitFor();
      await p.evaluate(()=>document.fonts.ready);
      const state=await town.evaluate(v=>{
        const i=v.querySelector('.night-plate');
        const image=i.getBoundingClientRect();
        const rect=r=>[r.x,r.y,r.width,r.height];
        const pinElements=[...v.querySelectorAll('.town-pin')];
        return {
          scroll:document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1,
          natural:[i.naturalWidth,i.naturalHeight],image:rect(image),
          frame:rect(v.getBoundingClientRect()),
          progress:rect(v.querySelector('.town-progress-panel').getBoundingClientRect()),
          pins:pinElements.map(n=>{
            const r=n.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
            return {rect:rect(r),hit:n.contains(at)};
          }),
        };
      });
      const overlaps=([x,y,w,h],[X,Y,W,H])=>Math.min(x+w,X+W)>Math.max(x,X)+1&&Math.min(y+h,Y+H)>Math.max(y,Y)+1;
      assert.deepEqual(state.natural,full==='tall'?[1170,2700]:[2080,1315]);
      assert.ok(Math.abs(state.image[2]/state.image[3]-state.natural[0]/state.natural[1])<.001,'image must not stretch');
      assert.equal(state.scroll,false);
      const [x,y,w,h]=state.frame,[ix,iy,iw,ih]=state.image;
      assert.ok(ix<=x+.1&&iy<=y+.1&&ix+iw>=x+w-.1&&iy+ih>=y+h-.1,'real artwork covers the complete map without edge bands');
      const crop=cropStats(actualCamera(state,full==='tall'?tall:wide),x,y);
      assert.ok(crop.longest<=4.2,`train leaves the camera only briefly; longest exit=${crop.longest}s`);
      assert.equal(state.pins.length,4);
      assert.ok(state.pins.every(({hit})=>hit),'all four pins remain clickable');
      for(const [k,pin] of state.pins.entries())assert.ok(!state.pins.slice(k+1).some(other=>overlaps(pin.rect,other.rect)),'pins must have no overlaps');
      const downloads=resources.filter(a=>a.includes('/night-village-53-')&&a.endsWith('-full.webp'));
      assert.deepEqual(downloads.map(a=>a.split('/').at(-1)),[`night-village-53-${stars?'stage3-':''}${full}-full.webp`]);
      assert.deepEqual(errors,[]);
      if(output)await p.screenshot({path:output+'/'+width+'-'+height+'-'+stars+'.png'});
      console.log(width,height,stars,state.natural,'fill, four disjoint clickable pins, cropped intervals (seconds)',crop.spans);
    } finally {reveal();await c.close();}
  }
} finally {await browser.close();await new Promise(r=>host.httpServer.close(r));}
