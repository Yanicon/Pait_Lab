import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { build } from 'esbuild';
const host=await preview({configFile:false,base:'/Pait_Lab/',build:{outDir:process.env.PAIT_DIST||'dist'},preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:['--disable-dev-shm-usage']});
const errors=[];
const sizes=[[1440,900],[2048,1000],[1024,1200],[1024,768],[820,680],[768,900],[768,1024],[700,300],[640,368],[568,320],[430,680],[390,844],[375,667],[320,568],[320,256],[460,256],[530,266],[560,286],[1440,760],[1366,768],[1100,777],[1024,1024],[1920,1080],[390,764],[430,932],[480,480],[840,710],[980,700],[540,900],[810,800],[430,580],[425,583],[860,1280]];
const dir=process.env.PAIT_EGGS_SHOTS||'../checks/layout';
await mkdir(dir,{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},hasTouch:true,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',x=>{if(x.url().startsWith(base)&&x.status()>=400)errors.push(x.url());});
  await page.goto(base+'#/games');
  await page.locator('.gate-form input').fill('Village QA');
  await page.locator('.gate-form button[type=submit]').click();
  const town=page.locator('.winter-night[data-city-ready=yes][data-train-art=blender]');
  await town.waitFor();
  await town.locator('[data-easter="baubles"]').waitFor();
  await page.waitForTimeout(350);
  const report={};
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(160);
    await town.waitFor();
    const res=await town.evaluate(el=>{
      const all=[...el.querySelectorAll('.town-pin,.market-stall,.easter-stall,.town-progress-panel,summary')],b=el.getBoundingClientRect();
      const p=all.map(n=>n.getBoundingClientRect()),errors=[];
      const im=el.querySelector('.night-plate'),box=im.getBoundingClientRect();
      const sx=box.width/im.naturalWidth;
      const tx=im.naturalWidth===750?0.52956:1;
      const x0=im.naturalWidth===750?365.5393:802.135,y0=im.naturalWidth===750?861.386:543.443;
      const xy=(x,y)=>[box.x+(x0+(x-802.135)*tx)*sx,box.y+(y0+(y-543.443)*tx)*sx];
      const rect=(x,y,u,v)=>[...xy(x,y),...xy(u,v)];
      const marks={kids:rect(156,500,304,567),rack:rect(345,591,405,651),mail:rect(1240,733,1300,794),logo:rect(174,574,387,700),deer:rect(344,703,396,750)};
      const pin=all.map((n,i)=>[n.dataset.destination||n.dataset.stall||n.dataset.easter||n.tagName,...[p[i].x,p[i].y,p[i].right,p[i].bottom].map(Math.round)]);
      for(let i=0;i<p.length;i++){
        const r=p[i];if(r.left<b.left-.5||r.top<b.top-.5||r.right>b.right+.5||r.bottom>b.bottom+.5)errors.push(['clipped',pin[i][0]]);
        if(all[i].matches('.easter-stall,.market-stall')){
          if(r.width<43.9||r.height<43.9)errors.push(['size',i]);
          if(!all[i].contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)))errors.push(['occluded',pin[i][0]]);
        }
        if(all[i].matches('.town-pin,.town-progress-panel,.market-stall')) {
          for(const [name,[x,y,u,v]] of Object.entries(marks)) {
            const w=Math.min(r.right,u)-Math.max(r.left,x),h=Math.min(r.bottom,v)-Math.max(r.top,y);
            if(w>0&&h>0)errors.push(['mark hidden',pin[i][0],name,Math.round(w),Math.round(h)]);
          }
        }
        for(let j=i+1;j<p.length;j++){
          const s=p[j];if(r.left<s.right-.1&&s.left<r.right-.1&&r.top<s.bottom-.1&&s.top<r.bottom-.1)errors.push(['overlap',pin[i][0],pin[j][0]]);
        }
      }
      return {errors,pin,s:sx,plate:[im.naturalWidth,im.naturalHeight],bounds:[b.width,b.height],marks,targets:el.querySelectorAll('[data-easter]').length};
    });
    const name=width+'x'+height; report[name]=res;
    if(res.errors.length || res.targets!==4)errors.push([name,res.targets,res.errors]);
    await page.screenshot({path:dir+'/'+name+'.png'});
  }
  await writeFile(dir+'/states.json',JSON.stringify(report,null,1));
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();await new Promise(r=>host.httpServer.close(r));
}
