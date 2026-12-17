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
    await page.locator('.editorial-demonstration .demo-card').first().waitFor();
    assert.equal((await page.locator('.lesson-title').textContent()).trim(), titles[i].trim());
    assert.equal(await page.getByText('Демонстрация временно недоступна.', { exact: true }).count(), 0);
    assert.ok((await page.locator('.agent-prompt').textContent()).trim().length > 20);
    assert.ok(await page.getByRole('heading', { name: 'Где применить', exact: true }).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'Что сделать', exact: true }).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'План работы', exact: true }).isVisible());
    assert.ok(await page.getByRole('heading', { name: 'Пример запроса для Figma Agents', exact: true }).isVisible());
    assert.ok(await page.locator('.task-steps li').count() >= 3);
    assert.equal(await page.locator('.project-bridge dd').count(), 2);
    assert.ok(await page.locator('.project-bridge').getByText(`Шаг ${i + 1} из 30`, { exact: true }).isVisible());
    assert.ok(await page.getByRole('button', { name: 'Показать подсказку', exact: true }).isVisible());
    assert.equal(await page.getByRole('heading', { name: 'Какие параметры настроены для хорошей анимации', exact: true }).count(), 1);
    assert.equal(await page.locator('.playback-replay, .playback-marks').count(), 0);
    if (i === 0) {
      await page.getByRole('button', { name: 'Да, завершить урок', exact: true }).click();
      await page.waitForFunction(() => {
        const raw = localStorage.getItem('pait-lab-next:motionlab.progress.v1.smoke-tester');
        return raw && JSON.parse(raw).completedLessons['basics-1'] === true;
      });
      assert.equal((await page.locator('.lesson-title').textContent()).trim(),titles[0].trim());
      const lessonURL=page.url();
      await page.reload();
      await page.locator('.lesson-title').waitFor();
      assert.equal(page.url(),lessonURL);
      assert.equal((await page.locator('.lesson-title').textContent()).trim(),titles[0].trim());
      await page.locator('.lesson-nav-card.is-next').click();
      await page.waitForFunction(title => document.querySelector('.lesson-title')?.textContent?.trim() === title,titles[1].trim());
    }
    await page.locator('.lesson-back').click();
    await page.locator('.program').waitFor();
    console.log('Lesson smoke:', i + 1, titles[i]);
  }
  await page.reload();
  await page.locator('.program').waitFor();
  assert.ok(await rows.first().evaluate(el => el.classList.contains('is-done')));
  await page.getByRole('link', { name: 'Праздничная карта' }).click();
  await page.locator('.winter-town').waitFor();
  await page.getByRole('link', { name: 'PAIT Lab', exact: true }).click();
  await page.locator('.program').waitFor();
  assert.ok(await page.locator('.winter-button').evaluate(link => document.activeElement === link));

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
