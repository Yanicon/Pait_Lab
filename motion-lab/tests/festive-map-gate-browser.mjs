import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const url='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const b=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined});
try {const page=await b.newPage({viewport:{width:1440,height:900}});const errors=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
await page.goto(url+'#/games');await page.locator('.gate-form').waitFor();
const hero=page.locator('.gate .motion-cover');await hero.locator('img').evaluate(i=>i.decode());
assert.equal(await hero.getAttribute('data-motion-cover'),'still');
assert.equal(await hero.locator('video').count(),0);
assert.ok(!requests.some(r=>/motion-loop\.(webm|mp4)/.test(r)));
await page.evaluate(()=>location.hash='');await hero.locator('video').waitFor();
assert.equal(await hero.locator('video').count(),1);
await page.evaluate(()=>location.hash='#/games');await hero.locator('video').waitFor({state:'detached'});
assert.deepEqual(errors,[]);
console.log('PASS gate poster for map deep link, normal hero unchanged, hash changes cleanly');
} finally {await b.close();await new Promise(r=>host.httpServer.close(r));}
