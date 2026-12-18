/** Original, sample-free foley for the snowball course. The score is a separate player. */
type FoleyFrame = {
  speed: number
  grounded: boolean
  ice: boolean
  wind: number
  storm: number
}
export type SnowQuestCue =
  | 'land' | 'bump' | 'tree' | 'rock' | 'trap' | 'gate' | 'beam'
  | 'spring' | 'boost' | 'deer' | 'bear-enter' | 'bear-hit' | 'bear-exit'

const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x))
type WindowAudio = Window & { webkitAudioContext?: typeof AudioContext }
type NoiseLayer = { level: GainNode; filter: BiquadFilterNode; source: AudioBufferSourceNode }

export function createSnowQuestFoley() {
  let context: AudioContext | undefined
  let master: GainNode | undefined
  let snow: NoiseLayer | undefined
  let grit: NoiseLayer | undefined
  let gust: NoiseLayer | undefined
  let whistle: NoiseLayer | undefined
  let envelope: GainNode | undefined
  let lfo: OscillatorNode | undefined
  let noise: AudioBuffer | undefined
  let disposed = false
  let running = false
  let finishing = false
  let audible = true
  let unlockRequested = false
  let lastFrame = 0
  let voices = 0
  const lastCue = new Map<SnowQuestCue, number>()

  function boot() {
    if (disposed || context) return
    const Ctor = window.AudioContext || (window as WindowAudio).webkitAudioContext
    if (!Ctor) return
    try {
      context = new Ctor()
      master = context.createGain()
      master.gain.value = 0
      const peak = context.createDynamicsCompressor()
      peak.threshold.value = -17
      peak.knee.value = 19
      peak.ratio.value = 5
      peak.attack.value = 0.008
      peak.release.value = 0.16
      master.connect(peak).connect(context.destination)
      const rate = context.sampleRate
      noise = context.createBuffer(1, Math.ceil(rate * 6), rate)
      const samples = noise.getChannelData(0)
      let seed = 0x67a2d993
      let low = 0
      for (let i = 0; i < samples.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const white = seed / 0x80000000 - 1
        low = 0.92 * low + 0.08 * white
        const fade = Math.min(1, i / (rate * 0.035), (samples.length - 1 - i) / (rate * 0.035))
        samples[i] = (white * 0.46 + low * 1.55) * fade
      }
      envelope = context.createGain()
      envelope.gain.value = 0.67
      envelope.connect(master)
      lfo = context.createOscillator()
      lfo.type = 'triangle'
      lfo.frequency.value = 5
      const modulation = context.createGain()
      modulation.gain.value = 0.28
      lfo.connect(modulation).connect(envelope.gain)
      lfo.start()
      const layer = (type: BiquadFilterType, hz: number, q: number, offset: number, output: AudioNode): NoiseLayer => {
        const c = context!
        const source = c.createBufferSource()
        source.buffer = noise!
        source.loop = true
        const filter = c.createBiquadFilter()
        filter.type = type
        filter.frequency.value = hz
        filter.Q.value = q
        const level = c.createGain()
        level.gain.value = 0
        source.connect(filter).connect(level).connect(output)
        source.start(0, offset)
        return { source, filter, level }
      }
      snow = layer('bandpass', 700, 0.56, 0.31, envelope)
      grit = layer('highpass', 2100, 0.7, 1.81, envelope)
      gust = layer('lowpass', 420, 0.61, 3.21, master)
      whistle = layer('bandpass', 920, 2.6, 4.77, master)
      syncMaster()
    } catch {
      dispose()
    }
  }

  function syncMaster() {
    if (!context || !master) return
    master.gain.setTargetAtTime((running || finishing) && audible ? 0.8 : 0, context.currentTime, running && audible ? 0.045 : 0.018)
    if (!running || !audible) {
      for (const layer of [snow, grit, gust, whistle])
        layer?.level.gain.setTargetAtTime(0, context.currentTime, 0.035)
    }
  }

  function unlock() {
    unlockRequested = true
    if (!audible) return
    boot()
    if (context?.state !== 'running') void context?.resume().catch(() => undefined)
  }

  function setPlaying(next: boolean, tail = false) {
    if (running === next && finishing === tail) return
    running = next
    finishing = tail
    syncMaster()
  }

  function setEnabled(next: boolean) {
    if (audible === next) return
    audible = next
    if (next && unlockRequested) unlock()
    syncMaster()
  }

  function update(frame: FoleyFrame) {
    if (!running || !audible || !context || !snow || !grit || !gust || !whistle || !lfo) return
    const t = context.currentTime
    if (t - lastFrame < 0.034) return
    lastFrame = t
    const pace = clamp(frame.speed / 18)
    const rolling = frame.grounded ? clamp((frame.speed - 0.7) / 11) * (frame.ice ? 1 : 2 / 3) : 0
    const storm = clamp(frame.storm)
    const wind = clamp(Math.abs(frame.wind))
    const buffeting = 0.83 + Math.sin(t * 2.8) * 0.11 + Math.sin(t * 5.3) * 0.06
    snow.level.gain.setTargetAtTime(rolling * (frame.ice ? 0.022 : 0.132), t, 0.062)
    grit.level.gain.setTargetAtTime(rolling * (frame.ice ? 0.067 : 0.050), t, 0.062)
    snow.filter.frequency.setTargetAtTime(frame.ice ? 1180 : 510 + pace * 780, t, 0.11)
    grit.filter.frequency.setTargetAtTime(frame.ice ? 1400 : 2040 + pace * 800, t, 0.11)
    lfo.frequency.setTargetAtTime(4.5 + pace * 18, t, 0.1)
    gust.level.gain.setTargetAtTime((0.045 * pace + 0.14 * wind + 0.27 * storm) * buffeting, t, 0.14)
    gust.filter.frequency.setTargetAtTime(285 + pace * 170 + storm * 460, t, 0.19)
    whistle.level.gain.setTargetAtTime((0.01 * pace + storm * 0.09 + wind * 0.034) * buffeting, t, 0.19)
    whistle.filter.frequency.setTargetAtTime(740 + storm * 260 + Math.sin(t * 1.36) * 95, t, 0.16)
  }

  function cue(kind: SnowQuestCue, pan = 0, strength = 1) {
    if (!running || !audible || context?.state !== 'running' || !master || !noise || voices >= 10) return
    const c = context
    const now = c.currentTime
    const cooldown = kind === 'land' || kind === 'bump' ? 0.12 : 0.20
    if (now - (lastCue.get(kind) ?? -100) < cooldown) return
    lastCue.set(kind, now)
    voices += 1
    const level = c.createGain()
    level.gain.value = clamp(strength, 0.12, 1.35)
    if (typeof c.createStereoPanner === 'function') {
      const stereo = c.createStereoPanner()
      stereo.pan.value = clamp(pan, -1, 1) * 0.77
      level.connect(stereo).connect(master)
    } else level.connect(master)
    let latest: AudioScheduledSourceNode | undefined
    let end = 0
    const keep = (node: AudioScheduledSourceNode, duration: number) => {
      if (end < duration) { end = duration; latest = node }
    }
    const burst = (type: BiquadFilterType, from: number, to: number, volume: number, length: number, delay = 0, q = 0.75) => {
      const t = now + delay
      const src = c.createBufferSource()
      src.buffer = noise!
      const filter = c.createBiquadFilter()
      filter.type = type
      filter.Q.value = q
      filter.frequency.setValueAtTime(from, t)
      filter.frequency.exponentialRampToValueAtTime(to, t + length)
      const env = c.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.028, length * 0.29))
      env.gain.exponentialRampToValueAtTime(0.0001, t + length)
      src.connect(filter).connect(env).connect(level)
      src.start(t, 0.2 + ((now * 4.31) % 4))
      src.stop(t + length)
      keep(src, delay + length)
    }
    const tone = (type: OscillatorType, from: number, to: number, volume: number, length: number, delay = 0, cutoff = 1800) => {
      const t = now + delay
      const osc = c.createOscillator()
      osc.type = type
      osc.frequency.setValueAtTime(from, t)
      osc.frequency.exponentialRampToValueAtTime(to, t + length)
      const filter = c.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = cutoff
      const env = c.createGain()
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(volume, t + Math.min(0.034, length * 0.29))
      env.gain.exponentialRampToValueAtTime(0.0001, t + length)
      osc.connect(filter).connect(env).connect(level)
      osc.start(t)
      osc.stop(t + length)
      keep(osc, delay + length)
    }
    switch (kind) {
      case 'land':
        burst('bandpass', 1680, 500, 0.33, 0.24)
        tone('sine', 99, 45, 0.14, 0.16)
        break
      case 'tree':
      case 'rock':
      case 'bump':
        burst('bandpass', kind === 'rock' ? 2100 : 940, 490, 0.42, 0.22)
        tone('triangle', kind === 'rock' ? 182 : 124, 54, 0.28, 0.17, 0, 650)
        if (kind === 'tree') burst('highpass', 2600, 1080, 0.12, 0.23, 0.035)
        break
      case 'gate':
      case 'beam':
      case 'trap':
        burst('highpass', 3500, 900, 0.21, 0.20)
        tone('square', 415, 150, 0.17, 0.10, 0, 950)
        tone('triangle', 590, 240, 0.14, 0.16, 0.085)
        break
      case 'spring':
        tone('triangle', 88, 325, 0.27, 0.30)
        tone('sine', 260, 145, 0.15, 0.21, 0.125)
        burst('bandpass', 900, 320, 0.31, 0.21)
        break
      case 'boost':
        burst('bandpass', 460, 1630, 0.37, 0.48)
        tone('triangle', 120, 450, 0.12, 0.32)
        break
      case 'deer':
        tone('triangle', 286, 208, 0.24, 0.27, 0, 1220)
        tone('sawtooth', 316, 173, 0.10, 0.29, 0.055, 1130)
        burst('bandpass', 890, 420, 0.21, 0.30, 0.035, 2.2)
        for (let i = 0; i < 3; i++) burst('bandpass', 1280, 590, 0.24 - i * 0.04, 0.084, 0.18 + i * 0.12)
        break
      case 'bear-enter':
      case 'bear-hit':
      case 'bear-exit': {
        const exit = kind === 'bear-exit'
        const hit = kind === 'bear-hit'
        const amount = exit ? 0.52 : 1
        tone('sawtooth', hit ? 79 : 65, exit ? 30 : 39, 0.23 * amount, 0.70, 0, 340)
        tone('triangle', 94, 44, 0.17 * amount, 0.53, 0.09, 380)
        burst('bandpass', 410, 195, 0.53 * amount, 0.66, 0, 1.35)
        burst('lowpass', 550, 170, 0.25 * amount, 0.40, 0.18)
        if (hit) {
          tone('sine', 122, 36, 0.43, 0.25, 0, 280)
          burst('bandpass', 1800, 440, 0.43, 0.31)
        }
        break
      }
    }
    if (latest) (latest as AudioScheduledSourceNode).onended = () => {
      voices = Math.max(0, voices - 1)
      level.disconnect()
    }
  }

  function dispose() {
    if (disposed) return
    disposed = true
    for (const layer of [snow, grit, gust, whistle]) {
      try { layer?.source.stop() } catch { /* already stopped */ }
    }
    try { lfo?.stop() } catch { /* already stopped */ }
    if (context && context.state !== 'closed') void context.close().catch(() => undefined)
  }

  return { unlock, setPlaying, setEnabled, update, cue, dispose }
}

