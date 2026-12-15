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
if (shots) await mkdir(shots, { recursive: true });

const widths = [320, 390, 740, 768, 850, 851, 1024, 1025, 1440];
const resourceLabel = 'Полезные ссылки';
const resources = '#/resources';

async function measure(page) {
  const size = await page.locator('.topbar').evaluate(el => {
    const selectors = ['.topbar-logo', '.studio-nav', '.topbar-side', '.mobile-course-bar'];
    const targets = selectors.map(s => el.querySelector(s)).filter(node => node && node.getClientRects().length > 0);
    const boxes = targets.map(node => node.getBoundingClientRect());
    const links = [...el.querySelectorAll('.studio-nav-link')].map(node => node.getBoundingClientRect());
    const intersects = (a, b) => a.right > b.left + 1 && a.left < b.right - 1 &&
      a.bottom > b.top + 1 && a.top < b.bottom - 1;
    return {
      fit: boxes.concat(links).every(b => b.left >= -.5 && b.right <= innerWidth + 1),
      overlap: boxes.some((a, i) => boxes.slice(i + 1).some(b => intersects(a, b))),
      minTarget: Math.min(...links.map(b => b.height)),
      overflow: Math.max(document.documentElement.scrollWidth - innerWidth, 0),
    };
  });
  assert.equal(size.fit, true, JSON.stringify(size));
  assert.equal(size.overlap, false, JSON.stringify(size));
  assert.ok(size.minTarget >= 44, JSON.stringify(size));
  assert.equal(size.overflow, 0, JSON.stringify(size));
}

async function checkNavDecoration(nav, active) {
  const links = await nav.locator('.studio-nav-link').evaluateAll(nodes => nodes.map(a => ({
    label: a.textContent,
    decoration: getComputedStyle(a).textDecorationLine,
    background: getComputedStyle(a).backgroundColor,
    isCurrent: a.hasAttribute('aria-current'),
  })));
  assert.equal(links.length, 2);
  assert.ok(links.every(link => link.decoration === 'none'), JSON.stringify(links));
  assert.equal(links.find(link => link.isCurrent)?.label, active);
  assert.notEqual(links.find(link => link.isCurrent)?.background, 'rgba(0, 0, 0, 0)');
}

async function headingFocused(page, id) {
  await page.waitForFunction(id => document.activeElement?.id === id && scrollY <= 1, id);
}

try {
  for (const width of widths) {
    const height = width < 380 ? 568 : width < 651 ? 844 : 900;
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: width === 1440 ? 'no-preference' : 'reduce' });
    const faults = [];
    page.on('pageerror', e => faults.push(e.message));
    page.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) faults.push(r.url()); });
    // Preserve a direct resource link across the existing nickname gate.
    await page.goto(base + (width === 390 ? resources : ''));
    await page.locator('.gate-form input').fill('ДлинныйНикнеймТестПАИТ');
    await page.locator('.gate-form button[type=submit]').click();
    const nav = page.getByRole('navigation', { name: 'Разделы PAIT Lab' });
    const lessonNav = nav.getByRole('link', { name: 'Уроки', exact: true });
    const resourceNav = nav.getByRole('link', { name: resourceLabel, exact: true });
    if (width === 390) {
      await headingFocused(page, 'resources-title');
      assert.equal(await resourceNav.getAttribute('aria-current'), 'page');
      await lessonNav.press('Enter');
    }
    await page.locator('.program').waitFor();
    assert.equal(await lessonNav.getAttribute('aria-current'), 'page');
    await checkNavDecoration(nav, 'Уроки');
    assert.equal(await page.locator('footer').getByRole('link').count(), 0);
    assert.equal(await page.locator('.resources-view').count(), 0);
    await measure(page);

    await resourceNav.press('Enter');
    await headingFocused(page, 'resources-title');
    assert.match(page.url(), /#\/resources$/);
    assert.match(await page.title(), /^Полезные ссылки/);
    assert.equal(await resourceNav.getAttribute('aria-current'), 'page');
    assert.equal(await lessonNav.getAttribute('aria-current'), null);
    await checkNavDecoration(nav, resourceLabel);
    if (width === 1440) {
      await lessonNav.hover();
      await checkNavDecoration(nav, resourceLabel);
    }
    assert.equal(await page.getByRole('dialog').count(), 0);
    const links = await page.locator('.resources-view .resource-link').evaluateAll(nodes => nodes.map(a => ({
      href: a.href, target: a.target, rel: a.rel, width: a.getBoundingClientRect().width, height: a.getBoundingClientRect().height,
      decoration: getComputedStyle(a).textDecorationLine,
    })));
    assert.deepEqual(await page.locator('.resource-group h2').allTextContents(), [
      'Прототипирование в Figma Design', 'Figma Motion: уроки анимации', 'Figma Agents', 'Где искать вдохновение',
    ]);
    assert.equal(links.length, 16);
    assert.equal(links.filter(a => a.href.startsWith('https://help.figma.com/')).length, 10);
    assert.equal(new Set(links.map(a => a.href)).size, links.length);
    assert.ok(links.every(a => a.target === '_blank' && a.rel.includes('noopener') && a.width >= 44 && a.height >= 44));
    assert.ok(links.every(a => a.decoration === 'none'));
    await measure(page);

    // From the last material, go backwards through the list using the keyboard:
    // the sticky header must not cover the link or intercept its clicks.
    const allLinks = page.locator('.resource-link');
    await allLinks.last().focus();
    for (let i = links.length - 2; i >= 0; i--) {
      await page.keyboard.press('Shift+Tab');
      assert.ok(await allLinks.nth(i).evaluate(el => {
        if (el !== document.activeElement) return false;
        const b = el.getBoundingClientRect();
        return b.top >= document.querySelector('.topbar').getBoundingClientRect().bottom - 1 && b.bottom <= innerHeight + 1;
      }), `viewport ${width}, link ${i} must be focused and unobscured`);
    }
    await page.keyboard.press('Escape');
    assert.match(page.url(), /#\/resources$/);

    await page.goBack();
    await headingFocused(page, 'course-title');
    assert.equal(await lessonNav.getAttribute('aria-current'), 'page');
    await page.goForward();
    await headingFocused(page, 'resources-title');
    await page.reload();
    await headingFocused(page, 'resources-title');

    if (shots && [320, 768, 1440].includes(width)) {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: join(shots, `resources-${width}.png`) });
    }

    await lessonNav.press('Enter');
    await headingFocused(page, 'course-title');
    await page.locator('.lesson-row').first().click();
    await page.waitForURL(/#\/lesson\/basics-1$/);
    await page.locator('.lesson-title').waitFor();
    assert.equal(await lessonNav.getAttribute('aria-current'), 'location');
    assert.equal(await resourceNav.getAttribute('aria-current'), null);
    await checkNavDecoration(nav, 'Уроки');
    await measure(page);

    if (width <= 1024) {
      const drawer = page.getByRole('button', { name: 'Содержание курса', exact: true });
      await drawer.press('Enter');
      await page.locator('dialog[open]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'detached' });
      await page.waitForFunction(() => document.activeElement?.classList.contains('drawer-fab'));
    } else {
      assert.equal(await page.locator('.lesson-aside-desktop').isVisible(), true);
      const lessonBox = await page.locator('.lesson-aside-desktop').evaluate(n => parseFloat(getComputedStyle(n).top));
      assert.ok(lessonBox >= await page.locator('.topbar').evaluate(n => n.offsetHeight));
    }

    await resourceNav.press('Enter');
    await headingFocused(page, 'resources-title');
    await page.goBack();
    await page.waitForURL(/#\/lesson\/basics-1$/);
    await page.waitForFunction(() => document.activeElement?.classList.contains('lesson-title'));

    if ([320, 1440].includes(width)) {
      const seasonal = page.getByRole('link', { name: 'Праздничная карта', exact: true });
      await seasonal.click();
      await page.waitForURL(/#\/games$/);
      await page.locator('.game-host').waitFor();
      assert.equal(await nav.count(), 0, 'Study navigation must not affect the immersive winter map');
    }
    assert.deepEqual(faults, []);
    console.log(`${width} × ${height}: resource groups, deep link, history, active navigation, focus and fallbacks OK`);
    await page.close();
  }
} finally {
  await browser.close();
  if (host) await new Promise(resolve => host.httpServer.close(resolve));
}
