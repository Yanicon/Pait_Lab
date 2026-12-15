import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {gzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const {chromium,webkit}=process.env.PAIT_PLAYWRIGHT?await import(pathToFileURL(process.env.PAIT_PLAYWRIGHT).href):await import('playwright');
const root=resolve(process.argv[2]||'dist');
const mode=process.env.QA||'direct', isCandidate=process.env.CANDIDATE==='yes',wk=process.env.WEBKIT==='yes';
const slow=process.env.SLOW!=='no', reduced=process.env.REDUCED==='yes';
const strict=mode==='strict'||process.env.STRICT==='yes';
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg','.opus':'audio/ogg','.svg':'image/svg+xml','.woff2':'font/woff2','.mp4':'video/mp4'};
const cache=new Map();
const s=createServer(async(q,r)=>{try{
 const path=decodeURIComponent(new URL(q.url,'http://127.0.0.1').pathname.replace(/^\/Pait_Lab\//,'')||'index.html');
 const f=resolve(root,path);
 if(!f.startsWith(root+'/'))throw Error('outside');
 let data=await readFile(f);
 r.setHeader('content-type',MIME[extname(f)]??'application/octet-stream');
 if(/\.(?:js|css|html|json|svg)$/.test(f)&&q.headers['accept-encoding']?.includes('gzip')){if(!cache.has(f))cache.set(f,gzipSync(data));data=cache.get(f);r.setHeader('content-encoding','gzip');}
 if(['.mp3','.opus'].includes(extname(f))){
  r.setHeader('accept-ranges','bytes');
  const range=/^bytes=(\d+)-(\d*)$/.exec(q.headers.range||'');
  if(range){
   const start=+range[1], end=range[2]?Math.min(+range[2],data.length-1):data.length-1;
   r.statusCode=206;r.setHeader('content-range',`bytes ${start}-${end}/${data.length}`);
   data=data.subarray(start,end+1);
  }
 }
 r.setHeader('content-length',data.length);r.end(data);
}catch(e){r.statusCode=404;r.end('not-found '+String(e));}});
await new Promise(r=>s.listen(0,'127.0.0.1',r));
const base=process.env.PAIT_BASE_URL || ('http://127.0.0.1:'+s.address().port+'/Pait_Lab/');
let b, p;
try {
 b=await (wk?webkit.launch():chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,args:[...(process.env.PAIT_CHROMIUM_ARGS?JSON.parse(process.env.PAIT_CHROMIUM_ARGS):[]),'--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required']}));
 const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,reducedMotion:reduced?'reduce':'no-preference'});
 p=await c.newPage();const d=wk?null:await c.newCDPSession(p);
 const errors=[], requests=[], requestTimes=[], transfer=new Map();
 p.setDefaultTimeout(90000);
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{requests.push(r.url().replace(base,''));if(r.url().includes('christmas/music/'))requestTimes.push({url:r.url(),range:r.headers().range,timing:r.timing().startTime});});
 if(d){
  d.on('Network.requestWillBeSent',l=>transfer.set(l.requestId,{url:l.request.url,stamp:l.timestamp,epoch:l.wallTime*1000,priority:l.request.initialPriority,received:[]}));
  d.on('Network.responseReceived',l=>Object.assign(transfer.get(l.requestId)||{},{status:l.response.status,mime:l.response.mimeType}));
  d.on('Network.dataReceived',l=>{const x=transfer.get(l.requestId);if(x)x.received.push([l.timestamp,l.dataLength]);});
  d.on('Network.loadingFinished',l=>Object.assign(transfer.get(l.requestId)||{},{wire:l.encodedDataLength,end:l.timestamp}));
 }
 if(slow&&d){await d.send('Network.enable');await d.send('Network.setCacheDisabled',{cacheDisabled:true});await d.send('Emulation.setCPUThrottlingRate',{rate:4});await d.send('Network.emulateNetworkConditions',{offline:false,latency:+(process.env.RTT||150),downloadThroughput:+(process.env.BPS||200000),uploadThroughput:93750,connectionType:'cellular3g'});}
 await p.addInitScript(({mode,strict})=>{
  const log=window.pcm={origin:performance.timeOrigin,startedAt:null,signals:[],ends:[],overlaps:[],musicPlaying:null,map:null,plate:null};
  const AC=window.AudioContext||window.webkitAudioContext,native=AudioNode.prototype.connect;
  let mediaContext, seenMedia=null, id=0;
  let strictGesture=false, permitMedia=false;
  log.mediaAttempts=[];
  const nativePlay=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(...args){
    if(this.hasAttribute('data-town-music')){
      log.mediaAttempts.push({time:performance.now(),trusted:synchronousGesture(),path:location.hash});
      if(strict&&!permitMedia){
        if(!strictGesture)return Promise.reject(new DOMException('Gesture required','NotAllowedError'));
        permitMedia=true;
      }
    }
    return nativePlay.apply(this,args);
  };
  function synchronousGesture(){return strictGesture;}
  for(const name of ['click','pointerup','keydown','submit']){
    addEventListener(name,e=>{if(e.isTrusted){strictGesture=true;setTimeout(()=>{strictGesture=false;},0);}},true);
  }
  const probes=[];
  function addProbe(node,kind,canHear=()=>true){
    const analyser=node.context.createAnalyser();
    analyser.fftSize=256;native.call(node,analyser);
    const silent=node.context.createGain();silent.gain.value=0;
    native.call(analyser,silent);native.call(silent,node.context.destination);
    probes.push({n:++id,analyser,kind,canHear,buf:new Float32Array(256),heard:false,last:0});
  }
  AudioNode.prototype.connect=function(target,...rest){
    const ret=native.call(this,target,...rest);
    if(target instanceof AudioDestinationNode&&this.context!==mediaContext&&!probes.some(x=>x.src===this)){
      addProbe(this,'web-audio',()=>this.context.state==='running');
      probes.at(-1).src=this;
    }
    return ret;
  };
  function bindMusic(){
    const a=document.querySelector('audio[data-town-music]');
    if(!a||seenMedia===a||!mediaContext)return;
    seenMedia=a;const source=mediaContext.createMediaElementSource(a);
    native.call(source,mediaContext.destination);addProbe(source,'track',()=>!a.paused&&!a.muted&&a.volume>0);
    a.addEventListener('playing',()=>log.musicPlaying=performance.now());
  }
  const action=e=>{
    if(!e.isTrusted)return;
    const target=e.target instanceof Element?e.target:null;
    const hit=target?.closest('.gate-form button[type=submit], [href="#/games"]')||(e.type==='keydown' && e.key==='Enter'&&target?.closest('.gate-form input'))||(mode==='session'&&target?.closest('.winter-night'));
    const timingHit=mode==='normal'?target?.closest('[href="#/games"]'):hit;
    if(log.startedAt===null&&timingHit)log.startedAt=performance.now();
    if(AC&&!mediaContext){mediaContext=new AC();}
    if(mediaContext){void mediaContext.resume().catch(()=>{});bindMusic();}
  };
  addEventListener('pointerup',action,true);addEventListener('click',action,true);addEventListener('keydown',action,true);
  new MutationObserver(()=>{
    try{bindMusic();}catch(e){log.monitorError=String(e);}
    const map=document.querySelector('.winter-night');
    if(map&&!log.map)log.map=performance.now();
    if(map?.dataset.cityReady==='yes'&&!log.plate)log.plate=performance.now();
  }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-city-ready']});
  setInterval(()=>{
    if(log.startedAt===null)return;
    const now=performance.now(), active=[];
    for(const a of probes){
      a.analyser.getFloatTimeDomainData(a.buf);
      const peak=a.canHear()?Math.max(...a.buf.map(Math.abs)):0;
      if(peak>.005){active.push(a);a.last=now;if(!a.heard){a.heard=true;log.signals.push({n:a.n,kind:a.kind,when:now,peak,route:location.hash});}}
      else if(a.heard&&now-a.last>280&&(!log.ends.some(x=>x.n===a.n))){log.ends.push({n:a.n,when:a.last,kind:a.kind});}
    }
    const intro=log.signals.find(x=>x.kind==='web-audio'&&x.when<(log.map||Infinity));
    if(active.some(x=>x.kind==='track')&&active.some(x=>x.n===intro?.n))log.overlaps.push(now);
  },16);
  if(mode==='muted')localStorage.setItem('pait-lab-next:christmas-release/save/audio-check',JSON.stringify({schemaVersion:1,playerId:'audio-check',settings:{sound:true,music:false}}));
  if(mode==='session')localStorage.setItem('pait-lab-next:motionlab.session.v1',JSON.stringify({id:'audio-check',name:'Audio Check',createdAt:Date.now()}));
 },{mode,strict});
 const hash=mode==='normal'?'#/':mode==='santa'?'#/games/santa-house':'#/games';
 await p.goto(base+hash,{waitUntil:'domcontentloaded',timeout:45000});
 if(mode!=='session'){
  await p.locator('.gate-form input').fill('Audio Check');
  if(mode==='keyboard')await p.locator('.gate-form input').press('Enter');
  else await p.locator('.gate-form button[type=submit]').click();
 }
 if(mode==='normal')await p.getByRole('link',{name:'Праздничная карта',exact:true}).click();
 if(mode==='santa'){
  await p.locator('.santa-house').waitFor({timeout:45000}); await p.waitForTimeout(500);
  assert.equal(await p.locator('[data-town-music]').getAttribute('src'),null);
  assert.equal(await p.evaluate(()=>pcm.signals.length),0,'map intro must not play at Santa deep link');
 } else {
  const town=p.locator('.winter-night');
  await town.waitFor({timeout:45000});
  if(mode==='session')await town.click({position:{x:3,y:90}});
  if(mode==='muted'){
   await p.waitForTimeout(1200);
   assert.equal(await p.locator('[data-town-music]').getAttribute('src'),null);
   assert.equal(await p.evaluate(()=>pcm.signals.length),0,'explicit music mute');
  } else {
   await p.waitForFunction(()=>pcm.signals.some(x=>x.kind==='track'),{},{timeout:42000});
   if(process.env.WAIT_PLATE==='yes')await p.waitForFunction(()=>pcm.plate!==null,{},{timeout:60000});
   await p.waitForTimeout(420);
   console.error('PCM ready',mode,await p.evaluate(()=>pcm.signals));
   if(isCandidate){
    const result=await p.evaluate(()=>pcm);
    assert.ok(result.signals[0].when-result.startedAt<800,'first PCM under 800ms');
    if(strict){
      const trusted=result.mediaAttempts.find(a=>a.trusted);
      assert.ok(trusted&&trusted.time-result.startedAt<200,'actual file authorized on the first permitted action');
      if(mode!=='session')assert.ok(result.mediaAttempts[0]?.trusted,'actual file activated synchronously on entry');
    }
    assert.ok(result.overlaps.length<=2 && result.overlaps.every(t=>Math.abs(t-result.musicPlaying)<35),'no sustained simultaneous intro/track PCM');
   }
   if(mode==='direct'&&isCandidate&&process.env.VERIFY_ROUTES==='yes'){
    const n=await p.evaluate(()=>pcm.signals.find(x=>x.kind==='web-audio').n);
    const bounded=await p.evaluate(n=>{const intro=pcm.ends.find(x=>x.n===n),track=pcm.signals.find(x=>x.kind==='track');return !!intro&&intro.when<=track.when+100;},n);
    assert.ok(bounded,'intro ends before soundtrack');
    await p.getByRole('button',{name:'Дом Санты',exact:false}).click();
    await p.locator('.santa-house').waitFor({timeout:30000});
    assert.ok(await p.locator('[data-town-music]').evaluate(a=>a.paused),'track paused in Santa room');
    await p.getByRole('link',{name:'К карте',exact:true}).click();
    await town.waitFor({timeout:30000});
    await p.getByRole('button',{name:'Меню',exact:true}).click();
    await p.getByRole('button',{name:'Настройки',exact:true}).click();
    await p.getByRole('checkbox',{name:'Музыка на карте',exact:true}).click();
    assert.ok(await p.locator('[data-town-music]').evaluate(a=>a.paused),'mute immediate when soundtrack started');
   }
  }
 }
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({mode,wk,slow,reduced,root,log:await p.evaluate(()=>pcm),musicRequests:requests.filter(x=>x.includes('christmas/music/')),requestTimes,transfer:[...transfer.values()].filter(x=>x.url.includes('christmas/music/')||x.url.includes('train-whistle')),errors},null,2));
} catch(e) {if(p)console.error(await p.evaluate(()=>window.pcm).catch(()=>null));throw e;}
finally{if(b)await b.close();await new Promise(r=>s.close(r));}
