import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const serve=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+serve.httpServer.address().port+'/Pait_Lab/';
const roomURL='#/games/santa-house', townURL='#/games';
const isWebKit=process.env.PAIT_WEBKIT==='1';
const playwright=process.env.PAIT_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.PAIT_PLAYWRIGHT_PATH).href) : await import('playwright');
const browser=await (isWebKit ? playwright.webkit.launch({headless:true}) : playwright.chromium.launch({
  executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required'],
}));
const pageErrors=[];
const room=p=>p.locator('.santa-house');
const video=p=>p.locator('.santa-room-video');
const heads=p=>p.locator('#x-page-title');
const voiceCount=p=>p.evaluate(()=>window.roomPcm.nodes.filter(n=>n.stem==='voice').length);
const tone=p=>p.locator('.santa-house[data-room-ambience=true]');
const speaking=p=>p.locator('.santa-house[data-room-speaking=true]');
const seek=(page,time)=>video(page).evaluate((v,t)=>new Promise(resolve=>{
  v.addEventListener('seeked',resolve,{once:true});v.currentTime=t;
}),time);
async function useContext(state, opts={}) {
  const context=await browser.newContext({storageState:state,viewport:{width:1440,height:900},...opts});
  await context.addInitScript(()=>{
    // CDP evaluations themselves may convey activation; do not let a test seek
    // manufacture it. Model the permission strictly, but render real PCM in
    // the browser's real AudioContext after a hardware-equivalent input event.
    let trusted=false, trustedAt=0;
    for(const type of ['pointerup','click','keydown','submit'])
      window.addEventListener(type,event=>{if(event.isTrusted){trusted=true;if(!trustedAt)trustedAt=performance.now();}},true);
    Object.defineProperty(navigator,'userActivation',{value:{
      get hasBeenActive(){return trusted;},get isActive(){return trusted;},
    }});
    const Native=window.AudioContext;
    window.AudioContext=class extends Native {
      get state(){return trusted ? super.state : 'suspended';}
      resume(){return trusted ? super.resume():Promise.reject(new DOMException('Gesture required','NotAllowedError'));}
    };
    const connect=AudioNode.prototype.connect, start=AudioBufferSourceNode.prototype.start, stop=AudioBufferSourceNode.prototype.stop;
    const gainTarget=AudioParam.prototype.setTargetAtTime;
    const masterProbes=new WeakMap();
    AudioNode.prototype.connect=function(destination,...args){
      if(destination===this.context.destination && !masterProbes.has(this.context)) {
        const analyser=this.context.createAnalyser();
        analyser.fftSize=2048;
        connect.call(this,analyser);
        masterProbes.set(this.context,analyser);
      }
      return connect.call(this,destination,...args);
    };
    window.roomPcm={nodes:[],ducking:[],read(label) {
      const match=this.nodes.findLast(n=>(label==='mix'||n.stem===label)&&!n.stopped);
      const analyser=label==='mix' ? masterProbes.get(match?.analyser.context) : match?.analyser;
      if(!analyser)return 0;
      const probe=new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(probe);
      return Math.sqrt(probe.reduce((s,n)=>s+n*n,0)/probe.length);
    }};
    const tracked=new WeakMap();
    AudioBufferSourceNode.prototype.start=function(...args) {
      if(location.hash.endsWith('/santa-house') && this.buffer) {
        const sample=this.buffer.getChannelData(0);
        let diff=0,power=0;
        for(let i=1;i<Math.min(sample.length,200_000);i++) {
          diff+=(sample[i]-sample[i-1])**2; power+=sample[i]**2;
        }
        // Classify actual decoded audio, not file names or volume labels:
        // purring is band-limited; crackling has measurable short high transients.
        const roughness=Math.sqrt(diff/power);
        const stem=this.buffer.duration<6?'voice':roughness>.085?'fire':'cat';
        const analyser=this.context.createAnalyser();
        analyser.fftSize=2048;
        connect.call(this,analyser);
        const v=document.querySelector('.santa-room-video');
        const record={stem,analyser,roughness,stopped:false,offset:args[1]??0,video:v?.currentTime,connectedState:this.context.state,afterGesture:Math.round(performance.now()-trustedAt)};
        tracked.set(this,record);
        window.roomPcm.nodes.push(record);
      }
      return start.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop=function(...args){
      const record=tracked.get(this);if(record)record.stopped=true;
      return stop.apply(this,args);
    };
    AudioParam.prototype.setTargetAtTime=function(value,...args) {
      if(location.hash.endsWith('/santa-house') && (value===.36||value===1))window.roomPcm.ducking.push(value);
      return gainTarget.call(this,value,...args);
    };
  });
  const page=await context.newPage();
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>pageErrors.push(e.message));
  return {context,page};
}
async function openRoom(page) {
  await page.goto(base+roomURL);await room(page).waitFor();
}
async function awaitVideo(page) {
  await page.waitForFunction(()=>{const v=document.querySelector('.santa-room-video');return v?.readyState>=2&&!v.paused;});
}
async function awaitPCM(page, labels) {
  await page.waitForFunction(labels=>[...labels,'mix'].every(label=>window.roomPcm.read(label)>.001),labels);
}
async function assertSilent(page) {
  await page.waitForFunction(()=>['cat','fire','voice'].every(label=>window.roomPcm.read(label)===0));
  assert.equal(await page.evaluate(()=>window.roomPcm.nodes.filter(n=>!n.stopped && n.stem!=='voice').length),0);
}
async function assertTimedVoice(page) {
  await speaking(page).waitFor();
  await awaitPCM(page,['voice']);
  const data=await page.evaluate(()=>{
    const {stem,offset,video,connectedState}=window.roomPcm.nodes.findLast(n=>n.stem==='voice');
    return {stem,offset,video,connectedState,duck:window.roomPcm.ducking.includes(.36)};
  });
  assert.equal(data.connectedState,'running');
  assert.equal(data.duck,true);
  assert.ok(data.video>=5.70&&data.video<9.70,JSON.stringify(data));
  assert.ok(Math.abs((data.video-5.72)-data.offset)<.27,JSON.stringify(data));
  assert.equal(await page.locator('.santa-room-caption').textContent(),'Хо-хо-хо! С Новым годом, дизайнеры!');
}
try {
  const login=await browser.newPage();
  await login.goto(base);
  await login.locator('.gate-form input').fill('PCM профиль');
  await login.locator('.gate-form button[type=submit]').click();
  await login.locator('.program').waitFor();
  const data=await login.context().storageState();
  await login.close();

  // Existing signed-in profile enters from map with a genuine touch gesture.
  const map=await useContext(data,{hasTouch:true,viewport:{width:390,height:844}});
  await map.page.goto(base+townURL);
  await map.page.locator('.winter-town[data-city-ready=yes]').waitFor();
  await map.page.getByRole('button',{name:'Дом Санты',exact:true}).tap();
  await room(map.page).waitFor(); await awaitVideo(map.page);
  await tone(map.page).waitFor(); await awaitPCM(map.page,['fire','cat']);
  console.log('Map-entry ambient sources at ms:',await map.page.evaluate(()=>window.roomPcm.nodes.slice(0,2).map(n=>n.afterGesture)));
  assert.ok(await video(map.page).evaluate(v=>v.currentTime<5.55),'ambience begins before the greeting');
  assert.equal(await voiceCount(map.page),0);
  assert.equal(await video(map.page).evaluate(v=>v.videoWidth),1440);
  await assertTimedVoice(map.page);
  await speaking(map.page).waitFor({state:'hidden'});
  assert.equal(await voiceCount(map.page),1);
  // A new 11-second visual loop does not repeat the just-spoken greeting.
  await seek(map.page,10.72); await seek(map.page,.12); await seek(map.page,6.11);
  await map.page.waitForTimeout(330);
  assert.equal(await voiceCount(map.page),1);
  await map.page.getByRole('button',{name:'Пауза',exact:true}).tap();
  await assertSilent(map.page);
  await map.page.getByRole('button',{name:'Продолжить',exact:true}).tap();
  await awaitPCM(map.page,['fire','cat']);
  await map.page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await assertSilent(map.page);
  await map.page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
  await awaitPCM(map.page,['fire','cat']);
  await map.page.getByRole('link',{name:'К карте',exact:true}).tap();
  await room(map.page).waitFor({state:'detached'});
  await assertSilent(map.page);
  await map.context.close();

  // A fresh user arriving directly at the room can arm the context on submit itself.
  const gate=await useContext(undefined,{hasTouch:true,viewport:{width:390,height:844}});
  await gate.page.goto(base+roomURL);
  await gate.page.locator('.gate-form input').fill('PCM новый');
  await gate.page.locator('.gate-form button[type=submit]').tap();
  await tone(gate.page).waitFor();
  await awaitPCM(gate.page,['fire','cat']);
  console.log('Nickname-submit ambient sources at ms:',await gate.page.evaluate(()=>window.roomPcm.nodes.slice(0,2).map(n=>n.afterGesture)));
  assert.ok(await video(gate.page).evaluate(v=>v.currentTime<5.55));
  await assertTimedVoice(gate.page);
  await gate.context.close();

  // Direct route: a missed timed autoplay must not bill a cue or start a buffer.
  const direct=await useContext(data,{hasTouch:true,viewport:{width:390,height:844}});
  await openRoom(direct.page); await awaitVideo(direct.page);
  await seek(direct.page,6.12);
  await direct.page.locator('.santa-room-caption').waitFor();
  assert.equal(await voiceCount(direct.page),0);
  await assertSilent(direct.page);
  // Postcard is a real button, previously skipped by the unlock handler.
  await direct.page.getByRole('button',{name:'Скрыть открытку'}).tap();
  await assertTimedVoice(direct.page);
  await direct.page.getByRole('button',{name:'Выключить звук'}).tap();
  await assertSilent(direct.page);
  const localMute=await direct.context.storageState();
  await direct.context.close();

  const key=await useContext(data);
  await openRoom(key.page); await awaitVideo(key.page);
  await heads(key.page).focus();
  await key.page.keyboard.press('Enter');
  await awaitPCM(key.page,['fire','cat']);
  assert.ok(await video(key.page).evaluate(v=>v.currentTime<5.55),'keyboard unlock must not skip the approved animation');
  await assertTimedVoice(key.page);
  await key.context.close();

  const reduced=await useContext(data,{reducedMotion:'reduce'});
  await openRoom(reduced.page);
  await reduced.page.locator('.santa-room-screen').click();
  await awaitPCM(reduced.page,['voice','fire','cat']);
  assert.equal(await video(reduced.page).count(),0);
  await reduced.context.close();

  const muted=await useContext(localMute);
  await openRoom(muted.page);await awaitVideo(muted.page);
  await heads(muted.page).focus();await muted.page.keyboard.press('Enter');
  await seek(muted.page,6.12); await muted.page.waitForTimeout(210);
  await assertSilent(muted.page);
  assert.equal(await voiceCount(muted.page),0);
  await muted.page.getByRole('button',{name:'Включить звук'}).click();
  await awaitPCM(muted.page,['voice','fire','cat']);
  await muted.context.close();

  const global=await useContext(data);
  await openRoom(global.page);
  await global.page.getByRole('button',{name:'Меню',exact:true}).click();
  await global.page.getByRole('button',{name:'Настройки',exact:true}).click();
  await global.page.getByRole('checkbox',{name:'Игровые звуки',exact:true}).click();
  await global.page.keyboard.press('Escape');
  await global.page.locator('dialog[open]').waitFor({state:'hidden'});
  await global.page.reload(); await room(global.page).waitFor();
  await global.page.locator('.santa-room-screen').click();
  assert.equal(await global.page.getByRole('button',{name:'Звук выключен'}).isDisabled(),true);
  await assertSilent(global.page);
  assert.equal(await voiceCount(global.page),0);
  await global.context.close();
  assert.deepEqual(pageErrors,[]);
  console.log((isWebKit?'WebKit':'Chromium')+' Santa PCM verified: map-entry touch; direct touch after blocked cue; keyboard before cue; both decoded panned stems and destination mix; synced/ducked voice; no repeat next loop; pause/background/exit; persisted room/global mute; reduced motion.');
} finally {
  await browser.close(); await new Promise(resolve=>serve.httpServer.close(resolve));
}
