import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const cwd = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port=process.env.FACTORY_TEST_PORT??'4291';
const url='http://127.0.0.1:'+port+'/';
const server = spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',port,'--strictPort'],{cwd,stdio:'ignore'});
let browser;
try {
  for(let i=0;;i++){
    if(i>90) throw Error('Vite did not start');
    try{if((await fetch(url)).ok)break;}catch{}
    await new Promise(resolve=>setTimeout(resolve,150));
  }
  browser=await chromium.launch({executablePath:process.env.CHROMIUM??undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const run=async(isMobile)=>{
    const context=await browser.newContext({viewport:{width:isMobile?320:1440,height:isMobile?568:900},isMobile,hasTouch:isMobile,reducedMotion:'reduce'});
    const page=await context.newPage();
    page.setDefaultTimeout(7500);
    const errors=[];page.on('pageerror',err=>errors.push(err.message));
    const press=async(locator)=>isMobile?locator.tap():locator.click();
    await page.goto(url);
    await page.locator('.gate-form input').fill(isMobile?'Factory Touch':'Factory Desktop');
    await press(page.locator('.gate-form button[type=submit]'));
    await press(page.getByRole('link',{name:'Зимние игры',exact:true}));
    await press(page.locator('.x-locations-nav').getByRole('button',{name:'Фабрика подарков',exact:true}));
    await press(page.locator('a[href="#/games/design-factory"]:visible').last());
    await page.locator('.xf-factory').waitFor();
    assert.match(await page.locator('.xf-dock').innerText(),/ИЗ 10/);
    await page.clock.install();
    await press(page.getByRole('button',{name:'Начать смену'}));
    const root=page.locator('.xf-factory');
    const qa=page.locator('.xf-action-bar');
    const details=()=>qa.getByRole('button',{name:'Проверить QA'});
    const gotoTab=async(name)=>{await press(root.locator('.xf-work-tabs').getByRole('button',{name,exact:true}));};
    const focusCheck=async()=>{
      await gotoTab('Свойства');
      const target=root.getByRole('checkbox',{name:'Видимый фокус'});
      for(let i=0;i<5 && !await target.isVisible();i++) await press(root.getByRole('button',{name:'Следующая страница'}));
      await target.check();
    };
    const add=async(name)=>{
      await root.getByRole('searchbox',{name:'Найти компонент'}).fill(name);
      const label=root.locator('.xf-components button>span').getByText(name,{exact:true});
      await press(label);
    };
    const station=async(name,ms)=>{await press(qa.getByRole('button',{name,exact:true}));await page.clock.runFor(ms);};
    const due=async()=>{
      const report=await page.locator('.xf-factory').evaluate(el=>{const r=el.getBoundingClientRect();const panel=el.querySelector('.xf-dock');const bounds=panel.getBoundingClientRect(),hud=el.querySelector('.xf-hud')?.getBoundingClientRect();return [document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight,Math.round(bounds.bottom-r.bottom),Math.round(r.top-bounds.top),Math.round(r.height),Math.round(r.bottom-innerHeight),hud&&hud.right>bounds.left&&hud.left<bounds.right?Math.round(hud.bottom-bounds.top):0];});
      assert(report[0]<=1 && report[1]<=1 && report[2]<=1 && report[3]<=1 && report[4]>180 && report[5]<=1 && report[6]<=1,'Factory clipped or scrolled: '+report);
    };
    if(!isMobile){
      for(const [width,height] of [[390,844],[320,568],[568,320],[700,300],[1440,900]]){
        await page.setViewportSize({width,height});
        for(const tab of ['Бриф','Детали','Свойства','QA']){await gotoTab(tab);await due();}
      }
    }
    await gotoTab('Детали');
    await add('Заголовок');
    await gotoTab('Свойства');
    await station('Запустить сборку',2800);
    await press(details());
    await page.clock.runFor(4200);
    assert.match(await root.locator('.xf-qa ul').innerText(),/Не хватает/);
    await gotoTab('Детали');
    await add('Список');await add('Основная кнопка');
    await gotoTab('Свойства');
    await focusCheck();
    await station('Запустить сборку',3500);
    await station('Проверить QA',4100);
    await station('Упаковать подарок',3500);
    await press(qa.getByRole('button',{name:'Передать в разработку',exact:true}));
    await due();
    await press(root.locator('.xf-hud button'));
    const time=await root.locator('.xf-hud strong').first().innerText();
    await page.clock.runFor(4500);
    assert.equal(await root.locator('.xf-hud strong').first().innerText(),time);
    await due();
    await page.reload();await root.waitFor();
    await root.getByRole('heading',{name:'Лента на паузе'}).waitFor();
    assert.equal(await root.locator('.xf-hud strong').first().innerText(),time);
    await press(root.locator('.xf-hud button'));
    async function ship(names, spacing, now) {
      await page.clock.runFor(now);
      await gotoTab('Детали');
      for(const name of names)await add(name);
      await gotoTab('Свойства');
      await focusCheck();
      await gotoTab('Свойства');
      await root.getByLabel('Отступ',{exact:true}).selectOption(String(spacing));
      await station('Запустить сборку',3800);
      await station('Проверить QA',4200);
      await station('Упаковать подарок',3600);
      await press(qa.getByRole('button',{name:'Передать в разработку',exact:true}));
      await due();
    }
    await ship(['Заголовок','Имя','Основная кнопка'],8,5000);
    await ship(['Заголовок','Поле даты','Основная кнопка'],24,7500);
    await ship(['Заголовок','Поиск','Список'],16,7500);
    await root.getByRole('heading',{name:'Смена завершена',exact:true}).waitFor();
    assert.equal(await root.locator('.x-result .x-stars').getAttribute('aria-label'),'3 из 3 звёзд');
    await press(root.getByRole('button',{name:'Улучшения',exact:true}));
    const upgrade=root.locator('.xf-shop');
    await press(upgrade.getByRole('button',{name:/Улучшить/}));
    assert.match(await upgrade.innerText(),/1 \/ 3/);
    assert.match(await root.locator('.xf-shop .xf-caption').innerText(),/8 ГАЕК/);
    await due();
    await page.reload();await root.waitFor();
    assert.equal(await root.locator('.x-result .x-stars').getAttribute('aria-label'),'3 из 3 звёзд');
    await press(root.getByRole('button',{name:'Следующий этап',exact:true}));
    assert.equal(await root.getByRole('heading',{name:'Фабрика компонентов'}).count(),1);
    assert.deepEqual(errors,[]);
    console.log(isMobile?'Factory 320px touch':'Factory desktop','entry, QA correction, pipeline, gold, gears, upgraded station, pause, draft & result persistence and shift unlock passed');
    await context.close();
  };
  await run(false);
  await run(true);
} finally {await browser?.close();server.kill();}
