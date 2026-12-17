import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({
  configFile: false, base: '/Pait_Lab/', preview: { host: '127.0.0.1', port: 0 },
});
const base = `http://127.0.0.1:${server.httpServer.address().port}/Pait_Lab/`;
const browser = await chromium.launch({ executablePath: process.env.PAIT_CHROMIUM || undefined });
const errors = [];
const routes = [
  ['', '.program'],
  ['#/lesson/basics-3', '.lesson-title'],
  ['#/lesson/curves-2', '.curve-save-example'],
  ['#/lesson/transitions-5', '.lesson-title'],
  ['#/resources', '.resource-card'],
  ['#/games', '.winter-town'],
  ['#/games/santa-house', '.santa-house'],
  ['#/games/color-sense', '.x-csense'],
  ['#/games/color-gessr', '.cg-root, .x-cgessr, .game-quick-rules'],
  ['#/games/figma-airlines', '.ai-brief'],
];
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, reducedMotion: 'reduce', permissions: ['clipboard-read','clipboard-write'],
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base);
  await page.locator('.gate-form input').fill('В Студии Ёж');
  assert.equal(await page.locator('.gate-form input').inputValue(), 'В Студии Ёж');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.program').waitFor();
  assert.equal(await page.locator('.user-chip-name').textContent(), 'В Студии Ёж');
  assert.match(await page.locator('body').textContent(), /Соберите в\u00a0Figma/);
  const fixture = await page.evaluate(async () => {
    const node = document.createElement('div');
    node.innerHTML = `
      <p><b>В</b> редакторе и под <strong>ёлкой</strong>. Из-за дождя. Для «Ёжика».</p>
      <p>Пойдём   на <strong>следующий</strong> урок.</p>
      <p>Тест О-2 в 24 кадра, по-прежнему и надень.</p>
      <p>Взгляните на <a href="https://example.test/в_проекте?x=a%20b">https://example.test/в_проекте?x=a%20b</a>.</p>
      <pre class="agent-prompt">В Figma нажмите On click → Navigate to.</pre>
      <code>в shell</code><svg xmlns="http://www.w3.org/2000/svg"><text>на графике</text></svg>
      <textarea>в значении</textarea><span data-verbatim>В исходном тексте</span>`;
    document.body.append(node);
    await Promise.resolve();
    const out = [...node.children].map(element => element.textContent);
    const url = node.querySelector('a').getAttribute('href');
    node.remove();
    return { out, url };
  });
  assert.deepEqual(fixture.out, [
    'В\u00a0редакторе и под\u00a0ёлкой. Из-за\u00a0дождя. Для\u00a0«Ёжика».',
    'Пойдём   на\u00a0следующий урок.', 'Тест О-2 в\u00a024 кадра, по-прежнему и надень.',
    'Взгляните на\u00a0https://example.test/в_проекте?x=a%20b.',
    'В Figma нажмите On click → Navigate to.', 'в shell', 'на графике',
    'в значении','В исходном тексте',
  ]);
  assert.equal(fixture.url, 'https://example.test/в_проекте?x=a%20b');
  for (const [path, selector] of routes) {
    await page.goto(base + path);
    await page.locator(selector).first().waitFor();
    await page.locator('.pait-page-loading:visible').first().waitFor({ state: 'hidden' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), path+' fits at 320px');
    if (path.startsWith('#/lesson')) {
      assert.match(await page.locator('.task-panel').textContent(), /(?:для|в|к)\u00a0/iu);
      assert.equal(await page.locator('.agent-prompt').count(),1);
    }
    if (path === '#/resources') {
      assert.match(await page.locator('.resources-intro p').textContent(), /для\u00a0домашней/);
      assert.match(await page.locator('.resources-intro p').textContent(), /в\u00a0новой/);
    }
    console.log(path || 'home', 'fits at 320 px');
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base+'#/lesson/basics-3');
  await page.locator('.agent-details summary').click();
  const prompt = await page.locator('.agent-prompt').textContent();
  assert.match(prompt, /(?:[вксо]|для|из) [\p{L}«]/iu);
  await page.getByRole('button',{name:'Копировать запрос',exact:true}).click();
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),prompt);
  assert.deepEqual(errors,[]);
  console.log('Typographic NBSP across inline boundaries; no altered URLs, editable values, nicknames, code, SVG or copied prompt.');
} finally {
  await browser.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
