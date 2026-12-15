import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
const greetings=JSON.parse(await readFile(new URL('../src/christmas/santa/greetings.json',import.meta.url),'utf8'));
const SIZES=[[320,568],[390,844],[768,980],[1440,900],[568,320],[700,300]];
const ROOM='#/games/santa-house', MAP='#/games';
const out=process.env.PAIT_SANTA_SHOTS;
if(out) await mkdir(out,{recursive:true});
const host = await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base = 'http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const errors=[];
const id = page => page.locator('.santa-room-card').getAttribute('data-greeting');
const sawRoom = page => page.locator('.santa-room-card[data-greeting]').waitFor();
const go = (page,hash) => page.evaluate(value=>location.hash=value,hash);
const changeVisit = async (page, destination = MAP) => {
  await go(page,destination); await page.locator('.santa-house').waitFor({state:'detached'});
  await go(page,ROOM); await sawRoom(page);
};
async function enter(page,name) {
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+ROOM); await page.locator('.gate-form input').fill(name);
  await page.locator('.gate-form button[type=submit]').click(); await sawRoom(page);
}
const scoreStorage = page => page.evaluate(() => JSON.stringify(
  Object.fromEntries(Object.keys(localStorage)
    .filter(key=>/:(winter-town\/score|christmas-release\/save|pait-winter-progress|pait-release-map)/.test(key))
    .sort().map(key=>[key,localStorage.getItem(key)]))
));
const stateFor = page => page.evaluate(() => ({
  local:Object.keys(localStorage).filter(key=>key.includes(':santa-house/greeting-v1/')).sort().map(key=>[key,localStorage.getItem(key)]),
  tab:Object.keys(sessionStorage).filter(key=>key.includes(':santa-house/visit-v1/')).sort().map(key=>[key,sessionStorage.getItem(key)]),
}));
async function boxes(page, width, height, card) {
  await page.setViewportSize({width,height});
  const data = await page.locator('.santa-room-layout').evaluate(async node => {
    await document.fonts.ready; await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    const q=(sel)=>node.querySelector(sel);
    const rect=(el)=>{const box=el.getBoundingClientRect();return [box.left,box.top,box.right,box.bottom]};
    return {
      available:rect(node.closest('.x-imm-arena')), frame:rect(q('.santa-room-screen')),
      film:rect(q('.santa-room-film')), card:rect(q('.santa-room-card')),
      copy:rect(q('.santa-card-letter')), art:rect(q('.santa-card-art')),
      h:q('.santa-room-card').clientHeight, scroll:q('.santa-room-card').scrollHeight,
      artFit:getComputedStyle(q('.santa-card-art img')).objectFit,
      filmFit:getComputedStyle(q('.santa-room-poster')).objectFit,
      buttons:[...node.querySelectorAll('.santa-room-controls button')].map(btn=>[rect(btn),btn.textContent]),
      doc:[document.documentElement.scrollWidth,window.scrollY,getComputedStyle(document.documentElement).overflowY],
    };
  });
  const tag=card+' '+width+'×'+height;
  const within=(a,b)=>a[0]>=b[0]-1&&a[1]>=b[1]-1&&a[2]<=b[2]+1&&a[3]<=b[3]+1;
  for (const part of ['frame','film','card','copy','art']) assert.ok(within(data[part],data.available),tag+' '+part+JSON.stringify(data));
  assert.ok(within(data.copy,data.card) && within(data.art,data.card),tag+' fits card');
  assert.ok(data.card[0]>=data.film[2]-1 || data.card[1]>=data.film[3]-1,tag+' overlaps '+JSON.stringify(data));
  assert.ok(data.scroll<=data.h+1,tag+' entire letter fits');
  assert.deepEqual([data.artFit,data.filmFit],['contain','contain'],tag+' frame not cropped');
  assert.ok(data.doc[0]<=width+1 && data.doc[1]===0 && data.doc[2]==='hidden',tag+' no document scroll '+JSON.stringify(data));
  for(const [button,label] of data.buttons) assert.ok(within(button,data.film) && button[3]-button[1]>=43,tag+' '+label+' control');
}

try {
  assert.equal(greetings.length,20);
  assert.equal(new Set(greetings.map(card=>card.id)).size,20);
  const context = await browser.newContext({viewport:{width:320,height:568},reducedMotion:'reduce',hasTouch:true});
  const page = await context.newPage();
  await enter(page,'Проверка открыток A');
  const first = await id(page), snapshot = await scoreStorage(page), initial = await stateFor(page);
  assert.deepEqual(initial.local.map(([,cursor])=>cursor),['1'],'one draw');
  assert.deepEqual(initial.tab.map(([,item])=>item),[first]);
  await page.locator('.santa-room-poster').evaluate(img=>img.decode());
  await page.reload();await sawRoom(page);
  assert.equal(await id(page),first,'reload keeps the current greeting');
  assert.deepEqual(await stateFor(page),initial,'refresh does not consume another');
  assert.equal(await page.locator('.santa-room-video').count(),0,'reduced motion never loads animation');
  const seen = new Set();
  for(let i=0;i<20;i++) {
    const next = await id(page), index = greetings.findIndex(c=>c.id===next), card = greetings[index];
    assert.ok(card,'valid pairing');assert.ok(!seen.has(next),'no repeat before all twenty: '+next);
    seen.add(next);
    const art=page.locator('.santa-card-art img');
    assert.match(await art.getAttribute('src'),new RegExp('/'+String(index+1).padStart(2,'0')+'\\.webp$'));
    assert.equal(await art.getAttribute('alt'),card.art);
    await art.evaluate(img=>img.decode());
    assert.equal(await page.locator('#santa-greeting-title').innerText(),card.title);
    assert.equal(await page.locator('.santa-card-greeting').innerText(),card.greeting);
    for(const [width,height] of SIZES) {
      await boxes(page,width,height,card.id);
      if(out && i===0) await page.screenshot({path:out+'/santa-'+width+'x'+height+'.png'});
    }
    await changeVisit(page,i%2 ? MAP : '#');
  }
  assert.equal(seen.size,20);
  assert.equal(await id(page),first,'rotation restarts only after all twenty');
  assert.equal(await scoreStorage(page),snapshot,'no scores, quests, stars, rewards, or progress keys change');
  assert.equal(await page.locator('.santa-house canvas,.santa-house input,.santa-house dialog').count(),0);
  assert.equal(await page.getByRole('button',{name:'Послушать Санту'}).count(),1);
  await page.getByRole('button',{name:'Послушать Санту'}).click();
  await page.getByRole('button',{name:'Остановить звук'}).waitFor();
  assert.equal(await page.locator('.santa-room-caption').innerText(),'Ho - Ho - Ho, С Новым годом, Дизайнеры!');
  await page.getByRole('button',{name:'Остановить звук'}).click();
  assert.equal(await page.locator('.santa-room-film audio').evaluate(a=>a.paused),true);
  await go(page,'#');
  await page.getByRole('button',{name:'Профиль: Проверка открыток A'}).click();
  await page.getByRole('menuitem',{name:'Выйти',exact:true}).click();
  await enter(page,'Проверка открыток B');
  const other = await id(page);
  await changeVisit(page,'#');
  assert.notEqual(await id(page),other);
  assert.deepEqual((await stateFor(page)).local.map(([,cursor])=>cursor).sort(),['1','2'],'two independent deck positions');
  await context.close();
  const voice = await browser.newPage({viewport:{width:1440,height:900}});
  await voice.addInitScript(() => {
    const native=HTMLMediaElement.prototype.play;
    let gesture=false;
    window.santaAudiblePlays=0;
    window.addEventListener('pointerdown', event => {
      if(event.target instanceof Element && event.target.closest('.santa-room-controls')) gesture=true;
    },true);
    HTMLMediaElement.prototype.play=function () {
      if (this instanceof HTMLAudioElement) {
        if(!gesture) return Promise.reject(new DOMException('Autoplay blocked','NotAllowedError'));
        window.santaAudiblePlays++;
      }
      return native.apply(this);
    };
  });
  await enter(voice,'Проверка сцены');
  const video=voice.locator('.santa-room-video'), audio=voice.locator('.santa-room-film audio');
  await video.waitFor();
  await voice.waitForFunction(()=>{const v=document.querySelector('.santa-room-video');return v && v.readyState>=2 && !v.paused;});
  assert.equal(await video.evaluate(v=>v.muted),true,'ambient video never leaks dialogue each loop');
  assert.deepEqual(await video.evaluate(v=>[v.videoWidth,v.videoHeight]),[768,432]);
  assert.ok(Math.abs(await video.evaluate(v=>v.duration)-11)<.03,'retimed scene is 11 seconds');
  const before=await id(voice);
  for(const [width,height] of SIZES) await boxes(voice,width,height,before);
  await voice.setViewportSize({width:1440,height:900});
  const seek = t => video.evaluate((v, time)=>new Promise(resolve=>{
    v.addEventListener('seeked',resolve,{once:true});
    v.currentTime=time;
  }),t);
  await seek(6);
  await voice.locator('.santa-room-caption').waitFor();
  assert.equal(await audio.evaluate(a=>a.paused),true,'browser autoplay block does not remove captions');
  await voice.getByRole('button',{name:'Включить звук'}).click();
  await voice.getByRole('button',{name:'Выключить звук'}).waitFor();
  assert.equal(await voice.locator('.santa-room-caption').innerText(),'Ho - Ho - Ho, С Новым годом, Дизайнеры!');
  await audio.evaluate(a=>{a.currentTime=a.duration;});
  const loopEnd = await video.evaluate(v=>v.duration - .18);
  await seek(loopEnd); await seek(.1); await seek(6);
  assert.equal(await voice.evaluate(()=>window.santaAudiblePlays),1,'the next video loop is silent');
  for(let i=0;i<4;i++){await seek(loopEnd);await seek(.1);await seek(6);}
  await voice.waitForFunction(()=>window.santaAudiblePlays===2);
  await voice.getByRole('button',{name:'Выключить звук'}).click();
  assert.equal(await audio.evaluate(a=>a.paused),true);
  await voice.getByRole('button',{name:'Пауза',exact:true}).click();
  assert.equal(await video.evaluate(v=>v.paused),true);
  await voice.getByRole('button',{name:'Продолжить',exact:true}).click();
  await voice.waitForFunction(()=>!document.querySelector('.santa-room-video')?.paused);
  await voice.getByRole('button',{name:'Меню',exact:true}).click();
  assert.equal(await video.evaluate(v=>v.paused),true);
  await voice.keyboard.press('Escape');
  await voice.waitForFunction(()=>!document.querySelector('.santa-room-video')?.paused);
  assert.equal(await id(voice),before,'opening the menu is not a new greeting visit');
  await voice.reload();
  await sawRoom(voice);
  assert.equal(await id(voice),before);
  await voice.getByRole('button',{name:'Включить звук'}).waitFor();
  assert.equal(await audio.evaluate(a=>a.paused),true,'scene mute survives reload');
  await voice.close();
  assert.deepEqual(errors,[]);
  console.log('20 greetings/art pairings, 120 fit checks, same-card refresh, isolated profile rotation, no progression, poster-only reduced motion, voice, mute and pause verified.');
} finally {
  await browser.close(); await new Promise(done=>host.httpServer.close(done));
}
