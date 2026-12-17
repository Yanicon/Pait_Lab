import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
const greetings=JSON.parse(await readFile(new URL('../src/christmas/santa/greetings.json',import.meta.url),'utf8'));
const SIZES=[[320,480],[320,568],[320,650],[390,844],[451,600],[520,740],[640,571],[768,980],[980,660],[1024,768],[1440,900],[1366,768],[530,266],[568,320],[700,300]];
const ROOM='#/games/santa-house', MAP='#/games';
const out=process.env.PAIT_SANTA_SHOTS;
if(out) await mkdir(out,{recursive:true});
const host = await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base = 'http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const errors=[];
const id = page => page.locator('.santa-room-card').getAttribute('data-greeting');
const sawRoom = page => page.locator('.santa-room-card[data-greeting]').waitFor({state:'attached'});
const envelope = page => page.getByRole('button',{name:'Открыть конверт',exact:true});
const sealed = page => page.locator('[data-santa-delivery=sealed]');
const opened = page => page.locator('[data-santa-delivery=received]');
const storageKey = profile => 'pait-lab-next:santa-house/delivery-v1/'+profile;
const normalize = text => text.replace(/\u00a0/g,' ');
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
const stateFor = (page, profile) => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey(profile));
const setCard = (page, profile, id) => page.evaluate(([key,id])=>localStorage.setItem(key,JSON.stringify({id,opened:true})),[storageKey(profile),id]);
async function assertEnvelopeFits(page,width,height) {
  await page.setViewportSize({width,height});
  await page.waitForFunction(([w,h])=>{
    const arena=document.querySelector('.x-imm-arena')?.getBoundingClientRect();
    const viewportReady=arena&&Math.abs(arena.bottom-h)<1;
    return viewportReady&&innerWidth===w&&innerHeight===h;
  },[width,height]);
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  const fit=await sealed(page).evaluate(node=>{
    const rect=sel=>document.querySelector(sel).getBoundingClientRect();
    const arena=rect('.x-imm-arena'), slot=node.getBoundingClientRect(), button=rect('.santa-envelope'), note=rect('#santa-envelope-note');
    const inside=(a,b)=>a.top>=b.top-1&&a.bottom<=b.bottom+1&&a.left>=b.left-1&&a.right<=b.right+1;
    return {slot:inside(slot,arena),button:inside(button,arena)&&button.width>=44&&button.height>=44,
      note:inside(note,button), centered:Math.abs((button.left+button.right-slot.left-slot.right)/2)<1,
      doc:document.documentElement.scrollWidth<=innerWidth+1&&scrollY===0,
      boxes:[arena,slot,button,note].map(r=>[r.x,r.y,r.width,r.height])};
  });
  assert.ok(fit.slot&&fit.button&&fit.note&&fit.centered&&fit.doc,width+'×'+height+' '+JSON.stringify(fit));
}
async function boxes(page, width, height, card) {
  await page.setViewportSize({width,height});
  await page.waitForFunction(([w,h]) => innerWidth===w && innerHeight===h &&
    matchMedia('(min-width:980px) and (min-height:660px)').matches===(w>=980&&h>=660) &&
    matchMedia('(max-width:520px) and (min-height:650px)').matches===(w<=520&&h>=650),[width,height]);
  if (width>=980 && height>=660) await page.waitForFunction(() => {
    const layout=document.querySelector('.santa-room-layout');
    return layout && getComputedStyle(layout).display==='block' && layout.clientWidth>=innerWidth-1;
  });
  if(width<=767&&height<=360&&width>height)await page.waitForFunction(()=>{
    const layout=document.querySelector('.santa-room-layout');
    // Wait for the landscape media rules, not just the new viewport dimensions.
    return layout&&parseFloat(getComputedStyle(layout).gridTemplateColumns)<=113;
  });
  // Device emulation can report the new visual viewport ahead of the old
  // grid's layout flush when a single page is resized several times in a row.
  await page.waitForFunction(() => {
    const arena=document.querySelector('.x-imm-arena')?.getBoundingClientRect();
    const frame=document.querySelector('.santa-room-screen')?.getBoundingClientRect();
    return arena&&frame&&Math.abs(arena.bottom-innerHeight)<1&&
      frame.top>=arena.top-1&&frame.bottom<=arena.bottom+1;
  });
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
      buttons:[...document.querySelectorAll('.santa-room-controls button')].map(btn=>[rect(btn),btn.getAttribute('aria-label')]),
      caption:q('.santa-room-caption') && rect(q('.santa-room-caption')),
      header:rect(document.querySelector('.x-imm-top')),
      headerColor:getComputedStyle(document.querySelector('.x-imm-route h1')).color,
      doc:[document.documentElement.scrollWidth,window.scrollY,getComputedStyle(document.documentElement).overflowY],
    };
  });
  const tag=card+' '+width+'×'+height;
  const within=(a,b)=>a[0]>=b[0]-1&&a[1]>=b[1]-1&&a[2]<=b[2]+1&&a[3]<=b[3]+1;
  for (const part of ['frame','film','card','copy','art']) assert.ok(within(data[part],data.available),tag+' '+part+JSON.stringify(data));
  assert.ok(within(data.copy,data.card) && within(data.art,data.card),tag+' fits card');
  if(width>=980 && height>=660) {
    assert.ok((data.headerColor.match(/\d+/g)??[]).slice(0,3).every(channel=>Number(channel)>=220),tag+' light room title on dark chrome');
    const originalWidth=Math.max(310,Math.min(width*.293,422));
    assert.ok(Math.abs(data.card[2]-data.card[0]-Math.min(originalWidth*1.5,width*.455))<1,tag+' enlarged card size');
    assert.ok(data.card[0]>=width*.52-1 && data.card[2]<=width-24,tag+' clear of Santa and viewport edge');
    assert.ok(data.card[1]>=data.header[3] && (!data.caption || data.card[0]>=data.caption[2]+8),tag+' clear of controls and caption');
    if(width===1440) assert.ok(data.art[3]-data.art[1]>=420,tag+' larger porcelain figure');
  } else assert.ok(data.card[0]>=data.film[2]-1 || data.card[1]>=data.film[3]-1,tag+' overlaps '+JSON.stringify(data));
  if(width===390) assert.ok(data.art[3]-data.art[1]>=200,tag+' larger mobile artwork');
  assert.ok(data.scroll<=data.h+1,tag+' entire letter fits');
  assert.deepEqual([data.artFit,data.filmFit],['contain','contain'],tag+' frame not cropped');
  assert.ok(data.doc[0]<=width+1 && data.doc[1]===0 && data.doc[2]==='hidden',tag+' no document scroll '+JSON.stringify(data));
  for(const [button,label] of data.buttons) assert.ok(within(button,data.header) && button[3]-button[1]>=43 && button[2]-button[0]>=43,tag+' '+label+' control');
  for(let i=1;i<data.buttons.length;i++) assert.ok(data.buttons[i][0][0]>=data.buttons[i-1][0][2],tag+' controls overlap');
}

try {
  assert.equal(greetings.length,20);
  assert.equal(new Set(greetings.map(card=>card.id)).size,20);
  const context = await browser.newContext({viewport:{width:320,height:568},reducedMotion:'reduce',hasTouch:true});
  const page = await context.newPage();
  const profile='envelope-qa';
  await page.addInitScript(id=>localStorage.setItem('pait-lab-next:santa-house/mute-v1/'+id,'1'),profile);
  await page.clock.install();
  await enter(page,'Envelope QA');
  const first = await id(page), snapshot = await scoreStorage(page), initial = await stateFor(page,profile);
  assert.deepEqual(initial,{id:first,opened:false},'initial card reserved but not opened');
  assert.equal(await envelope(page).count(),0,'no envelope before greeting');
  assert.equal(await page.locator('.santa-room-card').isVisible(),false,'postcard concealed before greeting');
  const poster=page.locator('.santa-room-poster');
  assert.match(await poster.getAttribute('src'),/room-cycles\.webp$/);
  await poster.evaluate(img=>img.decode());
  assert.deepEqual(await poster.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[1440,810]);
  await page.reload();await sawRoom(page);
  assert.equal(await id(page),first,'reload keeps the reserved greeting');
  assert.deepEqual(await stateFor(page,profile),initial,'refresh does not consume another');
  assert.equal(await page.locator('.santa-room-video,.santa-room-ambience').count(),0,'reduced motion never loads animation');
  await page.locator('.santa-house[data-room-phase=intro]').waitFor();
  await page.clock.runFor(9500);
  assert.equal(await envelope(page).count(),0,'no gift mid-greeting');
  await page.clock.runFor(800);
  await sealed(page).waitFor();
  assert.equal(normalize(await page.locator('#santa-envelope-note').innerText()),'Не забудь поделиться своей открыткой с коллегами, чтобы посмотреть всех козлят');
  for(const [w,h] of SIZES)await assertEnvelopeFits(page,w,h);
  await page.setViewportSize({width:390,height:844});
  const peer = await context.newPage();
  await peer.addInitScript(id=>sessionStorage.setItem('santa-welcome-complete-v2:'+id,'1'),profile);
  await peer.goto(base+ROOM); await sealed(peer).waitFor();
  await page.bringToFront();
  await envelope(page).press('Enter');
  await page.clock.runFor(64);
  await opened(page).waitFor();
  await opened(peer).waitFor();
  assert.equal(await envelope(peer).count(),0,'other tab observes claim with no envelope replay');
  await peer.close();
  await page.locator('#santa-greeting-title:focus').waitFor();
  assert.deepEqual(await stateFor(page,profile),{id:first,opened:true});
  assert.equal(await envelope(page).count(),0,'reduced motion reveals without animation');
  const cardToggle=page.getByRole('button',{name:'Скрыть открытку'});
  await cardToggle.click();
  assert.equal(await page.locator('.santa-room-card').isVisible(),false);
  await page.getByRole('button',{name:'Показать открытку'}).click();
  assert.equal(await id(page),first,'hide and show do not change the greeting');
  await page.reload();await opened(page).waitFor();
  await changeVisit(page);
  await opened(page).waitFor();
  assert.equal(await id(page),first,'return always shows same postcard');
  assert.equal(await envelope(page).count(),0,'never relaunch the envelope after opening');
  // Exercise all twenty unchanged, original assets explicitly as sealed cards
  // are no longer rotated in a single profile.
  // Use native time for responsive measurements: a virtual clock can advance
  // the test's animation frames before Chromium flushes new dynamic viewport units.
  const layoutPage=await browser.newPage({viewport:{width:320,height:568},reducedMotion:'reduce'});
  const layoutProfile='envelope-layout';
  await layoutPage.addInitScript(id=>sessionStorage.setItem('santa-welcome-complete-v2:'+id,'1'),layoutProfile);
  await enter(layoutPage,'Envelope Layout');
  for(const [index,card] of greetings.entries()){
    await setCard(layoutPage,layoutProfile,card.id);
    await layoutPage.reload();await opened(layoutPage).waitFor();
    const art=layoutPage.locator('.santa-card-art img');
    assert.match(await art.getAttribute('src'),new RegExp('/'+String(index+1).padStart(2,'0')+'\\.webp$'));
    assert.equal(await art.getAttribute('alt'),card.art);
    await art.evaluate(img=>img.decode());
    assert.equal(normalize(await layoutPage.locator('#santa-greeting-title').innerText()),card.title);
    assert.equal(normalize(await layoutPage.locator('.santa-card-greeting').innerText()),card.greeting);
    for(const [width,height] of SIZES){
      await boxes(layoutPage,width,height,card.id);
      if(out&&index===0)await layoutPage.screenshot({path:out+'/santa-'+width+'x'+height+'.png'});
    }
  }
  await layoutPage.close();
  assert.equal(await scoreStorage(page),snapshot,'no scores, quests, stars, rewards, or progress keys change');
  assert.equal(await page.locator('.santa-house canvas,.santa-house input,.santa-house dialog').count(),0);
  await go(page,'#');
  await page.getByRole('button',{name:'Профиль: Envelope QA'}).click();
  await page.getByRole('menuitem',{name:'Выйти',exact:true}).click();
  const oldCard=greetings[6].id;
  await page.evaluate(id=>sessionStorage.setItem('pait-lab-next:santa-house/visit-v1/envelope-old',id),oldCard);
  await enter(page,'Envelope Old');
  assert.deepEqual(await stateFor(page,'envelope-old'),{id:oldCard,opened:false},'migrate old visible card without claiming it');
  assert.equal((await stateFor(page,profile)).opened,true,'previous profile still retains its claim');
  await context.close();
  const voice = await browser.newPage({viewport:{width:1440,height:900}});
  await enter(voice,'Проверка сцены');
  const intro=voice.locator('[data-santa-film="intro"]');
  await intro.waitFor();
  assert.match(await intro.getAttribute('src'),/welcome-user\.mp4$/);
  await voice.waitForFunction(()=>{const v=document.querySelector('[data-santa-film=intro]');return v && v.readyState>=2 && !v.paused;});
  assert.equal(await intro.evaluate(v=>v.muted),true);
  assert.deepEqual(await intro.evaluate(v=>[v.videoWidth,v.videoHeight]),[1440,810]);
  const before=await id(voice);
  assert.equal(await envelope(voice).count(),0,'intro running: no envelope');
  assert.equal(await voice.locator('.santa-room-card').isVisible(),false);
  const video=voice.locator('[data-santa-film="loop"]');
  await voice.locator('.santa-house[data-room-phase=loop]').waitFor();
  await voice.waitForFunction(()=>{const v=document.querySelector('[data-santa-film=loop]');return v && v.readyState>=2 && !v.paused;});
  assert.equal(await video.evaluate(v=>v.muted&&v.loop),true,'prop loop cannot leak dialogue');
  await sealed(voice).waitFor();
  assert.equal(await voice.locator('.santa-house').getAttribute('data-room-speaking'),'false');
  await envelope(voice).click();
  await voice.locator('[data-santa-delivery=opening]').waitFor();
  assert.equal(await voice.locator('.santa-envelope-flap').evaluate(el=>getComputedStyle(el).animationName),'santa-envelope-opens');
  assert.equal(await voice.locator('.santa-room-card').evaluate(el=>getComputedStyle(el).animationName),'santa-card-out-of-envelope');
  assert.deepEqual(await stateFor(voice,encodeURIComponent('проверка-сцены')),{id:before,opened:true},'persist the click before the motion finishes');
  await opened(voice).waitFor();
  assert.deepEqual(await video.evaluate(v=>[v.videoWidth,v.videoHeight]),[1440,810]);
  for(const [width,height] of SIZES) await boxes(voice,width,height,before);
  await voice.setViewportSize({width:1440,height:900});
  if(out) {
    await video.evaluate(v=>v.pause());
    await video.evaluate(v=>new Promise(resolve=>{v.addEventListener('seeked',resolve,{once:true});v.currentTime=2.08;}));
    await voice.screenshot({path:out+'/santa-live-loop-hd.png'});
    await video.evaluate(v=>v.play());
  }
  await voice.getByRole('button',{name:'Пауза',exact:true}).click();
  assert.equal(await video.evaluate(v=>v.paused),true);
  const pausedTime=await video.evaluate(v=>v.currentTime);
  await voice.waitForTimeout(230);
  assert.equal(await video.evaluate(v=>v.currentTime),pausedTime);
  await voice.getByRole('button',{name:'Продолжить',exact:true}).click();
  await voice.waitForFunction(()=>!document.querySelector('[data-santa-film=loop]')?.paused);
  await voice.getByRole('button',{name:'Меню',exact:true}).click();
  assert.equal(await video.evaluate(v=>v.paused),true);
  await voice.keyboard.press('Escape');
  await voice.waitForFunction(()=>!document.querySelector('[data-santa-film=loop]')?.paused);
  assert.equal(await id(voice),before,'opening the menu is not a new greeting visit');
  await voice.reload();
  await opened(voice).waitFor();
  assert.equal(await id(voice),before);
  await voice.close();
  const fallback = await browser.newPage({viewport:{width:390,height:844}});
  await fallback.route('**/welcome-user.mp4', route=>route.abort());
  await enter(fallback,'Проверка сбоя видео');
  await fallback.locator('.santa-room-ambience').waitFor();
  assert.equal(await fallback.locator('[data-santa-film=intro]').count(),0);
  await fallback.getByRole('button',{name:'Пауза',exact:true}).click();
  assert.equal(await fallback.locator('.santa-house').getAttribute('data-room-motion'),'false');
  assert.equal(await fallback.locator('.santa-house').getAttribute('data-room-ambience'),'false');
  await fallback.getByRole('button',{name:'Продолжить',exact:true}).click();
  await fallback.locator('.santa-room-caption').waitFor();
  await fallback.locator('.santa-house[data-room-phase=loop]').waitFor();
  await sealed(fallback).waitFor();
  await envelope(fallback).click();
  await opened(fallback).waitFor();
  await fallback.close();
  assert.deepEqual(errors,[]);
  console.log('20 greetings/art pairings, '+greetings.length*SIZES.length+' fit checks, one-time envelope after greeting, exact same card and reload/return, synchronized tabs, migrated profiles, no progression, reduced motion, acceptable sizes, voice, pauses and failed-media fallback verified (PCM and mute covered in Santa room audio suite).');
} finally {
  await browser.close(); await new Promise(done=>host.httpServer.close(done));
}
