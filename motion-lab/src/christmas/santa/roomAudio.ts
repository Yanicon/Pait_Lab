import { storage } from '../../storage';
import { winterProgressKey, winterProgressVersion } from '../mapMusicIntro';

const muteKey = (profile: string) => 'santa-house/mute-v1/' + encodeURIComponent(profile);
export const santaRoomMuted = (profile: string) => storage.getItem(muteKey(profile)) === '1';
export const storeSantaRoomMute = (profile: string, muted: boolean) => storage.setItem(muteKey(profile), muted ? '1' : '0');

const files = { fire:'fire-crackle.mp3?v=2', cat:'cat-purr.mp3?v=2', voice:'welcome-voice-user.mp3' } as const;
const audioAsset=(name: string)=>import.meta.env.BASE_URL+'christmas/santa/'+name;
type Stem = keyof typeof files;
type State = { ready: boolean; ambience: boolean; speaking: boolean; voice: 'pending'|'ready'|'missing' };
// Keep the low purr audible through sharp fireplace transients, even on a
// mono laptop or phone. The existing dialogue still ducks this ambience bus.
const signalGain = { fire:.28, cat:1.04 } as const;
const stereo = { fire:.36, cat:-.31 } as const;

export function createSantaRoomAudio() {
  let context: AudioContext | undefined;
  let master: GainNode | undefined, ambienceBus: GainNode | undefined;
  let listener: ((state: State) => void) | undefined;
  let prepared: Record<Stem, Promise<ArrayBuffer|null>> | undefined;
  let disposed = false, running = false, resumeRequested = false;
  let playbackToken = 0, voiceLoading = false;
  let phrase: AudioBufferSourceNode | undefined;
  let ambientEpoch = 0;
  let voice: State['voice']='pending';
  type Loop = {source: AudioBufferSourceNode; gain: GainNode; pan?: StereoPannerNode; start: number};
  const ambience = new Map<'fire'|'cat', Loop>();
  const storedOffset = new Map<'fire'|'cat', number>();
  const buffers: Partial<Record<Stem, Promise<AudioBuffer|null>>> = {};
  const downloads = new AbortController();
  const open = () => context?.state === 'running';
  const permitted = () => running && open() && !disposed && !document.hidden;
  function report() {
    listener?.({ready:open(),ambience:permitted()&&ambience.size>0,speaking:permitted()&&!!phrase,voice});
  }
  function prepare() {
    if (prepared || disposed) return;
    const fetchStem = (key: Stem) =>
      fetch(audioAsset(files[key]), {signal:downloads.signal,priority:key==='voice'?'auto':'high'}).then(response => response.ok ? response.arrayBuffer() : null, () => null).catch(() => null);
    prepared = {fire:fetchStem('fire'),cat:fetchStem('cat'),voice:fetchStem('voice')};
  }
  function decode(key: Stem) {
    prepare();
    const ctx=context;
    if (!ctx || !prepared || disposed) return Promise.resolve(null);
    return buffers[key] ??= prepared[key].then(bytes => bytes && !disposed ? ctx.decodeAudioData(bytes.slice(0)).catch(()=>null) : null).then(buffer=>{
      if (key==='voice' && !disposed) { voice=buffer?'ready':'missing';report(); }
      return buffer;
    });
  }
  function disconnect(source: AudioBufferSourceNode) {
    source.onended=null;
    try {source.stop();} catch {/* Already ended. */}
    source.disconnect();
  }
  function stopAmbience() {
    ambientEpoch++;
    for (const [key,node] of ambience) {
      const now=context?.currentTime??0;
      const duration=node.source.buffer?.duration||1;
      storedOffset.set(key,((storedOffset.get(key)??0)+Math.max(0,now-node.start))%duration);
      disconnect(node.source); node.gain.disconnect(); node.pan?.disconnect();
    }
    ambience.clear();
  }
  function setDucking(duck: boolean) {
    if (context && ambienceBus)
      ambienceBus.gain.setTargetAtTime(duck ? .36 : 1, context.currentTime, .052);
  }
  function stopVoice() {
    playbackToken++;
    voiceLoading=false;
    if (phrase) { disconnect(phrase); phrase=undefined; }
    setDucking(false); report();
  }
  function ensureAmbience() {
    if (!context || !ambienceBus || !permitted()) return;
    const ctx=context, dest=ambienceBus;
    const keyEpoch=ambientEpoch;
    for (const key of ['fire','cat'] as const) {
      if (ambience.has(key)) continue;
      void decode(key).then(buffer => {
        if (!buffer || keyEpoch!==ambientEpoch || !permitted() || ambience.has(key)) return;
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer=buffer; source.loop=true;
        const when=ctx.currentTime;
        gain.gain.setValueAtTime(.0001, when);
        gain.gain.exponentialRampToValueAtTime(signalGain[key], when+.17);
        source.connect(gain);
        const pan=typeof ctx.createStereoPanner==='function' ? ctx.createStereoPanner() : undefined;
        if (pan) { pan.pan.value=stereo[key]; gain.connect(pan); pan.connect(dest); }
        else gain.connect(dest);
        source.onended=()=>{ source.disconnect(); gain.disconnect(); pan?.disconnect(); };
        ambience.set(key,{source,gain,pan,start:when});
        source.start(when, (storedOffset.get(key)??0)%buffer.duration);
        report();
      });
    }
  }
  function ensureContext() {
    if (context || disposed) return context;
    try {
      const Ctor = window.AudioContext ?? (window as Window & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (!Ctor) return undefined;
      const ctx=context=new Ctor({latencyHint:'interactive'});
      master=ctx.createGain(); ambienceBus=ctx.createGain();
      master.connect(ctx.destination); ambienceBus.connect(master);
      ctx.addEventListener('statechange',()=>{if(open())ensureAmbience();report();});
      return ctx;
    } catch {return undefined;}
  }
  function resume(ctx: AudioContext) {
    resumeRequested=true;
    if (ctx.state!=='running') void ctx.resume().then(()=>{ensureAmbience();report();},()=>report());
    else {ensureAmbience();report();}
  }
  return {
    prepare,
    subscribe(handler: (state: State) => void) {listener=handler;report();},
    unlock() {
      if (disposed || document.hidden) return;
      const ctx=ensureContext();
      if (!ctx) return;
      // This call is intentionally synchronous inside the trusted pointer/key event.
      resume(ctx); prepare();
      // Decode the original phrase in advance so the cue need not cut its first syllable.
      void decode('voice');
    },
    setActive(value: boolean) {
      if (disposed || running===value) return;
      running=value;
      if (value) {
        prepare();
        if (context && resumeRequested) resume(context);
      } else {
        stopVoice();
        stopAmbience();
      }
      report();
    },
    isOpen:open,
    isVoiceBusy:() => voiceLoading || !!phrase,
    playVoice(offset: () => number|null, start: () => void) {
      if (!context || !master || !permitted() || voiceLoading || phrase) return;
      const ctx=context, dest=master, token=++playbackToken;
      voiceLoading=true;
      void decode('voice').then(buffer=>{
        if (token!==playbackToken) return;
        voiceLoading=false;
        if (!buffer || !permitted()) return;
        const from=offset();
        if (from===null || !Number.isFinite(from) || from<0 || from>=buffer.duration-.035) return;
        const source=ctx.createBufferSource();
        source.buffer=buffer; source.connect(dest);
        phrase=source;
        source.onended=()=>{
          source.disconnect();
          if (phrase===source) {phrase=undefined;setDucking(false);report();}
        };
        setDucking(true); start(); source.start(ctx.currentTime,from); report();
      });
    },
    stopVoice,
    dispose() {
      disposed=true; running=false; listener=undefined;
      downloads.abort(); stopAmbience(); stopVoice();
      ambienceBus?.disconnect();master?.disconnect();
      if(context) void context.close().catch(()=>{});
      context=undefined;
    },
  };
}

type Controller = ReturnType<typeof createSantaRoomAudio>;
let armed: {profile: string; controller: Controller; expires: ReturnType<typeof setTimeout>} | undefined;
let claimed: Controller | undefined;
function santaGameSoundAllowed(profile: string) {
  try {
    const saved=JSON.parse(storage.getItem(winterProgressKey(profile))??'null');
    return saved?.schemaVersion!==winterProgressVersion || saved.playerId!==profile || saved.settings?.sound!==false;
  } catch {return true;}
}
export function armSantaRoomAudio(profile: string) {
  if (!santaGameSoundAllowed(profile) || santaRoomMuted(profile) || (navigator.userActivation && !navigator.userActivation.isActive)) return;
  if (armed && armed.profile!==profile) { clearTimeout(armed.expires); armed.controller.dispose(); armed=undefined; }
  if (!armed) {
    const controller=createSantaRoomAudio();
    const expires=setTimeout(()=>{if(armed?.controller===controller){armed=undefined;controller.dispose();}},12000);
    armed={profile,controller,expires};
  }
  // Arm before the lazy room mounts, but keep the context silent on the map.
  armed.controller.unlock();
}
export function cancelArmedSantaRoomAudio(profile: string) {
  if (armed?.profile!==profile) return;
  const previous=armed;
  armed=undefined;
  clearTimeout(previous.expires);
  previous.controller.dispose();
}
export function takeSantaRoomAudio(profile: string) {
  if (!armed || armed.profile!==profile) return claimed=createSantaRoomAudio();
  const existing=armed;
  armed=undefined;
  clearTimeout(existing.expires);
  return claimed=existing.controller;
}
export function quietSantaRoomAudio() {
  claimed?.setActive(false);
}
export function releaseSantaRoomAudio(room: Controller) {
  if(claimed===room)claimed=undefined;
  room.dispose();
}
