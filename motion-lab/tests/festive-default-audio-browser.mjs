import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required']});
const errors=[];
const music='audio[data-town-music]';
const voice='.santa-room-film audio';
const scene='.santa-room-video';
async function fresh(state, options={}) {
  const context=await browser.newContext({storageState:state,viewport:{width:1440,height:900},...options});
  await context.addInitScript(() => {
    const play=HTMLMediaElement.prototype.play, start=OscillatorNode.prototype.start;
    const calls=window.paitSound={attempts:[],starts:[],oscillators:[]};
    let gesture=false;
    for (const type of ['pointerup','click','keydown']) window.addEventListener(type,event=>{
      if(event.isTrusted)gesture=true;
    },true);
    HTMLMediaElement.prototype.play=function () {
      const kind=this.hasAttribute('data-town-music')?'music':this instanceof HTMLAudioElement?'voice':null;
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
const captions=page=>page.locator('.santa-room-caption');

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
    const run=await fresh(state,{reducedMotion:'reduce'});
    await go(run.page,path);
    if(path==='figma-airlines') {
      await run.page.locator('.ai-game').waitFor();
      const start=run.page.locator('[data-flight-start]');
      if(await start.isVisible())await start.click();
      await run.page.locator('[data-flight-opener="missions"]').click();
    } else {
      const start=run.page.getByRole('button',{name,exact:true});
      if(keyboard) {await start.focus(); await run.page.keyboard.press('Enter');}
      else await start.click();
      await run.page.locator(selector).waitFor();
    }
    await run.page.waitForFunction(path=>window.paitSound.oscillators.some(a=>a.route.endsWith('/'+path)),path);
    assert.ok(await run.page.locator(music).evaluate(el=>el.paused),'map soundtrack never leaks into game');
    await run.context.close();
  }

  const room=await fresh(state);
  await go(room.page,'santa-house');
  const img=room.page.locator('.santa-room-poster');
  await img.waitFor();
  await room.page.waitForFunction(sel=>{const el=document.querySelector(sel);return el?.readyState>=2&&!el.paused;},scene);
  await room.page.locator(scene).evaluate(el=>{el.currentTime=6.1;});
  await room.page.waitForFunction(()=>window.paitSound.attempts.some(a=>a.kind==='voice'&&!a.gesture));
  assert.equal(await room.page.locator(voice).evaluate(el=>el.paused),true);
  await captions(room.page).waitFor();
  // No dedicated voice button: a trusted room gesture recovers denied autoplay.
  await room.page.locator('.santa-room-screen').click({position:{x:140,y:200}});
  await room.page.waitForFunction(sel=>{const v=document.querySelector(sel);return v?.currentTime>.05&&!v.paused&&!v.muted;},voice);
  assert.match(await room.page.locator(voice).getAttribute('src'),/\/voice\.m4a$/);
  await room.page.getByRole('button',{name:'Выключить звук'}).click();
  const roomMutedState=await room.context.storageState();
  await room.context.close();

  const early=await fresh(state);
  await go(early.page,'santa-house');
  await early.page.waitForFunction(sel=>document.querySelector(sel)?.readyState>=2,scene);
  assert.deepEqual(await early.page.evaluate(()=>window.paitSound.starts),[]);
  await early.page.locator('.santa-room-screen').click({position:{x:140,y:200}});
  await early.page.waitForFunction(()=>window.paitSound.starts.some(a=>a.kind==='voice'));
  const earlyTime=await early.page.locator(scene).evaluate(el=>el.currentTime);
  assert.ok(earlyTime>=5.6&&earlyTime<9,'first early room gesture is synchronized to the actual greeting');
  await early.context.close();

  const reduced=await fresh(state,{reducedMotion:'reduce'});
  await go(reduced.page,'santa-house');
  await reduced.page.locator('.santa-room-poster').click({position:{x:130,y:190}});
  await reduced.page.waitForFunction(()=>window.paitSound.starts.some(a=>a.kind==='voice'));
  assert.equal(await reduced.page.locator(scene).count(),0);
  await reduced.context.close();

  const roomMuted=await fresh(roomMutedState,{reducedMotion:'reduce'});
  await go(roomMuted.page,'santa-house');
  await roomMuted.page.locator('.santa-room-poster').click({position:{x:130,y:190}});
  assert.equal(await roomMuted.page.locator(voice).evaluate(el=>el.paused),true);
  assert.deepEqual(await roomMuted.page.evaluate(()=>window.paitSound.starts),[]);
  await roomMuted.context.close();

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
  await go(off.page,'santa-house');
  await off.page.locator('.santa-room-poster').click({position:{x:130,y:190}});
  assert.equal(await off.page.getByRole('button',{name:'Звук выключен'}).isDisabled(),true);
  assert.deepEqual(await off.page.evaluate(()=>window.paitSound.starts),[]);
  await off.context.close();
  assert.deepEqual(errors,[]);
  console.log('Default audio on all five routes; browser denial, touch/keyboard/room unlock, actual decoded tracks and synthesized gameplay, independent global/room mute, reduced motion and cross-route persistence verified.');
} finally {
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
