import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base);
  await page.locator('.gate-form input').fill('Christmas header QA');
  await page.locator('.gate-form button[type=submit]').click();
  const link=page.getByRole('link',{name:'Праздничная карта',exact:true});
  await link.waitFor();
  for(const [width,height] of [[1440,900],[768,900],[470,800],[390,844],[360,740],[320,568]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await link.locator('.winter-label').isVisible(),width+' shows the new label');
    const info=await link.evaluate(a=>{
      const r=a.getBoundingClientRect(),b=document.querySelector('.topbar-logo').getBoundingClientRect(),u=document.querySelector('.user-chip').getBoundingClientRect(),label=a.querySelector('.winter-label').getBoundingClientRect();
      return {left:r.left,button:r.width,logo:b.width,profile:u.width,text:label.width,scroll:document.documentElement.scrollWidth-innerWidth, overlap:r.left<b.right-1||r.right>u.left+1,
        labelFits:label.left>=r.left-.5&&label.right<=r.right+.5, offenders:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+2).slice(0,8).map(e=>[e.className,e.getBoundingClientRect().right])};
    });
    assert.ok(info.scroll<=1&&!info.overlap&&info.labelFits,width+': '+JSON.stringify(info));
    assert.equal(await page.getByRole('link',{name:'Зимние игры',exact:true}).count(),0);
  }
  await link.press('Enter');
  await page.getByRole('heading',{name:'Зимний город',level:1,exact:true}).waitFor();
  assert.ok(page.url().endsWith('#/games'));
  assert.deepEqual(errors,[]);
  console.log('The festive map link is visible, unclipped and keyboard-operable at six widths.');
}finally{await browser.close();await new Promise(r=>host.httpServer.close(r));}
