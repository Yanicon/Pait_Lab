import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
const host=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const browser=await chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
 args:[...(process.env.PAIT_CHROMIUM_ARGS?JSON.parse(process.env.PAIT_CHROMIUM_ARGS):[]),'--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required']});
try {
 const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 await context.addInitScript(()=>{
   const signals=window.whistlePcm=[];
   const debug=window.whistleDebug=[];
   const resume=AudioContext.prototype.resume, decode=AudioContext.prototype.decodeAudioData;
   AudioContext.prototype.resume=function(...args){
     debug.push(['resume',this.state,performance.now(),navigator.userActivation?.isActive,navigator.userActivation?.hasBeenActive]);
     const result=resume.apply(this,args);void result.then(()=>debug.push(['running',performance.now()]),e=>debug.push(['blocked',String(e)]));return result;
   };
   AudioContext.prototype.decodeAudioData=function(...args){
     debug.push(['decode',args[0]?.byteLength,performance.now()]);
     const result=decode.apply(this,args);void result.then(x=>debug.push(['decoded',x.duration]),e=>debug.push(['decode fail',String(e)]));return result;
   };
   const start=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){
     const result=start.apply(this,args);debug.push(['sample start',this.buffer?.duration,this.context.state,performance.now()]);
     const analyser=this.context.createAnalyser();
     analyser.fftSize=512;this.connect(analyser);
     const windowPcm=new Float32Array(512);
     let count=0;
     const check=setInterval(()=>{
       analyser.getFloatTimeDomainData(windowPcm);
       const peak=Math.max(...windowPcm.map(Math.abs));
       if(peak>.005){signals.push({when:performance.now(),peak});clearInterval(check);}
       if(++count>=120)clearInterval(check);
     },16);
     return result;
   };
 });
 const page=await context.newPage(), errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 if(process.env.DELAY_DEPTH!=='no')await page.route(/\/train-depth-v3-.+\.bin\.gz$/,async route=>{
   await new Promise(resolve=>setTimeout(resolve,8200));
   await route.continue().catch(()=>{});
 });
 await page.goto(base+'#/games');
 await page.locator('.gate-form input').fill('Whistle QA');
 await page.locator('.gate-form button[type=submit]').click();
 const map=page.locator('.winter-night');
 await map.waitFor();
 if(process.env.DELAY_DEPTH!=='no'){
   await page.waitForTimeout(5400);
   assert.equal(await map.getAttribute('data-train-occlusion'),'loading','cold train still hidden at the scheduled first whistle');
   assert.equal(await page.evaluate(()=>whistlePcm.length),0,'never sound a whistle before the train is visible');
 }
 await page.waitForFunction(()=>document.querySelector('.winter-night')?.dataset.trainOcclusion!=='loading');
 const ready=await page.evaluate(()=>performance.now());
 try {await page.waitForFunction(()=>whistlePcm.length>0,undefined,{timeout:process.env.DELAY_DEPTH==='no'?9000:4000});}
 catch(e){console.error(await page.evaluate(()=>({debug:whistleDebug, data:{...document.querySelector('.winter-night')?.dataset},pcm:whistlePcm})));throw e;}
 const [first]=await page.evaluate(()=>whistlePcm);
 assert.ok(first.peak>.005);
 if(process.env.DELAY_DEPTH!=='no')assert.ok(first.when-ready<2500,'first whistle was queued, rather than a silent first lap');
 assert.deepEqual(errors,[]);
 console.log({ready,first,lag:first.when-ready,wasDelayed:process.env.DELAY_DEPTH!=='no'});
 await context.close();
} finally {await browser.close();await new Promise(r=>host.httpServer.close(r));}
