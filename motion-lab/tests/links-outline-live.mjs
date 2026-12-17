import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
const server=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+server.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined});
const errors=[];
const checks=[];
async function run(width,height){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
 page.on('pageerror',e=>errors.push(e.message));
 async function audit(scope){
   const links=await scope.locator('a[href]').all();
   for(const link of links){
     if(!await link.isVisible())continue;
     const test=()=>link.evaluate(el=>{
       const nodes=[el,...el.querySelectorAll('span,strong,b,em,small')];
       return nodes.map(n=>getComputedStyle(n).textDecorationLine).join(' ');
     });
     assert(!/underline/.test(await test()));
     await link.hover();
     assert(!/underline/.test(await test()),'hover '+await link.getAttribute('href'));
     if(width>=768){
       await link.focus();
       assert(!/underline/.test(await test()),'focus '+await link.getAttribute('href'));
     }
   }
   return links.length;
 }
 try{
   await page.goto(base);
   await page.locator('.gate-form input').fill('Ссылки QA');
   await page.locator('.gate-form button[type=submit]').click();
   await page.locator('.studio').waitFor();
   let done=await audit(page.locator('.studio'));
   await page.goto(base+'#/resources');
   await page.locator('.resource-link').first().waitFor();
   done+=await audit(page.locator('.studio'));
   const cells = await page.locator('.resource-links li').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).borderTopWidth));
   assert(cells.length>0&&cells.every(w=>w==='0px'));
   await page.goto(base+'#/lesson/blocks-3');
   await page.getByText('Подробнее',{exact:true}).waitFor();
   assert.equal(await page.getByText('Подробнее',{exact:true}).evaluate(e=>getComputedStyle(e).textDecorationLine),'none');
   await page.getByText('Подробнее',{exact:true}).hover();
   assert.equal(await page.getByText('Подробнее',{exact:true}).evaluate(e=>getComputedStyle(e).textDecorationLine),'none');
   done+=await audit(page.locator('.studio'));
   if(width<1024)await page.locator('.drawer-fab').click();
   const outline=page.locator('.outline-separated:visible');
   await outline.waitFor();
   assert.equal(await outline.locator('.outline-acc-count').count(),0);
   assert.equal(await outline.locator('.outline-acc-index').count(),0);
   assert((await outline.locator('.outline-num').count())>0,'lesson numbers are retained');
   assert.equal(await outline.locator('.outline-body').evaluate(e=>getComputedStyle(e).scrollbarWidth),'none');
   assert.equal(await outline.getByRole('progressbar').count(),1);
   assert.deepEqual(await outline.locator('.outline-acc-title').evaluateAll(nodes=>nodes.map(e=>getComputedStyle(e).fontWeight)),Array(6).fill('500'));
   const names=await outline.locator('.outline-acc-head').evaluateAll(nodes=>nodes.map(e=>e.scrollWidth-e.clientWidth));
   assert(names.every(w=>w<=1),JSON.stringify(names));
   if(width<1024)await page.keyboard.press('Escape');
   for(const route of ['', '/santa-house','/color-sense','/color-gessr','/figma-airlines']){
     await page.goto(base+'#/games'+route);
     const view=page.locator('.x-immersive');
     await view.waitFor();
     if(!route){await view.locator('.town-pin').first().waitFor();}
     if(route==='/figma-airlines'){
       const brief=page.getByRole('dialog',{name:'Перед вылетом'});
       await brief.getByRole('button',{name:'К запуску'}).click();
     }
     await view.locator('.x-imm-back').waitFor();
     done+=await audit(view);
     if(route==='/color-sense'){
       await page.getByRole('button',{name:'Меню',exact:true}).click();
       await page.getByRole('button',{name:'Настройки',exact:true}).click();
       const credits=page.locator('.town-music-credits');
       await credits.locator('summary').click();
       done+=await audit(credits);
     }
   }
   checks.push({width,links:done});
 }finally{await page.close();}
}
try{await Promise.all([[320,568],[390,844],[768,980],[1440,900]].map(([w,h])=>run(w,h)));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify(checks));
}finally{await browser.close();await new Promise(r=>server.httpServer.close(r))}
