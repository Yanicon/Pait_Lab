// Run against a Vite build: PAIT_COURSE_URL=http://127.0.0.1:4173 node tests/shared-article-browser.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url = process.env.PAIT_COURSE_URL;
assert.ok(url, 'PAIT_COURSE_URL must point to the app');
const app = await chromium.launch({executablePath: process.env.PAIT_CHROMIUM || undefined});
const ids = ['grid', 'color', 'type'];
const rect = locator => locator.evaluate(el => {
  const box = el.getBoundingClientRect();
  const view = el.closest('.shared-article-viewport').getBoundingClientRect();
  return [box.x-view.x, box.y-view.y, box.width, box.height];
});
const distance = (a,b) => Math.max(...a.map((v,i) => Math.abs(v-b[i])));
const focus = locator => locator.evaluate(el => document.activeElement === el);
async function openLesson(page) {
  await page.goto(url);
  await page.locator('.gate-form input').fill('Article geometry');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.program').waitFor();
  await page.getByText('Общий элемент между экранами', {exact:true}).click();
  await page.getByRole('heading', {name:'Общий элемент между экранами',exact:true}).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.shared-article-viewport').waitFor();
  await page.locator('.shared-article-viewport').scrollIntoViewIfNeeded();
}
async function record(page) {
  await page.evaluate(() => {
    window.__articleRecording?.stop();
    const viewport = document.querySelector('.shared-article-viewport');
    const panel = viewport.querySelector('.shared-article-panel');
    const traveller = viewport.querySelector('.shared-article-traveller');
    let frame;
    const samples = [];
    function pos(node) {
      const v = viewport.getBoundingClientRect(), r = node.getBoundingClientRect();
      return [r.x-v.x,r.y-v.y,r.width,r.height];
    }
    function sample() {
      const phase = viewport.dataset.phase;
      if (phase === 'opening' || phase === 'closing') {
        samples.push({
          phase, rect: pos(panel), cover: pos(traveller), id: traveller.dataset.articleId,
          viewport: pos(viewport), opacity: +viewport.style.getPropertyValue('--article-content-opacity'),
        });
      }
    }
    function tick() { sample(); frame = requestAnimationFrame(tick); }
    const observer = new MutationObserver(sample);
    observer.observe(viewport, {attributes:true,attributeFilter:['data-phase']});
    frame = requestAnimationFrame(tick);
    window.__articleRecording = { samples, stop() { observer.disconnect(); cancelAnimationFrame(frame); } };
  });
}
async function stop(page) {
  return page.evaluate(() => {
    window.__articleRecording.stop();
    return window.__articleRecording.samples;
  });
}
function verify(samples, phase, id, first, last, firstCover, lastCover) {
  const path = samples.filter(sample => sample.phase === phase);
  assert.ok(path.length > 6, phase + ' should have real intermediate frames');
  assert.ok(path.every(sample => sample.id === id), 'travelling cover keeps original identity');
  assert.ok(distance(path[0].rect, first) < 3, `${phase} starts at ${path[0].rect}, expected ${first}`);
  assert.ok(distance(path.at(-1).rect, last) < 4, `${phase} ends at ${path.at(-1).rect}, expected ${last}`);
  assert.ok(distance(path[0].cover, firstCover) < 3, 'cover departure');
  assert.ok(distance(path.at(-1).cover, lastCover) < 4, 'cover arrival');
  assert.ok(path.some(sample => distance(sample.rect, first)>15 && distance(sample.rect, last)>15), 'outer panel changes size, not only its cover');
  assert.ok(path.every(sample => sample.rect.every(Number.isFinite)), 'valid measured geometry');
  const direction = phase === 'opening' ? 1 : -1;
  for(let i=1;i<path.length;i++) {
    assert.ok(direction * (path[i].rect[3]-path[i-1].rect[3]) > -1, phase + ' panel expands/contracts monotonically');
  }
  assert.ok(path.every(sample => distance(sample.viewport, path[0].viewport)<1), 'mini screen never jumps');
  return path.length;
}
try {
  for (const [width,height] of [[1440,900],[390,844],[320,750]]) {
    const page = await app.newPage({viewport:{width,height},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await openLesson(page);
    const viewport = page.locator('.shared-article-viewport');
    const panel = viewport.locator('.shared-article-panel');
    const heading = panel.getByRole('heading');
    const slider = page.getByRole('slider',{name:'Длительность',exact:true});
    await slider.evaluate(el => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el, '900');
      el.dispatchEvent(new Event('input',{bubbles:true}));
    });
    let count=0;
    for (const id of ids) {
      const row = viewport.locator(`button[data-article-id="${id}"]`);
      const source = await rect(row);
      const sourceCover = await rect(row.locator('.shared-article-cover'));
      await record(page);
      if (id === 'color') { await row.focus(); await page.keyboard.press('Enter'); }
      else await row.click();
      await page.waitForFunction(() => document.querySelector('.shared-article-viewport').dataset.phase === 'detail');
      const fullscreen = await rect(viewport);
      const coverAtEnd = await rect(panel.locator('.shared-article-cover'));
      assert.ok(await focus(heading));
      assert.equal(await panel.getAttribute('data-article-id'), id);
      assert.equal(await viewport.locator('.shared-article-list').getAttribute('inert'),'');
      if (id === 'color') await page.keyboard.press('Escape');
      else await panel.getByRole('button',{name:'Назад',exact:true}).click();
      await page.waitForFunction(() => document.querySelector('.shared-article-viewport').dataset.phase === 'list');
      assert.ok(await focus(row));
      assert.ok(distance(await rect(row),source) < 1);
      const data = await stop(page);
      count+=verify(data,'opening',id,source,fullscreen,sourceCover,coverAtEnd);
      count+=verify(data,'closing',id,fullscreen,source,coverAtEnd,sourceCover);
      assert.ok(data.find(sample => sample.phase==='opening' && sample.rect[3]>source[3]+3).opacity < .3);
    }
    // Reverse during the opening and confirm the same row receives focus.
    const bottom = viewport.locator('button[data-article-id="type"]');
    await bottom.click();
    await page.waitForFunction(() => {
      const v=document.querySelector('.shared-article-viewport');
      return v.dataset.phase==='opening' && Number.parseFloat(v.style.getPropertyValue('--article-h'))>150;
    });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('.shared-article-viewport').dataset.phase === 'list');
    assert.ok(await focus(bottom));
    // Resize during a transition; return to the same recalculated row.
    await bottom.click();
    await page.setViewportSize({width:width===320 ? 390 : 320,height});
    await page.waitForFunction(() => document.querySelector('.shared-article-viewport').dataset.phase === 'detail');
    assert.ok(distance(await rect(panel), await rect(viewport)) < 1);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.querySelector('.shared-article-viewport').dataset.phase === 'list');
    assert.ok(await focus(bottom));
    assert.deepEqual(errors,[]);
    console.log(`${width} px: three origins, geometry both ways, ${count} moving frames, fast reversal and resize passed`);
    await page.close();
  }
  const page = await app.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await openLesson(page);
  const viewport = page.locator('.shared-article-viewport');
  const row = viewport.locator('button[data-article-id="type"]');
  await record(page);
  await row.focus(); await page.keyboard.press('Enter');
  assert.equal(await viewport.getAttribute('data-phase'),'detail');
  await page.waitForFunction(() => document.activeElement?.matches('.shared-article-heading') && document.activeElement.textContent === 'Типографика');
  await page.keyboard.press('Escape');
  assert.equal(await viewport.getAttribute('data-phase'),'list');
  await page.waitForFunction(() => document.activeElement?.matches('button[data-article-id="type"]'));
  assert.deepEqual(await stop(page),[]);
  console.log('Reduced motion: no animated frames; keyboard focus returns to the selected article');
} finally { await app.close(); }
