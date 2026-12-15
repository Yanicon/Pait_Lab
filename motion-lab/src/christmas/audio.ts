import type { SoundCue } from './contract';

// Original synthesized audio: tuned like soft bells and wood blocks, no external recordings.
const effects: Record<SoundCue, [number[], number, OscillatorType, number]> = {
  select:[[330],.065,'sine',.065], confirm:[[392,523],.12,'sine',.09], error:[[220,155],.17,'triangle',.08],
  reward:[[392,494,587,784],.40,'sine',.095], unlock:[[440,660,880],.32,'sine',.09],
  coin:[[784,1175],.15,'sine',.09], jump:[[293,523,659],.19,'triangle',.07], hit:[[145,88],.13,'triangle',.15],
  boost:[[330,440,587,784],.28,'triangle',.07], collision:[[170,98],.16,'triangle',.10],
  train:[[174,232,174],.32,'sine',.09], arrive:[[392,523,659],.31,'sine',.08],
  pack:[[246,185],.15,'triangle',.07], deliver:[[523,659,784],.30,'sine',.10],
  purchase:[[349,523,698],.34,'triangle',.08], final:[[262,330,392,523,659,784,1047],.78,'sine',.11],
};
const carol = [392,494,587,659,587,523,494,440,349,440,523,587,523,494,440,392,330,392,494,523,494,440,392,330,293,349,440,494,440,392,349,293];
export function createChristmasAudio() {
  let ctx: AudioContext | undefined, loop: ReturnType<typeof setInterval> | undefined;
  let musicBus: GainNode | undefined, effectsBus: GainNode | undefined;
  let index = 0, music = false, sfx = true, suspended = false;
  let resuming: Promise<void> | undefined;
  let pending: { cue: SoundCue; until: number } | undefined;
  function tone(f: number, when: number, length: number, volume: number, type: OscillatorType, output?: AudioNode) {
    if (!ctx || ctx.state !== 'running') return;
    const oscillator = ctx.createOscillator(), gain = ctx.createGain();
    oscillator.type = type; oscillator.frequency.value = f;
    gain.gain.setValueAtTime(.0001, when); gain.gain.exponentialRampToValueAtTime(volume, when+.012);
    gain.gain.exponentialRampToValueAtTime(.0001, when+length);
    oscillator.connect(gain); gain.connect(output ?? ctx.destination);
    oscillator.start(when); oscillator.stop(when+length+.015);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
  function stopMusic() { if (loop !== undefined) clearInterval(loop); loop = undefined; if (musicBus) { musicBus.disconnect(); musicBus = undefined; } }
  function sync() {
    if (!ctx || ctx.state !== 'running' || !music || suspended || document.hidden) { stopMusic(); return; }
    if (loop !== undefined) return;
    musicBus = ctx.createGain(); musicBus.gain.value = .8; musicBus.connect(ctx.destination);
    const pulse = () => {
      if (!ctx || document.hidden || !musicBus) return;
      const i = index++ % carol.length;
      tone(carol[i], ctx.currentTime, .71, .032, 'sine', musicBus);
      if (i%4 === 0) tone(carol[i]/2, ctx.currentTime+.02, 1.1, .018, 'triangle', musicBus);
    };
    pulse(); loop = setInterval(pulse, 410);
  }
  function stopEffects() { effectsBus?.disconnect(); effectsBus=undefined; }
  function playCue(cue:SoundCue) {
    if (!ctx || !sfx || document.hidden || suspended) return;
    const data = effects[cue]; if (!data) return;
    const [notes,duration,type,volume] = data;
    if (!effectsBus) {
      effectsBus=ctx.createGain();
      effectsBus.connect(ctx.destination);
    }
    notes.forEach((f,i)=>tone(f,ctx!.currentTime + i*duration/notes.length, Math.max(.058,duration/notes.length+.07), volume, type, effectsBus));
  }
  function resume(inGesture=false) {
    const active=ctx;
    if (!active||active.state==='closed'||(!inGesture&&resuming)) return;
    let p: Promise<void>;
    // A speculative resume (visibility, settings, or touch pointerdown)
    // can stay pending. It must not swallow a later trusted click/tap.
    try { p=active.resume(); } catch { return; }
    resuming=p;
    void p.then(() => {
      if(ctx!==active||active.state!=='running') return;
      sync();
      const effect=pending;
      pending=undefined;
      if(effect && performance.now()<effect.until) playCue(effect.cue);
    },()=>{}).finally(() => {if(resuming===p) resuming=undefined;});
  }
  return {
    gesture() {
      if ((!sfx && !music) || suspended || document.hidden) return;
      if (!ctx || ctx.state==='closed') {
        const Audio=window.AudioContext||(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
        if(!Audio)return;
        try { ctx=new Audio(); } catch { return; }
      }
      // WebKit can also report "interrupted" after the tab or audio
      // output has been suspended by the operating system.
      if (ctx.state !== 'running') resume(true);
      else sync();
    },
    settings(newSound:boolean,newMusic:boolean,blocked:boolean) {
      sfx = newSound; music = newMusic; suspended = blocked; sync();
      if (!sfx || blocked || document.hidden) { pending=undefined; stopEffects(); }
      if (ctx && (blocked || document.hidden) && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
      if (ctx && (sfx || music) && !blocked && !document.hidden && ctx.state !== 'running') resume();
    },
    play(cue:SoundCue) {
      if (!ctx || !sfx || document.hidden || suspended) return;
      if (ctx.state==='running') playCue(cue);
      else if (resuming) pending={cue,until:performance.now()+700};
    },
    close() {
      stopMusic(); stopEffects(); pending=undefined; resuming=undefined;
      if (ctx) void ctx.close().catch(() => undefined);
      ctx = undefined;
    },
  };
}

/** Ignore scripted clicks and non-activating keyboard events. The callback
 * stays inline on pointerup/click/keydown; a deferred effect is too late. */
export function isGameAudioGesture(event:Event) {
  return event.isTrusted && (!(event instanceof KeyboardEvent) ||
    !event.repeat && !['Alt','Control','Meta','Shift','Escape'].includes(event.key));
}
