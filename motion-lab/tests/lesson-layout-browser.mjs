// Run from motion-lab after npm run build with Playwright available.
// PAIT_CHROMIUM=/path/to/chromium PAIT_LAYOUT_DIR=/tmp/layout node tests/lesson-layout-browser.mjs
// PAIT_LAYOUT_RECORD=1 records known baseline shifts without asserting them away.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';
import { anchorsFor, readAnchors } from './lesson-layout-anchors.mjs';

const out=resolve(process.env.PAIT_LAYOUT_DIR??resolve(tmpdir(),'pait-layout'));
const tolerance=.75; // CSS pixels; tolerates layout rounding, not pixel jumps.
const widths=[[1440,900],[768,900],[390,844],[320,568]]
  .filter(([w])=>(process.env.PAIT_LAYOUT_WIDTHS??'1440,320').split(',').includes(String(w)));
const text=(await build({entryPoints:['src/data/course.ts'],bundle:true,format:'esm',write:false})).outputFiles[0].text;
const { ALL_LESSONS }=await import('data:text/javascript;base64,'+Buffer.from(text).toString('base64'));
assert.equal(ALL_LESSONS.length,30);
const lessons=ALL_LESSONS.filter(lesson=>!process.env.PAIT_LAYOUT_LESSONS||
  process.env.PAIT_LAYOUT_LESSONS.split(',').includes(String(lesson.globalNumber)));
assert.ok(widths.length && lessons.length);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage']});
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const checks=[], errors=[];
async function visit(width,height) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.url().startsWith(base) && r.status()>=400) errors.push(r.url())});
  const demo=page.locator('.editorial-demonstration .demo-card').first();
  const scene=demo.locator('.demo-scene');
  const controls=demo.locator(':scope > .demo-controls');
  const idle=()=>page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  });
  await page.clock.install(); // Fast-forward only operation timers; measure real rendered bounds.
  await page.goto(base);
  await page.locator('.gate-form input').fill('Motion Lab QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.lesson-row').first().click();

  for (const lesson of lessons) {
    const n=lesson.globalNumber;
    await page.evaluate(id=>{location.hash='#/lesson/'+id},lesson.id);
    await page.getByRole('heading',{name:lesson.title,level:1,exact:true}).waitFor();
    await scene.waitFor();
    await idle();
    const matrix=anchorsFor(n);
    const origin=await demo.evaluate(readAnchors,matrix);
    assert.ok(Object.keys(origin).length>=4, 'Demo anchors missing, lesson '+n);
    const changes=new Map();
    let actions=0,samples=0;
    async function sample(action) {
      await idle();
      samples++;
      const got=await demo.evaluate(readAnchors,matrix);
      for(const [key,expected] of Object.entries(origin)) {
        if(!got[key]) {
          changes.set(key,{level:Infinity,action,detail:key+' was removed or hidden'});
          continue;
        }
        // Compare role-specific axes, never the transient ink extent of a readout.
        for(const [axis,value] of Object.entries(expected)) {
          const delta=got[key][axis]-value;
          if(Math.abs(delta)>tolerance && (changes.get(key+'/'+axis)?.level??0)<Math.abs(delta)) {
            changes.set(key+'/'+axis,{level:Math.abs(delta),action,detail:`${key} ${axis} changed ${delta.toFixed(2)} px`});
          }
        }
      }
    }
    const change=async(action,doIt)=>{await doIt();actions++;await sample(action);};
    const select=async(btn,description)=>{
      if(await btn.isVisible() && await btn.isEnabled())
        await change(description,()=>btn.press('Enter'));
    };
    const slider=async(input,keys)=>{
      if(!await input.isEnabled()) return;
      for(const k of keys) {
        const before=await input.inputValue();
        await input.press(k);
        if(await input.inputValue()!==before) {actions++;await sample('slider '+await input.getAttribute('aria-label')+' '+k);}
      }
    };
    const screenshot=async suffix=>{
      if(process.env.PAIT_LAYOUT_SHOTS!=='1' || n!==15 || ![1440,390,320].includes(width)) return;
      const stage=demo.locator('.demo-stage');
      await stage.scrollIntoViewIfNeeded();
      await stage.screenshot({path:out+'/lesson15-'+width+'-'+suffix+'.png',caret:'hide'});
    };
    // Sweep each visible mode; changing a mode can deliberately replace a parameter.
    for(const modeGroup of await controls.locator('.seg').all()) {
      for(const item of await modeGroup.getByRole('radio').all()) {
        if(await item.getAttribute('aria-checked')==='true') continue;
        await change('mode '+(await item.innerText()).trim(),()=>item.click());
        assert.equal(await item.getAttribute('aria-checked'),'true');
      }
    }
    for(const toggle of await controls.locator('button.stage-chip').all()) {
      await select(toggle,'toggle '+await toggle.innerText());
      await select(toggle,'restore '+await toggle.innerText());
    }
    for(const input of await controls.locator('input[type=range]:not(.scrub)').all())
      await slider(input,['Home','End']);
    const timeline=controls.locator('.scrub');
    if(await timeline.count()) await slider(timeline,['Home','ArrowRight','End']);
    for(const button of await controls.locator('.play-btn,.demo-action').all()) {
      await select(button,'start '+((await button.getAttribute('aria-label'))??await button.innerText()));
      await sample('playback frame');
    }

    if(n===11) {
      const button=scene.getByRole('button',{name:'Живая кнопка'});
      await button.hover();await sample('hover');
      await page.mouse.down();await sample('active');
      await page.mouse.up();
      await page.mouse.move(0,0);await button.focus();await sample('focus');
    } else if(n===15) {
      const like=scene.locator('button[aria-pressed]').first();
      await screenshot('idle');
      await change('128 → 129',()=>like.click());
      assert.equal(await like.getAttribute('aria-pressed'),'true');
      await sample('heart pulse');
      // Keep the frame while the icon is already filled, after the pop.
      await page.clock.fastForward(720);await sample('129 settled');
      await screenshot('liked');
      await change('129 → 128',()=>like.click());
      assert.equal(await like.getAttribute('aria-pressed'),'false');
    } else if([12,13,14,16,18,19].includes(n)) {
      const button=scene.getByRole('button').first();
      if(n===14) {
        const mode=controls.locator('.seg').getByRole('radio').first();
        if(await mode.getAttribute('aria-checked')!=='true') await change('text and icon mode',()=>mode.click());
      }
      await select(button,'scene button initial state');
      if(n===12) {
        // Accumulate a second digit, without expecting the ripple/brightness to stop.
        for(let i=1;i<10;i++) await button.press('Enter');
        await sample('two-digit tap count');
      }
      if(n===13) {
        await select(button,'retry while loading');
        await page.clock.fastForward(2100);await sample('load complete');
      }
      if(n===14) {
        await page.clock.fastForward(1450);await sample('success');
        await page.clock.fastForward(2600);await select(button,'opposite operation');
        await page.clock.fastForward(1450);await sample('error');
      }
    } else if(n===24) {
      for(const button of await scene.getByRole('button').all())
        await select(button,'accordion heading '+await button.innerText());
    } else if(n>=26) {
      const choices=scene.getByRole('button').filter({hasText:n===28?/Открыть/:n===30?/Открыть детали/:/.+/});
      if(await choices.first().isVisible()) {
        await select(choices.first(),'enter nested screen');
        const back=scene.getByRole('button',{name:/Назад|Отмена|Закрыть/i}).first();
        if(await back.isVisible()) await select(back,'return from nested screen');
        else if(n===28) {await page.keyboard.press('Escape');await sample('dismiss overlay');}
      }
    }
    assert.ok(actions>0, 'No state changed, lesson '+n);
    const deviations=[...changes.values()].map(({action,detail})=>action+': '+detail);
    if(deviations.length) console.warn(width,n,lesson.id,deviations.join('; '));
    checks.push({width,height,lesson:n,id:lesson.id,actions,samples,anchors:Object.keys(origin).length,deviations});
  }
  await page.close();
  console.log(width+': '+lessons.length+' lessons inspected');
}
try {for(const [width,height] of widths) await visit(width,height);}
finally {
  await browser.close();
  await new Promise(r=>host.httpServer.close(r));
  await writeFile(resolve(out,'lesson-layout.json'),JSON.stringify(checks,null,2));
}
assert.deepEqual(errors,[]);
const failed=checks.filter(check=>check.deviations.length);
console.log(`${checks.length} lesson/viewports, ${checks.reduce((sum,c)=>sum+c.actions,0)} actions, ${checks.reduce((sum,c)=>sum+c.samples,0)} samples, ${failed.length} with drift.`);
if(process.env.PAIT_LAYOUT_RECORD!=='1') assert.equal(failed.length,0);
