import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

const output=process.env.PAIT_ACTOR_PROOF||'../../pait-actor-evidence/browser';
await mkdir(output,{recursive:true});
const {outputFiles}=await build({
  stdin:{contents:[
    'nightProjection','actorSpace','festivalLife','nightProgress','nightFlyby','nightLife'
  ].map(n=>"export * from './src/christmas/city/"+n+"';").join(''),resolveDir:process.cwd()},
  bundle:true,format:'esm',write:false,
});
const src=outputFiles[0].text;
const mod=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const results=[];
for(const [w,h] of [[1440,900],[1024,768],[768,1024],[390,844],[320,568],[568,320]]){
  const f=mod.nightFrame(w,h), space=mod.festivalSpace(f), routes=mod.routePlan(f);
  assert.ok(space.runs.some(p=>p.hare), w+' expected rabbit lane');
  assert.ok(space.runs.some(p=>!p.hare), w+' expected fawn lane');
  for(const [i,lane] of space.runs.entries()){
    for(const run of space.runs.slice(i+1))assert.equal(mod.intersects(lane.box,run.box),false);
  }
  for(const stage of [0,3,6]){
    const blocking=stage>=2?space.occupied.concat(routes.zones.slice(0,stage===3?4:8)):space.occupied, drops=mod.flybyDrops(f,stage,space.fixed);
    const u=mod.worldPixel(f);
    assert.ok(drops.length>=2,w+' expected Santa deliveries, stage '+stage);
    for(const drop of drops){
      const fall=mod.flyingGift(0,drop).fall;
      const end=mod.flyingGift(fall,drop);
      assert.ok(Math.hypot(end.x-drop[1][0],end.y-drop[1][1])<.0001);
      assert.ok(Math.abs(end.z-drop[1][2]-.21)<.0001);
      // Oversample the 30 fps display loop; test falling and resting.
      for(let t=0;t<=fall+.58;t+=1/120){
        const p=mod.flyingGift(t,drop),at=mod.nightProject(f,p.x,p.y,p.z);
        const box=mod.sweep([at],u*.31,u*.43,u*.31,u*.37);
        assert.equal(blocking.some(o=>mod.intersects(box,o)),false,'parcel swept through a reserved silhouette '+w+' stage '+stage+' drop '+drop+' actor '+blocking.findIndex(o=>mod.intersects(box,o)));
      }
    }
    const display=(stage>=2?routes.zones:[]).slice(0,stage===3?4:8);
    for(const [i,zone] of display.entries()){
      assert.equal(space.occupied.some(o=>mod.intersects(zone,o)),false,'resident route crosses existing actors');
      assert.equal(display.slice(i+1).some(o=>mod.intersects(zone,o)),false,'resident routes cross');
    }
    results.push({w,h,stage,animalLanes:space.runs.length,parcels:drops.length,drops});
  }
}
await writeFile(output+'/space.json',JSON.stringify(results,null,2));
console.log('PASS geometry',results.map(r=>[r.w,r.stage,r.animalLanes,r.parcels]));
if(process.env.PAIT_ACTOR_GEOMETRY_ONLY==='1')process.exit(0);
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const b=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
try{
  for(const [width,height,stars] of [[1440,900,0],[1440,900,36],[390,844,0],[390,844,36],[320,568,0],[320,568,36],[568,320,36]]){
    const c=await b.newContext({viewport:{width,height},deviceScaleFactor:1});
    if(stars)await c.addInitScript(()=>localStorage.setItem('pait-lab-next:winter-town/score-v1/flyby-motion-check',JSON.stringify({sense:{best:24,attempts:5}})));
    const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));
    p.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)errors.push(x.url());});
    await p.goto(base+'#/games');
    await p.locator('.gate-form input').fill('Flyby motion check');
    await p.locator('.gate-form button[type=submit]').click();
    const town=p.locator('.winter-night[data-city-ready=yes][data-train-art=blender][data-city-stars="'+stars+'"]');
    const cocoa=town.getByRole('button',{name:'Ларёк «Какао»'});
    const gifts=town.getByRole('button',{name:'Ларёк «Подарки»'});
    await cocoa.waitFor();await gifts.waitFor();
    const marketMode=await town.getAttribute('data-market-layout');
    if(width===568&&height===320)assert.ok(['world','compact-fallback'].includes(marketMode));
    else assert.equal(marketMode,'world');
    assert.equal(await town.getAttribute('data-cocoa-layout'),'santa-forecourt');
    await cocoa.click();await gifts.click();
    await town.getByRole('button',{name:'Приостановить анимацию города'}).click();
    const frame=()=>town.locator('.town-actors').evaluate(c=>c.toDataURL());
    const held=await frame();await p.waitForTimeout(140);assert.equal(await frame(),held,'pause must freeze all actor clocks');
    const set=await p.evaluate(async({src,base,stars})=>{
      const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
      const m=await import(url); URL.revokeObjectURL(url);
      const town=document.querySelector('.winter-night');
      const surface=town.querySelector('.town-actors');
      const f=m.nightFrame(town.clientWidth,town.clientHeight), origin=town.getBoundingClientRect();
      const bounds=[...town.querySelectorAll('.town-pin,.town-progress-panel')].map(e=>{
        const r=e.getBoundingClientRect();
        return {left:r.left-origin.left,top:r.top-origin.top,right:r.right-origin.left,bottom:r.bottom-origin.top};
      });
      const stage=m.nightStage(stars),space=m.festivalSpace(f,bounds);
      const visitors=stage>=2?m.routePlan(f,bounds).zones.slice(0,4):[];
      const drops=m.flybyDrops(f,stage,space.fixed);
      const moving=space.occupied.concat(visitors);
      const cleanLandings=drops.every(d=>m.giftSweep(f,d).every(b=>!moving.some(o=>m.intersects(b,o))));
      const clearMeetings=visitors.every((z,i)=>!space.occupied.some(b=>m.intersects(z,b))&&
        !visitors.slice(i+1).some(b=>m.intersects(z,b)));
      const controls=[...town.querySelectorAll('.town-pin,.market-stall')].map(e=>{
        const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
      });
      const outerFiles={elf:'../art/elf.webp',courier:'../art/courier.webp',train:'train-night-64.webp',festival:'festival-atlas.webp',
        flybyGifts:'santa-flyby-gifts.webp',flybyTeam:'santa-flyby-team.webp',
        snowWide:'snow-play-wide.webp',snowCompact:'snow-play-compact.webp',
        hoofTall:'night-hoof-53-tall.webp',hoofWide:'night-hoof-53-wide.webp'};
      const assets=Object.fromEntries(await Promise.all(Object.entries(outerFiles).map(async([key,name])=>{
        const im=new Image();im.src=base+'christmas/night/'+name;await im.decode();return [key,im];
      })));
      const original=surface.getContext('2d');
      window.paintActorFrame=t=>m.paintNight(original,f,assets,t,stars,false,true,{cocoa:true,gifts:true},[],undefined,bounds);
      // Render representative poses from the live timeline through the
      // same renderer and CSS composition as the application.
      const evidence=[0,.9,4.2,9,...drops.flatMap(d=>[10.5+d[0]+.4,10.5+d[0]+m.flyingGift(0,d).fall+.13])];
            const inFrame=q=>q.left>=0&&q.top>=0&&q.right<=f.w&&q.bottom<=f.h;
      return {evidence,drops,runs:space.runs,controls,cleanLandings,clearMeetings,visible:space.runs.filter(a=>inFrame(a.box)).length,
        visitorZones:visitors.length,visibleVisitorZones:visitors.filter(inFrame).length};
    },{src,base,stars});
    assert.ok(set.drops.length>=2,'actual DOM layout still has two safe deliveries');
    assert.equal(set.controls.length,6);
    assert.equal(set.cleanLandings,true,'no falling or resting parcel intersects any active actor sweep');
    assert.equal(set.clearMeetings,true,'all active meeting lanes must keep clearance');
    assert.ok(set.controls.every(c=>c.hit),'four destinations and both stalls must be clickable');
    for(const [i,c] of set.controls.entries())assert.ok(!set.controls.slice(i+1).some(d=>mod.intersects(c,d)),'pin/stall overlap');
    assert.equal(set.visible,2,'rabbit and fawn stay fully visible');
    if(stars)assert.ok(set.visibleVisitorZones>=3,'resident/deer activity should stay in view');
    assert.ok(set.runs.some(x=>x.hare),'actual DOM layout retains rabbit');
    for(let i=0;i<set.evidence.length;i++){
      await p.evaluate(t=>window.paintActorFrame(t),set.evidence[i]);
      await p.screenshot({path:output+'/'+width+'-'+stars+'-'+i+'.png'});
    }
    await writeFile(output+'/'+width+'-'+stars+'.json',JSON.stringify(set,null,2));
    await c.close();
    console.log('PASS browser',width,height,stars,set.drops.length,'deliveries/real pause and screenshots');
  }
  assert.deepEqual(errors,[]);
}finally{await b.close();await new Promise(r=>host.httpServer.close(r));}
