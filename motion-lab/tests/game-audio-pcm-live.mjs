import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {preview} from 'vite';
import {pathToFileURL} from 'node:url';
const PW=process.env.PAIT_PLAYWRIGHT?await import(pathToFileURL(process.env.PAIT_PLAYWRIGHT).href):await import('playwright');
const flavor=process.env.PAIT_AUDIO_ENGINE??'chromium';
const baseline=process.env.PAIT_AUDIO_BASELINE==='1';
const host=await preview({configFile:false,base:'/Pait_Lab/',build:{outDir:process.env.PAIT_AUDIO_DIST??'dist'},preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+host.httpServer.address().port+'/Pait_Lab/';
const b=await PW[flavor].launch(flavor==='chromium'?{executablePath:process.env.PAIT_CHROMIUM??'/tmp/chromium',args:['--disable-dev-shm-usage']}:undefined);
const results=[];
const errors=[];
function instrumentPCM(){
  const stats=window.pcmQA={max:0,rms:0,starts:[],analysers:[],initialActivation:navigator.userActivation?.hasBeenActive};
  stats.unlock=[];
  const CP=(window.AudioContext||window.webkitAudioContext)?.prototype;
  if(CP){
    const go=CP.resume;
    CP.resume=function(...args){
      const o={kind:'resume',before:this.state,t:performance.now(),active:navigator.userActivation?.isActive};
      stats.unlock.push(o);
      const result=go.apply(this,args);
      void result.then(()=>{o.after=this.state;o.done=performance.now();},e=>{o.error=String(e);});
      return result;
    };
  }
  for(const kind of ['pointerup','click','touchend','keydown'])document.addEventListener(kind,e=>{
    if(e.target instanceof Element && e.target.closest('.x-csense,.cg-root,.ai-game')){
      stats.unlock.push({kind,t:performance.now(),trusted:e.isTrusted,active:navigator.userActivation?.isActive});
    }
  },true);
  const attach=AudioNode.prototype.connect;
  const seen=new WeakSet, observed=new WeakMap;
  AudioNode.prototype.connect=function(node,...args){
    const connected=attach.call(this,node,...args);
    const c=this.context;
    if(c&&c.destination===node&&!seen.has(this)){
      seen.add(this);
      if(!observed.has(c)){
        const analyser=c.createAnalyser();
        analyser.fftSize=1024;
        const sink=c.createGain();sink.gain.value=0;
        attach.call(analyser,sink);attach.call(sink,c.destination);
        observed.set(c,analyser);stats.analysers.push(analyser);
      }
      attach.call(this,observed.get(c));
    }
    return connected;
  };
  const osc=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){
    stats.starts.push([this.frequency.value,this.context.state]);return osc.apply(this,args);
  };
  const windowSize=new Float32Array(1024);
  function sample(){
    for(const a of stats.analysers){
      a.getFloatTimeDomainData(windowSize);
      let sum=0;
      for(const sample of windowSize){
        const p=Math.abs(sample);
        if(p>stats.max)stats.max=p;
        sum+=sample*sample;
      }
      stats.rms=Math.max(stats.rms,Math.sqrt(sum/windowSize.length));
    }
  }
  setInterval(sample,12);
}
const menu=(page)=>page.getByRole('button',{name:'Меню',exact:true});
const close=page=>page.getByRole('button',{name:'Закрыть окно',exact:true});
const toggle=page=>page.getByRole('checkbox',{name:'Игровые звуки',exact:true});
const testcases=[
  {id:'color-sense',start:'.x-csense-cta',next:'.x-csense-tile',input:'keyboard'},
  {id:'color-gessr',start:'.cg-primary',next:'.cg-primary[type="submit"]',input:'touch'},
];
async function act(button,mode){
  if(mode==='touch')await button.tap();
  else await button.press('Enter');
}
async function settle(page){
  await page.waitForTimeout(550);
  return page.evaluate(()=>({peak:pcmQA.max,rms:pcmQA.rms,starts:pcmQA.starts.slice(),contexts:pcmQA.analysers.length,unlock:pcmQA.unlock.slice(-9)}));
}
async function reset(page){
  // Let menu-close or earlier oscillator tails finish before the scored action.
  await page.waitForTimeout(620);
  await page.evaluate(()=>{pcmQA.max=0;pcmQA.rms=0;pcmQA.starts.length=0;});
}
async function prefs(page,wanted){
  await menu(page).click();
  await page.getByRole('button',{name:'Настройки',exact:true}).click();
  await toggle(page).waitFor();
  if(await toggle(page).isChecked()!==wanted)await toggle(page).click();
  assert.equal(await toggle(page).isChecked(),wanted);
  await close(page).click();
}
async function showSettings(page){
  await menu(page).click();await page.getByRole('button',{name:'Настройки',exact:true}).click();
  await toggle(page).waitFor();
}
async function newPage(state){
  const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',storageState:state});
  await c.addInitScript(instrumentPCM);
  const p=await c.newPage();
  p.on('pageerror',e=>errors.push(String(e)));
  return {c,p};
}
async function gamePage(route){
  const {c,p}=await newPage();
  const url=base+'#/games/'+route;
  await p.goto(url);
  await p.locator('.gate-form input').fill('PCM browser profile');
  await p.locator('.gate-form button[type=submit]').click();
  await p.locator('.x-christmas').waitFor();
  return {c,p,url};
}
async function savedRoute(c,url){
  // A genuinely fresh browser context with the saved profile. A reload in
  // Chromium alone can carry over sticky activation from the prior document.
  const saved=await newPage(await c.storageState());
  await c.close();
  await saved.p.goto(url);
  await saved.p.locator('.x-christmas').waitFor();
  return saved;
}
try{
 for(const spec of testcases){
  const {c,p,url}=await gamePage(spec.id),start=p.locator(spec.start).first(),next=p.locator(spec.next).first();
  // Existing signed-in profile, saved muted value explicitly survives a hard
  // page load; unmute during the same active game, not via a second Start.
  await prefs(p,false);await p.reload();await start.waitFor();
  await showSettings(p);assert.equal(await toggle(p).isChecked(),false);await close(p).click();await reset(p);
  await act(start,spec.input);
  await next.waitFor();
  const muted=await settle(p);
  assert.equal(muted.peak,0,'mute makes the initial start silent');
  await prefs(p,true);
  await reset(p);
  await act(next,spec.input);
  const resumed=await settle(p);
  if(baseline)assert.ok(resumed.peak<.0005&&resumed.starts.length===0,'baseline known silence after mid-run re-enable reproduced');
  else {
    assert.ok(resumed.peak>.007&&resumed.rms>.001,'real game feedback after unmuting without restarting');
    assert.ok(resumed.starts.length>=2&&resumed.starts.every(x=>x[1]==='running'));
  }
  const direct=await savedRoute(c,url),firstButton=direct.p.locator(spec.start).first();
  await firstButton.waitFor();
  const cold=await direct.p.evaluate(()=>({hasActive:pcmQA.initialActivation,peak:pcmQA.max}));
  assert.equal(cold.peak,0,'direct route does not synthesize before input');
  if(cold.hasActive!==undefined)assert.equal(cold.hasActive,false,'fresh saved-profile context has no prior activation');
  await act(firstButton,spec.input);
  await direct.p.locator(spec.next).first().waitFor();
  const first=await settle(direct.p);
  assert.ok(first.peak>.0015&&first.rms>.0005,'saved sound enabled on a direct route plays on first real action '+JSON.stringify(first));
  assert.deepEqual(first.starts.map(x=>x[0]),spec.id==='color-sense'?[330]:[392,523]);
  assert.ok(first.starts.every(x=>x[1]==='running'));
  results.push({route:spec.id,input:spec.input,cold,muted,resumed,first});
  console.log(spec.id,JSON.stringify({input:spec.input,cold,muted,resumed,first}));
  await direct.c.close();
 }
 // The third game uses the town's shared soundboard rather than a local
 // one. Start from the direct route and check the first actual aim cue.
 const initial=await gamePage('figma-airlines');
 const {c,p}=await savedRoute(initial.c,initial.url);
 const begin=p.locator('[data-flight-start]');
 await begin.tap();
 const mission=p.getByRole('button',{name:'Открыть миссии',exact:true});
 await mission.tap();const missions=await settle(p);
 await p.getByRole('button',{name:'Закрыть маршрут полёта',exact:true}).tap();
 await reset(p);
 const aim=p.getByRole('button',{name:'Зафиксировать угол',exact:true});
 await aim.tap();const cue=await settle(p);
 assert.ok(missions.peak>.007&&missions.rms>.001,'Airlines Missions sends native PCM '+JSON.stringify(missions));
 assert.ok(cue.peak>.007&&cue.rms>.001,'Airlines angle lock sends native PCM');
 results.push({route:'figma-airlines',input:'touch',missions,cue});
 console.log('figma-airlines',JSON.stringify({missions,cue}));
 await c.close();
 assert.deepEqual(errors,[]);
 if(process.env.PAIT_AUDIO_PROOF)await writeFile(process.env.PAIT_AUDIO_PROOF,JSON.stringify({flavor,baseline,results,errors},null,2));
}finally{await b.close();await new Promise(r=>host.httpServer.close(r));}
