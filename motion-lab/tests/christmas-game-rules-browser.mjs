import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const host = await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base = 'http://127.0.0.1:' + host.httpServer.address().port + '/Pait_Lab/';
const browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const shots = process.env.PAIT_RULES_SHOTS;
if(shots) await mkdir(shots,{recursive:true});
const errors = [];
const games = [
  {name:'Color Sense',slug:'color-sense',start:'Начать игру',training:'Тренировка без таймера, с подсказкой и без рейтинга',keys:['Время','15 с','+5 с','−3 с','Enter'],ready:'.x-csense[data-active=false]',active:'.x-csense[data-active=true]',focus:'.x-csense-board button:focus'},
  {name:'Color Gessr',slug:'color-gessr',start:'Начать наблюдение',training:'Тренировка без таймера',keys:['Как играть','HEX','Подтвердить','15 раундов','60 с','15 000'],ready:'.cg-root[data-phase=ready]',active:'.cg-root[data-phase=pick]',focus:'.cg-switch button:focus'},
];

async function login(page, name) {
  page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(base);
  await page.locator('.gate-form input').fill(name);
  await page.locator('.gate-form button[type=submit]').click();
  await page.getByRole('link',{name:'Праздничная карта',exact:true}).click();
}
async function checkIntro(page, game) {
  const section=page.locator(game.ready);
  await section.waitFor();
  const rules=section.locator('dl[aria-label="Краткие правила"]');
  await rules.waitFor();
  assert.equal(await rules.locator('dt').count(),3);
  assert.match(await rules.textContent(),/Цель/);
  const text=(await rules.textContent()).replace(/\s/g,' ');
  for(const key of game.keys) assert(text.includes(key),game.name+' missing '+key);
  assert.equal(await page.locator(game.active).count(),0,'instructions must not start a match');
  return section;
}
async function fit(page, section, width, height) {
  await page.setViewportSize({width,height});
  await page.waitForFunction(([w,h])=>window.innerWidth===w&&window.innerHeight===h&&Math.round(document.querySelector('.x-immersive').getBoundingClientRect().height)===h,[width,height]);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const issues=await section.evaluate(scene=>{
    const sceneBox=scene.getBoundingClientRect(),dock=scene.querySelector('.play-dock'),card=dock.getBoundingClientRect();
    const within=(a,b)=>a.top>=b.top-1&&a.left>=b.left-1&&a.bottom<=b.bottom+1&&a.right<=b.right+1;
    const issues=[];
    if(!within(card,sceneBox))issues.push('card outside scene');
    if(dock.scrollHeight>dock.clientHeight+1||dock.scrollWidth>dock.clientWidth+1)issues.push('card content scrolls');
    if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)issues.push('document scrolls');
    for(const node of dock.querySelectorAll('h2, dt, dd, button'))if(!within(node.getBoundingClientRect(),card))issues.push('clipped '+node.textContent);
    return issues;
  });
  assert.deepEqual(issues,[],width+'×'+height);
}

try {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  await login(page,'Rules Desktop QA');
  for(const game of games){
    const mapPin=()=>page.getByRole('button',{name:game.name,exact:true});
    await mapPin().press('Enter');
    const section=await checkIntro(page,game);
    for(const [w,h] of [[1440,900],[768,1024],[390,844],[320,568],[568,320],[700,300]]){
      await fit(page,section,w,h);
      if(shots)await page.screenshot({path:resolve(shots,game.slug+'-'+w+'x'+h+'.png')});
    }
    await page.keyboard.press('Space');
    assert.equal(await page.locator(game.active).count(),0,'Space away from a start control must not start');
    const start=section.getByRole('button',{name:game.start,exact:true});
    await start.focus();
    await page.keyboard.press('Enter');
    await page.locator(game.active).waitFor();
    await page.locator(game.focus).waitFor();
    await page.getByRole('link',{name:'К карте',exact:true}).press('Enter');
    await mapPin().press('Enter');
    await checkIntro(page,game);
    await page.getByRole('link',{name:'К карте',exact:true}).click();
  }
  const mobile=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const touch=await mobile.newPage();
  await login(touch,'Rules Touch QA');
  for(const game of games){
    await touch.getByRole('button',{name:game.name,exact:true}).tap();
    const section=await checkIntro(touch,game);
    await section.getByRole('button',{name:game.training,exact:true}).tap();
    await touch.locator(game.active+'[data-practice=true]').waitFor();
    await touch.getByRole('link',{name:'К карте',exact:true}).tap();
  }
  await mobile.close();
  assert.deepEqual(errors,[]);
  console.log('Both color games: quick rules on entry and re-entry, six viewport sizes, no auto-start, keyboard focus, touch training.');
}finally{
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
