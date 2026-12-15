import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';
const code = (await build({entryPoints:['src/data/course.ts'],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { ALL_LESSONS } = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

async function selectMode(demo, label) {
  const mode = demo.getByRole('radio',{name:label,exact:true});
  if (await mode.count()) {
    assert.equal(await mode.getAttribute('aria-checked'),'false',label+' is not the default');
    await mode.click();
    assert.equal(await mode.getAttribute('aria-checked'),'true',label);
    return;
  }
  const toggle = demo.getByRole('button',{name:label,exact:true});
  assert.equal(await toggle.getAttribute('aria-pressed'),'false',label+' is not the default');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'),'true',label);
}

const host = await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base = 'http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const badMode = {
  'basics-1':'Плохой пример','basics-2':'Плохой пример','basics-3':'Плохой пример','basics-4':'Плохой пример','basics-5':'Перегруженная',
  'curves-1':'Плохой пример','curves-2':'Плохой пример','curves-3':'Плохой пример','curves-4':'Плохой пример','curves-5':'Плохой пример',
  'buttons-1':'Плохой пример','buttons-2':'Без отклика','buttons-3':'Блокировка: выкл','buttons-4':'Только цвет','buttons-5':'Плохой пример',
  'icons-1':'Плохой пример','icons-2':'Плохой пример','icons-3':'Плохой пример','icons-4':'Рассинхрон','icons-5':'Хаос',
  'blocks-1':'Вылет','blocks-2':'Плохой пример','blocks-3':'Главное первым','blocks-4':'Плохой пример','blocks-5':'Плохой пример',
  'transitions-1':'Резкая смена','transitions-2':'Плохой пример','transitions-3':'Плохой пример','transitions-4':'Назад влево','transitions-5':'Плохой пример',
};
assert.equal(Object.keys(badMode).length,ALL_LESSONS.length);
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
      const mode=badMode[lesson.id];
      const guide=await demo.locator('.demo-instructions').innerText();
      assert.ok(guide.includes(mode),lesson.id+' missing visible guidance to '+mode);
      assert.match(await page.locator('.comparison-reason').innerText(),/Почему не стоит так делать\./,lesson.id);
      if (lesson.id==='basics-4') {
        await panel.getByText('Плохой пример',{exact:true}).waitFor();
        const distance=panel.getByRole('slider',{name:/дистанц/i});
        const before=await distance.inputValue();
        await distance.press('Home');
        assert.notEqual(await distance.inputValue(),before);
      } else {
        await selectMode(demo,mode);
      }
      const overflow=await panel.evaluate(e=>e.scrollWidth-e.clientWidth);
      assert.ok(overflow<=1,width+' '+lesson.id+' overflow '+overflow);
      console.log(width+': '+lesson.id+' → '+mode);
    }
    assert.deepEqual(faults,[]);
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
