import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';
const code=(await build({stdin:{contents:"export {ALL_LESSONS} from './src/data/course';export {LESSON_STORIES} from './src/data/lessons/stories';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { ALL_LESSONS,LESSON_STORIES }=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
assert.equal(ALL_LESSONS.length,30);
assert.equal(Object.keys(LESSON_STORIES).length,ALL_LESSONS.length);
for(const field of ['what','purpose','why','where']){
  const paragraphs=ALL_LESSONS.map(({id})=>LESSON_STORIES[id]?.[field]);
  assert.ok(paragraphs.every(p=>p?.length>=35),field);
  assert.equal(new Set(paragraphs).size,ALL_LESSONS.length,'distinct '+field);
}
for(const {id,comparison} of ALL_LESSONS) if(comparison) assert.ok(LESSON_STORIES[id].comparison?.length>=45,id);

const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const shots=process.env.PAIT_STORY_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
try {
  for(const [width,height] of [[320,568],[768,980],[1440,900]]){
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    const faults=[];
    page.on('pageerror',err=>faults.push(err.message));
    await page.goto(base);
    await page.locator('.gate-form input').fill('Проверка уроков');
    await page.locator('.gate-form button[type=submit]').click();
    await page.locator('.lesson-row').first().waitFor();
    for(const lesson of ALL_LESSONS){
      await page.evaluate(id=>location.hash='#/lesson/'+id,lesson.id);
      await page.getByRole('heading',{name:lesson.title,level:1,exact:true}).waitFor();
      const article=page.locator('.lesson-flow');
      const demo=article.getByRole('region',{name:'Демонстрация',exact:true});
      const panel=demo.locator('.lesson-demo-panel');
      await panel.locator('.demo-stage').first().waitFor();
      assert.equal(await panel.locator('header').getByRole('heading',{name:'Демонстрация',level:2}).count(),1);
      assert.equal(await panel.locator('.demo-instructions').textContent(),lesson.demoGuide);
      assert.equal(await demo.getByText('Как проверить',{exact:true}).count(),0);
      assert.deepEqual(await panel.evaluate(card=>{
        const story=document.querySelector('.lesson-story');
        const baseStyle=getComputedStyle(story),style=getComputedStyle(card);
        const heading=card.querySelector('h2').getBoundingClientRect();
        const guide=card.querySelector('.demo-instructions').getBoundingClientRect();
        const stage=card.querySelector('.demo-stage').getBoundingClientRect();
        return [
          style.backgroundColor===baseStyle.backgroundColor && style.backgroundColor==='rgb(255, 255, 255)',
          style.paddingLeft===baseStyle.paddingLeft && parseFloat(style.paddingLeft)>0,
          style.borderRadius===baseStyle.borderRadius && parseFloat(style.borderRadius)>0,
          guide.top>heading.bottom && stage.top>guide.bottom,
          Math.abs(heading.left-guide.left)<1 && Math.abs(heading.left-stage.left)<1,
        ];
      }),[true,true,true,true,true],width+' card '+lesson.id);
      if(shots&&[1,8,20,27].includes(lesson.globalNumber)){
        await panel.scrollIntoViewIfNeeded();
        await panel.locator('header').scrollIntoViewIfNeeded();
        await page.screenshot({path:shots+'/demo-'+width+'-'+lesson.id+'.png'});
      }
      const story=article.locator('.lesson-story');
      const expected=LESSON_STORIES[lesson.id];
      assert.deepEqual(await story.getByRole('heading').allTextContents(),['Что происходит','Зачем это нужно','Почему это работает','Где применить']);
      assert.deepEqual((await story.locator('p').allTextContents()).slice(0,4),[expected.what,expected.purpose,expected.why,expected.where]);
      const comparison = panel.locator('.demo-comparison');
      if (lesson.topicId === 'curves') {
        assert.equal(await comparison.count(), 0);
        for (const name of ['Кривая', 'Пример'])
          assert.equal(await panel.getByRole('heading', { name, exact: true }).count(), 1, lesson.id);
      } else {
        const labels = ['Хороший', 'Перебор', 'Без анимации'];
        assert.deepEqual(await comparison.locator('dt').allTextContents(), labels, lesson.id);
        const reasons = await comparison.locator('dd').allTextContents();
        assert.equal(reasons.length, labels.length);
        assert.ok(reasons.every(reason => reason.trim().length > 16), lesson.id);
        assert.equal(new Set(reasons).size, labels.length);
      }
      const disclosure=article.getByText('Технические детали',{exact:true});
      await disclosure.click();
      assert.equal(await article.locator('.lesson-technical').evaluate(e=>e.open),true);
      assert.equal(await article.getByRole('heading',{name:'Домашнее задание',exact:true}).count(),1);
      const geometry=await article.evaluate(async e=>{
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const els=[...e.querySelectorAll('.lesson-story, .lesson-story p, .comparison-reason, .demo-comparison, .lesson-demo-panel, .demo-instructions, .lesson-technical, .lesson-technical p')];
        return els.filter(x=>x.scrollWidth-x.clientWidth>1||x.getBoundingClientRect().right>innerWidth+1).map(x=>[x.className,x.innerText.slice(0,35)]);
      });
      assert.deepEqual(geometry,[],width+' '+lesson.id);
      if(shots&&[5,20,27].includes(lesson.globalNumber)){
        await story.scrollIntoViewIfNeeded();
        await page.screenshot({path:shots+'/'+width+'-'+lesson.id+'.png'});
      }
    }
    assert.deepEqual(faults,[]);
    console.log(width+': 30 demo cards, explanations and responsive geometry');
    await page.close();
  }
  for(const input of ['mouse','touch','keyboard','reduced']){
    const touch=input==='touch', reduced=input==='reduced';
    const page=await browser.newPage({viewport:{width:touch?390:1440,height:900},hasTouch:touch,reducedMotion:reduced?'reduce':'no-preference'});
    await page.goto(base+'#/lesson/icons-5');
    await page.locator('.gate-form input').fill('Проверка иконок');
    await page.locator('.gate-form button[type=submit]').click();
    const scene=page.locator('.demo-scene');
    const icons=scene.locator('.system-icon-target');
    const first=scene.getByRole('button',{name:'Меню',exact:true});
    await first.waitFor();
    assert.equal(await page.getByRole('button',{name:/Анимировать все/}).count(),0);
    const second=scene.getByRole('button',{name:'Нравится',exact:true});
    const third=scene.getByRole('button',{name:'Далее',exact:true});
    await first.scrollIntoViewIfNeeded();
    const rects=()=>icons.evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}));
    const before=await rects();
    if(touch)await first.tap();
    else if(input==='keyboard'){await page.keyboard.press('Tab');await first.focus();}
    else await first.hover();
    await page.waitForFunction(()=>document.querySelector('.system-icon-target')?.dataset.preview==='active');
    assert.deepEqual(await icons.evaluateAll(nodes=>nodes.map(el=>el.dataset.preview)),['active','idle','idle']);
    if(reduced) assert.equal(await first.locator('svg').evaluate(e=>e.style.transform),'none');
    else await page.waitForFunction(()=>document.querySelector('.system-icon-target svg')?.style.transform.includes('scale'));
    for(const icon of [second,third])assert.equal(await icon.locator('svg').evaluate(e=>e.style.transform),'none');
    const after=await rects();
    assert.ok(after.every((rect,i)=>rect.every((n,j)=>Math.abs(n-before[i][j])<1.1)),input);
    await page.getByRole('radio',{name:'Перебор',exact:true}).click();
    if(touch)await first.tap();
    else if(input==='keyboard'){await page.keyboard.press('Tab');await first.focus();}
    else await first.hover();
    if(!reduced)await page.waitForFunction(()=>document.querySelector('.system-icon-target svg')?.style.transform.includes('rotate'));
    await page.evaluate(()=>location.hash='#/lesson/basics-5');
    for(const name of ['Хороший','Перебор','Без анимации']){
      const option=page.getByRole('radio',{name,exact:true});
      await option.click();
      assert.equal(await option.getAttribute('aria-checked'),'true');
    }
    console.log(input+': icon-only activation and both named modes');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(r=>host.httpServer.close(r));
}
