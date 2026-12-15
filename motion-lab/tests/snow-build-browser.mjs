import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';

const out=process.env.PAIT_SNOW_PROOF??'../../pait-snowman-evidence/browser';
await mkdir(out,{recursive:true});
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const b=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
const common=async(p)=>{
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)errors.push(x.url());});
  await p.goto(base+'#/games');
  await p.locator('.gate-form input').fill('Snow builder QA');
  await p.locator('.gate-form button[type=submit]').click();
  await p.locator('.winter-night[data-city-ready=yes]').waitFor();
};
const capture=process.env.PAIT_SNOW_CAPTURE==='1';
const variant=process.env.PAIT_SNOW_VARIANT??'both';
const observe=async c=>c.addInitScript(capture=>{
  window.snowFrames={build:[],toss:[],bounds:null,video:[]};
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(src,...a){
    if(this.canvas.matches?.('.town-actors')&&src.src?.includes('/snow-play-')&&a.length===8){
      if(a[2]===256&&a[3]===156){
        const index=Math.round(a[1]/156)*13+Math.round(a[0]/256);
        const key=index>=100?'toss':'build',trail=window.snowFrames[key];
        const isNew=!trail.length||trail.at(-1).index!==index;
        if(isNew)trail.push({t:performance.now(),index});
        if(key==='build'){
          const crop={x:a[4],y:a[5],width:a[6],height:a[7]};
          window.snowFrames.bounds=crop;
          if(capture&&isNew)queueMicrotask(()=>{
            const scene=this.canvas.getBoundingClientRect();
            const p=this.canvas.closest('.winter-night').querySelector('.night-plate');
            if(!p?.complete||!p.naturalWidth)return;
            const image=p.getBoundingClientRect(),ctx=document.createElement('canvas').getContext('2d');
            ctx.canvas.width=Math.round(crop.width);ctx.canvas.height=Math.round(crop.height);
            ctx.drawImage(p,image.x-scene.x-crop.x,image.y-scene.y-crop.y,image.width,image.height);
            ctx.drawImage(this.canvas,-crop.x,-crop.y,scene.width,scene.height);
            window.snowFrames.video.push({index,png:ctx.canvas.toDataURL('image/png').split(',')[1]});
          });
        }
      }
    }
    return draw.call(this,src,...a);
  };
},capture);
async function crop(p,path){
  const scene=await p.locator('.town-actors').boundingBox();
  const r=await p.evaluate(()=>window.snowFrames.bounds);
  const x=Math.max(0,Math.floor(scene.x+r.x)),y=Math.max(0,Math.floor(scene.y+r.y));
  const size=p.viewportSize();
  const w=Math.min(size.width-x,Math.ceil(r.width)),h=Math.min(size.height-y,Math.ceil(r.height));
  if(w>0&&h>0)await p.screenshot({path,clip:{x,y,width:w,height:h}});
}
async function live([width,height],pause){
  const c=await b.newContext({viewport:{width,height},deviceScaleFactor:1});
  await observe(c);
  const stars=width===390?36:0;
  if(stars)await c.addInitScript(()=>localStorage.setItem('pait-lab-next:winter-town/score-v1/snow-builder-qa',JSON.stringify({sense:{best:24,attempts:5}})));
  const p=await c.newPage();
  let requests=0;
  // Delay the staged atlas well past startup: an elapsed-map-clock bug
  // would reveal a later ball as the first animation frame.
  await p.route(/\/snow-play-[^/?]+\.webp(?:\?.*)?$/,async r=>{
    requests++;
    await new Promise(resolve=>setTimeout(resolve,1150));await r.continue();
  });
  await common(p);
  const town=p.locator('.winter-night[data-city-ready=yes][data-city-stars="'+stars+'"]');
  await town.waitFor();
  const frame=()=>town.locator('.town-actors').evaluate(c=>c.toDataURL());
  await p.waitForFunction(()=>window.snowFrames.build.length>0);
  assert.equal(await p.evaluate(()=>window.snowFrames.build[0].index),0,'cold map must begin with a single starter snowball');
  assert.equal(requests,1,'only the selected lighting variant may load');
  for(const [label,index] of [['roll-1',8],['base-seated',18],['roll-2',33],['torso-seated',50],['roll-3',62],['head-seated',82],['finished',99]]){
    await p.waitForFunction(k=>window.snowFrames.build.at(-1)?.index>=k,index);
    await crop(p,out+'/'+width+'-'+label+'.png');
    if(label==='roll-2'&&pause){
      await town.getByRole('button',{name:'Приостановить анимацию города'}).click();
      await town.and(p.locator('[data-city-motion=reduced]')).waitFor();
      await p.waitForTimeout(140);
      const frozen=await frame(), i=await p.evaluate(()=>window.snowFrames.build.at(-1).index);
      await p.waitForTimeout(430);
      assert.equal(await frame(),frozen,'all movement stays frozen during pause');
      assert.equal(await p.evaluate(()=>window.snowFrames.build.at(-1).index),i);
      await town.getByRole('button',{name:'Возобновить анимацию города'}).click();
    }
  }
  const done=await p.evaluate(()=>{const {video,...marks}=window.snowFrames;return marks;});
  assert.equal(done.build.at(-1).index,99);
  assert.ok(done.build.length>=90,'the browser must display the intermediate frames, not jump to the stack');
  const tossClock=done.toss.length;
  await p.waitForTimeout(1300);
  const after=await p.evaluate(()=>{const {video,...marks}=window.snowFrames;return marks;});
  assert.equal(after.build.length,done.build.length,'completed snowman stays rather than popping out to restart');
  assert.ok(after.toss.length>tossClock,'the snowball throwers keep playing after the build finishes');
  await writeFile(out+'/'+width+'-frames.json',JSON.stringify(after,null,2));
  await p.screenshot({path:out+'/'+width+'-map.png'});
  if(capture){
    const movie=await p.evaluate(()=>window.snowFrames.video);
    const dir=out+'/'+width+'-sequence';await mkdir(dir,{recursive:true});
    let last=0;
    for(let i=0;i<100;i++){
      while(last+1<movie.length&&movie[last+1].index<=i)last++;
      await writeFile(dir+'/'+String(i).padStart(3,'0')+'.png',Buffer.from(movie[last].png,'base64'));
    }
  }
  await c.close();
  console.log('PASS',width,height,stars+'★',done.build.length,'distinct build frames, independent toss, hold'+(pause?', pause/resume':''));
}
try{
  const viewports=variant==='wide'?[[1440,900,true]]:variant==='compact'?[[390,844,false]]:
    [[1440,900,true],[390,844,false]];
  await Promise.all(viewports.map(([w,h,pause])=>live([w,h],pause)));
  if(variant!=='wide'){
  const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'reduce'});await observe(c);
  const p=await c.newPage();
  await common(p);
  await p.waitForFunction(()=>window.snowFrames.build.length>0);
  await p.waitForTimeout(400);
  const staticPose=await p.evaluate(()=>window.snowFrames.build.map(x=>x.index));
  assert.deepEqual(staticPose,[99],'reduced motion is a single still without ghosting or clock');
  await crop(p,out+'/390-reduced-still.png');
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(()=>window.snowFrames.build.map(x=>x.index)),[99],'enabling motion does not unexpectedly erase the completed snowman');
  await c.close();
  assert.deepEqual(errors,[]);
  console.log('PASS reduced motion and preference transition');
  }
}finally{await b.close();await new Promise(r=>host.httpServer.close(r));}
