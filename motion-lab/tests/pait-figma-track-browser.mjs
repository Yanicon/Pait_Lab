import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const host = process.env.PAIT_QA_BASE ? null : await preview({
  configFile: false, base: '/Pait_Lab/', preview: { host: '127.0.0.1', port: 0 },
});
const base = process.env.PAIT_QA_BASE || `http://127.0.0.1:${host.httpServer.address().port}/Pait_Lab/`;
const browser = await chromium.launch({ executablePath: process.env.PAIT_CHROMIUM || undefined, args: ['--disable-dev-shm-usage'] });
const shots = process.env.PAIT_QA_PROOF;
const contentOnly = process.env.PAIT_TRACK_CONTENT_ONLY === '1';
if (shots) await mkdir(shots, { recursive: true });

function collect(page, failures) {
  page.on('pageerror', e => failures.push(e.message));
  page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) failures.push(r.url()); });
}
async function auth(page, nick) {
  await page.goto(base);
  await page.locator('.gate-form input').fill(nick);
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.program').waitFor();
}
async function verifyHero(page, selector) {
  const regions = await page.locator(selector).evaluate(node => {
    const rect = (selector) => node.querySelector(selector).getBoundingClientRect();
    const copy = rect('.hero-copy,.gate-card');
    const intro = rect('.hero-intro');
    const art = rect('.motion-cover');
    const action = rect('.course-primary,.gate-btn');
    const desktop = innerWidth > 740;
    return {
      placement: desktop ? copy.right < art.left : copy.bottom <= art.top + .5,
      headerAtTop: Math.abs(intro.top - copy.top) <= 1,
      actionAtBottom: Math.abs(action.bottom - copy.bottom) <= 1,
      order: intro.bottom <= action.top && intro.right <= copy.right + 1,
      ratio: art.width / art.height,
      fit: [copy, art, action, intro].every(r => r.left >= 0 && r.right <= innerWidth + 1),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  assert.ok(regions.placement && regions.headerAtTop && regions.actionAtBottom && regions.order &&
    Math.abs(regions.ratio - 720 / 416) < .02 && regions.fit && regions.overflow <= 1, JSON.stringify(regions));
}

try {
  const normal = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  collect(normal, errors);
  await normal.goto(base);
  if (!contentOnly) await verifyHero(normal, '.gate-panel');
  const cover = normal.locator('.motion-cover');
  const video = cover.locator('video');
  await cover.and(normal.locator('[data-motion-cover=playing]')).waitFor();
  const data = await video.evaluate(v => ({ loop: v.loop, muted: v.muted, inline: v.playsInline, duration: v.duration }));
  assert.ok(data.loop && data.muted && data.inline && data.duration >= 2 && data.duration <= 10, JSON.stringify(data));
  await video.evaluate(v => { v.currentTime = v.duration - .18; });
  await normal.waitForFunction(() => {
    const v = document.querySelector('.motion-cover video');
    return v && !v.seeking && !v.paused && v.currentTime < .8;
  });
  await cover.getByRole('button', { name: 'Остановить анимацию баннера' }).click();
  await normal.waitForFunction(() => document.querySelector('.motion-cover video')?.paused);
  await cover.getByRole('button', { name: 'Включить анимацию баннера' }).press('Enter');
  await cover.and(normal.locator('[data-motion-cover=playing]')).waitFor();
  await normal.locator('.gate-form input').fill('Курс QA');
  await normal.locator('.gate-form button[type=submit]').click();
  await normal.locator('.program').waitFor();
  if (!contentOnly) await verifyHero(normal, '.hero');
  await normal.evaluate(() => document.fonts.ready);
  if (shots) await normal.screenshot({ path: join(shots, 'home-1440.jpg'), type: 'jpeg', quality: 87 });
  assert.equal(await normal.locator('.lesson-row').count(), 30);
  if (!contentOnly) {
    const pictures = await normal.locator('.topic-artwork-3d img').evaluateAll(async images => {
      return await Promise.all(images.map(async img => { img.loading = 'eager'; await img.decode(); return [img.currentSrc, img.naturalWidth]; }));
    });
    assert.equal(pictures.length, 6);
    assert.equal(new Set(pictures.map(p => p[0])).size, 6);
    assert.ok(pictures.every(p => p[1] > 80));
    assert.equal(await normal.locator('.lesson-row img').count(), 0);
  }
  assert.equal(await normal.locator('footer').getByRole('link', { name: /^Анимации в прототипе/ }).count(), 0);
  await normal.getByRole('link', { name: 'Полезные ссылки', exact: true }).click();
  await normal.waitForURL(/#\/resources$/);
  await normal.getByRole('heading', { name: 'Полезные ссылки', exact: true }).waitFor();
  const refs = await normal.getByRole('link', { name: /^Анимации в прототипе/ }).getAttribute('href');
  assert.match(refs, /^https:\/\/help\.figma\.com/);
  await normal.getByRole('link', { name: 'Уроки', exact: true }).click();
  await normal.locator('.program').waitFor();
  assert.deepEqual(errors, []);
  await normal.close();

  const ids = ['basics', 'curves', 'buttons', 'icons', 'blocks', 'transitions'].flatMap(theme => Array.from({ length: 5 }, (_, i) => `${theme}-${i + 1}`));
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: width > 400 ? 900 : 844 }, reducedMotion: 'reduce' });
    const faults = [], media = [];
    collect(page, faults);
    page.on('request', r => { if (/\.webm(?:\?|$)|\.mp4(?:\?|$)/.test(r.url())) media.push(r.url()); });
    await auth(page, `Курс QA ${width}`);
    if (!contentOnly) await verifyHero(page, '.hero');
    assert.equal(await page.locator('.motion-cover video').count(), 0);
    if (shots && width === 390) await page.screenshot({ path: join(shots, 'home-390.jpg'), type: 'jpeg', quality: 87 });
    const cases = ids;
    for (const id of cases) {
      await page.evaluate(id => { location.hash = '#/lesson/' + id; }, id);
      const lesson = page.locator('.lesson-flow');
      const steps = lesson.locator('.project-bridge');
      const courseStep = ids.indexOf(id) + 1;
      await steps.getByText(`Шаг ${courseStep} из 30`, { exact: true }).waitFor();
      const bounds = await lesson.evaluate(el => {
        const fit = selector => [...el.querySelectorAll(selector)].every(node => {
          const r = node.getBoundingClientRect();
          return r.left >= -.5 && r.right <= innerWidth + 1 && node.scrollWidth <= node.clientWidth + 2;
        });
        return { copy: fit('.lesson-head,.task-body,.project-bridge,.project-bridge-states,.task-steps,.explain-block'),
          scroll: document.documentElement.scrollWidth - innerWidth };
      });
      assert.ok(bounds.copy && bounds.scroll <= 1, `${id} @ ${width} px: ${JSON.stringify(bounds)}`);
      const intro = await steps.locator('p').textContent();
      const prompt = await lesson.locator('.agent-prompt').textContent();
      assert.match(intro, courseStep === 1 ? /Создайте файл Figma Design/ : /Дополняйте анимацию из прошлого урока/);
      assert.ok(prompt.includes(intro.trim()), id);
      assert.doesNotMatch(await lesson.textContent(), /(?<!\p{L})Полк[аиуе](?!\p{L})/u);
      if (courseStep === 30) {
        assert.match(await lesson.locator('.task-share-note').textContent(), /поделиться получившейся анимацией с\u00a0коллегами в\u00a0чате Pait/);
      } else {
        assert.equal(await lesson.locator('.task-share-note').count(), 0, id);
      }
      const outputs = await steps.locator('dd').allTextContents();
      assert.equal(outputs.length, 2);
      assert.ok(outputs.every(text => text.trim().length > 8), id);
      assert.equal(await lesson.getByRole('heading', { name: 'План работы', exact: true }).count(), 1);
      assert.equal(await lesson.getByRole('heading', { name: 'Критерии самопроверки', exact: true }).count(), 1);
      assert.ok((await lesson.locator('.agent-prompt').textContent()).trim().length > 80, id);
      if (id === 'basics-1' || id === 'transitions-5') {
        await lesson.getByRole('button', { name: 'Показать подсказку' }).click();
        await lesson.locator('#task-hint.is-open').waitFor();
        await lesson.getByRole('button', { name: 'Отметить задание выполненным' }).click();
        await lesson.getByText('Задание отмечено выполненным', { exact: true }).waitFor();
        if (shots && width !== 320) {
          await steps.scrollIntoViewIfNeeded();
          await page.screenshot({ path: join(shots, `${id}-${width}.jpg`), type: 'jpeg', quality: 86 });
        }
      }
    }
    await page.reload();
    await page.locator('.lesson-flow').getByText('Задание отмечено выполненным', { exact: true }).waitFor();
    assert.deepEqual(faults, []);
    assert.deepEqual(media, []);
    console.log(`${width} px: ${cases.length} lessons, chained homework, no viewport overflow, persisted progress and still cover.`);
    await page.close();
  }
} finally {
  await browser.close();
  if (host) await new Promise(resolve => host.httpServer.close(resolve));
}
