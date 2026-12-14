import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const host = process.env.PAIT_QA_BASE ? null : await preview({
  configFile: false, base: '/Pait_Lab/', build: { outDir: process.env.PAIT_QA_DIST || 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
});
const base = process.env.PAIT_QA_BASE || `http://127.0.0.1:${host.httpServer.address().port}/Pait_Lab/`;
const browser = await chromium.launch({ executablePath: process.env.PAIT_CHROMIUM || undefined, args: ['--disable-dev-shm-usage'] });
const shots = process.env.PAIT_QA_PROOF;
const baseline = process.env.PAIT_AWARDS_BASELINE === '1';
const count = 10;
const states = [
  ['', 'Игровое меню'], ['Настройки', 'Настройки'], ['Мой прогресс', 'Мой прогресс'],
  ['Достижения', 'Достижения'], ['Рейтинг', 'Рейтинг'], ['Помощь', 'Как играть'],
];
if (shots) await mkdir(shots, { recursive: true });

try {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  // Exercise the real menus with the lighter map. The scene itself isn't under test.
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return (type === 'webgl' || type === 'webgl2') ? null : real.call(this, type, ...args);
    };
  });
  await page.goto(base + '#/games');
  await page.locator('.gate-form input').fill('Награды QA');
  await page.locator('.gate-form button[type=submit]').click();
  const menu = page.getByRole('button', { name: 'Меню', exact: true });
  const dialog = page.locator('dialog.town-overlay[open]');
  await menu.waitFor();
  await page.evaluate(() => document.fonts.ready);

  async function open(key, title) {
    await menu.press('Enter');
    await dialog.waitFor();
    if (key) await dialog.getByRole('button', { name: key, exact: true }).click();
    await dialog.getByRole('heading', { name: title, exact: true }).waitFor();
    await page.waitForFunction(title => document.activeElement?.textContent === title, title);
  }

  async function measure() {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    return await dialog.evaluate(el => {
      const body = el.querySelector('.x-dialog-content');
      const list = el.querySelector('.x-awards');
      const r = el.getBoundingClientRect();
      const last = list?.lastElementChild?.getBoundingClientRect();
      return {
        height: r.height, top: r.top, bottom: innerHeight - r.bottom,
        dialogScroll: el.scrollHeight - el.clientHeight,
        contentScroll: body.scrollHeight - body.clientHeight,
        overflowX: Math.max(el.scrollWidth - el.clientWidth, body.scrollWidth - body.clientWidth),
        count: list?.children.length,
        lastFits: last ? last.bottom <= body.getBoundingClientRect().bottom + 1 : null,
      };
    });
  }

  async function close() {
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.waitForFunction(() => document.activeElement?.classList.contains('x-menu-toggle'));
  }

  // At identical widths, extra viewport height should become outside space, not empty modal space.
  for (const [key, title] of states) {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(key, title);
    const regular = await measure();
    await page.setViewportSize({ width: 390, height: 1044 });
    const large = await measure();
    if (!baseline) {
      assert.ok(Math.abs(regular.height - large.height) <= 1, `${title} stretches: ${JSON.stringify({ regular, large })}`);
      assert.ok(regular.top >= 12 && regular.bottom >= 12 && regular.dialogScroll <= 1 && regular.overflowX <= 1, title);
    }
    await close();
    console.log(`${title}: ${regular.height}px at 390×844, ${large.height}px at 390×1044`);
  }

  for (const [width, height] of [[320,256], [320,568], [360,640], [390,844], [568,320], [700,300], [768,1024], [1440,900]]) {
    await page.setViewportSize({ width, height });
    await open('Достижения', 'Достижения');
    const size = await measure();
    if (shots) await page.screenshot({path:join(shots,`awards-${width}-${height}.png`)});
    console.log(`Awards ${width}×${height}: ${JSON.stringify(size)}`);
    if (!baseline) {
      assert.equal(await dialog.getByText('Получено 0 из 10', { exact: true }).count(), 1);
      const awards = dialog.getByRole('list', { name: 'Все достижения' }).getByRole('listitem');
      assert.equal(await awards.count(), count);
      assert.equal(size.count, count);
      assert.equal(await dialog.getByRole('button', { name: 'Следующая страница' }).count(), 0);
      assert.equal(await dialog.locator('.x-award[data-earned=false]').count(), count);
      assert.equal(await dialog.getByText('Условие пока скрыто.', { exact: true }).count(), 3);
      assert.ok(size.top >= 8 && size.bottom >= 8 && size.dialogScroll <= 1 && size.overflowX <= 1, JSON.stringify(size));
      if (height >= 568) assert.ok(size.lastFits && size.contentScroll <= 1, JSON.stringify(size));
      if (height <= 320 && size.contentScroll > 1) {
        const content = dialog.getByRole('region', { name: 'Содержимое' });
        const closeControl = dialog.getByRole('button', { name: 'Закрыть окно', exact: true });
        const before = await closeControl.boundingBox();
        await content.press('End');
        await page.waitForFunction(() => {
          const el = document.querySelector('.x-dialog-content');
          return el && el.scrollTop > 0 && el.scrollHeight - el.scrollTop - el.clientHeight <= 2;
        });
        assert.ok(Math.abs((await closeControl.boundingBox()).y - before.y) <= 1);
        assert.equal((await measure()).lastFits, true);
      }
    }
    await close();
  }

  // Simulate only an existing saved record, not a UI action which grants an achievement.
  if (!baseline) {
    await page.evaluate(() => {
      const profile = JSON.parse(localStorage.getItem('pait-lab-next:motionlab.session.v1')).id;
      const key = 'pait-lab-next:christmas-release/save/' + encodeURIComponent(profile);
      const saved = JSON.parse(localStorage.getItem(key) || '{}');
      localStorage.setItem(key, JSON.stringify({
        ...saved, schemaVersion: 1, playerId: profile,
        achievements: { ...saved.achievements, airlines_coffee: '2026-12-14T12:00:00.000Z' },
      }));
    });
    await page.reload();
    await menu.waitFor();
    await open('Достижения', 'Достижения');
    assert.equal(await dialog.getByText('Получено 1 из 10', { exact: true }).count(), 1);
    const earned = dialog.locator('.x-award[data-earned=true]');
    assert.equal(await earned.count(), 1);
    assert.ok((await earned.textContent()).includes('На чистом кофеине'));
    assert.ok((await earned.textContent()).includes('Собери 10 чашек кофе'));
    assert.equal(await dialog.getByText('Условие пока скрыто.', { exact: true }).count(), 2);
    await close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  if (host) await new Promise(resolve => host.httpServer.close(resolve));
}
