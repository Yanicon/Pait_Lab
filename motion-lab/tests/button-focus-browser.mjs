import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const host = await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base = process.env.PAIT_LIVE_BASE || 'http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
try {
  for (const [width, height, touch] of [[320,568,true],[390,844,true],[768,980,false],[1440,900,false]]) {
    const page = await browser.newPage({viewport:{width,height},hasTouch:touch,reducedMotion:touch?'reduce':'no-preference'});
    const faults = [];
    page.on('pageerror', error => faults.push(error.message));
    await page.goto(base+'#/lesson/buttons-1');
    await page.locator('.gate-form input').fill('Проверка фокуса');
    await page.locator('.gate-form button[type=submit]').click();
    const card = page.getByRole('region',{name:'Демонстрация',exact:true});
    const hint = card.locator('.demo-instructions');
    const target = card.getByRole('button',{name:'Живая кнопка',exact:true});
    const trigger = card.getByRole('button',{name:'Показать фокус',exact:true});
    const face = target.locator('.demo-btn');
    const led = state => card.locator('.state-row').filter({hasText:state}).locator('.led.on');
    const outline = () => face.evaluate(node=>getComputedStyle(node).outlineStyle);
    const isFocused = () => target.evaluate(node=>node===document.activeElement);
    const active = async state => await led(state).count()===1;
    await target.waitFor();
    assert.match(await hint.innerText(),/Показать фокус.*Tab/);
    assert.equal(await outline(),'none');
    assert.equal(await isFocused(),false);

    // From the lesson heading, reach the demo in normal keyboard navigation.
    await page.locator('.lesson-title').focus();
    for(let i=0; i<10 && !await isFocused(); i++) await page.keyboard.press('Tab');
    assert.equal(await isFocused(),true,'Tab moves to the example');
    assert.equal(await outline(),'solid');
    assert.equal(await active('focus'),true);
    await page.keyboard.down('Space');
    assert.equal(await active('active'),true);
    assert.equal(await active('focus'),true);
    assert.equal(await outline(),'solid','press keeps the focus indicator');
    await page.keyboard.up('Space');
    assert.equal(await active('active'),false);
    await page.keyboard.press('Tab');
    assert.equal(await isFocused(),false);
    assert.equal(await active('focus'),false);
    assert.equal(await outline(),'none');

    const before = await target.evaluate(node=>{
      const box = node.getBoundingClientRect(), scene = node.closest('.demo-scene').getBoundingClientRect();
      return [box.x-scene.x,box.y-scene.y,box.width,box.height];
    });
    if (touch) await trigger.tap();
    else await trigger.click();
    assert.equal(await isFocused(),true,'preview transfers real focus');
    assert.equal(await outline(),'solid');
    assert.equal(await active('focus'),true);
    assert.deepEqual(await target.evaluate(node=>{
      const box = node.getBoundingClientRect(), scene = node.closest('.demo-scene').getBoundingClientRect();
      return [box.x-scene.x,box.y-scene.y,box.width,box.height];
    }),before,'focusing does not move the hit area');
    if (process.env.PAIT_FOCUS_SHOTS) {
      await page.screenshot({path:process.env.PAIT_FOCUS_SHOTS+'/'+width+'.png'});
    }
    assert.deepEqual(faults,[]);
    console.log(width+': Tab, visible ring, Space, blur and '+(touch?'tap':'click')+' on the focus preview');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(done=>host.httpServer.close(done));
}
