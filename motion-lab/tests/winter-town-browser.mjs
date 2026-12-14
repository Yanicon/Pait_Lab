import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const mount='/Pait_Lab/',dist=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://127.0.0.1').pathname;if(!path.startsWith(mount))throw Error();
    const file=resolve(dist,decodeURIComponent(path.slice(mount.length))||'index.html');
    if(!file.startsWith(dist+sep))throw Error();
    const body=await readFile(file);res.setHeader('content-type',types[extname(file)]??'application/octet-stream');res.end(body);
  }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+mount;
const b=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'],...(process.env.PAIT_CHROMIUM?{executablePath:process.env.PAIT_CHROMIUM}:{})});
const page=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
const allErrors=[], missing=[];
page.on('pageerror',err=>allErrors.push(err.message));
page.on('response',resp=>{if(resp.status()>=400&&resp.url().startsWith(base))missing.push(resp.url());});
const start='Christmas Color QA';
const nav=async(slug, title)=>{
  await page.evaluate(hash=>{location.hash=hash;},'#/games'+(slug?'/'+slug:''));
  await page.getByRole('heading',{name:title,level:1,exact:true}).waitFor();
  await page.locator('.x-game-wrap > *').first().waitFor();
};
const noScroll=async label=>{
  await page.evaluate(async()=>{ await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); });
  const fit=await page.evaluate(()=>{
    const r=document.documentElement,s=document.querySelector('.x-immersive').getBoundingClientRect(),d=document.querySelector('dialog[open]');
    return {doc:[r.scrollWidth,r.scrollHeight],vp:[innerWidth,innerHeight],r:[s.width,s.height],scroll:[scrollX,scrollY],modal:d?[d.scrollHeight-d.clientHeight,d.scrollWidth-d.clientWidth]:[0,0]};
  });
  assert.ok(fit.vp.every((n,i)=>n>=fit.doc[i]-2&&Math.abs(n-fit.r[i])<=2&&fit.scroll[i]===0&&fit.modal[i]<=2),label+' '+JSON.stringify(fit));
};
const openMenu=async child=>{
  await page.getByRole('button',{name:'Меню',exact:true}).click();
  if(child)await page.getByRole('dialog',{name:'Игровое меню'}).getByRole('button',{name:child,exact:true}).click();
};
const oldSlugs=['santa-startup','ux-express','design-factory'];
try{
  await page.goto(base);
  await page.locator('.gate-form input').fill(start);
  await page.locator('.gate-form button[type=submit]').click();
  await page.getByRole('link',{name:'Праздничная карта'}).click();
  await page.getByRole('heading',{name:'Зимний город',level:1}).waitFor();
  for(const [label,name] of [['Дом Санты','Дом Санты'],['Color Sense','Color Sense'],['Color Gessr','Color Gessr'],['Figma Airlines','Figma Airlines']]){
    const button=page.getByRole('button',{name:label,exact:true}).first();
    await button.waitFor();
    await button.press('Enter');
    await page.getByRole('heading',{name,level:1,exact:true}).waitFor();
    await page.getByRole('link',{name:'К карте',exact:true}).click();
    await page.getByRole('heading',{name:'Зимний город',level:1,exact:true}).waitFor();
  }
  for(const slug of oldSlugs){
    await page.evaluate(s=>{location.hash='#/games/'+s;},slug);
    await page.waitForFunction(()=>location.hash==='#/games',{},{timeout:2000});
  }
  const screens=[['','Зимний город'],['santa-house','Дом Санты'],['color-sense','Color Sense'],['color-gessr','Color Gessr'],['figma-airlines','Figma Airlines']];
  const sizes=[[1440,900],[768,900],[390,844],[320,568],[568,320]];
  for(const [slug,name] of screens){
    await nav(slug,name);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});await page.mouse.wheel(0,800);await noScroll(name+':'+width+'×'+height);
      if(width===320||height===320){
        for(const section of ['Настройки','Мой прогресс','Рейтинг','Достижения','Помощь']){
          await openMenu(section);await noScroll(name+' '+section+':'+width+'×'+height);await page.keyboard.press('Escape');
        }
      }
    }
  }
  console.log('City, four destinations and all common menus fit five viewports; retired routes return to city.');
  await page.setViewportSize({width:320,height:568});
  await nav('santa-house','Дом Санты');
  const greeting=page.getByRole('heading',{name:'С Новым годом и Рождеством!',exact:true});
  await greeting.waitFor();
  await page.getByRole('heading',{name:'Совет дизайнерам на 2027 год',exact:true}).waitFor();
  assert.equal(await page.locator('.town-house button, .town-house input, .town-house dialog').count(),0);
  const old=await page.evaluate(()=>{
    const profile=JSON.parse(localStorage.getItem('pait-lab-next:motionlab.session.v1')).id;
    const key='pait-lab-next:winter-town/score-v1/'+encodeURIComponent(profile);
    const value=JSON.stringify({...JSON.parse(localStorage.getItem(key)??'{}'),mail:3,parcel:true});
    localStorage.setItem(key,value);return {key,value};
  });
  await page.reload();
  await greeting.waitFor();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),old.key),old.value,
    'Viewing the greeting must preserve legacy wish and parcel data');
  await nav('color-sense','Color Sense');
  await page.getByRole('button',{name:'Начать игру'}).click();
  const tiles=page.getByRole('button',{name:/^Плитка \d+$/});
  assert.equal(await tiles.count(),4);
  const colors=await tiles.evaluateAll(all=>all.map(x=>getComputedStyle(x).backgroundColor));
  const odd=colors.findIndex(c=>colors.filter(x=>x===c).length===1);
  assert.notEqual(odd,-1);
  await tiles.nth(odd).click();
  await page.locator('.x-csense-board[data-size="3"]').waitFor();
  await openMenu();
  const timer=page.locator('.x-csense-timer [role=timer]');
  const remaining=await timer.textContent();await page.waitForTimeout(1200);
  assert.equal(await timer.textContent(),remaining,'Color Sense timer pauses in the map menu');
  await page.keyboard.press('Escape');
  for(let i=0;i<8;i++){
    if(!await tiles.count())break;
    await page.waitForFunction(()=>!document.querySelector('.x-csense-tile')||document.querySelector('.x-csense-tile')?.getAttribute('aria-disabled')==='false');
    const c=await tiles.evaluateAll(all=>all.map(x=>getComputedStyle(x).backgroundColor));
    const wrong=c.findIndex(color=>c.filter(x=>x===color).length>1);
    if(wrong<0)break;
    const tile=tiles.nth(wrong);
    await tile.click({timeout:2000}).catch(async e=>{if(await tiles.count())throw e;});
    await page.waitForTimeout(275);
  }
  await page.getByRole('button',{name:'Играть ещё'}).waitFor({timeout:22000});
  assert.equal(await page.locator('[data-test=sense-result-score]').textContent(),'1');
  await page.getByLabel('1 из 120 звёзд').waitFor();
  await nav('color-gessr','Color Gessr');
  await page.getByRole('button',{name:'Начать наблюдение'}).click();
  for(let n=1;n<=15;n++){
    const swatch=page.locator('.cg-target-color');
    await swatch.waitFor();
    const target=await swatch.evaluate(x=>'#'+getComputedStyle(x).backgroundColor.match(/[\d.]+/g).slice(0,3).map(v=>Number(v).toString(16).padStart(2,'0')).join(''));
    await page.getByRole('textbox',{name:'HEX',exact:true}).fill(target);
    await page.getByRole('button',{name:'Подтвердить'}).click();
    await page.getByRole('button',{name:n===15?'Итоги':'Далее →',exact:true}).click();
  }
  await page.getByRole('button',{name:'Играть снова'}).waitFor();
  await page.getByLabel('46 из 120 звёзд').waitFor();
  await noScroll('Color Gessr summaries on mobile');
  for(let i=0;i<14;i++)await page.getByRole('button',{name:'Следующий раунд'}).click();
  assert.ok(await page.getByRole('button',{name:'Следующий раунд'}).isDisabled());
  await page.getByRole('link',{name:'К карте'}).click();
  await page.reload();
  await page.getByLabel('46 из 120 звёзд').waitFor();
  await page.locator('.winter-town[data-city-stars="46"][data-city-stage="3"]').waitFor();
  await openMenu('Рейтинг');
  await page.getByRole('dialog',{name:'Рейтинг',exact:true}).getByRole('button',{name:'Color Gessr',exact:true}).click();
  await page.getByText(start,{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await openMenu('Настройки');
  await page.getByRole('checkbox',{name:'Декоративное движение'}).uncheck();
  await page.getByRole('combobox',{name:'Качество декора'}).selectOption('low');
  await page.keyboard.press('Escape');
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('.x-immersive')?.dataset.motion==='low'&&document.querySelector('.x-immersive')?.dataset.quality==='low');
  await page.evaluate(()=>{
    const id=JSON.parse(localStorage.getItem('pait-lab-next:motionlab.session.v1')).id;
    const scores='pait-lab-next:winter-town/score-v1/'+encodeURIComponent(id);
    const book=JSON.parse(localStorage.getItem(scores)); book.sense.best=30;
    localStorage.setItem(scores,JSON.stringify(book));
    const flights='pait-lab-next:christmas-release/save/'+encodeURIComponent(id);
    const other=JSON.parse(localStorage.getItem(flights)||'{}');
    localStorage.setItem(flights,JSON.stringify({...other,schemaVersion:1,playerId:id,marks:{airlines:Array.from({length:10},()=>({stars:3,score:5000}))}}));
  });
  await page.reload();
  await page.getByLabel('120 из 120 звёзд').waitFor();
  await page.locator('.winter-town[data-city-stage="6"]').waitFor();
  await openMenu();
  const diploma=page.waitForEvent('download');
  await page.getByRole('button',{name:'Скачать диплом'}).click();
  assert.equal((await diploma).suggestedFilename(),'PAIT-Lab-Zimniy-Gorod.svg');
  assert.deepEqual(allErrors,[]);assert.deepEqual(missing,[]);
  console.log('Santa greeting, unchanged legacy storage, real Color Sense round and timer pause, all 15 Color Gessr rounds at 1000, stars, settings and local ranking persist.');
}finally{await b.close();await new Promise(r=>server.close(r));}
