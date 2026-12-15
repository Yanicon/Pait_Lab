import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const telemetry=window.rail={poses:[],samples:[],synth:[]};
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    let engine=false;
    CanvasRenderingContext2D.prototype.drawImage=function(src,...a){
      if(src.src?.includes('/train-night')){
        const rows=src.naturalHeight===1920?4:1;
        engine=a[1]<a[3]*rows;
      }
      if(engine && src instanceof HTMLCanvasElement && this.canvas.classList.contains('town-actors')){
        telemetry.poses.push({t:document.timeline.currentTime,x:a[0]+a[2]/2,y:a[1]+a[3]/2});
        engine=false;
      }
      return draw.call(this,src,...a);
    };
    const play=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      telemetry.samples.push({state:this.context.state,duration:this.buffer?.duration});
      return play.apply(this,args);
    };
    const tone=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){
      if(this.type==='triangle')telemetry.synth.push(this.context.state);
      return tone.apply(this,args);
    };
  });
  const legacy=process.env.PAIT_TRAIN_LEGACY_ONLY==='1';
  if(legacy)await page.route('**/night/train-night-64.webp',r=>r.abort());
  if(legacy)await page.route('**/night/train-whistle.mp3',r=>r.abort());
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Rail motion QA');
  await page.locator('.gate-form button[type=submit]').click();
  const town=page.locator('.winter-night[data-city-ready=yes][data-train-art=blender]');
  const check=async(headings)=>{await town.and(page.locator('[data-train-headings="'+headings+'"]')).waitFor();};
  await check(legacy?16:64);
  await page.waitForTimeout(330);
  const rest=await page.evaluate(()=>{const pose=rail.poses.at(-1);rail.poses=[];return pose;});
  await page.waitForTimeout(180);
  assert.equal(await page.evaluate(()=>rail.poses.length),0,'train moved on an initially reduced display');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>rail.poses.length>4);
  const first=await page.evaluate(()=>rail.poses[0]);
  assert.ok(Math.hypot(first.x-rest.x,first.y-rest.y)<.1,'first motion frame must match initial reduced position');
  await page.waitForTimeout(11000);
  const obs=await page.evaluate(()=>rail);
  if(!legacy){
    assert.equal(obs.samples.length,1);assert.equal(obs.samples[0].state,'running');
    assert.ok(obs.samples[0].duration>1&&obs.samples[0].duration<1.3,'actual whistle must play');
    assert.equal(obs.synth.length,0);
  }else{
    assert.equal(obs.samples.length,0);
    assert.deepEqual(obs.synth,['running','running','running']);
  }
  const spans=obs.poses.slice(1).map((p,i)=>p.t-obs.poses[i].t).filter(dt=>dt>0).sort((a,b)=>a-b);
  const p95=spans[Math.floor(spans.length*.95)],mean=spans.reduce((a,b)=>a+b)/spans.length;
  assert.ok(spans.length>100,'train is not being continuously painted');
  console.log('Initial reduced → animated shift',Math.hypot(first.x-rest.x,first.y-rest.y),'px;',spans.length,'intervals;',1000/mean,'fps, p95',p95,'ms;',obs.samples);
  const byName=name=>page.getByRole('button',{name,exact:true});
  for(const [width,height] of [[320,568],[390,844],[568,320],[768,1024],[1440,900],[2048,1080]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(200);
    const pins=await town.locator('.town-pin').evaluateAll(nodes=>nodes.map(el=>{
      const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    assert.deepEqual(pins,[true,true,true,true]);
    await byName('Приостановить анимацию города').click();
    await page.waitForTimeout(150);
    const still=await page.evaluate(()=>{const pose=rail.poses.at(-1);rail.poses=[];return pose;});
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(()=>rail.poses.length),0,'paused train moved');
    await byName('Возобновить анимацию города').click();
    await page.waitForFunction(()=>rail.poses.length>3);
    const resume=await page.evaluate(()=>rail.poses[0]);
    assert.ok(Math.hypot(resume.x-still.x,resume.y-still.y)<.1,'pause must preserve the pose');
    if(process.env.PAIT_TRAIN_SHOTS)await page.screenshot({path:process.env.PAIT_TRAIN_SHOTS+'/'+width+'.png'});
  }
  if(!legacy){
    await page.route('**/night/train-night-64.webp',r=>r.abort());
    await page.route('**/night/train-whistle.mp3',r=>r.abort());
    await page.reload();await check(16);
    await page.mouse.click(100,250);
    await page.waitForFunction(()=>rail.synth.length===3);
    assert.deepEqual(await page.evaluate(()=>rail.samples),[]);
    assert.deepEqual(await page.evaluate(()=>rail.synth),['running','running','running']);
  }
  await byName('Меню').click();await byName('Настройки').click();
  await page.getByText('Игровые звуки',{exact:true}).click();
  await page.reload();await check(16);
  await page.mouse.click(100,250);await page.waitForTimeout(6200);
  assert.deepEqual(await page.evaluate(()=>[rail.samples,rail.synth]),[[],[]]);
  assert.deepEqual(errors,[]);
  console.log('Six viewport hit tests, pause/resume, '+(legacy?'16 angles, synthetic':'64/16 angles, sampled/synthetic')+' sound, muted sound and no runtime exceptions.');
}finally{await browser.close();await new Promise(r=>host.httpServer.close(r));}
