// Use after "npm run build". Install Playwright separately, like tests/pait-recheck.mjs.
// PAIT_DESIGN_DIR=/tmp/after PAIT_CHROMIUM=/path/to/chromium node tests/design-regression.mjs
// PAIT_DESIGN_RECORD=1 records a baseline even when the design contract fails.
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { inspectDesign } from './design-contract.mjs';

const out = resolve(process.env.PAIT_DESIGN_DIR || join(tmpdir(),'pait-design-check'));
const sizes = [[1440,900],[390,844],[768,900],[320,568],[568,320]];
const recording = process.env.PAIT_DESIGN_RECORD === '1';
const screenshotWidths = [1440,390];
const report = [], errors = [];
const data = (await build({entryPoints:['src/data/course.ts'],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { ALL_LESSONS } = await import('data:text/javascript;base64,'+Buffer.from(data).toString('base64'));
assert.equal(ALL_LESSONS.length,30);
await mkdir(out,{recursive:true});
const browser = await chromium.launch({
  executablePath:process.env.PAIT_CHROMIUM || undefined,
  args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'],
});
const host = await preview({
  configFile:false, base:'/Pait_Lab/',
  preview:{host:'127.0.0.1',port:0,open:false},
});
const base = 'http://127.0.0.1:' + host.httpServer.address().port + '/Pait_Lab/';

async function visit(width,height) {
  const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce',locale:'ru-RU'});
  const shots = screenshotWidths.includes(width) || process.env.PAIT_DESIGN_ALL_SHOTS === '1';
  const byButton = name => page.getByRole('button',{name,exact:true});
  const ready = selector => page.locator(selector).first().waitFor();
  const desktop = width>1024;
  page.setDefaultTimeout(45000);
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => {if(r.url().startsWith(base) && r.status() >= 400) errors.push(r.url())});
  async function audit(id,save=true) {
    // A previous click can leave the pointer over a different card after scrolling.
    await page.mouse.move(0,0);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    let file;
    if(shots && save) {
      // Framer Motion opacity transitions can outlive CSS reduced-motion rules.
      await page.waitForFunction(()=>[...document.querySelectorAll('.user-menu,.lesson-flow > *, .editorial-site, .course,.x-game-wrap')].every(e=>{
        for(let p=e; p; p=p.parentElement) if(Number(getComputedStyle(p).opacity)<.99) return false;
        return true;
      }));
      await page.evaluate(()=>Promise.all(Array.from(document.images)
        .filter(i=>i.loading!=='lazy' || i.complete)
        .map(i=>i.decode().catch(()=>{}))));
      file = String(width)+'-'+id+'.png';
      await page.screenshot({path:join(out,file),animations:'disabled',caret:'hide'});
    }
    const result = await page.evaluate(inspectDesign);
    report.push({id,width,height,file,...result});
    if(!recording && result.failures.length) console.warn(width,id,result.failures.join('; '));
  }
  async function align(selector) {
    await page.locator(selector).first().evaluate(element=>{
      const top = document.querySelector('.topbar')?.getBoundingClientRect().height || 0;
      window.scrollBy({top: element.getBoundingClientRect().top - top - 16,behavior:'instant'});
    });
  }
  await page.goto(base);
  await ready('.gate-form input');
  await audit('01-login');
  await page.locator('.gate-form input').fill('Motion Lab');
  await page.locator('.gate-form button[type=submit]').click();
  await ready('.lesson-row');
  await audit('02-home');
  await page.locator('.user-chip').click();
  await page.getByRole('menuitem',{name:'Сменить профиль'}).waitFor();
  await audit('03-menu');
  await page.getByRole('menuitem',{name:'Сменить профиль'}).click();
  const modal = page.getByRole('dialog',{name:'Сменить профиль'});
  await modal.waitFor();
  await audit('04-profile');
  await byButton('Отмена').click();
  await modal.waitFor({state:'hidden'});
  await align('.program');
  await audit('05-program');
  await align('.footer');
  await audit('06-footer');
  await page.locator('.lesson-row').first().click();
  if (height>400) {
    for(const lesson of ALL_LESSONS) {
      if(lesson.globalNumber>1) await page.evaluate(id=>{location.hash='#/lesson/'+id},lesson.id);
      await page.getByRole('heading',{name:lesson.title,level:1,exact:true}).waitFor();
      await ready('.editorial-demonstration .demo-card');
      const sample = [1,8,14,17,23,26].includes(lesson.globalNumber);
      await audit('07-lesson-'+lesson.id,sample);
      if(lesson.globalNumber!==1) continue;
      if(!desktop) {
        await page.locator('.drawer-fab').click();
        await ready('dialog.drawer-dialog[open] .outline');
        await audit('08-outline');
        await page.keyboard.press('Escape');
      }
      for(const [name,selector] of [['09-knobs','.demo-card'],['10-explanation','.editorial-explanation'],['11-task','.task-panel']]){
        await align(selector);
        await audit(name);
      }
      await page.locator('.task-actions button').click();
      await ready('.note-card');
      await align('.task-actions');
      await audit('12-hint');
      await page.locator('.task-complete-row button').click();
      await ready('.task-complete-row .badge-success');
      await align('.complete-card');
      await audit('13-complete');
    }
  }
  await page.getByRole('link',{name:'Праздничная карта',exact:true}).click();
  await ready('.winter-town[data-city-renderer] .town-pin');
  if (desktop && await page.locator('.winter-town[data-quality=full]').count()) {
    await ready('.winter-town[data-city-ready=yes]');
  }
  await audit('14-town');
  await byButton('Меню').click();
  await ready('dialog[open].town-overlay');
  await audit('15-game-menu');
  await page.getByRole('dialog',{name:'Игровое меню'}).getByRole('button',{name:'Настройки',exact:true}).click();
  await page.getByRole('dialog',{name:'Настройки',exact:true}).waitFor();
  await audit('16-settings');
  await page.keyboard.press('Escape');
  for(const [name,selector,id] of [
    ['Дом Санты','.town-house-card','17-santa'],
    ['Color Sense','.x-csense-card','18-sense'],
    ['Color Gessr','.cg-dock','19-gessr'],
    ['Figma Airlines','.ai-tools','20-airlines'],
  ]) {
    await byButton(name).first().click();
    await ready(selector);
    if (name==='Figma Airlines') await ready('[data-aircraft]');
    await audit(id);
    if(name.startsWith('Color ')) {
      await page.getByRole('button',{name: 'Тренировка без таймера'}).click();
      await ready(name==='Color Sense' ? '.x-csense-board' : '.cg-hex input');
      await audit(id+'-practice');
    }
    if(name==='Figma Airlines') {
      await byButton('Открыть миссии').click();
      await page.getByRole('dialog',{name:'Маршрут полёта'}).waitFor();
      await audit(id+'-missions');
      await page.keyboard.press('Escape');
      await page.getByRole('dialog',{name:'Маршрут полёта'}).waitFor({state:'hidden'});
    }
    await page.getByRole('link',{name:'К карте',exact:true}).click();
    await ready('.winter-town .town-pin');
  }
  await page.close();
  console.log(width+'×'+height+': '+report.filter(r=>r.width===width).length+' states.');
}
try {
  for(const [width,height] of sizes) {
    if(process.env.PAIT_DESIGN_WIDTHS && !process.env.PAIT_DESIGN_WIDTHS.split(',').includes(String(width))) continue;
    await visit(width,height);
  }
  assert.ok(report.length);
} finally {
  await browser.close();
  await new Promise(r=>host.httpServer.close(r));
  await writeFile(join(out,'design-inventory.json'), JSON.stringify(report,null,2));
}
const violations = report.flatMap(r=>r.failures.map(f=>r.width+' / '+r.id+': '+f));
await writeFile(join(out,'design-issues.txt'), violations.join('\n')+'\n');
console.log(report.length+' states; '+report.filter(r=>r.file).length+' captures; '+violations.length+' deviations. Artifacts: '+out);
assert.deepEqual(errors,[]);
if(!recording) assert.equal(violations.length,0,violations.slice(0,30).join('\n'));
