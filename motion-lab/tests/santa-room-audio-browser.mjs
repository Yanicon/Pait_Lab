import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { preview } from 'vite';

const serve=await preview({configFile:false,base:'/Pait_Lab/',preview:{host:'127.0.0.1',port:0}});
const base='http://127.0.0.1:'+serve.httpServer.address().port+'/Pait_Lab/';
const roomURL='#/games/santa-house', townURL='#/games';
const isWebKit=process.env.PAIT_WEBKIT==='1';
const playwright=process.env.PAIT_PLAYWRIGHT_PATH ? await import(pathToFileURL(process.env.PAIT_PLAYWRIGHT_PATH).href) : await import('playwright');
const browser=await (isWebKit ? playwright.webkit.launch({headless:true}) : playwright.chromium.launch({
  executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required'],
}));
const pageErrors=[];
const room=p=>p.locator('.santa-house');
const phase=(p,status)=>p.locator('.santa-house[data-room-phase="'+status+'"]');
const voiceCount=p=>p.evaluate(()=>window.roomPcm.nodes.filter(n=>n.stem==='voice').length);
const film=(p,name)=>p.locator('[data-santa-film="'+name+'"]');
async function useContext(state, opts={}) {
  const context=await browser.newContext({storageState:state,viewport:{width:1440,height:900},...opts});
  await context.addInitScript(()=>{
    // CDP evaluations themselves may convey activation; do not let a test seek
    // manufacture it. Model the permission strictly, but render real PCM in
    // the browser's real AudioContext after a hardware-equivalent input event.
    let trusted=false, trustedAt=0;
    for(const type of ['pointerup','click','keydown','submit'])
      window.addEventListener(type,event=>{if(event.isTrusted){trusted=true;if(!trustedAt)trustedAt=performance.now();}},true);
    Object.defineProperty(navigator,'userActivation',{value:{
      get hasBeenActive(){return trusted;},get isActive(){return trusted;},
    }});
    const Native=window.AudioContext;
    window.AudioContext=class extends Native {
      get state(){return trusted ? super.state : 'suspended';}
      resume(){return trusted ? super.resume():Promise.reject(new DOMException('Gesture required','NotAllowedError'));}
    };
    const connect=AudioNode.prototype.connect, start=AudioBufferSourceNode.prototype.start, stop=AudioBufferSourceNode.prototype.stop;
    const gainTarget=AudioParam.prototype.setTargetAtTime;
    const masterProbes=new WeakMap();
    AudioNode.prototype.connect=function(destination,...args){
      if(destination===this.context.destination && !masterProbes.has(this.context)) {
        const analyser=this.context.createAnalyser();
        analyser.fftSize=2048;
        connect.call(this,analyser);
        masterProbes.set(this.context,analyser);
      }
      return connect.call(this,destination,...args);
    };
    window.roomPcm={nodes:[],ducking:[],read(label) {
      const match=this.nodes.findLast(n=>(label==='mix'||n.stem===label)&&!n.stopped);
      const analyser=label==='mix' ? masterProbes.get(match?.analyser.context) : match?.analyser;
      if(!analyser)return 0;
      const probe=new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(probe);
      return Math.sqrt(probe.reduce((s,n)=>s+n*n,0)/probe.length);
    }};
    const loopGains=new WeakMap();
    const instrumentedConnect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(destination,...args){
      if(this instanceof AudioBufferSourceNode && this.loop && destination instanceof GainNode)
        loopGains.set(this,destination);
      return instrumentedConnect.call(this,destination,...args);
    };
    const tracked=new WeakMap();
    AudioBufferSourceNode.prototype.start=function(...args) {
      if(location.hash.endsWith('/santa-house') && this.buffer) {
        const sample=this.buffer.getChannelData(0);
        let diff=0,power=0;
        for(let i=1;i<Math.min(sample.length,200_000);i++) {
          diff+=(sample[i]-sample[i-1])**2; power+=sample[i]**2;
        }
        // Classify actual decoded audio, not file names or volume labels:
        // purring is band-limited; crackling has measurable short high transients.
        const roughness=Math.sqrt(diff/power);
        const stem=!this.loop?'voice':roughness>.085?'fire':'cat';
        const analyser=this.context.createAnalyser();
        analyser.fftSize=2048;
        connect.call(this,analyser);
        const v=document.querySelector('[data-santa-film=intro]');
        const gain=loopGains.get(this);
        let speakerBand;
        if(gain){
          const speakerModel=this.context.createBiquadFilter();
          speakerModel.type='highpass';speakerModel.frequency.value=250;
          speakerBand=this.context.createAnalyser();
          speakerBand.fftSize=2048;
          connect.call(gain,speakerModel);connect.call(speakerModel,speakerBand);
        }
        const record={stem,analyser,speakerBand,roughness,stopped:false,offset:args[1]??0,video:v?.currentTime,connectedState:this.context.state,afterGesture:Math.round(performance.now()-trustedAt)};
        tracked.set(this,record);
        window.roomPcm.nodes.push(record);
      }
      return start.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop=function(...args){
      const record=tracked.get(this);if(record)record.stopped=true;
      return stop.apply(this,args);
    };
    AudioParam.prototype.setTargetAtTime=function(value,...args) {
      if(location.hash.endsWith('/santa-house') && (value===.36||value===1))window.roomPcm.ducking.push(value);
      return gainTarget.call(this,value,...args);
    };
  });
  const page=await context.newPage();
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>pageErrors.push(e.message));
  return {context,page};
}
async function openRoom(page) {
  await page.goto(base+roomURL);await room(page).waitFor();
}
async function awaitPCM(page, labels) {
  await page.waitForFunction(labels=>[...labels,'mix'].every(label=>window.roomPcm.read(label)>.001),labels);
}
async function voiceStartsOnce(page, native=true) {
  await phase(page,'intro').waitFor();
  await awaitPCM(page,['voice','cat','fire']);
  const data=await page.evaluate(()=>window.roomPcm.nodes.find(n=>n.stem==='voice'));
  assert.ok(data.offset<.35,JSON.stringify(data));
  assert.equal(data.connectedState,'running');
  if (native) assert.ok(Math.abs(data.offset-data.video)<.25,JSON.stringify(data));
}
async function loopTwice(page) {
  await phase(page,'loop').waitFor();
  const player=film(page,'loop');
  assert.equal(await player.evaluate(v=>v.videoWidth),1440);
  await player.evaluate(v=>{v.playbackRate=2;});
  let previous=0,wraps=0;
  const end=Date.now()+12000;
  while(wraps<2&&Date.now()<end){
    const t=await player.evaluate(v=>v.currentTime);
    if(t+.3<previous)wraps++;
    previous=t;
    await page.waitForTimeout(100);
  }
  assert.equal(wraps,2,'native silent props loop must really wrap twice');
}
try {
  const login=await browser.newPage();
  await login.goto(base);
  await login.locator('.gate-form input').fill('PCM профиль');
  await login.locator('.gate-form button[type=submit]').click();
  await login.locator('.program').waitFor();
  const data=await login.context().storageState();
  await login.close();

  const direct=await useContext(data);
  await direct.context.addInitScript(()=>{
    const profile=JSON.parse(localStorage.getItem('motionlab.session.v1')||'null');
    if(profile) sessionStorage.setItem('santa-welcome-complete-v1:'+encodeURIComponent(profile.id),'1');
  });
  const welcomeVoice=direct.page.waitForResponse(response=>response.url().endsWith('/welcome-voice-user.mp3')&&response.ok());
  await openRoom(direct.page);
  await welcomeVoice;
  await phase(direct.page,'waiting').waitFor();
  await direct.page.waitForTimeout(350);
  assert.equal(await voiceCount(direct.page),0);
  assert.equal(await film(direct.page,'intro').evaluate(v=>v.currentTime),0);
  await direct.page.getByRole('button',{name:'Начать приветствие'}).click();
  await voiceStartsOnce(direct.page);
  const title=await direct.page.locator('#santa-greeting-title').textContent();
  const captions=new Set();
  while(await phase(direct.page,'intro').count()){
    const current=await direct.page.locator('.santa-room-caption').allTextContents();
    current.forEach(text=>captions.add(text.replace(/\s+/g,' ')));
    await direct.page.waitForTimeout(105);
  }
  for(const cue of ['Хо-хо-хо!','Здравствуй, дорогой друг!','Ты был отличным дизайнером в этом году,','поэтому вот тебе открытка.','С Новым годом!'])assert.ok(captions.has(cue),JSON.stringify([...captions]));
  await loopTwice(direct.page);
  const speaker=await direct.page.evaluate(async()=>{
    const energy={cat:0,fire:0};
    for(let i=0;i<30;i++){
      await new Promise(resolve=>setTimeout(resolve,110));
      for(const stem of ['cat','fire']){
        const node=window.roomPcm.nodes.findLast(n=>n.stem===stem&&!n.stopped);
        const pcm=new Float32Array(node.speakerBand.fftSize);
        node.speakerBand.getFloatTimeDomainData(pcm);
        energy[stem]+=pcm.reduce((sum,value)=>sum+value*value,0)/pcm.length;
      }
    }
    return Object.fromEntries(Object.entries(energy).map(([stem,value])=>[stem,Math.sqrt(value/30)]));
  });
  assert.ok(speaker.cat>.002 && speaker.cat>speaker.fire*.52, 'Purr must remain present on a 250 Hz high-pass speaker model: '+JSON.stringify(speaker));
  assert.ok(speaker.fire>.001 && speaker.fire<speaker.cat*.55, 'Fireplace should stay a quiet bed without masking the purr: '+JSON.stringify(speaker));
  console.log('Post-gain room PCM above 250 Hz:',speaker);

  assert.equal(await voiceCount(direct.page),1);
  assert.equal(await direct.page.locator('.santa-room-caption').count(),0);
  await direct.context.addInitScript(()=>{
    const native=HTMLMediaElement.prototype.play;
    let denied=false;
    HTMLMediaElement.prototype.play=function(...args){
      if(this.dataset.santaFilm==='loop'&&!denied){
        denied=true;window.loopDenied=true;
        return Promise.reject(new DOMException('Gesture required','NotAllowedError'));
      }
      return native.apply(this,args);
    };
  });
  await direct.page.reload();await phase(direct.page,'loop').waitFor();
  await direct.page.waitForFunction(()=>window.loopDenied===true);
  assert.equal(await direct.page.locator('#santa-greeting-title').textContent(),title);
  assert.equal(await voiceCount(direct.page),0);
  assert.equal(await film(direct.page,'loop').evaluate(v=>v.paused),true);
  const screen=await direct.page.locator('.santa-room-screen').boundingBox();
  await direct.page.mouse.click(screen.x+screen.width*.66,screen.y+screen.height*.50);
  await direct.page.waitForFunction(()=>document.querySelector('[data-santa-film=loop]')?.currentTime>.15);
  assert.equal(await voiceCount(direct.page),0);
  await direct.context.close();
  console.log('Direct lock, approved media, five cues, one voice, two native prop wraps and completed-reload retry passed.');

  const map=await useContext(data,{hasTouch:true,viewport:{width:390,height:844}});
  await map.page.goto(base+townURL);
  await map.page.locator('.winter-town[data-city-ready=yes]').waitFor();
  await map.page.getByRole('button',{name:'Дом Санты',exact:true}).tap();
  await voiceStartsOnce(map.page);
  await map.page.evaluate(()=>location.hash='/games');
  await map.page.locator('.winter-town').waitFor();
  await map.page.waitForFunction(()=>['cat','fire','voice'].every(stem=>window.roomPcm.read(stem)===0));
  await map.context.close();
  console.log('Map touch entry and no room PCM after exit passed.');

  const reduced=await useContext(data,{reducedMotion:'reduce'});
  await openRoom(reduced.page);
  await reduced.page.getByRole('button',{name:'Послушать Санту'}).click();
  await voiceStartsOnce(reduced.page,false);
  await phase(reduced.page,'loop').waitFor();
  assert.equal(await reduced.page.locator('.santa-room-video').count(),0);
  assert.equal(await voiceCount(reduced.page),1);
  await reduced.context.close();

  const silent=await useContext(data);
  await openRoom(silent.page);
  await silent.page.getByRole('button',{name:'Начать приветствие'}).click();
  await voiceStartsOnce(silent.page);
  await silent.page.waitForFunction(()=>document.querySelector('[data-santa-film=intro]')?.currentTime>.65);
  await silent.page.getByRole('button',{name:'Пауза',exact:true}).click();
  const frozen=await film(silent.page,'intro').evaluate(v=>v.currentTime);
  await silent.page.waitForFunction(()=>['cat','fire','voice'].every(stem=>window.roomPcm.read(stem)===0));
  await silent.page.waitForTimeout(180);
  assert.equal(await film(silent.page,'intro').evaluate(v=>v.currentTime),frozen);
  await silent.page.getByRole('button',{name:'Продолжить',exact:true}).click();
  await awaitPCM(silent.page,['voice','cat','fire']);
  const resumed=await silent.page.evaluate(()=>window.roomPcm.nodes.findLast(n=>n.stem==='voice').offset);
  assert.ok(Math.abs(resumed-frozen)<.30,JSON.stringify({resumed,frozen}));
  await silent.page.getByRole('button',{name:'Выключить звук'}).click();
  await phase(silent.page,'loop').waitFor();
  const before=await voiceCount(silent.page);
  await silent.page.getByRole('button',{name:'Включить звук'}).click();
  await awaitPCM(silent.page,['cat','fire']);
  assert.equal(await voiceCount(silent.page),before);
  await silent.context.close();
  console.log('Reduced-motion greeting, synced pause/resume and muted dialogue passed.');
  assert.deepEqual(pageErrors,[]);
} finally {await browser.close();await new Promise(resolve=>serve.httpServer.close(resolve));}
