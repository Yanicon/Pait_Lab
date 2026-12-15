import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';

const output=process.env.PAIT_DEPTH_PROOF??'../../pait-map-production-qa/proof';
await mkdir(output,{recursive:true});
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const executablePath=process.env.PAIT_CHROMIUM||undefined;
const b=await chromium.launch({executablePath,args:['--disable-dev-shm-usage']});
const results=[];
const scores='pait-lab-next:winter-town/score-v1/flyby-motion-check';
const name='Flyby motion check';
const seeded={sense:{best:24,attempts:5}};
async function capture({width,height,stars,depth,phase,shot,raw=false}){
  const c=await b.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
  const p=await c.newPage();
  const requests=[],errors=[];
  p.on('request',q=>requests.push(new URL(q.url()).pathname));
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)errors.push(x.url());});
  await c.addInitScript(({stars,scores,seeded})=>{
    if(stars)localStorage.setItem(scores,JSON.stringify(seeded));
    const stat=window.depthTest={erases:0,reads:0,engine:null};
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    const read=CanvasRenderingContext2D.prototype.getImageData;
    const bodyFrom=new WeakMap(),erasers=new WeakSet();
    CanvasRenderingContext2D.prototype.getImageData=function(...a){
      stat.reads++;return read.apply(this,a);
    };
    CanvasRenderingContext2D.prototype.drawImage=function(src,...a){
      if(src.src?.includes('/train-night')&&a.length===8){
        const rows=src.naturalHeight===1920?4:1;
        bodyFrom.set(this.canvas,a[1]<a[3]*rows);
        erasers.delete(this.canvas);
      }
      if(this.globalCompositeOperation==='destination-out'&&bodyFrom.has(this.canvas)){
        erasers.add(this.canvas);stat.erases++;
      }
      if(bodyFrom.has(src)&&!this.canvas.classList.contains('town-actors')){
        bodyFrom.set(this.canvas,bodyFrom.get(src));
        if(this.globalCompositeOperation==='copy'&&!erasers.has(src))erasers.delete(this.canvas);
        if(erasers.has(src))erasers.add(this.canvas);
      }
      if(bodyFrom.get(src)&&this.canvas.classList.contains('town-actors')){
        const box=this.canvas.getBoundingClientRect();
        stat.engine={x:a[0]+box.left,y:a[1]+box.top,w:a[2],h:a[3],masked:erasers.has(src)};
      }
      return draw.call(this,src,...a);
    };
  },{stars,scores,seeded});
  await p.route('**/assets/TownMap-*.js',async r=>{
    const f=await r.fetch(),s=await f.text();
    // Set the starting coordinate only, to compare the same two rail poses
    // under reduced motion without playing or editing the scene.
    assert.equal(s.split('=.12699775,').length,2,'production initial rail phase marker');
    await r.fulfill({response:f,body:s.replace('=.12699775,','=(.12699775+'+phase+'/40),')});
  });
  const a=width/height<1.31?'tall':'wide',stage=stars?3:0,key=stage+'-'+a;
  if(!depth)await p.route('**/train-depth-*.bin.gz',r=>r.abort('failed'));
  if(raw)await p.route('**/train-depth-v3-'+key+'-full.bin.gz',async r=>{
    const f=await r.fetch(),bytes=await f.body();
    const body=bytes[0]===31&&bytes[1]===139?gunzipSync(bytes):bytes;
    assert.equal(body.length,(a==='tall'?585*1350:1040*658)*2);
    await r.fulfill({contentType:'application/octet-stream',body});
  });
  await p.goto(base+'#/games');
  await p.locator('.gate-form input').fill(name);
  await p.locator('.gate-form button[type=submit]').click();
  const town=p.locator('.winter-night[data-city-ready=yes][data-train-headings="64"][data-city-stars="'+stars+'"]');
  await town.waitFor();
  if(depth)await town.and(p.locator('[data-train-depth="'+key+'"][data-train-vehicle-depth="native"]')).waitFor();
  else await p.waitForFunction(()=>window.performance.getEntriesByType('resource').some(r=>r.name.includes('train-depth-')));
  await p.evaluate(()=>document.fonts.ready);
  await p.waitForTimeout(300);
  const marker=await p.evaluate(()=>depthTest);
  const layout=await town.evaluate(t=>({
    labels:[...t.querySelectorAll('.town-pin')].map(n=>n.getAttribute('aria-label')),
    clicks:[...t.querySelectorAll('.town-pin')].map(n=>{
      const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5));
    }),
    scroll:document.documentElement.scrollHeight>innerHeight+1,
    src:t.querySelector('.night-plate').currentSrc,
    depth:t.dataset.trainDepth??null,
    frames:t.dataset.cityFrames??null,
  }));
  assert.deepEqual(layout.clicks,[true,true,true,true]);assert.equal(layout.scroll,false);
  assert.match(layout.src,new RegExp((stage===3?'stage3-':'53-')+a+'(?:-full)?\\.webp$'));
  assert.equal(marker.reads,0,'production never reads canvas pixels for depth');
  assert.ok(marker.engine,'train sprite drawn');
  if(depth&&shot==='occluded')assert.equal(marker.engine.masked,true);
  if(!depth)assert.equal(marker.engine.masked,false);
  assert.equal(layout.depth,depth?key:null);
  const found=[...new Set(requests.filter(q=>q.includes('/train-depth-')))];
  assert.deepEqual(found.map(p=>p.split('/').pop()),['train-depth-v3-'+key+'-full.bin.gz']);
  assert.equal(requests.filter(q=>q.endsWith('/train-vehicle-depth.bin.gz')).length,1);
  assert.ok(!requests.some(q=>['snow-play','night-hoof','night-station'].some(x=>q.includes(x))&&q.endsWith(a==='tall'?'-wide.webp':'-tall.webp')));
  await p.screenshot({path:output+'/'+stars+'-'+width+'-'+shot+'.png'});
  const tally=await p.evaluate(()=>[depthTest.erases,depthTest.reads]);
  await p.waitForTimeout(140);assert.deepEqual(await p.evaluate(()=>[depthTest.erases,depthTest.reads]),tally,'reduced mode cannot repeatedly paint masks');
  assert.deepEqual(errors,[]);
  await c.close();
  return {width,height,stars,depth,phase,shot,raw,marker,layout,depthFiles:found,errors};
}
try{
  const args=process.env.PAIT_DEPTH_FAST==='1'?[[390,844,36],[1440,900,36]]:[
    [320,568,36],[390,844,36],[1440,900,36],[320,568,0],[390,844,0],[1440,900,0],
  ];
  for(const [width,height,stars] of args){
    const same={width,height,stars};
    const occluded=await capture({...same,depth:true,phase:10,shot:'occluded',raw:width===320});
    const old=await capture({...same,depth:false,phase:10,shot:'before'});
    const clear=await capture({...same,depth:true,phase:10.8,shot:'clear'});
    const clearBaseline=await capture({...same,depth:false,phase:10.8,shot:'clear-baseline'});
    const position=shot=>[shot.marker.engine.x,shot.marker.engine.y];
    assert.deepEqual(position(old),position(occluded));assert.deepEqual(position(clearBaseline),position(clear));
    results.push({old,occluded,clear,clearBaseline});
    console.log('PASS',width,height,stars,'occlusion capture pairs; pin hit targets; no readback; one depth aspect');
  }
  await writeFile(output+'/depth-live.json',JSON.stringify(results,null,2));
}finally{await b.close();await new Promise(r=>host.httpServer.close(r));}
