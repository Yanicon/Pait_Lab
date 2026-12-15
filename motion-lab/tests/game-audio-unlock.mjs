import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {transform} from 'esbuild';
const src=await readFile('src/christmas/audio.ts','utf8');
const {code}=await transform(src,{loader:'ts',format:'esm'});
const {createChristmasAudio}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));

const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}});
class Context {
  static last;
  state='suspended';
  currentTime=1;
  destination={};
  attempts=0;
  started=[];
  gains=[];
  constructor(){Context.last=this;}
  resume(){
    if(++this.attempts===1)return new Promise(()=>{});
    this.state='running';
    return Promise.resolve();
  }
  suspend(){this.state='suspended';return Promise.resolve();}
  close(){this.state='closed';return Promise.resolve();}
  createGain(){
    const gain={gain:param(),connected:false,connect(){this.connected=true;},disconnect(){this.connected=false;}};
    this.gains.push(gain);return gain;
  }
  createOscillator(){
    const me=this;
    return {frequency:param(),connect(){},disconnect(){},stop(){},start(t){me.started.push({t,frequency:this.frequency.value});}};
  }
}
globalThis.document={hidden:false};
globalThis.window={webkitAudioContext:Context};
const audio=createChristmasAudio();
audio.settings(true,false,false);
audio.gesture();
const context=Context.last;
assert.equal(context.attempts,1);
audio.play('confirm');
context.state='interrupted';
// A real user gesture in the app must be able to retry despite an earlier
// suspended resume promise that may never settle.
audio.gesture();
await new Promise(r=>setImmediate(r));
assert.equal(context.attempts,2);
assert.deepEqual(context.started.map(a=>a.frequency),[392,523]);
const effectsBus=context.gains[0];
assert.ok(effectsBus.connected);
audio.settings(false,false,false);
assert.equal(effectsBus.connected,false,'current cue tail disconnected immediately by mute');
audio.play('confirm');
assert.equal(context.started.length,2);
audio.close();
console.log('PASS prefixed Web Audio, pending resume, interrupted trusted retry, queued first cue, immediate mute and no delayed effect while muted');
