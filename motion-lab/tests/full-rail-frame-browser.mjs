import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {mkdir} from 'node:fs/promises';
import {build} from 'esbuild';
const {outputFiles}=await build({
  stdin:{contents:"export * from './src/christmas/city/nightSceneData';export * from './src/christmas/city/nightProjection';export * from './src/christmas/city/nightLife';",resolveDir:process.cwd()},
  bundle:true,format:'esm',write:false,
});
const {wide,tall,rail,initialPhase,nightCar,nightProject,plateArt,NIGHT_LAP}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const railLength=rail.reduce((d,[x,y],i)=>{const [a,b]=rail[(i+1)%rail.length];return d+Math.hypot(x-a,y-b)},0);
function trainClearance(state,plate) {
  // Reconstruct from the actual DOM image location, not the expected fit.
  const art=plateArt(plate),s=state.image[2]/art.width;
  const frame={plate,s,left:state.image[0]-art.left*s,top:state.image[1]-art.top*s};
  let bottom=-Infinity,overlap=Math.max(state.image[2],state.image[3]);
  for(let i=0;i<NIGHT_LAP*60;i++)for(let j=0;j<4;j++){
    const p=nightCar(railLength*(initialPhase+i/NIGHT_LAP/60)-j*1.91);
    let L=Infinity,R=-Infinity,T=Infinity,B=-Infinity;
    for(const a of [-1.12,1.12])for(const b of [-.47,.47])for(const z of [.118,1.56]){
      const [x,y]=nightProject(frame,p.x+a*p.dx-b*p.dy,p.y+a*p.dy+b*p.dx,z);
      L=Math.min(L,x);R=Math.max(R,x);T=Math.min(T,y);B=Math.max(B,y);
    }
    bottom=Math.max(bottom,B);
    for(const {rect:[x,y,w,h]} of state.pins){
      // A positive number means at least one separating axis. Include
      // the entire loco height and every wagon, not a few visible phases.
      overlap=Math.min(overlap,Math.max(x-R,L-x-w,y-B,T-y-h));
    }
  }
  return {hud:state.progress[1]-bottom,pins:overlap};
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
      const clearance=trainClearance(state,full==='tall'?tall:wide);
      assert.ok(clearance.hud>=4,`train must clear the actual fixed progress panel over the full lap; gap=${clearance.hud}px`);
      assert.ok(clearance.pins>=2,`train must clear all destination labels over the full lap; gap=${clearance.pins}px`);
      assert.equal(state.pins.length,4);
      assert.ok(state.pins.every(({hit})=>hit),'all four pins remain clickable');
      for(const [k,pin] of state.pins.entries())assert.ok(!state.pins.slice(k+1).some(other=>overlaps(pin.rect,other.rect)),'pins must have no overlaps');
      const downloads=resources.filter(a=>a.includes('/night-village-53-')&&a.endsWith('-full.webp'));
      assert.deepEqual(downloads.map(a=>a.split('/').at(-1)),[`night-village-53-${stars?'stage3-':''}${full}-full.webp`]);
      assert.deepEqual(errors,[]);
      if(output)await p.screenshot({path:output+'/'+width+'-'+height+'-'+stars+'.png'});
      console.log(width,height,stars,state.natural,'fit, one image + inline preview, four disjoint clickable pins, HUD clearance',clearance.hud.toFixed(1)+'px, pin clearance',clearance.pins.toFixed(1)+'px');
    } finally {reveal();await c.close();}
  }
} finally {await browser.close();await new Promise(r=>host.httpServer.close(r));}
