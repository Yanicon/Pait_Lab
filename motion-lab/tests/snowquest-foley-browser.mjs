import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

// Set PLAYWRIGHT_PATH to an installed Playwright module if not installed here.
const { chromium } = await import(process.env.PLAYWRIGHT_PATH
  ? pathToFileURL(process.env.PLAYWRIGHT_PATH).href : 'playwright')
const js = ts.transpileModule(await readFile(new URL('../src/snowquest/foley.ts', import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
}).outputText.replace('export function createSnowQuestFoley', 'window.createSnowQuestFoley = function createSnowQuestFoley')
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-background-timer-throttling'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.setContent('<button id="start">Start</button><button id="unmute">Unmute</button>')
  await page.addScriptTag({ content: js })
  await page.evaluate(() => {
    const connect = AudioNode.prototype.connect
    let anyContexts = 0
    const analysers = []
    const Actual = window.AudioContext
    window.AudioContext = class extends Actual {
      constructor(...args) {
        super(...args)
        anyContexts++
      }
    }
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination instanceof AudioDestinationNode) {
        const a = this.context.createAnalyser()
        a.fftSize = 1024
        const data = new Float32Array(a.fftSize)
        analysers.push({ a, data })
        connect.call(this, a)
      }
      return connect.call(this, destination, ...args)
    }
    window.fx = window.createSnowQuestFoley()
    window.peak = () => {
      let m = 0
      for (const { a, data } of analysers) {
        if (a.context.state === 'closed') continue
        a.getFloatTimeDomainData(data)
        for (const y of data) m = Math.max(m, Math.abs(y))
      }
      return m
    }
    window.contexts = () => analysersStatus()
    function analysersStatus() {
      return { created: anyContexts, active: analysers.filter(({ a }) => a.context.state !== 'closed').length }
    }
    window.sample = async (ms, frame) => {
      let peak = 0
      const end = performance.now() + ms
      do {
        if (frame) window.fx.update(frame)
        peak = Math.max(peak, window.peak())
        await new Promise(resolve => setTimeout(resolve, 21))
      } while (performance.now() < end)
      return peak
    }
    window.fx.setEnabled(false)
    document.querySelector('#start').onclick = () => {
      window.fx.unlock()
      window.fx.setPlaying(true)
    }
    document.querySelector('#unmute').onclick = () => window.fx.setEnabled(true)
  })
  await page.click('#start')
  assert.deepEqual(await page.evaluate(() => window.contexts()), { created: 0, active: 0 })
  await page.click('#unmute')
  await page.waitForFunction(() => window.contexts().active === 1)
  const base = () => ({ speed: 12, grounded: true, ice: false, storm: 0, wind: 0 })
  const pcm = {}
  pcm.snow = await page.evaluate(base => window.sample(360, base), base())
  assert(pcm.snow > .009 && pcm.snow < .5, JSON.stringify(pcm))
  const airborne = { ...base(), grounded: false, speed: 0 }
  await page.evaluate(frame => window.sample(420, frame), airborne)
  pcm.airborne = await page.evaluate(frame => window.sample(130, frame), airborne)
  assert(pcm.airborne < .003, JSON.stringify(pcm))
  pcm.storm = await page.evaluate(frame => window.sample(470, frame), { ...airborne, storm: 1, wind: .85 })
  assert(pcm.storm > .065 && pcm.storm < .8, JSON.stringify(pcm))
  for (const cue of ['land', 'tree', 'rock', 'trap', 'beam', 'gate', 'spring', 'boost', 'deer', 'bear-enter', 'bear-hit', 'bear-exit']) {
    await page.evaluate(frame => window.sample(420, frame), airborne)
    pcm[cue] = await page.evaluate(kind => {
      window.fx.cue(kind, -.45)
      return window.sample(560)
    }, cue)
    assert(pcm[cue] > .025 && pcm[cue] < .95, JSON.stringify(pcm))
  }
  await page.evaluate(frame => window.sample(400, frame), base())
  pcm.pause = await page.evaluate(async () => {
    window.fx.setPlaying(false)
    window.fx.cue('bear-hit')
    await new Promise(r => setTimeout(r, 210))
    return window.sample(130)
  })
  assert(pcm.pause < .004, JSON.stringify(pcm))
  pcm.resume = await page.evaluate(frame => {
    window.fx.setPlaying(true)
    return window.sample(270, frame)
  }, base())
  assert(pcm.resume > .009, JSON.stringify(pcm))
  await page.evaluate(frame => window.sample(390, frame), airborne)
  pcm.finishTail = await page.evaluate(() => {
    window.fx.cue('bear-hit')
    window.fx.setPlaying(false, true)
    return window.sample(400)
  })
  assert(pcm.finishTail > .045, JSON.stringify(pcm))
  pcm.muted = await page.evaluate(async () => {
    window.fx.setEnabled(false)
    await new Promise(r => setTimeout(r, 240))
    return window.sample(100)
  })
  assert(pcm.muted < .004, JSON.stringify(pcm))
  await page.evaluate(() => window.fx.dispose())
  await page.waitForFunction(() => window.contexts().active === 0)
  assert.deepEqual(errors, [])
  console.log('Snow Quest foley, Chromium PCM:', Object.fromEntries(Object.entries(pcm).map(([k, v]) => [k, Number(v.toFixed(5))])))
} finally { await browser.close() }

