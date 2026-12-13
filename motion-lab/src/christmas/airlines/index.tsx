import { useEffect, useRef, useState } from 'react';
import { GAMES_URL } from '../../games/winterRoutes';
import type { ChristmasGameProps } from '../contract';
import { GameArt, GameButton, Meter, Panel, Stars } from '../kit';
import { BIOMES, MISSIONS, PRICES, RELEASE_DISTANCE, START, STEP, biomeAt, createRun, ground, isObstacle, makeTrack, powerVelocity, reward, slideEfficiency, speedCap, tick, tryJump, type Biome, type Run, type UpgradeId } from './physics';
import { batSkin, draw, type ScenePhase } from './painter';
import './airlines.css';

const styles = new Intl.NumberFormat('ru-RU');
const n = (v:number)=>styles.format(Math.floor(v));
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const triangle=(t:number)=>1-Math.abs(1-(t%2));
const angleAt=(t:number)=>15+45*triangle(t/1.05);
const strengthAt=(t:number)=>triangle(t/1.08);
const UPGRADE: {id:UpgradeId;name:string;describe:string;format:(v:number)=>string}[] = [
  {id:'power',name:'Сила удара',describe:'Определяет начальный импульс. Лимит полёта не обрезает скорость, набранную ударом.',format:v=>powerVelocity(v)+' м/с'},
  {id:'speed',name:'Скорость полёта',describe:'Определяет потолок ускорителей и снижает сопротивление воздуха.',format:v=>speedCap(v)+' м/с'},
  {id:'sliding',name:'Скольжение',describe:'Снижает сопротивление поверхности. Лёд скользит дальше мокрого снега.',format:v=>Math.round(slideEfficiency(v)*100)+'%'},
];
const BATS=['Карандаш','Бита-линейка','Профессиональная','Золотая бита','Release 3000','Золотой компонент'];
const SKINS=['Правки','Гирлянда','Ледяное стекло','Клюква','Золотой компонент'];
const RULES=[
  ['Поймайте угол и силу','Первое нажатие фиксирует угол, второе — силу. Попадание от 95% даёт Perfect Release. Плоский удар лучше цепляет наземные разгоны.'],
  ['Прыгайте точечно','Пробел или большая кнопка запускает прыжок на земле и в воздухе. Есть три заряда и пауза 0,7 с. Кофе и олени восстанавливают заряд.'],
  ['Читайте два эшелона','Тёплый стакан — кофе, мятный квадрат — Auto Layout, печать — разгон. Треугольный знак предупреждает о препятствии; новогодний подарок даёт щит.'],
  ['Прокачивайтесь между попытками','За полный полёт платят монеты, даже если вы не долетели. В мастерской доступны сила удара, скорость полёта и скольжение.'],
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
function ShopIcon({id,rank}:{id:UpgradeId;rank:number}) {
  const color=id==='power'?['#b28b62','#aba2a0','#84929e','#c3a05f','#668c9b','#e2bd69'][batSkin(rank)]:id==='speed'?'#789fac':'#648282';
  return <svg viewBox="0 0 116 76" role="img" aria-label={id==='power'?BATS[batSkin(rank)]:id==='speed'?'Ускоритель':'Стальные полозья'}><defs><filter id={'soft-'+id}><feGaussianBlur stdDeviation="3"/></filter></defs>
    <ellipse cx="57" cy="63" rx="33" ry="5" fill="#263b47" fillOpacity=".29" filter={'url(#soft-'+id+')'}/>
    {id==='power'?<g transform="translate(21 55) rotate(-30)"><path d="M5 0h18V-4h52q9 0 9 8t-9 8H23V8H5z" fill="#665b54"/><path d="M7 0h17V-4h52q9 0 9 6t-9 6H24V5H7z" fill={color}/><path d="M27-1h45q5 0 7 2" fill="none" stroke="#f3dcc3" strokeWidth="2" strokeLinecap="round"/></g>
      :id==='speed'?<g><path d="M38 52l9-27 21-7 21 9-6 28-23 5z" fill="#556773"/><path d="M38 48l9-25 21-8 22 9-7 24-23 9z" fill={color}/><path d="M57 23l-5 15 11-2-3 15 15-22-10 2 3-11z" fill="#fff3cf"/><path d="M18 45h17M24 37h15M19 54h14" fill="none" stroke="#5b7d8b" strokeWidth="2" strokeLinecap="round"/></g>
      :<g><path d="M30 43c10 23 48 24 61 9M24 34c10 23 48 24 61 9" fill="none" stroke="#526571" strokeWidth="5" strokeLinecap="round"/><path d="M30 39c10 23 48 24 61 9M24 30c10 23 48 24 61 9" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round"/><path d="M43 40l12 14m11-12 8 13" fill="none" stroke="#d7e2e4" strokeWidth="3" strokeLinecap="round"/></g>}
  </svg>;
}
export default function Airlines(props:ChristmasGameProps) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const scene=useRef<HTMLDivElement>(null);

  const state=useRef<State>(newState());
  const preview=useRef(makeTrack(1));
  const live=useRef(props);live.current=props;
  const [,setStamp]=useState(0);
  const [shop,setShop]=useState(false);
  const [feedback,setFeedback]=useState('');
  const [skin,setSkin]=useState(()=>{
    const v=(props.draft as {skin?:unknown}|null)?.skin;
    return typeof v==='number'&&Number.isInteger(v)?clamp(v,0,4):0;
  });
  const [help,setHelp]=useState(false);
  const [ended,setEnded]=useState<{run:Run;payout:ReturnType<typeof reward>;newRecord:boolean}|null>(null);
  const modal=useRef(false);modal.current=shop||help;
  const skinRef=useRef(0);skinRef.current=skin;
  const sync=()=>setStamp(s=>s+1);
  function reset(endless=false) {
    state.current=newState(endless);setEnded(null);setShop(false);setFeedback('');sync();
    requestAnimationFrame(()=>{scene.current?.scrollIntoView({block:'nearest',behavior:'instant'});scene.current?.focus({preventScroll:true});});
  }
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
      if(e.defaultPrevented||e.repeat||live.current.paused||modal.current)return;
      if(e.key==='Escape'){const s=state.current;if(s.phase!=='finished'){e.preventDefault();toggle();}return;}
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
    let width=1,height=1,dpr=1,raf=0,last=0;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const resize=()=>{
      const q=live.current.settings.quality;
      dpr=Math.min(window.devicePixelRatio||1,q==='low'?1:q==='high'?2:1.55);
      width=Math.max(1,cv.clientWidth);height=Math.max(1,cv.clientHeight);
      cv.width=Math.round(width*dpr);cv.height=Math.round(height*dpr);
    };
    const observer=new ResizeObserver(resize);observer.observe(cv);resize();
    let quality=live.current.settings.quality;
    const loop=(elapsed:number)=>{
      const s=state.current,p=live.current;
      if(quality!==p.settings.quality){quality=p.settings.quality;resize();}
      const span=last?(elapsed-last)/1000:0;
      const dt=span>.13?1/60:Math.min(.075,Math.max(0,span));last=elapsed;
      const halt=p.paused||document.hidden||s.phase==='pause'||modal.current;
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
            p.sound(r.release?'final':'reward');setEnded({run:r,payout,newRecord:total>prev});sync();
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
      const pp=clamp(width/(motion?90+v*.45:105),3.0,9.0);
      const targetCamera=x-width/pp*(motion?(.31-clamp(v/410,0,.13)):.24);
      const targetY=Math.max(0,y-height/pp*.45);
      if(!halt){const factor=motion?1-Math.exp(-dt*12):1;s.camera+=(targetCamera-s.camera)*factor;s.viewY+=(targetY-s.viewY)*factor;}
      ctx.setTransform(dpr,0,0,dpr,0,0);
      draw({ctx,w:width,h:height,camera:s.camera,viewY:s.viewY,pp,t:s.time,phase:s.phase==='pause'?s.resume:s.phase,age:s.age,
        angle:s.phase==='aim'?angleAt(s.age):s.angle,quality:s.phase==='power'?strengthAt(s.age):s.strength,run:r,track:r?.track??preview.current,upgrades:{power:p.progress.upgrades.airlines.power??1},skin:skinRef.current,reduced:!motion,low:quality==='low'||(quality==='auto'&&width<530),
        prior:s.oldBiome,blend:Math.min(1,s.biomeAge/1.2),x,y,vx:v,vy:r?.vy??0,sliding:r?.grounded??false});
      raf=requestAnimationFrame(loop);
    };
    raf=requestAnimationFrame(loop);
    return ()=>{cancelAnimationFrame(raf);observer.disconnect();};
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
  const actionsBlocked=s.phase==='launch'||props.paused||shop||help;
  const group=Math.min(4,[0,2,4,6,9].filter(i=>stars[i]?.stars).length);
  return <div className="ai-game" data-phase={s.phase} data-mode={s.endless?'endless':'campaign'}>
    <Panel className="ai-hangar" kicker={s.endless?'БЕСКОНЕЧНЫЙ РЕЖИМ · СОБСТВЕННЫЙ РЕКОРД':'ПОЛЁТ ДО PRODUCTION · 5 000 М'}>
      <div className="ai-heading">
        <div><h2>Figma Airlines</h2><p>Доставьте <code>FINAL_<wbr/>final_<wbr/>really_<wbr/>final_<wbr/>v{version}.fig</code> в разработку.</p></div>
        <div className="ai-secondary x-actions">
          <GameButton disabled={s.phase!=='aim'&&s.phase!=='finished'} onClick={()=>{setShop(v=>!v);setHelp(false);props.sound('select');}} aria-expanded={shop}>{shop?'Закрыть мастерскую':'Мастерская · '+n(p.coins)}</GameButton>
          <GameButton onClick={()=>{setHelp(v=>!v);setShop(false);}} aria-expanded={help}>Как играть</GameButton>
        </div>
      </div>
      {help&&<ul className="ai-rules">{RULES.map(([label,txt])=><li key={label}><strong>{label}</strong><p>{txt}</p></li>)}</ul>}
      {shop&&<div className="ai-shop" aria-label="Мастерская улучшений">
        <div className="ai-shop-ledger"><GameArt name="coin" /><div><h3>Мастерская аэродрома</h3><p>Баланс: <strong>{n(p.coins)}</strong> монет. Монеты этого аэродрома не тратятся в других играх.</p></div></div>
        <div className="ai-shop-items">{UPGRADE.map(u=>{
          const lvl=upgrades[u.id],price=PRICES[lvl+1]??0,max=lvl>=10;
          return <div className="ai-upgrade" key={u.id}>{u.id==='power'?<GameArt className="ai-bat-art" name={'bat-'+batSkin(lvl)} alt={BATS[batSkin(lvl)]}/>:<ShopIcon id={u.id} rank={lvl}/>}<div className="ai-shop-title"><h4>{u.name}</h4><b>{lvl}/10</b></div>
            <p>{u.describe}</p><p className="ai-upgrade-number">{u.format(lvl)}{max?' · MAX':' → '+u.format(lvl+1)}</p>
            <GameButton disabled={max||p.coins<price} onClick={()=>{if(props.buy(u.id)){props.sound('purchase');setFeedback(u.name+': уровень '+(lvl+1));}}}>{max?'Максимум':'Улучшить · '+n(price)}</GameButton>
          </div>;})}</div>
        <p role="status">{feedback||'Для длинных попыток сначала улучшите полёт и скольжение.'}</p>
      </div>}
      <div className="ai-hud" aria-label="Показатели полёта">
        <div><span>ДАЛЬНОСТЬ</span><strong>{n(r?.x??0)} м</strong></div><div><span>СКОРОСТЬ</span><strong>{n((r?.vx??0)*3.6)} км/ч</strong></div>
        <div><span>МОНЕТЫ</span><strong>{n(r?.stats.coins??0)}</strong></div>
        <div><span>ПРЫЖКИ</span><strong>{r?.charges??3}/3</strong>{r?.cooldown&&activeFlight(s.phase)?<progress aria-label="Восстановление прыжка" max={.7} value={.7-r.cooldown}/>:null}</div>
        <div className="ai-hud-track"><span>{s.endless?'БЕСКОНЕЧНЫЙ РЕЖИМ':biomeAt(r?.x??0).name.toUpperCase()}</span><strong>{s.endless?n(p.endlessDistance)+' м · рекорд':(r?.release?'В РЕЛИЗЕ':'ДО PRODUCTION: '+n(Math.max(0,5000-(r?.x??0)))+' м')}</strong></div>
      </div>
      <div ref={scene} tabIndex={0} role="group" aria-keyshortcuts="Space Escape" aria-label="Игровое поле Figma Airlines. Пробел для действия, Escape для паузы" onClick={e=>{if(e.target===canvas.current)action();}} className="ai-stage">
        <canvas aria-hidden="true" ref={canvas}/>
        {s.phase==='aim'&&<span className="ai-touch-tip" aria-hidden="true">ПРОБЕЛ / ТАП</span>}
        {s.phase==='pause'&&<div className="ai-pause-overlay"><strong>Пауза</strong><GameButton primary onClick={toggle}>Продолжить</GameButton><GameButton onClick={()=>reset(s.endless)}>Прервать без награды</GameButton></div>}
        {r?.shield ? <span className="ai-shield">Щит · {Math.ceil(r.shield)} с</span>:null}
        {r?.release&&s.phase==='finished'?<span className="ai-shield ai-finish">PRODUCTION · RELEASE</span>:null}
      </div>
      <div className="ai-controls">
        <div className="ai-aim">
          {s.phase==='aim'||s.phase==='power'?<>
            <Meter label={s.phase==='aim'?'Угол':'Сила удара'} value={Math.round(measure*100)} max={100}
              valueLabel={s.phase==='aim'?Math.round(angleAt(s.age))+'°':Math.floor(measure*100)+'%'} tone={s.phase==='power'&&measure>=.95?'success':'normal'} />
            <span>{s.phase==='aim'?'15–60° · низкий полёт лучше цепляет разгоны':'Идеальный удар: от 95%'}</span></>:
            <p className="ai-update" aria-live="polite">{s.message}</p>}
        </div>
        <div className="x-actions">
          <GameButton primary disabled={actionsBlocked} onClick={action}>{keyName}</GameButton>
          <GameButton onClick={toggle} disabled={s.phase==='finished'||props.paused||help||shop}>{s.phase==='pause'?'Снять паузу':'Пауза'} <kbd>Esc</kbd></GameButton>
        </div>
      </div>
    </Panel>
    {ended&&<Panel className="ai-results" kicker={ended.newRecord?'НОВЫЙ РЕКОРД':'ИТОГ ПОПЫТКИ'} title={ended.run.release?'Макет в релизе':'Полёт завершён'}>
      <p>{ended.run.release?'Привет! Тут после релиза обнаружили одну небольшую правочку.':ended.run.lastCause+'.'}</p>
      <dl className="ai-result-stats">
        {([['Дальность',n(ended.run.x)+' м'],['Пиковая скорость',n(ended.run.stats.maxSpeed*3.6)+' км/ч'],['Максимальная высота',n(ended.run.stats.maxHeight)+' м'],['Прыжки',ended.run.stats.jumps],['Ускорители',ended.run.stats.boosts],['Столкновения',ended.run.stats.bumps],['Собрано',n(ended.run.stats.coins)],['Скольжение',n(ended.run.stats.glide)+' м']] as const).map(([v,x])=><div key={v}><dt>{v}</dt><dd>{x}</dd></div>)}
      </dl>
      <Meter label={s.endless?'Рекорд бесконечного режима':'Дальность до релиза'} max={Math.max(RELEASE_DISTANCE,ended.run.x)} value={ended.run.x} valueLabel={n(ended.run.x)+' м'} tone="success"/>
      <p>Награда: <strong>{n(ended.payout.total)} монет</strong> = {n(ended.run.stats.coins)} собранных + {n(ended.payout.distanceCoins)} за дальность{ended.payout.record?' + '+ended.payout.record+' за рекорд':''}.</p>
      {!s.endless&&ended.run.marks.some(Boolean)&&<ol className="ai-claimed" aria-label="Оценка выполненных миссий">{ended.run.marks.flatMap((m,i)=>m?<li key={i}>{MISSIONS[i][0]} <Stars count={m}/></li>:[])}</ol>}
      <div className="x-actions"><GameButton primary onClick={()=>reset(s.endless)}>Ещё попытка</GameButton>
        <GameButton onClick={()=>{setShop(true);setHelp(false);window.scrollTo({top:0,behavior:'auto'});}}>Прокачать</GameButton>
        <a className="x-button" href={GAMES_URL}>На карту</a>
      </div>
    </Panel>}
    <div className="ai-info">
      <Panel kicker="МАРШРУТ" title="Десять миссий">
        <p className="ai-next">Цель: <strong>{mission[0]}</strong> · {n(mission[1])} м. Для второй звезды: {mission[2].toLowerCase()}. Для третьей: сила от 90% и не более трёх столкновений до точки.</p>
        <ol className="ai-missions">{MISSIONS.map((m,i)=><li data-locked={i>0&&!stars[i-1]?.stars} key={m[0]}><span><b>{m[0]}</b><small>{n(m[1])} м · {m[2]}</small></span><Stars count={stars[i]?.stars??0}/></li>)}</ol>
      </Panel>
      <Panel kicker="АНГАР" title="Макет и режим">
        <p>Кампания: {n(p.bestDistance)} м. Бесконечный режим: {endlessUnlocked?n(p.endlessDistance)+' м':'откроется после первого релиза'}.</p>
        <div className="x-actions"><GameButton disabled={(!s.endless)||!['aim','finished'].includes(s.phase)} onClick={()=>reset(false)}>Кампания</GameButton><GameButton disabled={!endlessUnlocked||s.endless||!['aim','finished'].includes(s.phase)} onClick={()=>reset(true)}>Бесконечный полёт</GameButton></div>
        <h3>Скин макета</h3>
        <div className="ai-skins">{SKINS.map((k,i)=><GameButton aria-pressed={i===skin} key={k} disabled={i>group||!['aim','finished'].includes(s.phase)} onClick={()=>{setSkin(i);props.saveDraft({skin:i});props.sound('select');}}>{k}</GameButton>)}</div>
        <p>Внешний вид меняется, хитбокс остаётся тем же.</p>
        <div className="ai-biomes" aria-label="Зоны полёта">{BIOMES.map((b,i)=><span key={b.from} data-visited={p.bestDistance>=b.from} title={byStage[i]}>{n(b.from)} м · {b.name}</span>)}</div>
      </Panel>
    </div>
  </div>;
}
