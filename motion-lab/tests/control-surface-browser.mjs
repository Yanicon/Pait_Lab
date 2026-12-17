// Run after a production build. Exercise the exact lesson/navigation controls
// and distinguish visible hover borders from keyboard focus outlines.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const host = await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base = process.env.PAIT_LIVE_BASE || 'http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser = await chromium.launch({executablePath:process.env.PAIT_CHROMIUM || undefined});
const styles = loc => loc.evaluate(el=>{
  const c=getComputedStyle(el),b=el.getBoundingClientRect();
  return {weight:c.fontWeight,size:c.fontSize,radius:parseFloat(c.borderTopLeftRadius),
    pad:parseFloat(c.paddingLeft),stroke:c.borderTopColor,border:c.borderTopWidth,
    shadow:c.boxShadow,underline:c.textDecorationLine,outline:c.outlineStyle,
    width:b.width,height:b.height};
});
try {
  for (const width of [320,390,768,1180,1440]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const faults=[];
    page.on('pageerror',err=>faults.push(err.message));
    await page.goto(base+'#/lesson/basics-1');
    await page.locator('.gate-form input').fill('Проверка оформления');
    await page.locator('.gate-form button[type=submit]').click();
    await page.locator('.demo-stage').first().waitFor();
    await page.evaluate(()=>document.fonts.ready);
    for(const nav of await page.locator('.studio-nav a').all()) {
      await nav.hover();
      assert.equal((await styles(nav)).underline,'none');
    }
    const segment=page.locator('.seg-compact-comparison').first();
    const chosen=segment.locator('button[aria-checked=true]');
    const outer=await styles(segment),inner=await styles(chosen);
    assert.deepEqual([inner.size,inner.weight,inner.border,inner.shadow],['15px','400','0px','none']);
    assert.equal(inner.radius,Math.max(16,outer.radius-outer.pad));
    const unchosen=segment.getByRole('radio',{name:'Перебор'});
    await unchosen.click();
    assert.equal(await unchosen.getAttribute('aria-checked'),'true');
    await page.keyboard.press('ArrowRight');
    const without=segment.getByRole('radio',{name:'Без анимации'});
    await without.waitFor();
    assert.equal(await without.getAttribute('aria-checked'),'true');
    assert.equal(await without.evaluate(el=>el.matches(':focus-visible')),true);
    assert.equal((await styles(without)).outline,'solid');
    const timeline=await styles(page.locator('.playback-time').first());
    assert.deepEqual([timeline.size,timeline.weight],['13px','400']);
    const value=await styles(page.locator('.param-head b').first());
    assert.deepEqual([value.size,value.weight],['13px','400']);

    await page.goto(base+'#/lesson/buttons-1');
    const field=page.locator('.t3-state-input');
    await field.waitFor();
    await page.mouse.move(0,0);
    const idle=await styles(field);
    await field.hover();
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.t3-state-input:hover')).borderTopColor==='rgba(0, 0, 0, 0)');
    const hover=await styles(field);
    assert.notEqual(idle.stroke,hover.stroke);
    assert.deepEqual([hover.width,hover.height,hover.border],[idle.width,idle.height,idle.border]);
    assert.deepEqual(faults,[]);
    console.log(width+': unadorned navigation; borderless concentric segments; regular numbers; stable hover and focus');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
