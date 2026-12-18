import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createServer} from 'vite';
const pw=process.env.PAIT_PLAYWRIGHT_PATH?await import(pathToFileURL(process.env.PAIT_PLAYWRIGHT_PATH).href):await import('playwright');
const webkit=process.env.PAIT_WEBKIT==='1', mobile=process.env.PAIT_MUSIC_MOBILE==='1';
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0}});await server.listen();
const browser=await (webkit?pw.webkit.launch():pw.chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required']}));
const base='http://127.0.0.1:'+server.httpServer.address().port;
const page=await browser.newPage(mobile?{isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2}:{}),faults=[];
const press=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
page.on('pageerror',e=>faults.push(e.message));page.on('console',e=>{if(e.type()==='error')faults.push(e.text());});
const html=`<!doctype html><button id="unlock">Start</button><button id="restart">Restart</button><script type=module>
import {createSnowQuestMusic} from '/src/snowquest/music.ts';
let music;
window.stats={sources:[],contexts:[],cutoffs:[],audible(){
 const stats=this.contexts.at(-1), a=stats?.analyser;
 if(!a||stats.context.state==='closed')return 0;
 const pcm=new Float32Array(a.fftSize);a.getFloatTimeDomainData(pcm);
 return Math.sqrt(pcm.reduce((sum,n)=>sum+n*n,0)/pcm.length);
}};
const Audio=window.AudioContext;const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start;let allow=false;
window.AudioContext=class extends Audio{
 constructor(...args){super(...args);window.stats.contexts.push({context:this});}
 resume(){return allow?super.resume():Promise.reject(new DOMException('Gesture required','NotAllowedError'));}
};
AudioNode.prototype.connect=function(destination,...args){
  if(destination===this.context.destination){
    const a=this.context.createAnalyser();
    a.fftSize=1024;connect.call(this,a);
    window.stats.contexts.at(-1).analyser=a;
  }
  return connect.call(this,destination,...args);
};
AudioBufferSourceNode.prototype.start=function(startAt,offset){
 window.stats.sources.push({ctx:this.context,source:this,offset,loop:this.loop,begin:this.loopStart,end:this.loopEnd,duration:this.buffer.duration,channels:this.buffer.numberOfChannels});
 return start.call(this,startAt,offset);
};
const ramp=AudioParam.prototype.setTargetAtTime;
AudioParam.prototype.setTargetAtTime=function(value,...args){
 if(value>1000)window.stats.cutoffs.push(value);
 return ramp.call(this,value,...args);
};
window.drive=intensity=>music.update({active:true,enabled:true,intensity});
window.boot=()=>{music?.dispose();music=createSnowQuestMusic();music.update({active:true,enabled:true,intensity:.65});};
window.state=(active,enabled)=>music.update({active,enabled,intensity:.7});
window.stop=()=>music.dispose();
document.querySelector('#unlock').onclick=e=>{if(e.isTrusted){allow=true;music.unlock();}};
document.querySelector('#restart').onclick=e=>{if(e.isTrusted){allow=true;window.boot();music.unlock();}};
window.boot();window.ready=true;
</script>`;
try{
 await page.route('**/music-proof',r=>r.fulfill({contentType:'text/html',body:html}));
 await page.goto(base+'/music-proof');await page.waitForFunction(()=>window.ready);
 await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>window.stats.sources.length),0,'never starts before gesture');
 const response=page.waitForResponse(r=>r.url().endsWith('/bright-future-game.mp3')&&r.ok());
 await press('#unlock');await response;
 await page.waitForFunction(()=>window.stats.audible()>.015);
 const first=await page.evaluate(()=>{const {loop,offset,begin,end,duration,channels}=window.stats.sources[0];return {loop,offset,begin,end,duration,channels};});
 assert.equal(first.loop,true);assert.equal(first.offset,first.begin);assert.equal(first.channels,2);
 assert.ok(Math.abs(first.end-first.begin-98.28)<.012&&Math.abs(first.duration-first.end)<.075,JSON.stringify(first));
 await page.evaluate(()=>{window.drive(0);window.drive(1);});
 assert.deepEqual(await page.evaluate(()=>window.stats.cutoffs.slice(-2)),[8100,14500],'boost opens the live soundtrack filter');
 assert.equal(await page.evaluate(()=>window.stats.sources.length),1,'intensity never restarts the phrase');
 // Let a real loop cross the boundary; a repeating source must not start a second time.
 if(process.env.PAIT_MUSIC_FULL_LOOP==='1'){
   await page.waitForTimeout(98730);await page.waitForFunction(()=>window.stats.audible()>.012);
   assert.equal(await page.evaluate(()=>window.stats.sources.length),1);
 }
 await page.waitForTimeout(260);await page.evaluate(()=>window.state(false,true));
 await page.waitForFunction(()=>window.stats.audible()<.0001);
 await page.evaluate(()=>window.state(true,true));
 await page.waitForFunction(()=>window.stats.audible()>.015);
 if(first.duration-98.28>.025)assert.ok(Math.abs(first.begin-1105/32000)<.001,'priming in padded WebKit decode is excluded');
 const resumed=(await page.evaluate(()=>window.stats.sources[1].offset))-first.begin;
 assert.ok(resumed>.15&&resumed<1.6,JSON.stringify(resumed));
 await page.evaluate(()=>window.state(true,false));
 await page.waitForFunction(()=>window.stats.audible()<.0001);
 assert.equal(await page.evaluate(()=>window.stats.sources.length),2,'muted source does not restart');
 await page.evaluate(()=>window.state(true,true));await page.waitForFunction(()=>window.stats.audible()>.015);
 await page.evaluate(()=>window.stop());await page.waitForFunction(()=>window.stats.contexts.at(-1).context.state==='closed');
 assert.equal(await page.evaluate(()=>window.stats.audible()),0,'exit does not leak PCM');
 // Burn an active request then leave before it resolves. Late decode must not produce sound.
 let unblock,request;
 const started=new Promise(resolve=>request=resolve), barrier=new Promise(resolve=>unblock=resolve);
 await page.route('**/bright-future-game.mp3',async route=>{
  request();await barrier;
  try {await route.continue();}catch {}
 });
 await press('#restart');await started;await page.evaluate(()=>window.stop());unblock();
 await page.waitForTimeout(110);
 assert.equal(await page.evaluate(()=>window.stats.sources.length),3,'late media cannot restart after exit');
 assert.equal(await page.evaluate(()=>window.stats.audible()),0);
 assert.deepEqual(faults,[]);
 console.log({engine:webkit?'WebKit':'Chromium',mobile,first,resumed,realScorePCM:true,boost:true,pause:true,mute:true,exit:true,lateRequest:true});
}finally{await browser.close();await server.close();}
