import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { GAMES_URL } from '../../games/winterRoutes';
import type { ChristmasGameProps } from '../contract';
import { GameButton, Meter, Stars } from '../kit';
import { BIOMES, MISSIONS, PRICES, RELEASE_DISTANCE, START, STEP, biomeAt, createRun, ground, isObstacle, makeTrack, powerVelocity, reward, slideEfficiency, speedCap, tick, tryJump, type Biome, type Run, type UpgradeId } from './physics';
import { draw, paintHangarProp, paintNightPreview, preloadNightArt, type ScenePhase } from './painter';
import { createVolume } from './volume';
import { AIRLINES_VIEW, flightRoll } from './projection';
import '../game-ui.css';
import './airlines.css';

const styles = new Intl.NumberFormat('ru-RU');
const n = (v:number)=>styles.format(Math.floor(v));
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const triangle=(t:number)=>1-Math.abs(1-(t%2));
const angleAt=(t:number)=>15+45*triangle(t/1.05);
const strengthAt=(t:number)=>{
  // Brief readable apex, so the perfect window is attainable even at low refresh rates.
  const phase=t%2.24;
  if(phase<=1.04)return phase/1.04;
  if(phase<=1.20)return 1;
  return (2.24-phase)/1.04;
};
const UPGRADE: {id:UpgradeId;name:string;describe:string;format:(v:number)=>string}[] = [
  {id:'power',name:'Сила удара',describe:'Определяет начальный импульс. Лимит полёта не обрезает скорость, набранную ударом.',format:v=>powerVelocity(v)+' м/с'},
  {id:'speed',name:'Скорость полёта',describe:'Определяет потолок ускорителей и снижает сопротивление воздуха.',format:v=>speedCap(v)+' м/с'},
  {id:'sliding',name:'Скольжение',describe:'Снижает сопротивление поверхности. Лёд скользит дальше мокрого снега.',format:v=>Math.round(slideEfficiency(v)*100)+'%'},
];
const upgradeCopy={power:'Сильнее старт',speed:'Выше скорость',sliding:'Дольше на снегу'} as const;
const upgradeShort={power:'Сила',speed:'Скорость',sliding:'Скольжение'} as const;
const upgradeIcon={power:'M9 2 4 9h4l-1 5 5-7H8z',speed:'M2 5h9m-4-3 4 3-4 3M5 11h8',sliding:'M2 11c4 0 6 0 10-5m-8 1 4-4M2 14h12'} as const;
const SKINS=['Правки','Гирлянда','Ледяное стекло','Клюква','Золотой компонент'];
const RULES=[
  ['Поймайте угол и силу','Первое нажатие фиксирует угол, второе — силу. Попадание от 95% даёт Perfect Release. Плоский удар лучше цепляет наземные разгоны.'],
  ['Прыгайте точечно','Пробел или большая кнопка запускает прыжок на земле и в воздухе. Есть три заряда и пауза 0,7 с. Кофе и олени восстанавливают заряд.'],
  ['Читайте два эшелона','Тёплый стакан — кофе, мятный квадрат — Auto Layout, печать — разгон. Треугольный знак предупреждает о препятствии; новогодний подарок даёт щит.'],
  ['Прокачивайтесь между попытками','За полный полёт платят монеты, даже если вы не долетели. Карточки вверху позволяют улучшить силу, скорость и скольжение.'],
];
type State={phase:ScenePhase; resume:ScenePhase; age:number; time:number; acc:number; refresh:number; angle:number; strength:number; camera:number; viewY:number; run:Run|null; runId:string; endless:boolean; prevX:number;prevY:number; oldBiome:Biome|undefined; biomeAge:number; eventAt:number; eventKind:string; lastCoins:number; message:string };
const newState=(endless=false):State=>({phase:'aim',resume:'aim',age:0,time:0,acc:0,refresh:0,angle:15,strength:0,camera:0,viewY:0,run:null,runId:'',endless,prevX:0,prevY:1.55,oldBiome:undefined,biomeAge:2,eventAt:-1,eventKind:'',lastCoins:0,message:'Выберите угол. Для первой трассы попробуйте пологий запуск.'});
const freshId=()=>globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2);
const activeFlight=(p:ScenePhase)=>p==='airborne'||p==='bounce'||p==='slide';
const byStage=['Письмо до старта','Лес правок','Болото аналитики','Долина разработки','Горы Legacy','Коридор согласований','Production'];
function reportAwards(r:Run) {
  const ids:string[]=[];
  if(r.x>=5000) ids.push('airlines_5000');
  if(r.stats.cups>=10) ids.push('airlines_coffee');
  if(r.stats.bugs>=3) ids.push('airlines_bugs');
  if(r.stats.glide>=200) ids.push('airlines_slide');
  return ids;
}
function ArtPreview({label,part,index,rank=1}:{label:string;part?:string;index?:number;rank?:number}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    let live=true;
    const paint=()=>{
      const c=ref.current?.getContext('2d');if(!live||!c)return;
      if(part)paintHangarProp(c,320,124,part,rank);
      else paintNightPreview(c,320,124,index??0);
    };
    paint();if(!part)void preloadNightArt().then(paint);
    return ()=>{live=false;};
  },[part,index,rank]);
  return <canvas className="ai-art-preview" ref={ref} width={320} height={124} role="img" aria-label={label}/>;
}
export default function Airlines(props:ChristmasGameProps) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const scene=useRef<HTMLDivElement>(null);
  const volumeCanvas=useRef<HTMLCanvasElement>(null);
  const panelTitle=useRef<HTMLHeadingElement>(null), pane=useRef<HTMLDialogElement>(null);
  const opener=useRef<string|null>(null);
  const resumeButton=useRef<HTMLButtonElement>(null),wasPaused=useRef(false);

  const state=useRef<State>(newState());
  const preview=useRef(makeTrack(1));
  const live=useRef(props);live.current=props;
  const [,setStamp]=useState(0);
  const [panel,setPanel]=useState<'shop'|'help'|'missions'|'hangar'|'result'|'brief'|null>('brief');
  const [page,setPage]=useState(0);
  const panelRef=useRef<typeof panel>(null);panelRef.current=panel;
  const [feedback,setFeedback]=useState('');
  const [skin,setSkin]=useState(()=>{
    const v=(props.draft as {skin?:unknown}|null)?.skin;
    return typeof v==='number'&&Number.isInteger(v)?clamp(v,0,4):0;
  });
  const [ended,setEnded]=useState<{run:Run;payout:ReturnType<typeof reward>;newRecord:boolean}|null>(null);
  const modal=useRef(false);modal.current=Boolean(panel&&panel!=='result');
  const skinRef=useRef(0);skinRef.current=skin;
  const sync=()=>setStamp(s=>s+1);
  function reset(endless=false) {
    state.current=newState(endless);setEnded(null);setPanel(null);setFeedback('');sync();
    requestAnimationFrame(()=>scene.current?.focus({preventScroll:true}));
  }
  function openPanel(id:typeof panel,start=0) {
    setPage(start);setPanel(id);setFeedback('');
    if(!id)requestAnimationFrame(()=>{
      const previous=opener.current;
      const button=previous&&scene.current?.parentElement?.querySelector<HTMLButtonElement>('[data-flight-opener="'+previous+'"]');
      (button||scene.current)?.focus({preventScroll:true});opener.current=null;
    });
  }
  useLayoutEffect(()=>{
    const dialog=pane.current;if(!dialog||!panel)return;
    if(!dialog.open)dialog.showModal();
    if(panel==='brief')dialog.querySelector<HTMLButtonElement>('[data-flight-start]')?.focus({preventScroll:true});
    else panelTitle.current?.focus({preventScroll:true});
  },[panel]);
  const showPause=state.current.phase==='pause'&&panel===null;
  useLayoutEffect(()=>{
    // The local pause overlay covers the arena, but the site header and its
    // Back / Menu actions remain available. Never focus controls under it.
    if(showPause)resumeButton.current?.focus({preventScroll:true});
    else if(wasPaused.current)scene.current?.focus({preventScroll:true});
    wasPaused.current=showPause;
  },[showPause]);
  function toggle() {
    const s=state.current;
    if(s.phase==='finished'||modal.current)return;
    if(s.phase==='pause'){s.phase=s.resume;s.acc=0;s.message='Полёт продолжается';}
    else{s.resume=s.phase;s.phase='pause';s.message='Игра на паузе';}
    sync();
  }
  function action() {
    const s=state.current,p=live.current;
    if(p.paused||modal.current)return;
    if(s.phase==='pause'){toggle();return;}
    if(s.phase==='finished'){reset(s.endless);return;}
    if(s.phase==='aim') {
      s.angle=angleAt(s.age);s.age=0;s.phase='power';s.message='Угол зафиксирован. Поймайте силу ближе к золотой отметке.';
      p.sound('select');sync();
    }else if(s.phase==='power') {
      s.strength=strengthAt(s.age);s.phase='launch';s.age=0;s.runId='airline-'+freshId();
      const upgrades={...START,...p.progress.upgrades.airlines};
      const starts=p.progress.counters.airlines_launches??0;
      // Standard benchmark (every third launch) alternates with bounded variants.
      const seed=s.endless?23021:starts%3===0?1:1+starts%2;
      s.run=createRun(s.angle,s.strength,upgrades,seed,s.endless);
      p.commit({runId:s.runId+'/launch',counters:{airlines_launches:1},award:s.strength>=.95?['airlines_perfect']:[]});
      p.sound('hit');
      s.message=s.strength>=.95?'Perfect Release! Идеальный удар':s.strength<.35?'Ну, зато красиво':'Макет в полёте';sync();
    } else if(activeFlight(s.phase)&&s.run){
      if(tryJump(s.run)){p.sound('jump');s.message=s.run.events.at(-1)?.message??'Прыжок';}
      else {s.message=!s.run.charges?'Нет зарядов. Ищите кофе или оленя.':'Прыжок восстанавливается';p.sound('error');}
      sync();
    }
  }
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.defaultPrevented||e.repeat||live.current.paused)return;
      if(e.key==='Escape'){
        if(panelRef.current)return;
        const s=state.current;if(s.phase!=='finished'){e.preventDefault();toggle();}return;
      }
      if(modal.current||panelRef.current)return;
      if(e.code!=='Space'&&!(e.key==='Enter'&&e.target===scene.current))return;
      const node=e.target instanceof HTMLElement?e.target:null;
      if(node?.closest('input, button, select, textarea, a, [contenteditable=true], [role=dialog], summary'))return;
      if(node&&node!==document.body&&!scene.current?.parentElement?.contains(node))return;
      e.preventDefault();action();
    };
    document.addEventListener('keydown',key);
    return ()=>document.removeEventListener('keydown',key);
  },[]);
  useEffect(()=>{
    const cv=canvas.current;if(!cv)return;const ctx=cv.getContext('2d',{alpha:false});if(!ctx)return;
    const mesh=volumeCanvas.current?createVolume(volumeCanvas.current):null;
    const actorTile=112;
    let width=1,height=1,dpr=1,raf=0,last=0,flightHalted=false,frameCost=1/60,lowBudget=false;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const resize=()=>{
      const q=live.current.settings.quality;
      dpr=Math.min(window.devicePixelRatio||1,q==='low'?1:q==='high'?2:1.55);
      width=Math.max(1,cv.clientWidth);height=Math.max(1,cv.clientHeight);
      cv.width=Math.round(width*dpr);cv.height=Math.round(height*dpr);
      if(volumeCanvas.current){volumeCanvas.current.width=Math.round(actorTile*dpr);volumeCanvas.current.height=Math.round(actorTile*dpr);}
    };
    const observer=new ResizeObserver(resize);observer.observe(cv);resize();
    let quality=live.current.settings.quality;
    const resetFrameClock=()=>{last=0;flightHalted=true;};
    document.addEventListener('visibilitychange',resetFrameClock);
    const loop=(elapsed:number)=>{
      const s=state.current,p=live.current;
      if(quality!==p.settings.quality){quality=p.settings.quality;resize();}
      const span=last?(elapsed-last)/1000:0;
      const halt=p.paused||document.hidden||s.phase==='pause'||modal.current;
      // Preserve the fixed simulation step. A slow visible frame gets a bounded
      // catch-up; a real visibility/pause transition does not add hidden time.
      const dt=halt||flightHalted?0:Math.min(.075,Math.max(0,span));
      flightHalted=halt;last=elapsed;
      if(!halt&&span>0&&span<.6){
        frameCost=frameCost*.91+span*.09;
        if(!lowBudget&&frameCost>.042)lowBudget=true;
        else if(lowBudget&&frameCost<.026)lowBudget=false;
      }
      const motion=p.settings.motion&&!reduced.matches;
      if(!halt){
        s.age+=dt;s.time+=dt;s.biomeAge+=dt;
        if(s.phase==='launch'&&s.age>=.35+(s.strength>=.95?.08:0)){s.age=0;s.phase='airborne';s.acc=0;sync();}
        if(activeFlight(s.phase)&&s.run){
          const r=s.run,oldBiome=r.lastBiome;
          s.acc+=dt;
          let steps=0;
          while(s.acc>=STEP&&steps++<10&&!r.done){s.prevX=r.x;s.prevY=r.y;tick(r);s.acc-=STEP;}
          if(s.acc>=STEP*2)s.acc=0;
          s.phase=r.grounded?'slide':r.vy>0&&r.y-ground(r.x)<3.2?'bounce':'airborne';
          if(oldBiome!==r.lastBiome){s.oldBiome=oldBiome;s.biomeAge=0;}
          if(r.stats.coins>s.lastCoins){s.lastCoins=r.stats.coins;p.sound('coin');}
          const ev=r.events.at(-1);
          if(ev&&(ev.time!==s.eventAt||ev.kind!==s.eventKind)){
            s.eventAt=ev.time;s.eventKind=ev.kind;
            if(ev.kind!=='coin'&&ev.kind!=='jump'){
              s.message=ev.message;
              if(ev.kind==='biome')p.sound('arrive');
              else if(isObstacle(ev.kind))p.sound('collision');
              else if(ev.kind!=='largeCoin'&&ev.kind!=='gold')p.sound('boost');
            }
          }
          if(r.done) {
            s.phase='finished';s.age=0;s.message=r.release?'В релизе. Разработчики уже готовят следующую правку.':r.lastCause;
            const prev=s.endless?p.progress.endlessDistance:p.progress.bestDistance,total=Math.floor(r.x);
            const payout=reward(r,prev);
            p.commit({runId:s.runId+'/finish',coins:payout.total,award:reportAwards(r),
              ...(s.endless?{endlessDistance:total,records:{airlines_best_endless:total}}:{bestDistance:total,records:{airlines_best_campaign:total},marks:r.marks.flatMap((stars,stage)=>stars?[{stage,stars,score:total}]:[])})});
            p.sound(r.release?'final':'reward');setEnded({run:r,payout,newRecord:total>prev});openPanel('result');sync();
          }
        }
        s.refresh+=dt;
        if(s.refresh>=(s.phase==='aim'||s.phase==='power'?.035:.08)){s.refresh=0;if(s.phase!=='finished')sync();}
      }
      const r=s.run, playing=activeFlight(s.phase);
      const blend=playing?clamp(s.acc/STEP,0,1):1;
      const x=r?((playing?s.prevX:r.x)+blend*(playing?r.x-s.prevX:0)):0;
      const y=r?((playing?s.prevY:r.y)+blend*(playing?r.y-s.prevY:0)):1.55;
      const v=r?.vx??0;
      const pp=clamp(width/(motion?90+v*.45:105),2.6,height<310?6.0:9.0);
      const targetCamera=x-width/pp*(motion?(.31-clamp(v/410,0,.13)):.24);
      const targetY=Math.max(0,y-height/pp*.45);
      if(!halt){const factor=motion?1-Math.exp(-dt*12):1;s.camera+=(targetCamera-s.camera)*factor;s.viewY+=(targetY-s.viewY)*factor;}
      const phase=s.phase==='pause'?s.resume:s.phase;
      const finale=Boolean(r?.release&&phase==='finished'&&!r.track.endless);
      const finaleProgress=finale?(motion?Math.min(1,s.age/1.5):1):0;
      const dx=finale?5000+6*finaleProgress:x;
      const dy=finale?ground(5006)+3.8+Math.sin(finaleProgress*Math.PI)*4:y;
      const flight=activeFlight(phase)&&!r?.grounded;
      const roll=flightRoll(flight,v,r?.vy??0);
      const modelSize=finale?35*(1-finaleProgress*.45):Math.max(28,pp*5.2)*(phase==='launch'&&s.age>.18&&s.age<.30?.85:1);
      const ax=(dx-s.camera)*pp,ay=height*.73+(s.viewY-dy)*pp;
      if(volumeCanvas.current)volumeCanvas.current.style.transform='translate3d('+(ax-actorTile/2).toFixed(2)+'px,'+(ay-actorTile/2).toFixed(2)+'px,0)';
      const rendered=mesh?.render({width:actorTile,height:actorTile,x:actorTile/2,y:actorTile/2,size:modelSize,
        roll:finale?-finaleProgress*.12:roll,skin:skinRef.current,visible:true})??false;
      if(scene.current&&scene.current.dataset.aircraft!==(rendered?'webgl':'canvas'))scene.current.dataset.aircraft=rendered?'webgl':'canvas';
      ctx.setTransform(dpr,0,0,dpr,0,0);
      draw({volumetric:rendered,ctx,w:width,h:height,camera:s.camera,viewY:s.viewY,pp,t:s.time,phase:s.phase==='pause'?s.resume:s.phase,age:s.age,
        angle:s.phase==='aim'?angleAt(s.age):s.angle,quality:s.phase==='power'?strengthAt(s.age):s.strength,run:r,track:r?.track??preview.current,upgrades:{power:p.progress.upgrades.airlines.power??1},skin:skinRef.current,reduced:!motion,low:quality==='low'||lowBudget||(quality==='auto'&&width<530),
        prior:s.oldBiome,blend:Math.min(1,s.biomeAge/1.2),x,y,vx:v,vy:r?.vy??0,sliding:r?.grounded??false});
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);
    return ()=>{document.removeEventListener('visibilitychange',resetFrameClock);cancelAnimationFrame(raf);observer.disconnect();mesh?.destroy();};
  },[]);

  const s=state.current,r=s.run,p=props.progress;
  const upgrades={...START,...p.upgrades.airlines};
  const stars=p.marks.airlines??[];
  const endlessUnlocked=Boolean(stars[9]?.stars);
  const next=stars.findIndex(m=>!m.stars);
  const mission=MISSIONS[next<0?9:next];
  const version=Math.max(1,(p.counters.airlines_launches??0)+(s.phase==='aim'||s.phase==='power'?1:0));
  const measure=s.phase==='aim'?(angleAt(s.age)-15)/45:s.phase==='power'?strengthAt(s.age):0;
  const keyName=s.phase==='aim'?'Зафиксировать угол':s.phase==='power'?'Зафиксировать силу и ударить':s.phase==='pause'?'Продолжить полёт':s.phase==='finished'?'Ещё раз':'Прыжок';
  const preflight=s.phase==='aim'||s.phase==='power';
  const actionsBlocked=s.phase==='launch'||props.paused||Boolean(panel);
  const group=Math.min(4,[0,2,4,6,9].filter(i=>stars[i]?.stars).length);
  const between=['aim','finished'].includes(s.phase);
  const hitStars=ended?.run.marks.map((value,i)=>({value,i})).filter(x=>x.value)??[];
  const resultRows=ended?[
    ['Дальность',n(ended.run.x)+' м'],['Пиковая скорость',n(ended.run.stats.maxSpeed*3.6)+' км/ч'],
    ['Высота',n(ended.run.stats.maxHeight)+' м'],['Прыжки',ended.run.stats.jumps],
    ['Ускорители',ended.run.stats.boosts],['Столкновения',ended.run.stats.bumps],
    ['Собрано',n(ended.run.stats.coins)],['Скольжение',n(ended.run.stats.glide)+' м'],
  ]:[];
  const resultPages=2+hitStars.length;
  const count=panel==='shop'?UPGRADE.length:panel==='help'?RULES.length:panel==='missions'?MISSIONS.length:panel==='hangar'?3+BIOMES.length:resultPages;
  const menuName={brief:'Перед вылетом',shop:'Мастерская',help:'Как играть',missions:'Маршрут полёта',hangar:'Ангар',result:ended?.run.release?'Макет в релизе':'Полёт завершён'};
  const compact=s.phase==='airborne'||s.phase==='bounce'||s.phase==='slide';
  const togglePanel=(id:typeof panel,start=0)=>{opener.current=id;props.sound('select');openPanel(panel===id?null:id,start);};
  return <section className="ai-game" data-phase={s.phase} data-mode={s.endless?'endless':'campaign'} data-panel={panel??'none'}>
    <div ref={scene} inert={showPause} tabIndex={0} role="group" aria-keyshortcuts="Space Escape"
      aria-label="Игровое поле Figma Airlines. Пробел для действия, Escape для паузы" className="ai-stage" data-projection={AIRLINES_VIEW}>
      <canvas className="ai-canvas" aria-hidden="true" ref={canvas}/>
      <canvas className="ai-volume" aria-hidden="true" ref={volumeCanvas}/>
    </div>
    {!panel&&<div className="ai-top" inert={showPause}>
    <header className="ai-head">
      <div className="ai-label play-surface"><span>{s.endless?'Бесконечный режим':'Кампания'}</span><strong>Рейс {String(version).padStart(2,'0')}</strong></div>
      <nav className="ai-tools" aria-label="Лётное меню">
        <GameButton aria-label="Открыть ангар" data-flight-opener="hangar" disabled={!between} onClick={()=>togglePanel('hangar')}>Ангар</GameButton>
        <GameButton aria-label="Открыть миссии" data-flight-opener="missions" onClick={()=>togglePanel('missions',Math.max(0,next<0?9:next))}>Миссии</GameButton>
        <GameButton aria-label="Открыть мастерскую" data-flight-opener="shop" disabled={!between} onClick={()=>togglePanel('shop')} endContent={<span className="ai-wallet">{n(p.coins)}</span>}>Мастерская</GameButton>
        <GameButton className="ai-help" aria-label="Как играть" data-flight-opener="help" onClick={()=>togglePanel('help')} iconOnly icon={<svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="10" cy="10" r="8"/><path d="M7.5 7.7a2.5 2.5 0 1 1 4.1 1.8c-1 .9-1.6 1-1.6 2.1M10 14v.1"/></svg>} />
      </nav>
    </header>
    {between&&<div className="ai-quick-upgrades" role="group" aria-label="Быстрые улучшения">
      {UPGRADE.map(u=>{
        const level=upgrades[u.id],cost=PRICES[level+1]??0,max=level>=10;
        return <button type="button" className="ai-quick-upgrade play-surface" key={u.id} disabled={props.paused||max||p.coins<cost}
          aria-label={u.name+' · уровень '+level+(max?' · максимум':' · '+n(cost)+' монет')}
          onClick={()=>{if(props.buy(u.id)){props.sound('purchase');setFeedback(u.name+': уровень '+(level+1));scene.current?.focus({preventScroll:true});}}}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={upgradeIcon[u.id]}/></svg>
          <strong>{upgradeShort[u.id]}</strong><small>{upgradeCopy[u.id]}</small><b>{max?'Макс.':n(cost)+' ◈'}</b>
        </button>;
      })}
      <span className="visually-hidden" role="status">{feedback}</span>
    </div>}
    <div className="ai-hud play-surface" aria-label="Показатели полёта">
      <div><span>Дальность</span><strong>{n(r?.x??0)} м</strong></div>
      <div><span>Скорость</span><strong>{n((r?.vx??0)*3.6)} км/ч</strong></div>
      <div><span>Монеты</span><strong>{n(r?.stats.coins??0)}</strong></div>
      <div><span>Прыжки</span><strong>{r?.charges??3}/3</strong>{r?.cooldown&&activeFlight(s.phase)?<progress aria-label="Восстановление прыжка" max={.7} value={.7-r.cooldown}/>:null}</div>
      <div className="ai-hud-track"><span>{s.endless?'Бесконечный режим':biomeAt(r?.x??0).name}</span><strong>{s.endless?n(p.endlessDistance)+' м · рекорд':(r?.release?'В релизе':'До релиза: '+n(Math.max(0,RELEASE_DISTANCE-(r?.x??0)))+' м')}</strong></div>
    </div>
    {s.phase!=='pause'&&<div className="ai-cues">
      {r?.shield ? <span className="ai-shield">Щит · {Math.ceil(r.shield)} с</span>:null}
      {r?.release&&s.phase==='finished'?<span className="ai-shield ai-finish">PRODUCTION · RELEASE</span>:null}
    </div>}
    </div>}
    {showPause&&<section className="ai-pause-overlay" aria-label="Пауза">
      <div className="ai-pause-card play-surface"><p className="ai-eyebrow">Figma Airlines</p><h2>Пауза</h2>
        <div className="ai-actions"><GameButton primary ref={resumeButton} onClick={toggle}>Продолжить</GameButton><GameButton onClick={()=>reset(s.endless)}>Прервать без награды</GameButton></div></div>
    </section>}
    {!panel&&s.phase!=='pause'&&<footer className="ai-controls play-surface" data-flight={compact}>
      <div className="ai-aim">
        {s.phase==='aim'||s.phase==='power'?<>
          <Meter label={s.phase==='aim'?'Угол':'Сила удара'} value={Math.round(measure*100)} max={100}
            valueLabel={s.phase==='aim'?Math.round(angleAt(s.age))+'°':Math.floor(measure*100)+'%'} tone={s.phase==='power'&&measure>=.95?'success':'normal'} />
          <span>{s.phase==='aim'?'15–60° · низкий полёт лучше цепляет разгоны':'Идеальный удар: от 95%'}</span>
        </>:<p className="ai-update" aria-live="polite">{s.message}</p>}
      </div>
      <div className="ai-actions">
        {s.phase==='finished'&&ended&&<GameButton onClick={()=>openPanel('result')}>Итог</GameButton>}
        {preflight&&<span className="ai-space-hint"><kbd>Пробел</kbd><span>{keyName}</span></span>}
        <GameButton className={preflight?'ai-touch-launch':undefined} primary disabled={actionsBlocked} onClick={action}>{keyName}</GameButton>
        <GameButton aria-label="Пауза" onClick={toggle} disabled={s.phase==='finished'||props.paused}
          icon={<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor"><rect x="3" y="2" width="4" height="12" rx="1"/><rect x="9" y="2" width="4" height="12" rx="1"/></svg>}>Esc</GameButton>
      </div>
    </footer>}
    {panel&&<dialog ref={pane} className="ai-overlay" aria-label={panel==='shop'?'Мастерская улучшений':menuName[panel]} onCancel={e=>{e.preventDefault();if(panel==='brief')window.location.assign(GAMES_URL);else openPanel(null);}}>
      <div className="ai-sheet play-surface">
        <header><div><p className="ai-eyebrow">{panel==='result'&&ended?.newRecord?'Новый рекорд':'Figma Airlines'}</p><h2 ref={panelTitle} tabIndex={-1}>{menuName[panel]}</h2></div>
          {panel!=='brief'&&<GameButton subtle iconOnly aria-label={panel==='shop'?'Закрыть мастерскую':'Закрыть '+menuName[panel].toLowerCase()} onClick={()=>openPanel(null)}
            icon={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg>} />}</header>
        <div className="ai-sheet-body" key={panel+'-'+page}>
          {panel==='brief'&&<article className="ai-brief ai-copy">
            <p><strong>Доставь макет в релиз на 5 000 м.</strong></p>
            <p>Первое нажатие пробела фиксирует угол, второе — силу удара и запуск. На телефоне нажимай кнопку внизу.</p>
            <p>В полёте пробел запускает прыжок. Кофе и олени восстанавливают заряды.</p>
            <p>Между попытками трать монеты на улучшения.</p>
            <div className="ai-actions"><GameButton primary data-flight-start onClick={()=>openPanel(null)}>К запуску</GameButton><Button size="lg" variant="secondary" className="x-button" href={GAMES_URL} label="На карту" /></div>
          </article>}
          {panel==='shop'&&(()=>{const u=UPGRADE[page]??UPGRADE[0],lvl=upgrades[u.id],price=PRICES[lvl+1]??0,max=lvl>=10;
            return <article className="ai-upgrade"><div className="ai-product"><ArtPreview label={u.name} part={u.id} rank={lvl}/></div>
              <div><p className="ai-eyebrow">УРОВЕНЬ {lvl} / 10 · БАЛАНС {n(p.coins)}</p><h3>{u.name}</h3>
                <p className="ai-detail">{u.describe}</p><p className="ai-value">{u.format(lvl)}{max?' · MAX':' → '+u.format(lvl+1)}</p>
                <GameButton primary disabled={max||p.coins<price} onClick={()=>{if(props.buy(u.id)){props.sound('purchase');setFeedback(u.name+': уровень '+(lvl+1));}}}>{max?'Максимум':'Улучшить · '+n(price)}</GameButton>
                {feedback&&<p className="ai-note" role="status">{feedback}</p>}
              </div></article>})()}
          {panel==='help'&&<article className="ai-copy"><p className="ai-eyebrow">ИНСТРУКТАЖ {page+1} / 4</p><h3>{RULES[page][0]}</h3><p>{RULES[page][1]}</p></article>}
          {panel==='missions'&&<article className="ai-copy ai-mission">
            <p className="ai-eyebrow">МИССИЯ {String(page+1).padStart(2,'0')} · {page>0&&!stars[page-1]?.stars?'ЗАКРЫТА':'ДОСТУПНА'}</p>
            <h3>{MISSIONS[page][0]}</h3><p className="ai-value">{n(MISSIONS[page][1])} м</p>
            <p>{MISSIONS[page][2]} для второй звезды. Для третьей: сила от 90% и не более трёх столкновений.</p>
            <div className="ai-missions"><div><Stars count={stars[page]?.stars??0}/></div></div>
          </article>}
          {panel==='hangar'&&(page===0?<article className="ai-copy"><p className="ai-eyebrow">РЕЙСЫ</p><h3>Выбрать режим</h3>
            <p>Кампания: {n(p.bestDistance)} м. Бесконечный рейс: {endlessUnlocked?n(p.endlessDistance)+' м':'откроется после первого релиза'}.</p>
            <div className="ai-actions"><GameButton aria-pressed={!s.endless} disabled={!s.endless||!between} onClick={()=>reset(false)}>Кампания</GameButton><GameButton aria-pressed={s.endless} disabled={!endlessUnlocked||s.endless||!between} onClick={()=>reset(true)}>Бесконечный полёт</GameButton></div>
          </article>:page===1?<article className="ai-copy"><p className="ai-eyebrow">СКИН МАКЕТА</p><h3>{SKINS[skin]}</h3><p>Доступно {group+1} из {SKINS.length}. На физику полёта не влияет.</p>
            <div className="ai-actions ai-skins">{SKINS.map((k,i)=><GameButton aria-pressed={i===skin} key={k} disabled={i>group||!between} onClick={()=>{setSkin(i);props.saveDraft({skin:i});props.sound('select');}}>{k}</GameButton>)}</div>
          </article>:page===2?<article className="ai-copy"><p className="ai-eyebrow">МАКЕТ</p><h3>FINAL_final_v{version}.fig</h3>
            <p>Цель: {mission[0]}, {n(mission[1])} м. Макет наклоняется по траектории полёта, а камера остаётся сбоку.</p></article>
          :<article className="ai-copy ai-biome"><ArtPreview label={BIOMES[page-3].name} index={page-3}/><div><p className="ai-eyebrow">{n(BIOMES[page-3].from)} М · {p.bestDistance>=BIOMES[page-3].from?'ПОСЕЩЕНО':'ВПЕРЕДИ'}</p>
            <h3>{BIOMES[page-3].name}</h3><p>{byStage[page-3]}</p></div></article>)}
          {panel==='result'&&ended&&<article className="ai-results">
            {page===0?<><p>Награда: <strong>{n(ended.payout.total)} монет</strong>. Собрано: {n(ended.run.stats.coins)} + {n(ended.payout.distanceCoins)} за дальность{ended.payout.record?' + '+ended.payout.record+' за рекорд':''}.</p>
              <p>{ended.run.release?'Макет у разработки. И да, уже есть небольшая правочка.':ended.run.lastCause+'.'}</p></>:null}
            {page<2?<dl className="ai-result-stats play-stats">{resultRows.slice(page*4,page*4+4).map(([v,x])=><div key={v}><dt>{v}</dt><dd>{x}</dd></div>)}</dl>:<div className="ai-copy"><p className="ai-eyebrow">ЗВЁЗДЫ МИССИИ</p><h3>{MISSIONS[hitStars[page-2].i][0]}</h3><Stars count={hitStars[page-2].value}/></div>}
            <div className="ai-actions"><GameButton primary onClick={()=>reset(s.endless)}>Ещё попытка</GameButton><GameButton onClick={()=>openPanel('shop')}>Прокачать</GameButton><Button size="lg" variant="secondary" className="x-button" href={GAMES_URL} label="На карту" /></div>
          </article>}
        </div>
        {panel!=='brief'&&<nav className="ai-pager" aria-label="Страницы лётного меню"><GameButton aria-label="Предыдущая страница" disabled={page<=0} onClick={()=>setPage(v=>Math.max(0,v-1))}>←</GameButton>
          <span aria-live="polite">{String(page+1).padStart(2,'0')} / {String(count).padStart(2,'0')}</span>
          <GameButton aria-label="Следующая страница" disabled={page>=count-1} onClick={()=>setPage(v=>Math.min(count-1,v+1))}>→</GameButton></nav>}
      </div>
    </dialog>}
  </section>;
}
