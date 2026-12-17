// From motion-lab after npm run build: PAIT_CHROMIUM=/path/to/chromium node tests/demo-behavior.mjs
// Complements lesson-layout-browser: exercises the actual end states and reduced-motion behavior.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';
const code=(await build({entryPoints:['src/data/course.ts'],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { ALL_LESSONS }=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
assert.equal(ALL_LESSONS.length,30);
const errors=[];
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
async function verify(width,reduce){
  const page=await browser.newPage({viewport:{width,height:width>500?900:720},reducedMotion:reduce?'reduce':'no-preference'});
  page.setDefaultTimeout(10000);
  page.on('pageerror',err=>errors.push(err.message));
  const card=page.locator('.editorial-demonstration .demo-card').first();
  const scene=card.locator('.demo-scene').first();
  const control=card.locator('.demo-settings-panel > .demo-controls');
  const status=card.locator('.stage-status').first();
  const button=scene.locator('button').first();
  const seek=async ms=>{
    const pause=card.getByRole('button',{name:'Пауза',exact:true});
    if (await pause.count()) await pause.click();
    await card.locator('.scrub').evaluate((input,ms)=>{
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,String(ms));
      input.dispatchEvent(new Event('input',{bubbles:true}));
    },ms);
  };
  const text=async loc=>(await loc.innerText()).replace(/\s+/g,' ');
  const jump=async (idx,key)=>control.locator('.param input').nth(idx).press(key);
  const mode=async name=>control.getByRole('radio',{name,exact:true}).click();
  const idle=()=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
  const rect=async el=>el.boundingBox();
  // Wait for the lesson's own entry transition before testing local hover geometry.
  const settleDemo=()=>page.waitForFunction(()=>getComputedStyle(document.querySelector('.editorial-demonstration')).transform==='none');

  const choose=async name=>scene.getByRole('button',{name,exact:true}).click();
  async function mark(ms){
    await seek(ms);
    assert.equal(await card.locator('.scrub').inputValue(),String(ms));
    assert.match(await text(card.locator('.playback-time')),new RegExp('^'+ms+' /'));
  }
  await page.goto(base);
  await page.locator('.gate-form input').fill('Motion Lab QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.lesson-row').first().click();
  for(const lesson of ALL_LESSONS) {
    const n=lesson.globalNumber;
    if(process.env.PAIT_DEMOS && !process.env.PAIT_DEMOS.split(',').includes(String(n)))continue;
    await page.evaluate(id=>{location.hash='#/lesson/'+id},lesson.id);
    await page.getByRole('heading',{name:lesson.title,level:1,exact:true}).waitFor();
    await scene.waitFor();await idle();
    try {
      if(process.env.PAIT_DEMO_SHOTS) {
        await scene.scrollIntoViewIfNeeded();
        await card.screenshot({path:process.env.PAIT_DEMO_SHOTS+'/'+width+'-'+n+'.png'});
      }
      const overflow=await card.evaluate(el=>[...el.querySelectorAll('.demo-scene,.mini-screen-body,.stage-card,.stage-readout,.param-head,.demo-controls button')].filter(e=>e.clientWidth>0&&e.scrollWidth-e.clientWidth>2&&!e.closest('[inert]')).map(e=>[e.className,e.scrollWidth,e.clientWidth]));
      assert.deepEqual(overflow,[]);
      if(reduce)assert.equal(await control.getByRole('button',{name:'Пауза'}).count(),0);
      if (n===1 || n===5) {
        const more=control.locator('.demo-extra-settings > summary');
        if(n===5 && await more.isVisible()) await more.click();
        const prop=control.locator('button.stage-chip').first();
        assert.equal(await prop.getAttribute('aria-pressed'),'true');
        await prop.click();
        assert.equal(await prop.getAttribute('aria-pressed'),'false');
        await prop.click();
      } else if(n===2) {
        await mark(600);
        const box=scene.locator('.stage-box');
        assert.equal(await box.evaluate(e=>e.style.left),'50%');
        await control.getByRole('slider',{name:'Позиция точки B'}).press('End');
        assert.equal(await box.evaluate(e=>e.style.left),'80%');
      } else if(n===3) {
        const delay=control.getByRole('slider',{name:/Задержка/});
        await delay.evaluate(e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'400');e.dispatchEvent(new Event('input',{bubbles:true}))});
        await mark(800);
        const p=await scene.locator('.stage-box').evaluateAll(nodes=>nodes.map(e=>parseFloat(e.style.left)));
        assert.ok(p[0]===100&&p[1]===100&&p[2]>0&&p[2]<100,p.join());
      } else if(n===4) {
        await jump(0,'End');
        assert.match(await text(scene),/240 px/);
        await seek(Number(await card.locator('.scrub').getAttribute('max')));
        assert.deepEqual(await scene.locator('.stage-box').evaluateAll(nodes=>nodes.map(el=>el.style.opacity)),['1','1']);
        await page.waitForFunction(() => [...document.querySelectorAll('.demo-scene .stage-box')].every(el => {
          const outline=el.previousElementSibling;
          return outline && Math.abs(el.getBoundingClientRect().top-outline.getBoundingClientRect().top)<1;
        }));
      } else if(n>=6 && n<=10) {
        const [moment,expected]=[[250,.25],[200,.09346],[250,.68464],[400,.5],[400,1.0993]][n-6];
        await mark(moment);
        const marker=card.locator('.curve-marker');
        const example=card.locator('.curve-example');
        const progress=Number(await marker.getAttribute('data-curve-progress'));
        assert.ok(Math.abs(progress-expected)<.003,'progress: '+progress);
        assert.equal(Number(await example.getAttribute('data-example-progress')), progress);
        if(n===10){
          const path=scene.locator('.curve-path');
          const start=await path.getAttribute('d');
          await jump(1,'End');
          assert.notEqual(await path.getAttribute('d'),start);
        }
      } else if(n===11) {
        const input = scene.getByRole('textbox',{name:'Поле ввода',exact:true});
        await button.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
        await settleDemo();
        const b=await rect(button);
        const stageBefore=await rect(scene);
        await page.mouse.move(b.x+b.width/2,b.y+b.height-1);
        await page.waitForTimeout(200);
        const after=await rect(button);
        const stageAfter=await rect(scene);
        assert.ok(Math.abs((b.y-stageBefore.y)-(after.y-stageAfter.y))<.5,'hover moved hit area within stage');
        const states=scene.locator('.t3-state-example .t3-state-list [data-active=true]');
        assert.match(await states.first().innerText(),/Наведение/);
        await page.mouse.down();
        assert.match(await states.first().innerText(),/Нажатие/);
        await page.mouse.up();
        await page.mouse.move(0,0);
        await button.focus();
        await page.keyboard.press('Tab');
        assert.equal(await input.evaluate(el=>document.activeElement===el),true);
        assert.match(await states.last().innerText(),/Фокус/);
        await input.fill('Текст');
        assert.equal(await input.inputValue(),'Текст');
        await mode('Перебор');
        const preview = scene.locator('.t3-state-demo');
        await preview.waitFor();
        assert.equal(await preview.getAttribute('data-preview'),reduce?'none':'bad');
        assert.equal(await input.evaluate(el=>document.activeElement===el),false,'preview must not focus the field');
        await mode('Без анимации');
        assert.equal(await preview.getAttribute('data-preview'),'none');
      } else if(n===12) {
        await button.click();
        if (!reduce) await mode('Пульс');
        else assert.equal(await card.getByRole('radio',{name:'Пульс',exact:true}).count(),0,'system setting suppresses motion-only choices');
        await button.press('Enter');
        await mode('Без анимации');
        await button.click();
        assert.match(await text(scene),/Нажатий: 3/);
      } else if(n===13) {
        await button.click();
        assert.equal(await button.isDisabled(),true);
        await mode('Блокировка: выкл');
        await button.click();
        assert.match(await text(scene),/дубликатов: 1/);
      } else if(n===14) {
        for(const name of ['Готово','Ошибка']){
          await button.click();
          await scene.getByRole('button',{name,exact:true}).waitFor();
        }
      } else if(n===15||n===18||n===19) {
        const number=n===15?'129':n===18?'128':'100%';
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'true');
        assert.ok((await text(scene)).includes(number));
        if(reduce && n!==19){
          await page.waitForTimeout(150);
          assert.equal(await button.locator('svg').evaluate(e=>{
            const box=e.parentElement;
            return [e,box].every(node=>Math.abs(new DOMMatrixReadOnly(getComputedStyle(node).transform).a-1)<.001);
          }),true,'reduced-motion pulse');
        }
        await button.click();
        assert.equal(await button.getAttribute('aria-pressed'),'false');
      } else if(n===16) {
        await button.click();
        assert.equal(await button.getAttribute('aria-expanded'),'true');
        await button.click();
        assert.equal(await button.getAttribute('aria-expanded'),'false');
      } else if(n===17) {
        await mark(744);
        const parts=await scene.locator('svg [style*="stroke-dasharray"]').evaluateAll(nodes=>nodes.map(el=>Number(el.style.strokeDashoffset)));
        assert.ok(parts[0]===0&&parts[2]===0&&parts[1]>0&&parts[3]<0);
        await seek(1200);
        assert.deepEqual(await scene.locator('svg [style*="stroke-dasharray"]').evaluateAll(nodes=>nodes.map(el=>Number(el.style.strokeDashoffset))),[0,0,0,0]);
      } else if(n===20) {
        const icons=scene.locator('.system-icon-target');
        assert.equal(await icons.count(),3);
        assert.equal(await control.locator('.demo-action').count(),0);
        const first=scene.getByRole('button',{name:'Меню',exact:true});
        await settleDemo();
        await page.mouse.move(0,0);
        await first.hover();
        await page.waitForFunction(()=>document.querySelector('.system-icon-target')?.dataset.preview==='active');
        if(!reduce) {
          await page.waitForFunction(()=>Number(document.querySelector('.stage-status span')?.textContent?.split(' ')[0])>=300);
        }
        assert.deepEqual(await icons.evaluateAll(nodes=>nodes.map(el=>el.querySelector('svg').style.opacity)),['1','1','1']);
      } else if(n===21) {
        await seek(160);
        const smoothOpacity=await scene.locator('.stage-box').evaluate(e=>Number(e.style.opacity));
        assert.ok(smoothOpacity>0.6);
        await mode('Перебор');
        await seek(0);
        assert.match(await text(status),/16 px/);
        const shift=()=>scene.locator('.stage-box').evaluate(e=>new DOMMatrixReadOnly(e.style.transform).m42);
        await seek(138);
        assert.ok(await shift() < -6,'excess crosses the stop');
        await seek(205);
        assert.ok(await shift() > 20,'excess overshoots the reverse direction');
        await seek(320);
        assert.match(await text(status),/0 px.*100%/);
      } else if(n===22) {
        await mark(240);
        let rows=await scene.locator('.stage-card').evaluateAll(nodes=>nodes.map(e=>Number(e.style.opacity)));
        assert.equal(rows.length,5);
        assert.ok(rows.every((p,i)=>!i||p<rows[i-1])&&rows[4]===0);
        const more=control.locator('.demo-extra-settings > summary');
        if(await more.isVisible()) await more.click();
        await control.getByRole('slider',{name:'Интервал между строками'}).press('Home');
        rows=await scene.locator('.stage-card').evaluateAll(nodes=>nodes.map(e=>Number(e.style.opacity)));
        assert.equal(new Set(rows).size,1);
      } else if(n===23) {
        assert.match(await text(scene),/Кнопка \+240/);
        await mode('Перебор');
        assert.match(await text(scene),/Кнопка \+0/);
      } else if(n===24) {
        const labels=scene.locator('button[aria-expanded]');
        await labels.nth(1).click();
        assert.deepEqual(await labels.evaluateAll(nodes=>nodes.map(e=>e.ariaExpanded)),['false','true']);
      } else if(n===25) {
        const grid=scene.locator('.flip-grid');
        const read=()=>grid.locator('.stage-card').evaluateAll(nodes=>nodes.map(e=>e.firstChild.textContent).join(''));
        const original=await read();
        const shuffle=control.locator('.demo-action');
        await shuffle.click();
        assert.notEqual(await read(),original);
        await mode('Без анимации');
        for (let i=0; i<10 && await read()!==original; i++) await shuffle.click();
        assert.equal(await read(),original,'permutation cycle returns to original');
        assert.equal(await grid.evaluate(e=>e.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0);
      } else if(n===28) {
        await button.click();
        await scene.getByRole('dialog').waitFor();
        await page.keyboard.press('Escape');
        await scene.getByRole('dialog').waitFor({state:'hidden'});
        assert.equal(await button.evaluate(e=>document.activeElement===e),true);
      } else if(n>=26) {
        if(n===30)await choose('Открыть детали');
        else await button.click();
        const back=scene.getByRole('button',{name:'Назад',exact:true});
        await back.waitFor();
        if(n!==27){
          await idle();
          assert.equal(await back.evaluate(e=>document.activeElement===e),true,'focus moves to the back button');
        }
        if(reduce){
          await idle();
          const b=await rect(back), frame=await rect(scene.locator('.mini-screen'));
          assert.ok(b.x>=frame.x-.1 && b.x+b.width<=frame.x+frame.width+.1 && b.y+b.height<=frame.y+frame.height+.1,'details still moving or cropped');
        }
        await back.click();
        if(n===27)await scene.locator('[data-phase=list]').waitFor();
        else {
          const origin=n===30?scene.getByRole('button',{name:'Открыть детали'}):button;
          await origin.waitFor();await idle();
          assert.equal(await origin.evaluate(e=>document.activeElement===e),true,'focus returned to the origin');
        }
      }
    } catch (e) {errors.push([width,n,e.message.slice(0,240)]);}
  }
  await page.close();
  console.log({width,reduce,errors});
}
try {
  await verify(320,true);
  await verify(1440,false);
}finally{
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
assert.deepEqual(errors,[]);
