import { useEffect, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import type { ChristmasGameProps } from '../contract';
import { GameArt, GameButton, Meter, Panel, ResultPanel, Stars } from '../kit';
import { catalogue, capTitles, componentById, orderPoints, prices, shifts, upgrades } from './data';
import type { Capability, Category, Upgrade } from './data';
import { configFor, createFactory, factoryAwards, restoreFactory, slotsFor, starsFor, updateFactory, visibleJobs } from './engine';
import type { Action, FactoryState, Job, Phase, Station } from './engine';
import './factory.css';

const phases: Record<Phase,string> = {
  draft:'Редактор',assembling:'Сборка', 'qa-ready':'Ожидает QA',checking:'Станция QA',checked:'QA пройден',
  packing:'Упаковка',packed:'К отправке',sent:'В разработке',expired:'Просрочен',
};
const timings: Record<Station,Phase>={assembly:'assembling',qa:'checking',pack:'packing'};
const categories:Record<Category,string>={structure:'Структура',forms:'Поля',actions:'Действия',states:'Состояния'};
const clock=(value:number)=>{const s=Math.ceil(Math.max(0,value));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const starsLabel='Три звезды: выполнить порог очков, не превысить лимит просрочек и держать качество от 95%.';
function nextStep(j:Job):Station|'send'|null {
  switch(j.phase){case 'draft':return 'assembly';case 'qa-ready':return 'qa';case 'checked':return 'pack';case 'packed':return 'send';default:return null;}
}
function toggleLabel(title:string,flag:boolean){return `${title} · ${flag?'Да':'Нет'}`;}
const active=(s:FactoryState)=>s.jobs.filter(j=>['assembling','checking','packing'].includes(j.phase)).length;

function FactoryScene({state, motion, low}:{state:FactoryState|null;motion:boolean;low:boolean}) {
  const running=state?.status==='playing'&&active(state)>0;
  return <div className="xf-scene" data-moving={motion&&running} data-low={low} aria-hidden="true">
    <GameArt name="factory-floor" eager className="xf-scene-floor"/>
    <div className="xf-garland"><i/><i/><i/><i/><i/><i/><i/></div>
    <div className="xf-transport" data-running={running} style={{animationDuration:`${(state?.upgrades.layout??0)>0?2.4:3.6}s`}}>
      <GameArt name="gift" className="xf-parcel xf-parcel-a"/><GameArt name="gift" className="xf-parcel xf-parcel-b"/>
    </div>
    {!low&&<GameArt name="elf" className="xf-scene-elf"/>}
    {(state?.upgrades.qa??0)>0&&<GameArt name="test-elf" className="xf-scene-tester"/>}
    {(state?.upgrades.pack??0)>0&&<GameArt name="packager" className="xf-scene-packager"/>}
    {(state?.upgrades.belt??0)>0&&<div className="xf-extra-belt"/>}
    <span className="xf-scene-tag">{state&&state.now<state.outageUntil?'СТАНЦИЯ QA НА РЕМОНТЕ':running?'ЛЕНТА РАБОТАЕТ':'МАСТЕРСКАЯ ПОДАРКОВ'}</span>
  </div>;
}

export default function DesignFactory({ progress, settings, paused, draft, saveDraft, commit, buy, sound }: ChristmasGameProps) {
  const saved=useRef(restoreFactory(draft));
  const [state,setState]=useState<FactoryState|null>(saved.current);
  const [chosen,setChosen]=useState(saved.current?.stage??Math.min(9,Math.max(0,progress.marks.factory.findIndex(m=>!m.stars)===-1?9:progress.marks.factory.findIndex(m=>!m.stars))));
  const [selected,setSelected]=useState('');
  const [category,setCategory]=useState<Category|'all'>('all');
  const [role,setRole]=useState<Capability|''>('');
  const [query,setQuery]=useState('');
  const [notice,setNotice]=useState('');
  const [tab,setTab]=useState<'brief'|'library'|'properties'>('brief');
  const [shop,setShop]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const gameRef=useRef<HTMLElement>(null);
  const workTitle=useRef<HTMLHeadingElement>(null);
  const stateRef=useRef<FactoryState|null>(state);
  const latest=useRef({saveDraft,commit,sound,progress}); latest.current={saveDraft,commit,sound,progress};
  const recorded=useRef(new Set<string>());
  stateRef.current=state;
  const cfg=shifts[chosen], stars=state?starsFor(state):0;
  const unlocked=(i:number)=>i===0||Boolean(progress.marks.factory[i-1]?.stars)||(state?.status==='done'&&state.stage===i-1&&stars>0);
  const accessibleJobs=state?visibleJobs(state):[];
  const job=accessibleJobs.find(j=>j.id===selected)??accessibleJobs[0];
  const order=job&&configFor(job);
  const craft=job?.phase==='draft'&&!paused&&state?.status==='playing';
  const inMotion=settings.motion;
  const playing=state?.status==='playing'&&!paused;
  const finishing=state?.status==='done';

  function apply(action: Action) {
    const current=stateRef.current;
    if(!current)return;
    const updated=updateFactory(current,action);
    if(updated===current)return;
    stateRef.current=updated;
    setState(updated);
    if(action.type!=='tick')saveDraft(updated);
    if(action.type==='add')sound('select');
    if(action.type==='station' && updated.jobs.some(j=>j.id===action.job&&j.phase===timings[action.station]))sound(action.station==='pack'?'pack':'confirm');
    if(action.type==='send'&&updated.sent>current.sent)sound('deliver');
    if(action.type==='coffee'&&updated.usedCoffee!==current.usedCoffee)sound('boost');
  }

  useEffect(()=>{
    if(!playing)return;
    let last=performance.now(), persisted=last;
    const interval=window.setInterval(()=>{
      const now=performance.now(), s=stateRef.current;
      if(!s||s.status!=='playing'||document.hidden){last=now;return;}
      const updated=updateFactory(s,{type:'tick',dt:Math.min(1,(now-last)/1000)});
      last=now;stateRef.current=updated;setState(updated);
      if(now-persisted>=1800||updated.status!=='playing'){persisted=now;latest.current.saveDraft(updated);}
      if(updated.jobs.some((j,i)=>j.corrections>s.jobs[i].corrections))latest.current.sound('error');
      if(updated.jobs.some((j,i)=>j.phase==='checked'&&s.jobs[i].phase==='checking'))latest.current.sound('reward');
    },200);
    return ()=>window.clearInterval(interval);
  },[playing]);

  useEffect(()=>{
    const update=()=>{const s=stateRef.current;if(s?.status==='playing'&&document.hidden){const p=updateFactory(s,{type:'pause'});stateRef.current=p;setState(p);latest.current.saveDraft(p);}};
    const pageHide=()=>{const s=stateRef.current;if(s)latest.current.saveDraft(s.status==='playing'?{...s,status:'paused'}:s);};
    document.addEventListener('visibilitychange',update);
    window.addEventListener('pagehide',pageHide);
    return ()=>{document.removeEventListener('visibilitychange',update);window.removeEventListener('pagehide',pageHide);pageHide();};
  },[]);

  useEffect(()=>{
    if(!state||state.status!=='done'||recorded.current.has(state.runId))return;
    recorded.current.add(state.runId);
    const attemptKey=`factory_attempt_${state.stage}`;
    const awards=factoryAwards(state,latest.current.progress.counters[attemptKey]??0);
    latest.current.commit({runId:state.runId,marks:[{stage:state.stage,stars,score:state.score}],award:awards,gears:state.gears,
      counters:{[attemptKey]:1,factory_deliveries:state.sent},
      records:{factory_combo:state.peakCombo}});
    latest.current.saveDraft(state);
    if(stars)latest.current.sound(state.stage===9?'final':'reward');
  },[state,stars]);

  function start(index:number) {
    if(!unlocked(index))return;
    const n=createFactory(index,progress.upgrades.factory);
    setChosen(index);setSelected('');setRole('');setQuery('');setCategory('all');setShop(false);setConfirm(false);
    stateRef.current=n;setState(n);saveDraft(n);sound('confirm');
    requestAnimationFrame(()=>workTitle.current?.focus({preventScroll:true}));
  }
  function abort() {
    if (!state || state.status==='done')return;
    commit({runId:state.runId+':abandon',counters:{['factory_attempt_'+state.stage]:1}});
    setConfirm(false);stateRef.current=null;setState(null);saveDraft(null);
  }
  function shiftChoice(index:number) {
    if(!unlocked(index))return;
    if(state?.status==='done'){stateRef.current=null;setState(null);saveDraft(null);}
    setChosen(index);sound('select');
  }
  function chooseOrder(id:string){setSelected(id);setCategory('all');setRole('');setQuery('');setTab('brief');sound('select');}
  function step(j:Job) {
    const s=nextStep(j);
    if(s==='send')apply({type:'send',job:j.id});
    else if(s)apply({type:'station',station:s,job:j.id});
  }
  function keyboard(e:KeyboardEvent<HTMLElement>) {
    if(!playing||!job||e.repeat||e.altKey||e.ctrlKey||e.metaKey||(e.target as HTMLElement).closest('input,textarea,select'))return;
    if(e.code==='KeyE'){e.preventDefault();step(job);}
    if(e.code==='KeyP'){e.preventDefault();apply({type:'pause'});}
    if(/^Digit[1-5]$/.test(e.code)){const next=accessibleJobs[Number(e.code.slice(-1))-1];if(next){e.preventDefault();chooseOrder(next.id);}}
  }
  function transfer(e:DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if(!craft||!job)return;
    const id=e.dataTransfer.getData('pait-factory/component');
    if(id)apply({type:'add',job:job.id,part:id});
  }
  const filters=catalogue.filter(c=>(category==='all'||category===c.category)&&(!role||c.includes.includes(role))&&(!query||c.label.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru').trim())));
  const status=state?.status, ready=!status||finishing;
  const maxSlots=state?slotsFor(state.stage,state.upgrades.belt??0):1;
  const nextIncident=state&&shifts[state.stage].events[state.incident];
  const showWarning=Boolean(state&&nextIncident&&nextIncident.at-state.now<=6&&nextIncident.at-state.now>0);

  return <section className="xf-factory" ref={gameRef} onKeyDown={keyboard} data-phase={status??'lobby'} data-motion={inMotion}>
    {ready&&<FactoryScene state={state} motion={inMotion} low={settings.quality==='low'}/>}
    {ready&&<Panel className="xf-selector" kicker="ЦЕХ · ПРОИЗВОДСТВО ПОДАРКОВ" title="Смены фабрики">
      <div className="xf-shift-list" aria-label="Выбор смены">
        {shifts.map((shift,i)=><GameButton key={shift.title} aria-pressed={i===chosen} disabled={!unlocked(i)} onClick={()=>shiftChoice(i)}>
          <span className="x-kicker">{String(i+1).padStart(2,'0')} · {clock(shift.seconds)}</span><b>{shift.title}</b><Stars count={progress.marks.factory[i]?.stars??0}/>
        </GameButton>)}
      </div>
      {!state&&<div className="xf-shift-intro"><div><h3>{cfg.title}</h3><p>{cfg.brief} Всего заказов: {cfg.orderIDs.length}.</p>
        <p>Пороги: {cfg.thresholds.join(' / ')} очков. {starsLabel} Лимит просрочек: {cfg.goldMisses}.</p></div>
        <GameButton primary onClick={()=>start(chosen)}>Начать смену</GameButton></div>}
      <details className="xf-help"><summary>Управление и правила QA</summary><p>Откройте бриф, добавьте детали кликом или перетащите их. Соберите нужные состояния, выставьте свойства, затем передайте заказ через сборку, QA и упаковку. Пока станция занята, переключайтесь на другой бриф. Ошибки QA не отменяют заказ, но время идёт. В игре клавиши 1–5 выбирают заказы, E запускает текущий этап, P ставит смену на паузу.</p></details>
    </Panel>}

    {ready&&<Panel className="xf-shop" kicker={progress.gears+' ГАЕК В КОШЕЛЬКЕ'} title="Улучшения фабрики">
      <GameButton aria-expanded={shop} onClick={()=>setShop(x=>!x)}>{shop?'Скрыть станки':'Показать станки'}</GameButton>
      <p className="xf-shop-notice" role="status">{notice}</p>
      {shop&&<div className="xf-upgrade-grid">{(Object.keys(upgrades) as Upgrade[]).map(key=>{
        const level=progress.upgrades.factory[key]??0, cost=prices[level];
        return <article key={key}><h3>{upgrades[key].title}</h3><p>{upgrades[key].detail}</p>
          <Meter label="Уровень" value={level} max={3}/>
          <GameButton disabled={level>=3||progress.gears<cost} onClick={()=>{
            if(buy(key)){sound('purchase');setNotice(upgrades[key].title+': уровень '+(level+1)+'.');}
          }}>{level>=3?'Улучшено до максимума':'Улучшить · '+cost+' гаек'}</GameButton>
        </article>;
      })}</div>}
    </Panel>}

    {finishing&&state&&<ResultPanel title={stars?'Смена завершена':'Смену не удалось закрыть'} stars={stars} retry={()=>start(state.stage)}
      next={stars&&state.stage<9?()=>start(state.stage+1):undefined}>
      <p>Очки: {state.score}. Отправлено: {state.sent}/{state.jobs.length}. Просрочено: {state.misses}.</p>
      <p>Среднее качество: {state.sent?Math.round(state.quality*100/state.sent):0}%. Рекорд серии: {state.peakCombo}. Гайки: +{state.gears}.</p>
      <p>{starsLabel} Ваш порог: {shifts[state.stage].thresholds.join(' / ')}.</p>
    </ResultPanel>}

    {state&&!finishing&&<>
      <div className="xf-hud" aria-label="Состояние смены">
        <h2 tabIndex={-1} ref={workTitle} className="xf-sr">{cfg.title}</h2>
        <div><small>СМЕНА</small><strong data-urgent={cfg.seconds-state.now<25}>{clock(cfg.seconds-state.now)}</strong></div>
        <div><small>ОЧКИ</small><strong>{state.score}</strong></div><div><small>СЕРИЯ</small><strong>×{state.combo}</strong></div>
        <div><small>ЛЕНТЫ</small><strong>{active(state)}/{maxSlots}</strong></div>
        <GameButton disabled={paused} onClick={()=>apply({type:state.status==='paused'?'resume':'pause'})}>{state.status==='paused'?'Продолжить':'Пауза'}</GameButton>
      </div>
      {showWarning&&<p className="xf-warning" role="status">Через {clock(nextIncident!.at-state.now)} ожидается изменение в работе цеха. У завершённых заказов правок не будет.</p>}
      {state.status==='paused'?<Panel title="Лента на паузе"><p>Таймер и работа станций остановлены. Незавершённые сборки сохранены.</p>
        <div className="x-actions"><GameButton primary disabled={paused} onClick={()=>apply({type:'resume'})}>Продолжить смену</GameButton><GameButton onClick={()=>setConfirm(c=>!c)}>Закончить без результата</GameButton></div>
        {confirm&&<div className="xf-confirm" role="alert"><p>Очки и заработанные в этой попытке гайки не сохранятся. Завершить?</p><GameButton onClick={abort}>Да, закончить</GameButton></div>}
      </Panel>:<>
      <div className="xf-queue" aria-label="Лента заказов">
        {accessibleJobs.map((j,i)=>{
          const o=configFor(j), urgent=j.due-state.now<17;
          return <GameButton key={j.id} aria-pressed={job?.id===j.id} onClick={()=>chooseOrder(j.id)} className="xf-ticket">
            <span className="x-kicker">{i+1} · {j.id}{o.priority?' · Срочно':''}</span><b>{o.title}</b>
            <span data-urgent={urgent}>{clock(j.due-state.now)} · {phases[j.phase]}</span>
          </GameButton>;
        })}
        {!accessibleJobs.length&&<p>Конвейер свободен. Следующие брифы уже в пути: {clock((state.jobs.find(j=>j.at>state.now)?.at??state.now)-state.now)}.</p>}
      </div>
      <div className="xf-control-row">
        <span>Гайки за смену: <strong>{state.gears}</strong> · Отправлено: {state.sent}/{state.jobs.length}</span>
        {(state.upgrades.coffee??0)>0&&<GameButton disabled={state.usedCoffee||paused} onClick={()=>apply({type:'coffee'})}>{state.usedCoffee?(state.now<state.coffeeUntil?'Кофе · '+clock(state.coffeeUntil-state.now):'Кофе использован'):'Налить кофе'}</GameButton>}
      </div>
      {job&&order&&<>
      <nav className="xf-mobile-tabs" aria-label="Рабочие станции">
        {(['brief','library','properties'] as const).map((t,i)=><GameButton key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}>{['Бриф и макет','Детали','Свойства и QA'][i]}</GameButton>)}
      </nav>
      <div className="xf-workspace" data-tab={tab}>
        <Panel className="xf-library" kicker="01 / ДЕТАЛИ" title="Библиотека">
          <label className="xf-search"><span>Найти компонент</span><input value={query} onChange={e=>setQuery(e.currentTarget.value)} placeholder="Например, кнопка" type="search"/></label>
          <div className="xf-filter"><GameButton aria-pressed={category==='all'} onClick={()=>setCategory('all')}>Все</GameButton>
            {(Object.keys(categories) as Category[]).map(k=><GameButton key={k} aria-pressed={category===k} onClick={()=>setCategory(k)}>{categories[k]}</GameButton>)}</div>
          {role&&<GameButton className="xf-active-role" onClick={()=>setRole('')}>Сбросить: {capTitles[role]}</GameButton>}
          <div className="xf-components">
            {filters.map(c=>{
              const locked=(c.system??0)>(state.upgrades.system??0);
              return <GameButton key={c.id} draggable={craft&&!locked} disabled={!craft||locked} title={locked?'Нужна Design System уровня '+c.system:c.includes.map(k=>capTitles[k]).join(', ')}
                onDragStart={e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('pait-factory/component',c.id);}}
                onClick={()=>apply({type:'add',job:job.id,part:c.id})}>
                <span>{c.label}</span><small>{locked?'Design System '+c.system:c.includes.map(k=>capTitles[k]).join(' · ')}</small>
              </GameButton>;
            })}
            {!filters.length&&<p>Ничего не найдено. Измените поиск.</p>}
          </div>
          <GameButton className="xf-back-tab" onClick={()=>setTab('brief')}>Посмотреть макет ({job.items.length})</GameButton>
        </Panel>

        <Panel className="xf-assembly" kicker={'02 / '+job.id+' · '+orderPoints[order.difficulty]+' БАЗОВЫХ ОЧКОВ'} title={order.title}>
          <p>{order.story}</p>
          <div className="xf-requirements" aria-label="Требования брифа">
            {order.required.map(cap=><GameButton key={cap} aria-pressed={role===cap} onClick={()=>{setRole(role===cap?'':cap);setCategory('all');setQuery('');setTab('library');}}>{capTitles[cap]}</GameButton>)}
          </div>
          <p className="xf-spec">Макет: {job.revisedLayout||order.layout==='stack'?'вертикально':'две колонки'} · отступ {job.revisedSpacing??order.spacing} px{order.mobile?' · адаптив':''}{order.accessible?' · доступность':''}{job.extraHover?' · Hover':''}{job.needRelink?' · восстановить связи':''}</p>
          <div className="xf-layout" data-layout={job.layout} data-mobile={job.mobile} data-strong={job.strong}
            style={{gap:job.spacing}} onDragOver={e=>{if(craft)e.preventDefault();}} onDrop={transfer} aria-label="Собранный макет">
            {!job.items.length&&<p>Соберите макет из библиотеки. Нажмите на требование, чтобы увидеть подходящие детали.</p>}
            {job.items.map((id,i)=><div className="xf-piece" key={id+'-'+i} data-category={componentById[id].category}>
              <span className="xf-piece-label">{componentById[id].label}</span>
              <div>{([-1,1] as const).map(delta=><GameButton key={delta} aria-label={(delta<0?'Выше: ':'Ниже: ')+componentById[id].label}
                disabled={!craft||(delta<0?i===0:i===job.items.length-1)} onClick={()=>apply({type:'move',job:job.id,index:i,delta})}>{delta<0?'↑':'↓'}</GameButton>)}
                <GameButton aria-label={'Удалить: '+componentById[id].label} disabled={!craft} onClick={()=>apply({type:'remove',job:job.id,index:i})}>×</GameButton>
              </div>
            </div>)}
          </div>
          <GameButton className="xf-back-tab" onClick={()=>setTab('properties')}>Свойства и проверка →</GameButton>
        </Panel>

        <Panel className="xf-properties" kicker="03 / QA → УПАКОВКА" title="Свойства">
          <fieldset disabled={!craft}>
            <legend>Компоновка макета</legend>
            <label>Колонки<select value={job.layout} onChange={e=>apply({type:'set',job:job.id,key:'layout',value:e.currentTarget.value})}>
              <option value="stack">Вертикально</option><option value="split">Две колонки</option></select></label>
            <label>Отступ<select value={job.spacing} onChange={e=>apply({type:'set',job:job.id,key:'spacing',value:Number(e.currentTarget.value)})}>{[8,16,24].map(v=><option key={v} value={v}>{v} px</option>)}</select></label>
            {([['mobile','Адаптив'],['labels','Подписи'],['strong','Высокий контраст'],['focus','Видимый фокус'],['hover','Состояние Hover'],['linked','Связи компонентов']] as const).map(([key,title])=>
              <label className="xf-check" key={key}><input type="checkbox" checked={job[key]} aria-label={title} onChange={e=>apply({type:'set',job:job.id,key,value:e.currentTarget.checked})}/>{toggleLabel(title,job[key])}</label>)}
          </fieldset>
          <div className="xf-qa" data-phase={job.phase} aria-label="Результат проверки"><b>{phases[job.phase]} {job.work>0&&'· '+clock(job.work)}</b>
            {job.errors.length>0&&<ul className="xf-errors">{job.errors.map(x=><li key={x}>{x}</li>)}</ul>}
            {job.notes.length>0&&<ul>{job.notes.map(x=><li key={x}>{x}</li>)}</ul>}
            {job.quality>0&&<p>Качество: {Math.round(job.quality*100)}%</p>}</div>
          {nextStep(job)&&<GameButton className="xf-next-step" primary disabled={paused||(!job.items.length&&job.phase==='draft')||
              (job.phase==='qa-ready'&&state.now<state.outageUntil)||(nextStep(job)!=='send'&&active(state)>=maxSlots)} onClick={()=>step(job)}>
            {({assembly:'Запустить сборку',qa:'Проверить QA',pack:'Упаковать подарок',send:'Передать в разработку'})[nextStep(job)!]}</GameButton>}
          {(job.phase==='checked'||job.phase==='qa-ready')&&<GameButton className="xf-edit" onClick={()=>apply({type:'edit',job:job.id})}>Вернуть в редактор</GameButton>}
          <GameButton className="xf-back-tab" onClick={()=>setTab('brief')}>К макету</GameButton>
        </Panel>
      </div>
      </>}
      <div className="xf-pipeline" aria-label="Состояние станций">
        {(['assembling','checking','packing','packed'] as const).map((phase,i)=>{
          const station=state.jobs.filter(j=>j.phase===phase);
          return <div key={phase} data-active={station.length>0} data-outage={phase==='checking'&&state.now<state.outageUntil}><span className="x-kicker">0{i+1}</span><strong>{['Сборка','Проверка','Упаковка','Разработка'][i]}</strong>
            <span>{phase==='checking'&&state.now<state.outageUntil?'Ремонт · '+clock(state.outageUntil-state.now):station.length?station.map(j=>j.id).join(', '):'Свободно'}</span></div>;
        })}
      </div>
      <FactoryScene state={state} motion={inMotion&&!paused} low={settings.quality==='low'}/>
      <Panel className="xf-log" title="Журнал смены"><p aria-live="polite">{state.log[0]}</p>{state.log.length>1&&<details><summary>Предыдущие события</summary><ul>{state.log.slice(1).map((line,i)=><li key={i}>{line}</li>)}</ul></details>}</Panel>
      </>}
    </>}
  </section>;
}
