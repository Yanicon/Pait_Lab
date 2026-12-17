// Run from motion-lab with Node. Pass PAIT_COURSE_URL to exercise a built app with Playwright.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const code = (await build({
  stdin: { contents: "export * from './src/data/course';export * from './src/demos/motion';export * from './src/data/lessons/defineLessons';", resolveDir: process.cwd() },
  bundle: true, format: 'esm', write: false,
})).outputFiles[0].text;
const { ALL_LESSONS, assignmentIntro, FINAL_ASSIGNMENT_NOTE, easeIn, easeOut, easeInOut, cubicBezier, backPreset } =
  await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

assert.equal(ALL_LESSONS.length, 30);
assert.equal(assignmentIntro(1), 'Создайте файл Figma Design, в котором будете собирать анимацию. Этот файл будет сквозным для всех уроков.');
assert.equal(assignmentIntro(2), 'Дополняйте анимацию из прошлого урока.');
assert.equal(FINAL_ASSIGNMENT_NOTE, 'После всех уроков вы можете поделиться получившейся анимацией с коллегами в чате Pait.');
for (const key of ['id', 'demoId', 'title']) {
  assert.equal(new Set(ALL_LESSONS.map(lesson => lesson[key])).size, 30);
}
for (const [i, lesson] of ALL_LESSONS.entries()) {
  const { task, useCase, comparison, id } = lesson;
  assert.equal(i + 1, lesson.globalNumber);
  assert.equal(i % 5 + 1, lesson.index);
  assert.ok(lesson.specs.length > 0 && task.conditions.length >= 2 && task.steps.length >= 3 && task.criteria.length >= 3, id);
  assert.ok(lesson.specs.every(spec => spec.label.trim() && spec.value.trim()), id + ': motion properties have real labels and values');
  assert.equal(new Set(lesson.specs.map(spec => spec.label)).size, lesson.specs.length, id + ': property labels are distinct');
  if (lesson.topicId === 'curves') assert.equal(comparison, undefined, id + ': curve lessons teach the curve itself');
  else assert.ok(comparison?.bad.text.trim() && comparison?.good.text.trim(), id + ': variant rationale');
  assert.equal(task.tool, 'prototype', id);
  if (i > 0) assert.equal(task.prerequisite, ALL_LESSONS[i - 1].task.artifact, id + ': previous result');
  assert.match(task.agentsPrompt, /Шаг \d+ из 30\. Figma Design, вкладка Prototype\. Экраны 390 × 844 px\./, id);
  assert.ok(task.agentsPrompt.includes(`Шаг ${i+1} из 30`), id);
  assert.equal(task.agentsPrompt.split('\n')[0], assignmentIntro(i + 1), id);
  if (i > 0) assert.ok(task.agentsPrompt.includes('Продолжайте в том же файле.'), id);
  assert.equal(task.agentsPrompt.includes(FINAL_ASSIGNMENT_NOTE), i === 29, id);
  for (const paragraph of [task.prerequisite, task.artifact, task.toolNote, lesson.goal, lesson.demoGuide, ...lesson.whatHappens, ...lesson.whyItWorks, useCase.title, useCase.example,
    useCase.avoid, task.hint]) assert.ok(paragraph.trim(), id);
  for (const line of [task.goal, task.prerequisite, task.artifact, task.toolNote, task.hint, ...task.conditions, ...task.steps, ...task.criteria]) {
    assert.ok(task.agentsPrompt.includes(line), id + ': ' + line);
  }
  assert.doesNotMatch(task.agentsPrompt, /open overlay\s*→\s*smart animate/i);
}
assert.equal(new Set(ALL_LESSONS.map(({task}) => task.artifact)).size, 30);
for (const [i, values] of [
  [1, ['форма', 'Старт', 'Вход', '500 мс', 'Ease In Out']],
  [6, ['1000 мс', '240 px', 'Linear', 'Instant', '−240']],
  [8, ['500 мс', '24', 'Ease Out', 'Ease In']],
  [14, ['Ошибка сети', 'Вход выполнен', 'Повторить', '1400 мс', '240 мс']],
  [17, ['744 мс', '456 мс', 'поэтапное проявление']],
  [22, ['Пять', '540 мс', '241 мс']],
  [25, ['FLIP', 'Smart Animate', '320 мс']],
  [26, ['280 мс', '−117 px', '390', 'Navigate to → Smart Animate']],
  [28, ['Open overlay', 'Close overlay', 'Dissolve']],
  [29, ['Главная', 'Сохранённые', '300 мс', 'Back']],
  [30, ['Полный', 'Мягкий', 'Без движения', 'Instant', 'Dissolve', 'Сбой сети', 'Present']],
]) {
  const { task } = ALL_LESSONS[i - 1];
  for (const v of values) assert.ok(task.agentsPrompt.includes(v), i + ': ' + v);
}
assert.equal(Math.round(easeIn(.25) * 10000), 935);
assert.equal(Math.round(easeOut(.5) * 1000), 685);
assert.equal(easeInOut(.5), .5);
for (const s of [1, 1.7, 2.2]) {
  const { fn, bezier } = backPreset(s);
  for (const t of [.1, .25, .75, .9]) assert.ok(Math.abs(fn(t) - cubicBezier(...bezier)(t)) < .00001);
}
console.log('30 assignments and prompts agree; curve checkpoints match.');

if (process.env.PAIT_COURSE_URL) {
  const { chromium } = await import('playwright');
  const app = await chromium.launch({ executablePath: process.env.PAIT_CHROMIUM || undefined });
  try {
    const page = await app.newPage({ viewport: {width: 1360, height: 900}, reducedMotion: 'no-preference' });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(process.env.PAIT_COURSE_URL);
    await page.locator('.gate-form input').fill('Course QA');
    await page.locator('.gate-form button[type=submit]').click();
    await page.locator('.program').waitFor();
    let controls = 0;
    for (const lesson of ALL_LESSONS) {
      const n = lesson.globalNumber;
      await page.locator('.lesson-row').nth(n-1).click();
      await page.getByRole('heading', { name: lesson.title, exact: true }).waitFor();
      const demo = page.locator('.editorial-demonstration .demo-card');
      await demo.waitFor();
      assert.equal(await page.locator('.agent-prompt').textContent(), lesson.task.agentsPrompt);
      assert.deepEqual(await page.locator('.task-steps li > span:last-child').allTextContents(), lesson.task.steps);
      const sliders = demo.locator('.param input[type=range]');
      for (let k=0; k < await sliders.count(); k++) {
        const input = sliders.nth(k);
        if (await input.isDisabled()) continue;
        const initial = await input.evaluate(el => [el.valueAsNumber, +el.min, +el.max, +el.step]);
        const [v, min, max, step] = initial;
        assert.ok(v >= min && v <= max, lesson.id);
        for (const limit of [max, min, v]) {
          await input.evaluate((el, val) => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, String(val));
            el.dispatchEvent(new Event('input',{bubbles:true}));
          }, limit);
          assert.ok(Math.abs(Number(await input.inputValue()) - limit) < step / 100, lesson.id);
          assert.equal(await input.getAttribute('aria-valuetext'), await input.locator('..').locator('b').textContent());
        }
        controls++;
      }
      if (n === 4) {
        await sliders.last().press('End');
        const pause = demo.getByRole('button', { name: 'Пауза', exact: true });
        if (await pause.count()) await pause.click();
        await demo.locator('.scrub').press('End');
        const opacities = await demo.locator('.stage-box').evaluateAll(nodes => nodes.map(e => Number(getComputedStyle(e).opacity)));
        assert.deepEqual(opacities, [1,1]);
      }
      if (n === 10) {
        const path = demo.locator('.curve-path');
        const before = await path.getAttribute('d');
        await sliders.last().press('End');
        assert.notEqual(await path.getAttribute('d'), before);
      }
      if (n === 14) {
        const button = demo.locator('.demo-btn');
        for (const expected of ['Готово','Ошибка']) {
          await button.click();
          await demo.getByRole('button', {name:expected,exact:true}).waitFor();
        }
      }
      if (n === 17) {
        const pause = demo.getByRole('button', { name: 'Пауза', exact: true });
        if (await pause.count()) await pause.click();
        await demo.locator('.scrub').press('End');
        const offsets = await demo.locator('svg [style*="stroke-dasharray"]').evaluateAll(nodes => nodes.map(el => +el.style.strokeDashoffset));
        assert.deepEqual(offsets, [0,0,0,0]);
      }
      if (n === 23) {
        assert.match(await demo.innerText(), /Ссылка \+160/);
        assert.match(await demo.innerText(), /Кнопка \+240/);
      }
      if ([26,29,30].includes(n)) {
        if (n === 30) await demo.getByRole('button', { name:'Открыть детали'}).click();
        else await demo.locator('.mini-item').first().click();
        await demo.getByRole('button', {name:'Назад',exact:true}).click();
      }
      console.log(n + ': ' + lesson.id);
      await page.locator('.lesson-back').click();
    }
    assert.deepEqual(errors, []);
    console.log('Checked',controls,'parameter controls and 30 lessons through the course program.');
  } finally { await app.close(); }
}
