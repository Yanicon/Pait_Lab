import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';

const list=(await build({entryPoints:['src/christmas/mapMusicTracks.ts'],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { MAP_MUSIC }=await import('data:text/javascript;base64,'+Buffer.from(list).toString('base64'));
assert.equal(MAP_MUSIC.length,3);
assert.equal(new Set(MAP_MUSIC.map(t=>t.filename)).size,3);
assert.ok(MAP_MUSIC.every(t=>t.license==='CC0 1.0'&&t.author&&t.source.startsWith('https://')));
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=user-gesture-required']});
try {
  for(const [w,h] of [[1440,900],[390,844]]){
    const page=await browser.newPage({viewport:{width:w,height:h},hasTouch:w<500,reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);
    const faults=[],loads=[];
    page.on('pageerror',err=>faults.push(err.message));
    page.on('request',req=>{if(req.url().includes('/christmas/music/')&&req.url().endsWith('.mp3')) loads.push(req.url());});
    page.on('response',resp=>{if(resp.url().startsWith(base) && resp.status()>=400) faults.push(resp.url());});
    await page.goto(base+'#/games');
    await page.locator('.gate-form input').fill('Музыка QA');
    await page.locator('.gate-form button[type=submit]').click();
    await page.locator('.winter-town[data-city-ready=yes]').waitFor();
    const audio=page.locator('audio[data-town-music]');
    assert.equal(await audio.getAttribute('src'),null);
    const menu=page.getByRole('button',{name:'Меню',exact:true});
    const settings=page.getByRole('button',{name:'Настройки',exact:true});
    const music=page.getByRole('checkbox',{name:'Музыка на карте',exact:true});
    async function openSettings() {await menu.click();await settings.click();await music.waitFor();}
    async function song(index) {
      await page.waitForFunction(filename=>{
        const el=document.querySelector('audio[data-town-music]');
        return el?.currentSrc.endsWith('/'+filename)&&!el.paused&&el.readyState>=2&&el.currentTime>.08;
      }, MAP_MUSIC[index].filename);
    }
    await openSettings();
    assert.equal(await music.isChecked(),false);
    assert.deepEqual(loads,[]);
    const credits=page.locator('.town-music-credits');
    const toggle=credits.getByText('Мелодии и лицензии',{exact:true});
    await toggle.click();
    assert.equal(await credits.getByRole('link',{name:'CC0 1.0',exact:true}).count(),3);
    await toggle.click();
    await music.click();
    await song(0);
    for(const i of [1,2,0]){
      await audio.evaluate(el=>el.dispatchEvent(new Event('ended')));
      await song(i);
    }
    assert.ok(MAP_MUSIC.every(item=>loads.some(url=>url.endsWith('/'+item.filename))));
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').waitFor({state:'hidden'});
    await page.getByRole('button',{name:'Дом Санты',exact:true}).click();
    await page.waitForURL(/santa-house$/);
    await page.waitForFunction(()=>document.querySelector('audio[data-town-music]')?.paused);
    await page.getByRole('link',{name:'К карте',exact:true}).click();
    await song(0);

    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(()=>document.querySelector('audio[data-town-music]')?.paused);
    await page.evaluate(()=>{
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await song(0);
    await openSettings();
    await music.click();
    await page.waitForFunction(()=>document.querySelector('audio[data-town-music]')?.paused);
    await music.click();
    await song(0);
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('.winter-town[data-city-ready=yes]').waitFor();
    assert.equal(await audio.getAttribute('src'),null,'Saved consent does not bypass the first gesture after reload');
    await page.locator('#x-page-title').click();
    await song(0);
    await page.getByRole('link',{name:'PAIT Lab',exact:true}).click();
    await page.locator('.program').waitFor();
    assert.equal(await audio.count(),0);
    assert.deepEqual(faults,[]);
    console.log(w+': opt-in, three decoded tracks, sequence, tab and route pause, gesture after reload, cleanup');
    await page.close();
  }
} finally {
  await browser.close();
  await new Promise(resolve=>host.httpServer.close(resolve));
}
