import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { BOOST_DURATION, boostRemaining, courseEvent, courseFeatures, featurePose, freshRun, hazardPose, makeLevel, stepRun, surfaceAt, trackCenter, type Input } from './physics';
import { createScene } from './scene';
import { createSnowQuestMusic } from './music';
import { createSnowQuestFoley, type SnowQuestCue } from './foley';
import { keepParts, restoredParts } from './progress';
import type { SoundCue } from '../christmas/contract';
import './quest.css';

const TRACKS=['Большой спуск','Ледяной лес','Последний снежок'];
const PARTS=['Основание','Туловище','Голова'];
const SURFACES={packed:'Утоптанный снег',powder:'Свежий снег',drift:'Глубокий снег',ice:'Лёд · скользко',stone:'Камни · нет роста'} as const;
const idle=():Input=>({left:false,right:false,fast:false,brake:false,jump:false});
const keymap:Record<string,keyof Input>={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'fast',ArrowUp:'fast',KeyS:'brake',ArrowDown:'brake',Space:'jump'};
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0] || 1;
const pct=(v:number)=>Math.max(0,Math.min(100,v));
const stylePct=(v:number)=>({'--quest-meter':pct(v)+'%'} as CSSProperties);
type Phase='ready'|'running'|'paused'|'lost'|'small'|'stageWon'|'complete'|'noWebGL';
type Props={profile:string;onExit:()=>void;reduced:boolean;startsMuted:boolean;musicEnabled:boolean;unlockEffects:()=>void;play:(cue:SoundCue)=>void};

export default function SnowQuest(props:Props){
  const [parts,setParts]=useState(()=>restoredParts(props.profile));
  const [muted,setMuted]=useState(props.startsMuted);
  // A new Attempt resets physics and foley, not the musical phrase.
  const score=useRef<ReturnType<typeof createSnowQuestMusic>|null>(null);
  const scoreStarted=useRef(false);
  const scorePhase=useRef<Phase>('ready');
  const mutedForScore=useRef(props.startsMuted);
  const musicEnabled=useRef(props.musicEnabled);
  musicEnabled.current=props.musicEnabled;
  const syncScore=useCallback((intensity?:number)=>{
    const phase=scorePhase.current;
    const active=scoreStarted.current&&!document.hidden
      &&phase!=='paused'&&phase!=='complete'&&phase!=='noWebGL';
    score.current?.update({active,enabled:musicEnabled.current&&!mutedForScore.current,intensity});
  },[]);
  useEffect(()=>{
    const instance=createSnowQuestMusic();
    score.current=instance;
    const visibility=()=>syncScore();
    document.addEventListener('visibilitychange',visibility);
    syncScore();
    return()=>{
      document.removeEventListener('visibilitychange',visibility);
      instance.dispose();score.current=null;
    };
  },[syncScore]);
  useEffect(()=>syncScore(),[props.musicEnabled,syncScore]);
  const transitionScore=useCallback((phase:Phase)=>{
    scorePhase.current=phase;
    if(phase==='running')scoreStarted.current=true;
    syncScore();
  },[syncScore]);
  const unlockScore=useCallback(()=>{
    if(scoreStarted.current&&musicEnabled.current&&!mutedForScore.current)score.current?.unlock();
  },[]);
  const changeMute=useCallback((value:boolean)=>{
    mutedForScore.current=value;
    setMuted(value);syncScore();
  },[syncScore]);
  const [replay,setReplay]=useState(false);
  const [attempt,setAttempt]=useState(()=>({stage:Math.min(parts,2),seed:seed()}));
  const retry=useCallback((stage:number)=>setAttempt({stage,seed:seed()}),[]);
  const restart=useCallback(()=>{setReplay(true);setParts(0);retry(0);},[retry]);
  const save=useCallback((n:number)=>{
    const saved=keepParts(props.profile,n);
    setParts(replay?n:saved);
  },[props.profile,replay]);
  return <Attempt key={attempt.stage+':'+attempt.seed} {...props} startsMuted={muted} onMute={changeMute} transitionScore={transitionScore} unlockScore={unlockScore} syncScore={syncScore} attempt={attempt} parts={parts} onSave={save} retry={retry} restart={restart}/>;
}

function Attempt({attempt,parts,onSave,retry,restart,onExit,reduced,startsMuted,onMute,transitionScore,unlockScore,syncScore,unlockEffects,play}:Props&{
  attempt:{stage:number;seed:number};parts:number;onSave:(n:number)=>void;onMute:(v:boolean)=>void;retry:(stage:number)=>void;restart:()=>void;
  transitionScore:(phase:Phase)=>void;unlockScore:()=>void;syncScore:(intensity?:number)=>void;
}){
  const level=useMemo(()=>makeLevel(attempt.stage,attempt.seed),[attempt]);
  const [phase,setPhase]=useState<Phase>(parts===3?'complete':'ready');
  const phaseRef=useRef<Phase>(phase);
  const muteRef=useRef(startsMuted), [muted,setMuted]=useState(startsMuted);
  const foley=useRef<ReturnType<typeof createSnowQuestFoley>|null>(null);
  const hasStarted=useRef(false);
  useEffect(()=>{
    const effects=createSnowQuestFoley();
    effects.setEnabled(!muteRef.current);
    foley.current=effects;
    return()=>{effects.dispose();foley.current=null;};
  },[]);
  const reducedRef=useRef(reduced);reducedRef.current=reduced;
  const partsRef=useRef(parts);partsRef.current=parts;
  const area=useRef<HTMLElement>(null), canvas=useRef<HTMLCanvasElement>(null), panel=useRef<HTMLDivElement>(null);
  const initial=useMemo(()=>{
    const r=freshRun();r.x=trackCenter(level,0);
    if(partsRef.current===3){r.z=level.length;r.x=trackCenter(level,r.z);r.radius=level.target;r.status='won';}
    return r;
  },[level]);
  const input=useRef(idle());
  const jumpQueued=useRef(false);
  const touch=useRef(new Map<number,keyof Input>());
  const keys=useRef(new Set<string>());
  const cap=()=>{ for(const [,v] of touch.current)input.current[v]=true; };
  const clear=useCallback(()=>{input.current=idle();jumpQueued.current=false;touch.current.clear();keys.current.clear();},[]);
  const [hud,setHud]=useState({...initial,surface:surfaceAt(level,initial.z,initial.x),boost:0});
  const [present,setPresent]=useState(false);
  const [danger,setDanger]=useState<{wind:number;bearing:number;bear:boolean}>({wind:0,bearing:0,bear:false});
  const audio=useCallback((cue:SoundCue)=>{if(!muteRef.current)play(cue);},[play]);
  const move=useCallback((p:Phase)=>{
    phaseRef.current=p;setPhase(p);clear();
    transitionScore(p);
    foley.current?.setPlaying(p==='running',p==='lost'||p==='small'||p==='stageWon'||p==='complete');
    if(p==='running')area.current?.focus({preventScroll:true});
  },[clear,transitionScore]);
  const unlock=useCallback(()=>{
    if(!muteRef.current){unlockEffects();unlockScore();foley.current?.unlock();}
  },[unlockEffects,unlockScore]);

  useEffect(()=>{
    const node=canvas.current;if(!node)return;
    const run={...initial};
    let scene:ReturnType<typeof createScene>;
    try{scene=createScene(node,level);}
    catch{move('noWebGL');return;}
    let raf=0,last=0,staged=0,update=0,carry=0,lastEvent=-1,celebration=phaseRef.current==='complete'?6:0;
    let airborne=false, windForAudio=0;
    const nearCue=new Set<number>();
    const hazardCues={branch:'tree',rock:'rock',log:'tree',roller:'trap',rotator:'beam',deer:'bump',gate:'gate',tree:'tree'} as const;
    const q=1/120;
    const features=courseFeatures(level).filter(f=>f.kind==='wind'||f.kind==='bear');
    const sync=()=>setHud({...run,surface:surfaceAt(level,run.z,run.x),boost:boostRemaining(run)});
    const frame=(tick:number)=>{
      const dt=last?Math.min(.045,(tick-last)/1000):0;last=tick;
      if(phaseRef.current==='running'){
        carry+=dt;
        while(carry>=q&&run.status==='running'){
          input.current.jump=jumpQueued.current;
          jumpQueued.current=false;
          stepRun(level,run,input.current,q);carry-=q;
          const event=courseEvent(run);
          if(event&&event.time!==lastEvent){
            lastEvent=event.time;
            const cue:SnowQuestCue=event.kind==='impact'?(event.hazard?hazardCues[event.hazard]:'bump'):event.kind;
            if(event.kind==='bear-enter'||event.kind==='bear-hit'||event.kind==='bear-exit'){
              const bear=features.find(f=>f.kind==='bear'&&run.z>=f.start-4&&run.z<=f.end+16);
              const pan=bear?(featurePose(level,bear,run).x-run.x)/9:0;
              foley.current?.cue(cue,pan);
            }else foley.current?.cue(cue);
          }
        }
        if(!airborne&&run.altitude>.14){airborne=true;if(courseEvent(run)?.kind!=='bear-hit')audio('jump');}
        else if(airborne&&run.altitude<=.028){airborne=false;foley.current?.cue('land',0,Math.min(1,run.speed/12+.25));}
        foley.current?.update({grounded:!airborne&&run.altitude<.06,ice:surfaceAt(level,run.z,run.x)==='ice',speed:run.speed,storm:windForAudio,wind:windForAudio*.83});
        update+=dt;
        if(update>.095||run.status!=='running'){
          update=0;sync();
          let wind=0,bearing=0,bear=false,chase=0;
          for(const f of features){
            if(run.z<f.start||run.z>f.end)continue;
            const pose=featurePose(level,f,run);
            if(f.kind==='wind'){wind=pose.strength;bearing=f.direction;}
            else if(pose.active&&pose.bearPhase!=='retreat'){bear=true;chase=pose.strength;}
          }
          setDanger({wind,bearing,bear});windForAudio=wind;
          for(let index=0;index<level.hazards.length;index++){
            const h=level.hazards[index];
            if(h.z>run.z+15)break;
            if(h.kind!=='deer'&&h.kind!=='roller'&&h.kind!=='rotator'&&h.kind!=='gate')continue;
            const dz=h.z-run.z;
            if(dz< -4){nearCue.delete(index);continue;}
            const pose=hazardPose(level,h,run.time);
            if(!pose.active){nearCue.delete(index);continue;}
            const dx=pose.x-run.x;
            const distance=Math.hypot(dx,dz);
            if(!nearCue.has(index)&&distance<(h.kind==='deer'?14:8)){
              nearCue.add(index);
              foley.current?.cue(h.kind==='deer'?'deer':hazardCues[h.kind],dx/9,
                h.kind==='deer'?.56:.35);
            }
          }
          if(run.status==='running')syncScore(pct((run.speed-6)*8+chase*41+wind*27+(boostRemaining(run)>0?45:0))/100);
        }
        if(run.status==='won'){
          staged=attempt.stage+1;celebration=.001;onSave(staged);move(attempt.stage===2?'complete':'stageWon');audio('deliver');
        }else if(run.status!=='running'){move(run.status==='small'?'small':'lost');audio('error');}
      }
      if(staged&&celebration<6){
        celebration=reducedRef.current?6:Math.min(6,celebration+dt);
        if(celebration===6)audio(attempt.stage===2?'final':'reward');
      }
      const showParts=Math.max(partsRef.current,staged);
      scene.render(run,phaseRef.current==='paused'?0:dt,showParts,phaseRef.current==='stageWon'||phaseRef.current==='complete'?celebration:0,reducedRef.current);
      if(!staged&&dt===0)setPresent(true);
      raf=requestAnimationFrame(frame);
    };
    const lostContext=(e:Event)=>{e.preventDefault();move('noWebGL');cancelAnimationFrame(raf);};
    node.addEventListener('webglcontextlost',lostContext);
    const visibility=()=>{if(document.hidden&&phaseRef.current==='running')move('paused');};
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('blur',visibility);
    raf=requestAnimationFrame(frame);
    return()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',visibility);node.removeEventListener('webglcontextlost',lostContext);scene.dispose();};
  },[level,initial,attempt.stage,move,onSave,audio,syncScore]);
  
  useEffect(()=>{
    const keydown=(e:KeyboardEvent)=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.code==='Escape'){
        if(phaseRef.current==='running'||phaseRef.current==='paused'){
          e.preventDefault();
          if(!e.repeat){if(phaseRef.current==='paused'){unlock();move('running');}else move('paused');}
        }
        return;
      }
      const k=keymap[e.code];
      if(!k||phaseRef.current!=='running')return;
      if(e.code==='Space'&&e.target instanceof HTMLButtonElement)return;
      e.preventDefault();
      if(k==='jump'){if(!e.repeat)jumpQueued.current=true;return;}
      keys.current.add(e.code);input.current[k]=true;
    };
    const keyup=(e:KeyboardEvent)=>{
      const k=keymap[e.code];if(!k)return;
      keys.current.delete(e.code);
      input.current[k]=Array.from(keys.current).some(t=>keymap[t]===k);
      cap();
    };
    const blur=()=>{clear();if(phaseRef.current==='running')move('paused');};
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);
    return()=>{window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);};
  },[move,clear,unlock]);
  useEffect(()=>{
    if(phase!=='running')panel.current?.querySelector<HTMLButtonElement>('[data-primary]')?.focus({preventScroll:true});
  },[phase]);
  useEffect(()=>{
    const prior=document.title;document.title='Снежная миссия · PAIT Lab';
    return()=>{document.title=prior;};
  },[]);
  const handleTouch=(k:keyof Input)=>({
    onPointerDown:(e:PointerEvent<HTMLButtonElement>)=>{
      e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
      if(k==='jump'){jumpQueued.current=true;return;}
      touch.current.set(e.pointerId,k);input.current[k]=true;
    },
    onLostPointerCapture:(e:PointerEvent<HTMLButtonElement>)=>{
      touch.current.delete(e.pointerId);
      input.current[k]=Array.from(keys.current).some(t=>keymap[t]===k);cap();
    },
  });
  const switchSound=()=>{
    muteRef.current=!muteRef.current;setMuted(muteRef.current);onMute(muteRef.current);
    foley.current?.setEnabled(!muteRef.current);
    if(!muteRef.current){unlock();audio('select');}
  };
  const go=()=>{
    hasStarted.current=true;
    move('running');unlock();audio('confirm');
  };
  const progress=100*hud.z/level.length;
  const size=Math.round(100*hud.radius/level.target);
  const active=phase==='running'||phase==='paused';
  const showRules=attempt.stage===0&&(phase==='ready'||(phase==='noWebGL'&&!hasStarted.current));
  return <section className="snow-quest" ref={area} tabIndex={-1} aria-label="Снежная миссия" data-phase={phase}
    data-stage={attempt.stage+1} data-parts={parts} data-ready={present} data-sound={!muted} data-boost={active&&hud.boost>0}>
    <canvas ref={canvas} className="snow-quest-world" aria-hidden="true"/>
    <div className="snow-quest-vignette" aria-hidden="true"/>
    <header className="snow-quest-top">
      <button type="button" className="snow-quest-btn" onClick={onExit}><span aria-hidden="true">←</span> К карте</button>
      <span className="snow-quest-brand">PAIT LAB <i/> СНЕЖНАЯ МИССИЯ</span>
      <div className="snow-quest-top-actions">
        <button type="button" className="snow-quest-btn snow-quest-icon" aria-label={muted?'Включить звук':'Выключить звук'}
          onClick={switchSound}>{muted?'♩':'♫'}</button>
        {(phase==='running'||phase==='paused')&&<button type="button" className="snow-quest-btn snow-quest-icon" aria-label={phase==='paused'?'Продолжить':'Пауза'}
          onClick={()=>phase==='paused'?go():move('paused')}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="currentColor">
            {phase==='paused'?<path d="M5 3.8 14 9l-9 5.2z"/>:<path d="M5 3h2.5v12H5zM10.5 3H13v12h-2.5z"/>}
          </svg></button>}
      </div>
    </header>
    {active&&<aside className="snow-quest-hud" aria-label="Показатели снежка">
      <div className="snow-quest-route">
        <span className="snow-quest-eyebrow">Трасса {attempt.stage+1} / 3</span>
        <strong>{TRACKS[attempt.stage]}</strong>
        <small>{SURFACES[hud.surface]} · {Math.round(hud.speed*3.6)} км/ч</small>
        {(danger.bear||danger.wind>.15||hud.boost>0)&&<div className="snow-quest-route-alerts">
          {(danger.bear||danger.wind>.15)&&<span className="snow-quest-danger">{danger.bear?'Медведь сзади!':`Метель ${danger.bearing>0?'→':'←'}`}</span>}
          {hud.boost>0&&<span className="snow-quest-boost" style={stylePct(100*hud.boost/BOOST_DURATION)}>Разгон +30%</span>}
        </div>}
      </div>
      <div className="snow-quest-readouts">
        <div className="snow-quest-stat" style={stylePct(hud.hp)} data-low={hud.hp<=30}><span>Здоровье</span><strong>{Math.ceil(hud.hp)} HP</strong><i/></div>
        <div className="snow-quest-stat" style={stylePct(size)} data-full={size>=100}><span>Размер</span><strong>{size}%</strong><i/></div>
        <div className="snow-quest-stat" style={stylePct(progress)}><span>Трасса</span><strong>{Math.floor(progress)}%</strong><i/></div>
      </div>
      <div className="snow-quest-collection">
        <div className="snow-quest-collection-parts" role="group" aria-label={'Собрано частей: '+parts+' из 3'}>
          {[0,1,2].map(n=><i key={n} data-collected={parts>n} aria-hidden="true"/>)}
          <small>{parts} / 3</small>
        </div>
        <span className="snow-quest-hit-count" data-limit={hud.hits>3}>Столкновения: <b>{hud.hits}</b></span>
      </div>
    </aside>}
    {phase==='running'&&<div className="snow-quest-hints">
      <div className="snow-quest-key-hints"><kbd>←</kbd><kbd>→</kbd> Рулить <kbd>↑</kbd> Разгон <kbd>↓</kbd> Тормоз <kbd>Пробел</kbd> Прыжок</div>
      <div className="snow-quest-touch">
        <div><button type="button" aria-label="Влево" {...handleTouch('left')}>←</button><button type="button" aria-label="Вправо" {...handleTouch('right')}>→</button></div>
        <div><button type="button" aria-label="Тормоз" {...handleTouch('brake')}>↓</button><button type="button" aria-label="Ускорение" {...handleTouch('fast')}>↑</button><button type="button" aria-label="Прыжок" {...handleTouch('jump')}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m5 7 5-5 5 5m-5-5v11m-5 4h10"/></svg></button></div>
      </div>
    </div>}
    {phase!=='running'&&<div className="snow-quest-panel" ref={panel}>
      <span className="snow-quest-eyebrow">{phase==='complete'?'Все 3 части на месте':phase==='noWebGL'?'3D-сцена недоступна':'Трасса '+(attempt.stage+1)+' из 3 · '+PARTS[attempt.stage]}</span>
      <h1>{phase==='paused'?'Пауза':phase==='small'?'Снежок маловат':phase==='lost'?'Снежок рассыпался':phase==='stageWon'?'Шар на месте!':phase==='complete'?'Снеговик собран!':phase==='noWebGL'?'Не удалось открыть трассу':TRACKS[attempt.stage]}</h1>
      {phase!=='ready'&&<p>{phase==='paused'?'Трасса подождёт. Esc тоже продолжит заезд.':
        phase==='small'?'Ты доехал, но после столкновений не хватило снега. Попробуй финишировать с тремя ударами или меньше. Собранные части сохраняются.':
        phase==='lost'?'Начни эту трассу заново. Готовые части снеговика сохранятся.':
        phase==='stageWon'?'Этот шар доставлен. Следующая трасса уже доступна.':
        phase==='complete'?'Все три шара доставлены. Твой снеговик ждёт тебя в деревне.':
        'Для игры нужен браузер с WebGL. Можно вернуться на карту: прогресс сохранён.'}</p>}
      {showRules&&<section className="snow-quest-rules" aria-labelledby="snow-quest-rules-title">
        <h2 id="snow-quest-rules-title">Как играть</h2>
        <p>Довези до&nbsp;деревни три снежка, по&nbsp;одному за&nbsp;трассу. Удары уменьшают шар и&nbsp;здоровье. Если столкновений не&nbsp;больше трёх, снежок сам доберёт нужный размер перед финишем.</p>
        <dl className="snow-quest-key-rules">
          <div><dt>Поворот</dt><dd><kbd>←</kbd> <kbd>→</kbd> <span>или A / D</span></dd></div>
          <div><dt>Разгон / тормоз</dt><dd><kbd>↑</kbd> <kbd>↓</kbd> <span>или W / S</span></dd></div>
          <div><dt>Прыжок</dt><dd><kbd>Пробел</kbd></dd></div>
          <div><dt>Пауза</dt><dd><kbd>Esc</kbd></dd></div>
        </dl>
        <p className="snow-quest-touch-rules">Рули кнопками слева. Справа находятся тормоз, разгон и прыжок.</p>
        <p className="snow-quest-rule-tip">Шевроны на&nbsp;снегу дают +30% к&nbsp;скорости. Красные пружины подбрасывают шар.</p>
      </section>}
      <div className="snow-quest-panel-actions">
        {phase==='ready'&&<button type="button" data-primary onClick={go}>Начать заезд <span aria-hidden="true">→</span></button>}
        {phase==='paused'&&<button type="button" data-primary onClick={go}>Продолжить</button>}
        {(phase==='small'||phase==='lost')&&<button type="button" data-primary onClick={()=>retry(attempt.stage)}>Повторить трассу</button>}
        {phase==='stageWon'&&<button type="button" data-primary onClick={()=>retry(attempt.stage+1)}>Начать следующую трассу <span aria-hidden="true">→</span></button>}
        {phase==='complete'&&<button type="button" data-primary onClick={restart}>Пройти заново</button>}
        {(phase==='complete'||phase==='noWebGL')&&<button type="button" data-secondary={phase==='complete'||undefined} data-primary={phase==='noWebGL'||undefined} onClick={onExit}>Вернуться на карту</button>}
      </div>
    </div>}
  </section>;
}
