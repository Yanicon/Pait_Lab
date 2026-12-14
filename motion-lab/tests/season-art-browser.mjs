// Run from motion-lab after npm run build. PAIT_ART_DIR=/tmp/season node tests/season-art-browser.mjs
// PAIT_ART_RECORD=1 records a prior build (negative art assertions become evidence).
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { preview } from 'vite';
const out=resolve(process.env.PAIT_ART_DIR??resolve(tmpdir(),'pait-season-art'));
const isBaseline=process.env.PAIT_ART_RECORD==='1';
const screenshots=process.env.PAIT_ART_SHOTS==='1';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const log=[],errors=[];
await mkdir(out,{recursive:true});
try {
  for(const [width,height] of [[1440,900],[390,844],[320,568],[568,320]]) {
    if(!(process.env.PAIT_ART_WIDTHS??'1440,390').split(',').includes(String(width))) continue;
    const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    page.setDefaultTimeout(45000);
    page.on('pageerror',err=>errors.push(err.message));
    page.on('response',r=>{if(r.url().startsWith(base) && r.status()>=400) errors.push(r.url())});
    await page.goto(base);
    await page.locator('.gate-form input').fill('Motion Lab');
    await page.locator('.gate-form button[type=submit]').click();
    await page.getByRole('link',{name:'Зимние игры',exact:true}).click();
    const town=page.locator(width===1440?'.winter-town[data-city-plaza=three]':'.winter-town[data-city-renderer=canvas-iso]');
    await town.waitFor();
    assert.equal(await town.locator('.town-pin').count(),4);
    assert.equal(await town.locator('.town-actors').count(),1);
    const getLandscape=()=>town.getAttribute('data-city-landscape');
    log.push({width,height,scene:'town',landscape:await getLandscape(),plaza:await town.getAttribute('data-city-plaza')});
    if(!isBaseline) assert.equal(await getLandscape(),'valley');
    const capture=async (name,save)=>{
      await page.mouse.move(0,0);
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      });
      return page.screenshot(save?{path:resolve(out,name+'-'+width+'.png')}:{});
    };
    if(screenshots) await capture('town',true);
    for(const [pin,short,selector,dock,practice] of [
      ['Color Sense','sense','.x-csense','.x-csense-card','.x-csense-board'],
      ['Color Gessr','gessr','.cg-root','.cg-dock','.cg-hex input'],
    ]) {
      await page.getByRole('button',{name:pin,exact:true}).click();
      const root=page.locator(selector);
      await root.locator(dock).waitFor();
      for(const state of ['intro','practice']) {
        if(state==='practice') {
          await page.getByRole('button',{name:'Тренировка без таймера'}).click();
          await root.locator(practice).waitFor();
        }
        const png=await capture(short+'-'+state,screenshots);
        const info=await root.evaluate(async (el,screen)=>{
          const whole=el.getBoundingClientRect(), computed=getComputedStyle(el);
          const probe=document.createElement('span');
          probe.style.color='var(--ui-paper)';el.append(probe);
          const expected=getComputedStyle(probe).color;probe.remove();
          const colorMatches=computed.backgroundColor===expected;
          const flat=computed.backgroundImage==='none';
          const art=el.querySelectorAll('canvas,.x-csense-workshop,.x-csense-vignette,.cg-scene,.cg-vignette').length;
          const image=new Image();image.src='data:image/png;base64,'+screen;await image.decode();
          const canvas=document.createElement('canvas');
          canvas.width=image.width;canvas.height=image.height;
          const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
          const rgb=expected.match(/\d+/g).slice(0,3).map(Number);
          const exclusions=[...el.querySelectorAll('.play-surface,.x-csense-board,.cg-target')]
            .map(x=>x.getBoundingClientRect());
          const marks=[];
          // Sample the gutters too. On a phone the cards fill most of the
          // width; a desktop shadow margin can accidentally mask every pixel.
          const xs=[.0125,...Array.from({length:12},(_,i)=>.04+i*.08),.9875];
          const pad=whole.width<560?4:30;
          for (let v=.04;v<.98;v+=.08) for(const u of xs) {
            const x=Math.round(whole.x+u*whole.width),y=Math.round(whole.y+v*whole.height);
            if(exclusions.some(b=>x>=b.left-pad&&x<=b.right+pad&&y>=b.top-pad&&y<=b.bottom+pad)) continue;
            const sample=ctx.getImageData(x,y,1,1).data;
            marks.push(rgb.every((value,i)=>Math.abs(value-sample[i])<=1));
          }
          return {background:computed.backgroundColor,expected,flat,colorMatches,art,
            pixels:marks.length,mismatched:marks.filter(x=>!x).length,
            scroll:document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1};
        },png.toString('base64'));
        log.push({width,height,scene:short,state,...info});
        if(!isBaseline) {
          assert.equal(info.art,0,pin+' still renders decorative layers');
          assert.ok(info.flat&&info.colorMatches,pin+' background must use Astryx paper without a gradient');
          assert.ok(info.pixels>=3 && info.mismatched===0,pin+' visible background is not a single color: '+JSON.stringify(info));
        }
        assert.equal(info.scroll,false,pin+' requires document scrolling');
      }
      await page.getByRole('link',{name:'К карте',exact:true}).click();
      await page.locator('.winter-town .town-pin').first().waitFor();
    }
    await page.close();
  }
} finally {
  await writeFile(resolve(out,'season-art.json'),JSON.stringify(log,null,2));
  await browser.close();
  await new Promise(r=>host.httpServer.close(r));
}
assert.deepEqual(errors,[]);
assert.ok(log.length);
console.log(log.length+' town/game states verified.');
