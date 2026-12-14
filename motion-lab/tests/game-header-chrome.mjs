// Run from motion-lab after npm run build; uses the real shared game header.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const errors=[];
const routes=[
  ['', 'Зимний город'], ['/santa-house','Дом Санты'],
  ['/color-sense','Color Sense'], ['/color-gessr','Color Gessr'], ['/figma-airlines','Figma Airlines'],
];
const sizes=[[2048,1000],[1440,900],[390,844],[568,320],[320,256]];
try{
  const page=await browser.newPage({reducedMotion:'reduce'});page.on('pageerror',err=>errors.push(err.message));
  // Header rules must work with both WebGL and the valid lighter scene.
  await page.addInitScript(()=>{
    const real=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args) {
      return type==='webgl'||type==='webgl2'?null:real.call(this,type,...args);
    };
  });
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Header QA');
  await page.locator('.gate-form button[type=submit]').click();
  await page.locator('.x-imm-top').waitFor();
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    for(const [route,title] of routes){
      await page.evaluate(hash=>{location.hash='#/games'+hash},route);
      await page.getByRole('heading',{name:title,level:1,exact:true}).waitFor();
      const p=await page.evaluate(async()=>{
        await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const box=(q)=>document.querySelector(q).getBoundingClientRect();
        const header=box('.x-imm-top'),game=box('.x-imm-arena');
        return {parts:['.x-imm-back','.x-imm-route','.x-menu-toggle'].map(q=>{
          const el=box(q);return [q,el.top-header.top,header.bottom-el.bottom];
        }),alignment:Math.abs(header.bottom-game.top),scroll:[document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight]};
      });
      const room=height<=440 && width>height?3:7;
      for(const [name,top,bottom] of p.parts){
        assert.ok(top>=room&&bottom>=room,`${title} at ${width}×${height}: ${name} too close to an edge: ${top}/${bottom}`);
        assert.ok(Math.abs(top-bottom)<=1.2,`${title} at ${width}×${height}: ${name} misaligned by ${Math.abs(top-bottom)} px`);
      }
      assert.ok(p.alignment<1.3, `${title}: header does not line up with the scene`);
      assert.ok(p.scroll.every(x=>x<=1),`${title}: the game viewport scrolls`);
    }
  }
  assert.deepEqual(errors,[]);
  console.log(`Game header verified on ${routes.length} routes and ${sizes.length} sizes: padded and vertically centered, no document scrolling.`);
}finally{
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
