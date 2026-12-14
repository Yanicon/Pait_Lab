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
const baseline = process.env.PAIT_MENU_BASELINE === '1';
const problems = [];
if (shots) await mkdir(shots, { recursive: true });

function requirement(condition, problem) {
  if (!condition) problems.push(problem);
}

const viewports = [[320,256], [320,568], [390,844], [568,320], [700,300], [768,1024], [1440,900]];
const states = [
  ['', 'Игровое меню'], ['Настройки', 'Настройки'], ['Мой прогресс', 'Мой прогресс'],
  ['Достижения', 'Достижения'], ['Рейтинг', 'Рейтинг'], ['Помощь', 'Как играть'],
];
const routes = [
  ['', 'Зимний город'], ['/santa-house', 'Дом Санты'], ['/color-sense', 'Color Sense'],
  ['/color-gessr', 'Color Gessr'], ['/figma-airlines', 'Figma Airlines'],
];

try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return (type === 'webgl' || type === 'webgl2') ? null : real.call(this, type, ...args);
    };
  });
  await page.goto(base + '#/games');
  await page.locator('.gate-form input').fill('ДлинныйБезПробеловНикнейм');
  await page.locator('.gate-form button[type=submit]').click();
  const toggle = page.getByRole('button', { name: 'Меню', exact: true });
  const shell = page.locator('.x-immersive');
  const dialog = page.locator('dialog.town-overlay[open]');
  await toggle.waitFor();
  await page.evaluate(() => document.fonts.ready);

  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    for (const [route, title] of routes) {
      await page.evaluate(route => { location.hash = '#/games' + route; }, route);
      await page.getByRole('heading', { name: title, exact: true, level: 1 }).waitFor();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const q = await page.locator('.x-imm-top').evaluate(header => {
        const rect = header.getBoundingClientRect();
        const els = [...header.querySelectorAll('.x-imm-back,.x-imm-route,.x-imm-top-actions')];
        return {
          sizes: [...header.querySelectorAll('button,a')].map(e => e.getBoundingClientRect().height),
          inset: Math.min(...els.map(e => { const r = e.getBoundingClientRect(); return Math.min(r.top - rect.top, rect.bottom - r.bottom, r.left - rect.left, rect.right - r.right); })),
          fit: els.every(e => e.scrollWidth <= e.clientWidth + 1),
          overlap: els.some((a,i) => els.slice(i+1).some(b => a.getBoundingClientRect().right > b.getBoundingClientRect().left + 1)),
          pageScroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight],
        };
      });
      const here = `${width}×${height} header ${route || '/town'}`;
      requirement(q.inset >= 3 && q.fit && !q.overlap, `${here}: layout ${JSON.stringify(q)}`);
      requirement(q.sizes.every(size => size >= 44), `${here}: minimum targets ${q.sizes}`);
      requirement(q.pageScroll.every(x => x <= 1), `${here}: document scroll ${q.pageScroll}`);
    }

    await page.evaluate(() => { location.hash = '#/games'; });
    await page.waitForFunction(() => !document.querySelector('.x-immersive')?.dataset.game);
    const results = [];
    for (const [name, title] of states) {
      const here = `${width}×${height} ${title}`;
      await toggle.press('Enter');
      await dialog.waitFor();
      if (name) await dialog.getByRole('button', { name, exact: true }).click();
      await dialog.getByRole('heading', { name: title, exact: true }).waitFor();
      await page.waitForFunction(title => document.activeElement?.textContent === title, title);
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      assert.equal(await shell.getAttribute('data-inactive'), 'true');
      assert.equal(await shell.getAttribute('data-motion'), 'low');

      const geometry = await dialog.evaluate(node => {
        const rect = node.getBoundingClientRect(), header = node.querySelector('header');
        const hb = header.getBoundingClientRect();
        const actions = [...header.querySelectorAll('button')].map(b => b.getBoundingClientRect());
        const panel = node.querySelector('.x-dialog-content') || node;
        const settingsTargets = [...node.querySelectorAll('.x-settings label, .x-settings-quality select')].map(e => e.getBoundingClientRect().height);
        const clippedLabels = [...node.querySelectorAll('.x-imm-menu-grid .x-button span, .x-ranking-tabs .x-button span')].filter(e => {
          return [...e.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) &&
            getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1;
        }).map(e => e.textContent.trim());
        return {
          edge: Math.min(rect.top, rect.left, innerWidth-rect.right, innerHeight-rect.bottom),
          gutter: Math.min(hb.top-rect.top, hb.left-rect.left, rect.right-hb.right),
          headerHeight: hb.height,
          overscrollX: node.scrollWidth - node.clientWidth,
          contentOverflow: panel.scrollHeight - panel.clientHeight,
          small: [...node.querySelectorAll('button,select')].filter(e => e.getBoundingClientRect().height < 44).length,
          settingsTargets, clippedLabels,
          actions: actions.every(b => b.left >= rect.left + 4 && b.right <= rect.right - 4),
        };
      });
      requirement(geometry.edge >= 8 && geometry.gutter >= 8 && geometry.actions, `${here}: ensure dialog gutter: ${JSON.stringify(geometry)}`);
      requirement(geometry.overscrollX <= 1 && geometry.small === 0, `${here}: overflow or touch targets below 44 px: ${JSON.stringify(geometry)}`);
      requirement(!geometry.clippedLabels.length, `${here}: clipped labels ${geometry.clippedLabels}`);
      if (name === 'Настройки') {
        requirement(geometry.settingsTargets.length >= 3, `${here}: missing settings controls`);
        requirement(geometry.settingsTargets.every(h => h >= 44), `${here}: settings rows ${geometry.settingsTargets}`);
        const credits = dialog.locator('.town-music-credits');
        if (!baseline && await credits.count()) {
          const disclosure = credits.locator('summary');
          assert.ok((await disclosure.boundingBox()).height >= 44, `${here}: music credits target`);
          await disclosure.press('Enter');
          assert.ok(await credits.evaluate(node => node.open && node.scrollWidth <= node.clientWidth + 1), here);
          await disclosure.press('Enter');
          assert.equal(await credits.getAttribute('open'), null);
          await dialog.locator('.x-dialog-content').evaluate(el => { el.scrollTop = 0; });
        }
      }
      if (shots && [320,568,1440].includes(width) && ['', 'Настройки', 'Достижения'].includes(name)) {
        await page.screenshot({path: join(shots, `winter-menu-${width}-${height}-${name || 'main'}.png`)});
      }
      const scroll = await dialog.evaluate(node => {
        const b = node.querySelector('.x-dialog-content') || node;
        const action = node.querySelector('header button:last-child');
        const start = action.getBoundingClientRect().top;
        b.scrollTop = b.scrollHeight;
        const end = action.getBoundingClientRect().top;
        return {start, end, amount: b.scrollTop, contentBottom: b.getBoundingClientRect().bottom };
      });
      requirement(Math.abs(scroll.start - scroll.end) < 1, `${here}: close button moves ${scroll.start.toFixed(1)} → ${scroll.end.toFixed(1)} px while scrolling ${scroll.amount}px`);
      if (!baseline && name === 'Помощь' && scroll.amount > 0) {
        const content = dialog.getByRole('region', { name: 'Содержимое' });
        await content.evaluate(el => { el.scrollTop = 0; });
        await content.press('PageDown');
        await page.waitForFunction(() => document.querySelector('.x-dialog-content').scrollTop > 0);
      }
      if (!baseline && name) {
        const back = dialog.getByRole('button', { name: 'Назад в меню', exact: true });
        await back.press('Enter');
        await dialog.getByRole('heading', {name:'Игровое меню',exact:true}).waitFor();
        await page.waitForFunction(() => document.activeElement?.textContent === 'Игровое меню');
      }
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'detached'});
      await page.waitForFunction(() => document.activeElement?.classList.contains('x-menu-toggle'));
      assert.equal(await shell.getAttribute('data-inactive'), 'false');
      results.push(`${name || 'Меню'}: ${Math.round(geometry.edge)}px edge/${Math.round(geometry.gutter)}px gutter, ${scroll.amount}px scroll`);
    }
    console.log(`${width}×${height}: ${results.join(' · ')}`);
  }
  assert.deepEqual(errors, []);
  console.log(`${problems.length} geometry issues`);
  if (problems.length) {
    console.log(problems.join('\n'));
    if (!baseline) assert.fail('Winter menu geometry check failed');
  }
} finally {
  await browser.close();
  if (host) await new Promise(resolve => host.httpServer.close(resolve));
}
