import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';
const code = (await build({entryPoints:['src/data/course.ts'],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { ALL_LESSONS } = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

async function selectMode(demo, label) {
  const mode = demo.locator('.seg').getByRole('radio',{name:label,exact:true});
  await mode.waitFor();
  assert.equal(await demo.getByRole('button',{name:'Плохой пример',exact:true}).count(),0,'no standalone toggle');
  assert.equal(await mode.getAttribute('aria-checked'),'false',label+' is not the default');
  const group = mode.locator('xpath=ancestor::*[@role="radiogroup"][1]');
  const original = group.locator('[role="radio"][aria-checked="true"]');
  assert.equal(await original.count(),1,label+' has a selected alternative');
  const name = (await original.innerText()).trim();
  assert.ok(name && name!==label);
  await mode.focus();
  await mode.press('Space');
  assert.equal(await mode.getAttribute('aria-checked'),'true',label);
  return group.getByRole('radio',{name,exact:true});
}

async function sceneGeometry(demo) {
  return demo.locator('.demo-card').evaluate(async panel=>{
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const origin=panel.getBoundingClientRect();
    const out={};
    for (const selector of ['.demo-stage','.demo-scene','.demo-controls']) {
      const node=panel.querySelector(selector);
      const rect=node.getBoundingClientRect();
      out[selector]=[rect.x-origin.x,rect.y-origin.y,rect.width,...(selector === '.demo-controls' ? [] : [rect.height])];
    }
    return out;
  });
}

function sameGeometry(before,after,context) {
  for (const selector of Object.keys(before)) {
    assert.ok(before[selector].every((num,i)=>Math.abs(num-after[selector][i])<1.1),
      context+' '+selector+' '+JSON.stringify([before[selector],after[selector]]));
  }
}

const host = await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base = 'http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const variants = ['Хороший', 'Перебор', 'Без анимации'];
try {
  for (const [width,height] of [[320,568],[768,980],[1440,900]]) {
    const page=await browser.newPage({viewport:{width,height},reducedMotion:width===1440?'no-preference':'reduce'});
    const faults=[];
    page.on('pageerror',err=>faults.push(err.message));
    await page.goto(base);
    await page.locator('.gate-form input').fill('Проверка сравнений');
    await page.locator('.gate-form button[type=submit]').click();
    await page.locator('.lesson-row').first().waitFor();
    for (const lesson of ALL_LESSONS) {
      if(process.env.PAIT_NEGATIVE_LESSONS && !process.env.PAIT_NEGATIVE_LESSONS.split(',').includes(String(lesson.globalNumber)))continue;
      await page.evaluate(id=>location.hash='#/lesson/'+id,lesson.id);
      await page.getByRole('heading',{name:lesson.title,level:1,exact:true}).waitFor();
      const demo=page.getByRole('region',{name:'Демонстрация'});
      const panel=demo.locator('.demo-card');
      await panel.waitFor();
      if (lesson.topicId === 'curves') {
        assert.equal(await panel.getByRole('radio', { name: /Плохой|Перебор|Перегруженная/ }).count(), 0, lesson.id);
        assert.equal(await panel.getByRole('heading', { name: 'Кривая', exact: true }).count(), 1, lesson.id);
        assert.equal(await panel.getByRole('heading', { name: 'Пример', exact: true }).count(), 1, lesson.id);
        continue;
      }
      const [good, excess, instant] = variants;
      const goodControl = panel.getByRole('radio', { name: good, exact: true });
      // The accessibility lesson starts at the user's actual system preference.
      if (lesson.demoId === 't6-reduced' && width !== 1440) {
        assert.equal(await panel.getByRole('radio', { name: instant, exact: true }).getAttribute('aria-checked'), 'true');
        await goodControl.click();
      }
      const basis = await sceneGeometry(demo);
      assert.equal(await goodControl.getAttribute('aria-checked'), 'true', 'the recommended version is selected');
      for (const mode of [excess, instant]) {
        const original = await selectMode(demo, mode);
        sameGeometry(basis, await sceneGeometry(demo), width + ' ' + lesson.id + ' ' + mode);
        await original.click();
        assert.equal(await original.getAttribute('aria-checked'), 'true');
        sameGeometry(basis, await sceneGeometry(demo), width + ' ' + lesson.id + ' after returning');
      }
      const overflow=await panel.evaluate(e=>e.scrollWidth-e.clientWidth);
      assert.ok(overflow<=1,width+' '+lesson.id+' overflow '+overflow);
      console.log(width + ': ' + lesson.id + ' → ' + excess + ', ' + instant);
    }
    assert.deepEqual(faults,[]);
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
