import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:[...(process.env.PAIT_CHROMIUM_ARGS?JSON.parse(process.env.PAIT_CHROMIUM_ARGS):[]),'--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required']});
const errors=[];
const music='audio[data-town-music]';
async function fresh(state, options={}) {
  const context=await browser.newContext({storageState:state,viewport:{width:1440,height:900},...options});
  await context.addInitScript(() => {
    const play=HTMLMediaElement.prototype.play, start=OscillatorNode.prototype.start;
    const calls=window.paitSound={attempts:[],starts:[],oscillators:[],pcm:[]};
    const connect=AudioNode.prototype.connect, probes=new Map();
    AudioNode.prototype.connect=function(destination,...args){
      const ret=connect.call(this,destination,...args);
      if(destination===this.context.destination&&!probes.has(this)){
        const analyser=this.context.createAnalyser();
        analyser.fftSize=512;
        connect.call(this,analyser);
        const sink=this.context.createGain();sink.gain.value=0;
        connect.call(analyser,sink);connect.call(sink,destination);
        probes.set(this,{analyser,buf:new Float32Array(512)});
      }
      return ret;
    };
    setInterval(()=>{
      for(const [source,{analyser,buf}] of probes){
        if(source.context.state!=='running')continue;
        analyser.getFloatTimeDomainData(buf);
        let peak=0;for(const value of buf)peak=Math.max(peak,Math.abs(value));
        if(peak>.005){calls.pcm.push({route:location.hash,peak,time:performance.now()});}
      }
    },16);
    let gesture=false;
    for (const type of ['pointerup','click','keydown']) window.addEventListener(type,event=>{
      if(event.isTrusted)gesture=true;
    },true);
    HTMLMediaElement.prototype.play=function () {
      const kind=this.hasAttribute('data-town-music')?'music':null;
      if (kind) {
        calls.attempts.push({kind,gesture,route:location.hash,url:this.currentSrc||this.src});
        if (!gesture) return Promise.reject(new DOMException('Gesture required','NotAllowedError'));
      }
      const result=play.call(this);
      if(kind)void result.then(()=>calls.starts.push({kind,route:location.hash,url:this.currentSrc||this.src}),()=>{});
      return result;
    };
    OscillatorNode.prototype.start=function (...args) {
      calls.oscillators.push({route:location.hash,frequency:this.frequency.value});
      return start.apply(this,args);
    };
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  return {context,page};
}
const go=(page,path)=>page.goto(base+'#/games'+(path?'/'+path:''));
const menu=page=>page.getByRole('button',{name:'Меню',exact:true});
async function openSettings(page) {
  await menu(page).click();
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
}
const settings=(page,name)=>page.getByRole('checkbox',{name,exact:true});

try {
  const login=await browser.newPage();
  await go(login,'');
  await login.locator('.gate-form input').fill('Проверка звука');
  await login.locator('.gate-form button[type=submit]').click();
  await login.locator('.winter-town[data-city-ready=yes]').waitFor();
  const state=await login.context().storageState();
  await login.close();

  const map=await fresh(state,{viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await go(map.page,'');
  await map.page.locator('.winter-town[data-city-ready=yes]').waitFor();
  await map.page.waitForFunction(()=>window.paitSound.attempts.some(a=>a.kind==='music'&&!a.gesture));
  assert.equal(await map.page.locator(music).evaluate(el=>el.paused),true);
  await map.page.locator('#x-page-title').tap();
  await map.page.waitForFunction(sel=>{const el=document.querySelector(sel);return el?.currentTime>.08&&!el.paused&&!el.muted;},music);
  assert.match(await map.page.locator(music).getAttribute('src'),/wintery-loop\.mp3$/);
  await openSettings(map.page);
  const sfx=settings(map.page,'Игровые звуки'),mapMusic=settings(map.page,'Музыка на карте');
  assert.equal(await sfx.isChecked(),true);
  assert.equal(await mapMusic.isChecked(),true);
  await sfx.click(); await mapMusic.click();
  await map.page.waitForFunction(sel=>document.querySelector(sel)?.paused,music);
  const mutedState=await map.context.storageState();
  await map.context.close();

  for(const [path,name,selector,keyboard] of [
    ['color-sense','Начать игру','.x-csense[data-active=true]',false],
    ['color-gessr','Начать наблюдение','.cg-root[data-phase=pick]',true],
    ['figma-airlines','', '.ai-root',false],
  ]) {
    const run=await fresh(state,{reducedMotion:'reduce',hasTouch:path==='figma-airlines'});
    await go(run.page,path);
    if(path==='figma-airlines') {
      await run.page.locator('.ai-game').waitFor();
      const start=run.page.locator('[data-flight-start]');
      if(await start.isVisible())await start.tap();
      const missions=run.page.getByRole('button',{name:'Открыть миссии',exact:true});
      await missions.tap();
    } else {
      const start=run.page.getByRole('button',{name,exact:true});
      if(keyboard) {await start.focus(); await run.page.keyboard.press('Enter');}
      else await start.click();
      await run.page.locator(selector).waitFor();
    }
    const audible=await run.page.waitForFunction(path=>window.paitSound.pcm.find(a=>a.route.endsWith('/'+path)),path);
    assert.ok(await audible.evaluate(x=>x.peak>0.005));
    console.log(path,'actual Web Audio peak',await audible.jsonValue());
    assert.ok(await run.page.locator(music).evaluate(el=>el.paused),'map soundtrack never leaks into game');
    await run.context.close();
  }

  // Santa has separate authored-stem/voice PCM coverage.
  const off=await fresh(mutedState,{reducedMotion:'reduce'});
  await go(off.page,'');
  await off.page.locator('.winter-town[data-city-ready=yes]').waitFor();
  await openSettings(off.page);
  assert.equal(await settings(off.page,'Игровые звуки').isChecked(),false);
  assert.equal(await settings(off.page,'Музыка на карте').isChecked(),false);
  assert.equal(await off.page.locator(music).getAttribute('src'),null);
  await go(off.page,'color-sense');
  await off.page.getByRole('button',{name:'Начать игру',exact:true}).click();
  assert.deepEqual(await off.page.evaluate(()=>window.paitSound.oscillators),[]);
  await off.context.close();
  assert.deepEqual(errors,[]);
  console.log('Map and three games: strict browser denial, touch/keyboard unlock, audio output, saved mute and route isolation.');
} finally {
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
