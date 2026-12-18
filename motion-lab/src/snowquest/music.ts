export interface SnowQuestMusicState {
  active:boolean;
  enabled:boolean;
  intensity?:number;
}
const ASSET=`${import.meta.env.BASE_URL}winter/snowquest/bright-future-game.mp3`;
// Bright Future Beat, shortened only at the loop seam; remove MP3 padding.
const CYCLE=98.28;
const FADE=.034;
const LAME_PRIMING=1105/32000;
function decoderLead(buffer:AudioBuffer){
  return buffer.duration>CYCLE+.025?LAME_PRIMING:0;
}
const clamp=(n:number)=>Number.isFinite(n)?Math.min(1,Math.max(0,n)):0;

export function createSnowQuestMusic():{
  unlock():void; update(state:SnowQuestMusicState):void; dispose():void;
}{
  let active=false,enabled=true,disposed=false,level=.22,applied=-1;
  let context:AudioContext|undefined, filter:BiquadFilterNode|undefined, master:GainNode|undefined;
  let decoded:AudioBuffer|undefined, decode:Promise<void>|undefined;
  let download:AbortController|undefined;
  let offset=0,lead=0;
  let playing:{source:AudioBufferSourceNode;gain:GainNode;started:number;cycle:number}|undefined;
  function setIntensity(){
    if(!context||!filter||!master||Math.abs(level-applied)<.025)return;
    const now=context.currentTime;
    filter.frequency.cancelScheduledValues(now);
    master.gain.cancelScheduledValues(now);
    filter.frequency.setTargetAtTime(8100+Math.pow(level,.83)*6400,now,.095);
    master.gain.setTargetAtTime(.34+level*.08,now,.085);
    applied=level;
  }
  function stop(){
    if(!context||!playing)return;
    const {source,gain,started,cycle}=playing;
    const now=context.currentTime;
    offset=(offset+Math.max(0,now-started))%cycle;
    playing=undefined;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0,now,FADE*.23);
    try {source.stop(now+FADE);} catch {source.disconnect();gain.disconnect();}
  }
  function startIfReady(){
    if(disposed||!active||!enabled||!decoded||!context||context.state!=='running'||!filter||playing)return;
    const ctx=context;
    const loop=Math.min(CYCLE,decoded.duration-lead);
    const source=ctx.createBufferSource(), gain=ctx.createGain(), now=ctx.currentTime;
    source.buffer=decoded;source.loop=true;source.loopStart=lead;source.loopEnd=lead+loop;
    source.connect(gain);gain.connect(filter);
    source.onended=()=>{source.disconnect();gain.disconnect();};
    gain.gain.setValueAtTime(0,now);gain.gain.setTargetAtTime(1,now,.014);
    offset%=loop;
    source.start(now,lead+offset);
    playing={source,gain,started:now,cycle:loop};
  }
  function prepare(){
    if(!context||!enabled||decoded||decode||disposed)return;
    const ctx=context;
    const pending=download=new AbortController();
    decode=fetch(ASSET,{signal:pending.signal}).then(response=>{
      if(!response.ok)throw new Error('Snow Quest soundtrack unavailable');
      return response.arrayBuffer();
    }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
      if(disposed)return;
      decoded=buffer;lead=decoderLead(buffer);startIfReady();
    }).catch(()=>{/* Music is optional: never interrupt gameplay. */}).finally(()=>{
      decode=undefined;
      if(download===pending)download=undefined;
    });
  }
  function unlock(){
    if(disposed)return;
    try{
      if(!context){
        const Audio=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
        if(!Audio)return;
        context=new Audio({latencyHint:'interactive'});
        filter=context.createBiquadFilter();filter.type='lowpass';filter.Q.value=.15;filter.frequency.value=9700;
        master=context.createGain();master.gain.value=.35;filter.connect(master);master.connect(context.destination);
        setIntensity();
      }
      // resume() must be called synchronously in a real start or resume event.
      if(context.state!=='running')void context.resume().then(startIfReady).catch(()=>{});
      prepare();startIfReady();
    }catch{/* The game remains playable when sound is blocked. */}
  }
  return {
    unlock,
    update(state){
      if(disposed)return;
      active=state.active;enabled=state.enabled;
      if(state.intensity!==undefined){level=clamp(state.intensity);setIntensity();}
      if(active&&enabled){prepare();startIfReady();}else stop();
    },
    dispose(){
      if(disposed)return;
      disposed=true;download?.abort();stop();
      filter?.disconnect();master?.disconnect();
      if(context)void context.close().catch(()=>{});
      decoded=undefined;
    },
  };
}
