import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const url = 'http://127.0.0.1:4173/';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: 'inherit' });
let browser;
async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await fetch(url)).ok) return; } catch {}
    if (server.exitCode !== null) throw new Error('Preview exited');
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('Preview failed to start');
}
async function signIn(page, name) {
  await page.goto(url);
  await page.locator('.gate-form input').fill(name);
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.program').waitFor();
}
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true, ...(process.env.PAIT_CHROMIUM ? { executablePath: process.env.PAIT_CHROMIUM } : {}) });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await signIn(page, 'Smoke Tester');
  const rows = page.locator('.lesson-row');
  assert.equal(await rows.count(), 30, 'All 30 lessons must be visible in the course');
  const titles = await page.locator('.lesson-row-title').allTextContents();
  assert.equal(new Set(titles).size, 30, 'Lesson titles must be unique');
  for (let i = 0; i < 30; i++) {
    await rows.nth(i).click();
    await page.locator('.lesson-title').waitFor();
    assert.equal((await page.locator('.lesson-title').textContent()).trim(), titles[i].trim());
    assert.equal(await page.getByText('Демонстрация временно недоступна.', { exact: true }).count(), 0);
    assert.ok((await page.locator('.agent-prompt').textContent()).trim().length > 20);
    assert.ok(await page.getByRole('heading', { name: 'Где применить', exact: true }).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'Что сделать', exact: true }).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'План работы', exact: true }).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'Пример запроса для Figma Agents', exact: true }).isVisible());
    assert.ok(await page.locator('.task-steps li').count() >= 4);
    assert.ok(await page.getByRole('button', { name: 'Показать подсказку', exact: true }).isVisible());
    const replay = page.getByRole('button', { name: 'Повторить с начала' });
    if (await replay.count() === 1 && await replay.isEnabled()) await replay.click();
    if (i === 0) {
      await page.getByRole('button', { name: 'Да, завершить урок', exact: true }).click();
      await page.waitForFunction(() => {
        const raw = localStorage.getItem('pait-lab-next:motionlab.progress.v1.smoke-tester');
        return raw && JSON.parse(raw).completedLessons['basics-1'] === true;
      });
      // Auto-advance can replace the lesson; wait until it has finished.
      await page.waitForFunction(title => document.querySelector('.lesson-title')?.textContent?.trim() !== title, titles[0].trim());
    }
    await page.locator('.lesson-back').click();
    await page.locator('.program').waitFor();
    console.log('Lesson smoke:', i + 1, titles[i]);
  }
  await page.reload();
  await page.locator('.program').waitFor();
  assert.ok(await rows.first().evaluate(el => el.classList.contains('is-done')));
  await page.getByRole('link', { name: 'Зимние игры' }).click();
  const catalog = page.locator('.winter-page[data-screen="catalog"]');
  await catalog.waitFor();
  const cards = catalog.locator('.winter-card');
  assert.equal(await cards.count(), 3);
  assert.match(page.url(), /#\/games$/);
  assert.equal(await page.locator('dialog[open], [role="dialog"]:visible').count(), 0);
  assert.ok(await catalog.locator('h1').evaluate(heading => heading === document.activeElement));
  for (const asset of await page.locator('.winter-asset').all()) {
    await asset.evaluate(img => img.decode());
    assert.ok(await asset.evaluate(img => img.naturalWidth > 0));
  }
  for (let i = 0; i < 3; i++) {
    await cards.nth(i).click();
    const stage = page.locator('.game-stage');
    await stage.waitFor();
    assert.match(page.url(), /#\/games\/(penguin|orca|seal)$/);
    assert.ok(await stage.locator('canvas').evaluate(canvas => canvas.width > 0 && canvas.height > 0));
    await stage.press('Space');
    if (i === 0) {
      await page.goBack();
      await catalog.waitFor();
      await page.goForward();
      await stage.waitFor();
    }
    await page.getByRole('link', { name: 'К играм' }).click();
    await catalog.waitFor();
    console.log('Game page smoke:', i + 1);
  }
  await page.getByRole('link', { name: 'К курсу' }).click();
  await page.locator('.program').waitFor();
  assert.ok(await page.locator('.winter-button').evaluate(link => document.activeElement === link));
  await page.clock.install();
  await page.getByRole('link', { name: 'Зимние игры' }).click();
  await page.locator('[data-winter-game="penguin"]').click();
  const levels = page.locator('.winter-level');
  assert.equal(await levels.count(), 3);
  assert.ok(await levels.nth(1).isDisabled(), 'Level 2 must start locked');
  await page.getByRole('button', { name: 'Зарядить', exact: true }).press('Enter');
  await page.clock.runFor(1080);
  await page.getByRole('button', { name: 'Пуск', exact: true }).press('Enter');
  await page.clock.runFor(1850);
  const result = page.locator('.winter-run-result');
  assert.ok(Number(await result.getAttribute('data-medal')) > 0, 'An accurately timed run awards a medal');
  assert.ok(await levels.nth(1).isEnabled(), 'A medal unlocks the next level');
  await page.reload();
  await page.locator('.winter-page[data-screen="game"]').waitFor();
  assert.match(page.url(), /#\/games\/penguin$/);
  assert.ok(await levels.nth(1).isEnabled(), 'Reload preserves unlocked routes');
  await page.getByRole('link', { name: 'К играм' }).click();
  await page.locator('.winter-season').getByText('1 / 9', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'К курсу' }).click();
  await page.locator('.program').waitFor();

  await page.setViewportSize({ width: 390, height: 844 });
  await rows.first().click();
  await page.locator('.lesson-title').waitFor();
  await page.locator('.drawer-fab').click();
  await page.locator('.lesson-aside.is-open').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.lesson-aside.is-open').waitFor({ state: 'hidden' });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'Mobile page must not overflow horizontally');
  assert.deepEqual(errors, [], 'Browser runtime errors');
  await context.close();

  const blocked = await browser.newContext();
  await blocked.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked for test', 'SecurityError'); } });
  });
  const blockedPage = await blocked.newPage();
  const blockedErrors = [];
  blockedPage.on('pageerror', error => blockedErrors.push(error.message));
  await signIn(blockedPage, 'Storage Tester');
  assert.equal(await blockedPage.locator('.lesson-row').count(), 30);
  assert.deepEqual(blockedErrors, []);
  await blocked.close();
  console.log('Smoke tests passed');
} finally {
  await browser?.close();
  server.kill();
}
