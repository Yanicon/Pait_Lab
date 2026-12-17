import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined});
const errors=[];
const sizes=[[320,256],[320,568],[375,667],[390,844],[430,680],[460,256],[530,266],[560,286],[568,320],[640,368],[700,300],[768,980],[820,680],[1024,768],[1150,620],[1180,800],[1440,900],[1920,1080]];
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.family=[];
    const c=CanvasRenderingContext2D.prototype, draw=c.drawImage, clear=c.clearRect;
    c.clearRect=function(...args){
      if(this.canvas.classList.contains('town-actors'))window.family=[];
      return clear.apply(this,args);
    };
    c.drawImage=function(src,...args){
      if(this.canvas.classList.contains('town-actors')&&src.src?.includes('snow-family-')){
        const [u,v,w,h,x,y,ww,hh]=args, t=this.getTransform();
        const renderX=this.canvas.clientWidth/this.canvas.width;
        const renderY=this.canvas.clientHeight/this.canvas.height;
        window.family.push({
          index:Math.floor(v/156)*5+Math.floor(u/256),
          x:t.e*renderX,y:t.f*renderY,
          scale:Math.abs(t.a*x*renderX/128)*44,
        });
      }
      return draw.call(this,src,...args);
    };
  });
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Снежная семья QA');
  await page.locator('.gate-form button[type=submit]').click();
  const town=page.locator('.winter-night[data-city-ready=yes]');
  await town.waitFor();
  for(const [w,h] of sizes){
    await page.setViewportSize({width:w,height:h});
    await page.waitForTimeout(300);
    const result=await town.evaluate(el=>{
      const r=el.getBoundingClientRect();
      const bounds=[...el.querySelectorAll('.town-pin,.town-progress-panel')].map(e=>{
        const b=e.getBoundingClientRect();
        return [b.left-r.left,b.top-r.top,b.right-r.left,b.bottom-r.top];
      });
      const people=window.family.filter(p=>p.index===8||p.index===7);
      const others=window.family.filter(p=>p.index>=10&&p.index<=13);
      const conflicts=[];
      for(const p of people){
        const {x,y,scale:s}=p,range=[x-.63*s,y-(p.index===8?1.68:.58)*s,x+.70*s,y+.16*s];
        if(range[0]<0||range[1]<0||range[2]>r.width||range[3]>r.height||bounds.some(b=>range[0]<b[2]&&range[2]>b[0]&&range[1]<b[3]&&range[3]>b[1]))conflicts.push([p,range]);
      }
      return {people,others,conflicts};
    });
    console.log(w,h,JSON.stringify(result));
    assert.equal(result.people.filter(x=>x.index===8).length,4,w+'×'+h+' four snowmen');
    assert.equal(result.people.filter(x=>x.index===7).length,1,w+'×'+h+' one dog');
    assert.equal(result.others.length,1,w+'×'+h+' one builder');
    assert.equal(result.conflicts.length,0,w+'×'+h+' clear of UI and frame edges');
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
