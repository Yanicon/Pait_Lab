import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { extname,resolve,sep } from 'node:path';
import { chromium } from 'playwright';
import { build } from 'esbuild';
const dist=resolve('dist'), mount='/Pait_Lab/';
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
const js=(await build({entryPoints:['src/data/course.ts'],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { ALL_LESSONS }=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
assert.equal(ALL_LESSONS.length,30);
const app=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'],executablePath:process.env.PAIT_CHROMIUM||undefined});
const shots=process.env.PAIT_TEST_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
async function open(page){
  await page.goto(base+'#/lesson/basics-2');
  await page.locator('.gate-form input').fill('Recheck Dot');
  await page.locator('.gate-form button[type=submit]').click();
  await page.getByRole('heading',{name:ALL_LESSONS[1].title,level:1,exact:true}).waitFor();
}
try{
  const variants=[[320,568],[390,844],[768,900],[1440,900]];
  for(const [width,height] of variants){
    const c=await app.newContext({viewport:{width,height},reducedMotion:'reduce'}), page=await c.newPage();
    const errors=[],bad=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)bad.push(x.url());});
    await open(page);
    for(const lesson of ALL_LESSONS){
      await page.evaluate(id=>{location.hash='#/lesson/'+id;},lesson.id);
      await page.getByRole('heading',{name:lesson.title,level:1,exact:true}).waitFor();
      await page.locator('.editorial-demonstration .demo-card').first().waitFor();
      assert.equal(await page.getByRole('heading',{name:'Где применить',exact:true}).count(),1);
      assert.equal(await page.getByRole('heading',{name:'План работы',exact:true}).count(),1);
      assert.ok(await page.locator('.agent-prompt').count());
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),lesson.id+' '+width);
      if(shots&&[1,8,14,26].includes(lesson.globalNumber))await page.screenshot({path:shots+'/lesson-'+lesson.globalNumber+'-'+width+'.png',animations:'disabled'});
    }
    await page.reload();
    await page.getByRole('heading',{name:ALL_LESSONS.at(-1).title,level:1,exact:true}).waitFor();
    assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
    await c.close();
    console.log('30 lessons /',width,'px');
  }
  const p=await app.newPage({viewport:{width:1360,height:900},reducedMotion:'reduce'}),resources=[];
  p.on('response',r=>resources.push(r.url()));
  await open(p);
  const profile=p.getByRole('button',{name:'Профиль: Recheck Dot',exact:true});
  await profile.press('Enter');
  const switchProfile=p.getByRole('menuitem',{name:'Сменить профиль',exact:true});
  await switchProfile.waitFor();
  await p.waitForFunction(()=>document.activeElement?.textContent?.trim()==='Сменить профиль');
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(()=>document.activeElement?.textContent?.trim()),'Выйти');
  await p.keyboard.press('Home');await p.keyboard.press('Enter');
  const switchDialog=p.getByRole('dialog',{name:'Сменить профиль'});
  await switchDialog.getByRole('textbox').fill('Alternate Profile');
  await switchDialog.getByRole('button',{name:'Отмена',exact:true}).click();
  await profile.waitFor();
  await profile.click();await switchProfile.click();
  const field=switchDialog.getByRole('textbox');await field.fill('Alternate Profile');await field.press('Enter');
  await p.getByRole('button',{name:'Профиль: Alternate Profile',exact:true}).waitFor();
  assert.ok(!resources.some(x=>x.includes('/Plaza3D-')));
  await p.getByRole('link',{name:'Праздничная карта',exact:true}).click();
  const town=p.locator('.winter-town[data-city-ready=yes][data-train-art=blender]');await town.waitFor();
  assert.ok(resources.some(x=>x.includes('/night/night-village-53-wide-full.webp')));
  assert.ok(!resources.some(x=>x.includes('/Plaza3D-')));
  const canvas=town.locator('.town-actors');
  const unadorned=await canvas.screenshot();
  assert.deepEqual(await canvas.screenshot(),unadorned,'reduced motion is static');
  if(shots)await p.screenshot({path:shots+'/plaza-desktop.png'});
  const go=async path=>p.evaluate(v=>{location.hash='#/games/'+v;},path);
  await go('santa-house');
  const card=p.locator('.santa-room-card');
  await card.waitFor({state:'attached'});
  const greeting=await card.getAttribute('data-greeting');
  assert.equal(await p.locator('.santa-house input,.santa-house dialog,.santa-house canvas').count(),0);
  await p.getByRole('button',{name:'Послушать Санту'}).waitFor();
  await p.reload();
  await card.waitFor({state:'attached'});
  assert.equal(await card.getAttribute('data-greeting'),greeting);
  await p.setViewportSize({width:320,height:256});
  await go('color-gessr');
  await p.getByRole('button',{name:'Тренировка без таймера'}).click();
  assert.equal(await p.locator('.cg-counter').getByText('Без таймера').count(),1);
  const code=p.getByRole('textbox',{name:'HEX',exact:true});
  await code.fill('junk');assert.ok(await p.getByRole('button',{name:'Подтвердить'}).isDisabled());
  await p.locator('#cg-hex-error').waitFor();
  await code.fill('#123456');await p.getByRole('button',{name:'Подтвердить'}).click();
  await p.getByRole('heading',{name:'Сверка образцов'}).waitFor();
  await go('figma-airlines');
  const missions=p.getByRole('button',{name:'Открыть миссии',exact:true});
  await missions.press('Enter');
  const d=p.getByRole('dialog',{name:'Маршрут полёта'});await d.waitFor();
  for(let i=0;i<8;i++){await p.keyboard.press('Tab');assert.ok(await d.evaluate(x=>x.contains(document.activeElement)||document.activeElement===document.body));}
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>document.activeElement?.getAttribute('data-flight-opener')==='missions');
  await p.setViewportSize({width:390,height:844});await go('color-sense');
  await p.getByRole('button',{name:'Тренировка без таймера'}).click();
  for(let i=0;i<10;i++){
    const answer=p.getByRole('button',{name:/другая$/});
    await p.waitForFunction(()=>document.querySelector('.x-csense-tile')?.getAttribute('aria-disabled')==='false');
    await answer.click();
  }
  await p.getByRole('heading',{name:'Тренировка завершена'}).waitFor();
  await p.getByLabel('0 из 120 звёзд').waitFor();
  await p.setViewportSize({width:1360,height:900});
  await p.evaluate(()=>{
    const session=JSON.parse(localStorage.getItem('pait-lab-next:motionlab.session.v1'));
    const key='pait-lab-next:winter-town/score-v1/'+encodeURIComponent(session.id);
    const book=JSON.parse(localStorage.getItem(key)??'{}');book.sense={...(book.sense??{}),best:30};
    localStorage.setItem(key,JSON.stringify(book));
    location.hash='#/games';
  });
  await p.reload();
  const adorned=p.locator('.winter-town[data-city-plaza=baked][data-city-stars="45"] .town-actors');
  await adorned.waitFor();
  assert.notDeepEqual(await adorned.screenshot(),unadorned,'earned progress actually changes the live decorations above the baked plaza');
  if(shots)await p.screenshot({path:shots+'/plaza-progress.png'});
  await p.close();
  const fallback=await app.newPage({viewport:{width:1360,height:900},reducedMotion:'reduce'});
  await fallback.route('**/christmas/night/night-village-*.webp',r=>r.abort());
  await fallback.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl'||type==='webgl2'?null:original.call(this,type,...args);};});
  await open(fallback);await fallback.getByRole('link',{name:'Праздничная карта',exact:true}).click();
  const alt=fallback.locator('.winter-town[data-city-plaza=fallback][data-city-renderer=canvas-iso]');await alt.waitFor();
  await alt.getByRole('button',{name:'Color Sense',exact:true}).click();
  await fallback.getByRole('heading',{name:'Color Sense',level:1,exact:true}).waitFor();
  console.log('Night city motion/progress/fallback, Santa greeting, short-screen picker, untimed practice and keyboard dialog verified.');
}finally{await app.close();await new Promise(r=>server.close(r));}
