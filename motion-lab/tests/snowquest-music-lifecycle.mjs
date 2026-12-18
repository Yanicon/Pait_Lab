import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {createServer} from 'vite'
import react from '@vitejs/plugin-react'

const playwright=process.env.PAIT_PLAYWRIGHT_PATH
  ? await import(pathToFileURL(process.env.PAIT_PLAYWRIGHT_PATH).href)
  : await import('playwright')
// Only course completion/renderer are fixtures. React component, trusted gestures,
// attempt remounts, soundtrack, foley and timing are the production modules.
const fixture={
  name:'snowquest-audio-fixture',enforce:'pre',
  transform(code,id){
    if(id.endsWith('/src/snowquest/SnowQuest.tsx'))return code
      .replace("from './scene'","from 'virtual:qa-scene'")
      .replace("from './physics'","from 'virtual:qa-physics'")
  },
  resolveId(id){if(id.startsWith('virtual:qa-'))return '\0'+id},
  load(id){
    if(id==='\0virtual:qa-scene')return 'export function createScene(){return {render(){},dispose(){}}}'
    if(id==='\0virtual:qa-physics')return `
      export * from '/src/snowquest/physics.ts'
      import {stepRun as realStep} from '/src/snowquest/physics.ts'
      export function stepRun(level,run,input,dt){
        if(window.finishCourse){
          window.finishCourse=false;run.status='won';run.z=level.length;run.radius=level.target;
        }else realStep(level,run,input,dt);
      }`
    if(id==='\0virtual:qa-entry')return `
      import React from 'react'
      import {createRoot} from 'react-dom/client'
      import SnowQuest from '/src/snowquest/SnowQuest.tsx'
      const root=createRoot(document.getElementById('root'))
      root.render(React.createElement(SnowQuest,{
        profile:'qa-audio-lifecycle',onExit:()=>root.unmount(),reduced:true,
        startsMuted:true,musicEnabled:true,unlockEffects(){},play(){}
      }))
    `
  }
}
const server=await createServer({configFile:false,plugins:[react({fastRefresh:false}),fixture],
  resolve:{dedupe:['react','react-dom']},server:{host:'127.0.0.1',port:0}})
await server.listen()
const browser=await playwright.chromium.launch({executablePath:process.env.PAIT_CHROMIUM||undefined,
  args:['--disable-dev-shm-usage','--autoplay-policy=document-user-activation-required']})
const page=await browser.newPage({viewport:{width:1440,height:900}})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const score=()=>page.evaluate(()=>window.musicProof.summary())
const phase=(wanted,stage)=>page.locator(`.snow-quest[data-phase="${wanted}"][data-stage="${stage}"]`).waitFor()
const showMeter=(audible)=>page.waitForFunction(a=>a?window.musicProof.level()>.008:window.musicProof.level()<.0002,audible)

try{
  await page.addInitScript(()=>{
    const sources=[]
    const analysers=new WeakMap()
    const base=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(destination,...args){
      if(destination===this.context.destination){
        const analyser=this.context.createAnalyser()
        analyser.fftSize=1024
        base.call(this,analyser);analysers.set(this.context,analyser)
      }
      return base.call(this,destination,...args)
    }
    const start=AudioBufferSourceNode.prototype.start
    const stop=AudioBufferSourceNode.prototype.stop
    AudioBufferSourceNode.prototype.start=function(at,offset){
      if(this.buffer?.duration>90)sources.push({node:this,offset,loop:this.loop,stopped:false})
      return start.call(this,at,offset)
    }
    AudioBufferSourceNode.prototype.stop=function(at){
      const entry=sources.find(item=>item.node===this)
      if(entry)entry.stopped=true
      return stop.call(this,at)
    }
    window.musicProof={
      summary:()=>sources.map(({node,offset,loop,stopped})=>({offset,loop,stopped,state:node.context.state})),
      level(){
        const context=sources.at(-1)?.node.context
        if(!context||context.state==='closed')return 0
        const a=analysers.get(context)
        const pcm=new Float32Array(a.fftSize)
        a.getFloatTimeDomainData(pcm)
        return Math.sqrt(pcm.reduce((sum,n)=>sum+n*n,0)/pcm.length)
      }
    }
    window.qaVisibility=(hidden)=>{
      Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
      document.dispatchEvent(new Event('visibilitychange'))
    }
  })
  let musicDownloads=0
  page.on('response',response=>{
    if(response.ok()&&response.url().endsWith('/bright-future-game.mp3'))musicDownloads++
  })
  await page.route('**/snowquest-audio-lifecycle',r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
    <div id="root"></div><script type="module">
    import RefreshRuntime from '/@react-refresh'
    RefreshRuntime.injectIntoGlobalHook(window)
    window.$RefreshReg$=()=>{}
    window.$RefreshSig$=()=>type=>type
    window.__vite_plugin_react_preamble_installed__=true
    await import('/@id/__x00__virtual:qa-entry')
    </script>`}))
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/snowquest-audio-lifecycle')
  await phase('ready',1)
  await page.getByRole('button',{name:'Включить звук'}).click()
  assert.equal((await score()).length,0,'unmute not the first play gesture')
  assert.equal(musicDownloads,0)
  await page.getByRole('button',{name:'Начать заезд'}).click()
  await phase('running',1);await showMeter(true)
  const [first]=await score()
  assert.equal(first.loop,true)
  await page.evaluate(()=>window.finishCourse=true)
  await phase('stageWon',1);await showMeter(true)
  assert.deepEqual(await score(),[first],'score is the exact same active node on results')
  await page.getByRole('button',{name:'Начать следующую трассу'}).click()
  await phase('ready',2);await showMeter(true)
  assert.deepEqual(await score(),[first],'keyed Attempt remount leaves the phrase running')
  await page.getByRole('button',{name:'Начать заезд'}).click()
  await phase('running',2);await showMeter(true)
  assert.deepEqual(await score(),[first],'second track cannot start a second soundtrack')
  await page.evaluate(()=>window.finishCourse=true)
  await phase('stageWon',2);await showMeter(true)
  assert.deepEqual(await score(),[first],'result of track two has the same uninterrupted score')
  await page.getByRole('button',{name:'Начать следующую трассу'}).click()
  await phase('ready',3);await showMeter(true)
  assert.deepEqual(await score(),[first],'track three preview has the same uninterrupted score')
  await page.evaluate(()=>window.qaVisibility(true))
  await showMeter(false)
  assert.equal((await score())[0].stopped,true,'hiding between tracks silences the score')
  await page.evaluate(()=>window.qaVisibility(false))
  await showMeter(true)
  const resumed=await score()
  assert(resumed.length===2&&resumed[1].offset>first.offset+.06)
  await page.getByRole('button',{name:'Начать заезд'}).click()
  await phase('running',3);await showMeter(true)
  assert.deepEqual(await score(),resumed)
  await page.keyboard.press('Escape');await phase('paused',3);await showMeter(false)
  await page.keyboard.press('Escape');await phase('running',3);await showMeter(true)
  const played=await score()
  assert(played.length===3&&played[2].offset>=resumed[1].offset)
  await page.getByRole('button',{name:'Выключить звук'}).click();await showMeter(false)
  await page.getByRole('button',{name:'Включить звук'}).click();await showMeter(true)
  const unmuted=await score();assert(unmuted.length===4&&unmuted[3].offset>=played[2].offset)
  await page.getByRole('button',{name:'К карте'}).click()
  await page.waitForFunction(()=>window.musicProof.summary().every(s=>s.state==='closed'))
  await showMeter(false)
  assert.equal(musicDownloads,1,'score is fetched once across all attempts')
  assert.deepEqual(errors,[])
  console.log({pcm:true,uninterruptedTrackTransitions:2,files:musicDownloads,hiddenOffset:resumed[1].offset,
    pauseOffset:played[2].offset,muteOffset:unmuted[3].offset,exitCloses:true})
}finally{await browser.close();await server.close()}

