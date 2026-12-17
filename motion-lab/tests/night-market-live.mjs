import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {build} from 'esbuild';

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
  await town.waitFor();
  assert.equal(await town.locator('.town-market,.market-stall').count(),0,'The market is now scenery, not part of the map UI');
  const frame=()=>town.locator('.town-actors').evaluate(c=>c.toDataURL());
  await page.waitForTimeout(300);
  const closed=await frame();
  await page.waitForTimeout(300);
  assert.notEqual(await frame(),closed,'Decorative scenes continue to animate without buttons');
  // Paint several phases of just the festivities, not train/snow, with the
  // production renderer and decoded game atlas. Compare bounded play areas.
  const {outputFiles}=await build({
    stdin:{contents:"export * from './src/christmas/city/nightProjection';export * from './src/christmas/city/festivalLife';",resolveDir:process.cwd()},
    bundle:true,format:'esm',write:false,
  });
  const result=await page.evaluate(async({src,base})=>{
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
    const {nightFrame,paintFestival,festivalLayout,festivalSpace}=await import(url);
    URL.revokeObjectURL(url);
    const sheet=new Image();
    sheet.src=base+'christmas/night/festival-atlas.webp';
    const snowWide=new Image(), snowCompact=new Image();
    snowWide.src=base+'christmas/night/snow-play-wide.webp';
    snowCompact.src=base+'christmas/night/snow-play-compact.webp';
    await Promise.all([sheet.decode(),snowWide.decode(),snowCompact.decode()]);
    const f=nightFrame(1440,828), {toss,build,u,x,y}=festivalLayout(f);
    const path=festivalSpace(f).runs.find(lane=>lane.hare).box;
    const canvas=document.createElement('canvas');
    canvas.width=f.w;canvas.height=f.h;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    function region(at,dx,dy,w,h){
      const data=c.getImageData(at.x+dx*u,at.y+dy*u,w*u,h*u).data;
      let alpha=0;
      for(let i=3;i<data.length;i+=4) if(data[i]>100) alpha++;
      return alpha;
    }
    function sample(t,open=false){
      c.clearRect(0,0,f.w,f.h);
      paintFestival(c,f,sheet,t,{cocoa:open,gifts:open},0,false,undefined,{snowWide,snowCompact});
      const trace=c.getImageData(path.left,path.top,path.right-path.left,path.bottom-path.top).data;
      // Track pixel identity, not just alpha count: same silhouette can move.
      let signature=2166136261;
      for(let i=3;i<trace.length;i+=4)signature=Math.imul(signature^trace[i],16777619);
      return {
        // Measure the airborne ball and assembled head on the two Cycles strips,
        // not at the former vector animation's higher trajectory.
        flight:region(toss,-.52,-1.23,.84,.48),
        head:region(build,.44,-1.72,.60,.39),
        path:signature,
        presents:region({x,y},-2,.35,1.2,.95),
      };
    }
    return {start:sample(0),later:sample(.9),middle:sample(6.45),built:sample(12.45),gifts:sample(12.45,true)};
  },{src:outputFiles[0].text,base});
  assert.ok(result.start.flight>15&&result.later.flight===0,'The snowball must cross the air and land');
  assert.ok(result.start.head===0&&result.middle.head===0&&result.built.head>44,'The head must appear only after its own rolling and placement stages');
  assert.ok(result.start.path!==result.later.path,'The animals must travel');
  assert.ok(result.gifts.presents>result.built.presents+75,'Gift stall must decorate the central tree');
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(160);
    await town.waitFor();
    const failures=await town.evaluate(el=>{
      const controls=[...el.querySelectorAll('.town-pin,.town-progress-panel')];
      const bounds=el.getBoundingClientRect();
      const rects=controls.map(n=>n.getBoundingClientRect());
      const problems=[];
      for(const [i,r] of rects.entries()){
        if(r.left<bounds.left-.5||r.top<bounds.top-.5||r.right>bounds.right+.5||r.bottom>bounds.bottom+.5) problems.push(['clipped',i]);
        if(controls[i].matches('.town-pin')){
          const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          if(!controls[i].contains(hit))problems.push(['obscured',i]);
        }
        for(const [j,s] of rects.entries())if(i<j&&r.left<s.right-.1&&s.left<r.right-.1&&r.top<s.bottom-.1&&s.top<r.bottom-.1)problems.push(['overlap',i,j]);
      }
      return problems;
    });
    assert.deepEqual(failures,[],width+'×'+height+' controls');
    if(height>=300&&(width===1440||width===390||width===320||width===568||width===700))
      assert.equal(await town.getAttribute('data-cocoa-layout'),'santa-forecourt',width+'×'+height+' cocoa counter on its grounded world plot');
  }
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await town.and(page.locator('[data-city-motion=reduced]')).waitFor();
  await page.waitForTimeout(200);
  const still=await frame();
  await page.waitForTimeout(340);
  assert.ok(await frame()===still);
  assert.equal(await town.locator('.market-stall').count(),0);
  assert.equal(await town.getAttribute('data-city-stars'),'0');
  for(const name of ['Дом Санты','Color Sense','Color Gessr','Figma Airlines']){
    await town.getByRole('button',{name,exact:true}).tap();
    await page.getByRole('heading',{name,exact:true,level:1}).waitFor();
    if(name==='Figma Airlines')await page.getByRole('dialog',{name:'Перед вылетом'}).press('Escape');
    else await page.getByRole('link',{name:'К карте',exact:true}).tap();
    await town.waitFor();
  }
  assert.equal(await town.getAttribute('data-city-stars'),'0');
  assert.deepEqual(errors,[]);
  console.log('Decorative market without controls, reduced motion, isolated animation regions, '+sizes.length+' viewports and all four mobile routes verified.',result);
} finally {
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
