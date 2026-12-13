import { useEffect, useRef, useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import type { ChristmasGameProps } from '../contract';
import { GameArt, GameButton, Stars } from '../kit';
import Scene3D from '../scene3d';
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
type WorkTab='queue'|'brief'|'library'|'layout'|'properties'|'qa';
const tabNames: Record<WorkTab,string>={queue:'Заказы',brief:'Бриф',library:'Детали',layout:'Макет',properties:'Свойства',qa:'QA'};
const actionLabels={assembly:'Запустить сборку',qa:'Проверить QA',pack:'Упаковать подарок',send:'Передать в разработку'};
const HELP = [ ['Бриф и детали','Выберите заказ. Нажмите на требование брифа, чтобы сузить список деталей. Добавляйте их касанием, кнопкой или перетаскиванием в карман макета.'], ['Свойства макета','Сверьте отступ и сетку. Некоторые брифы требуют адаптива, подписей, фокуса и контраста. Порядок деталей можно менять во вкладке «Макет».'], ['Станции','Сборка, проверка и упаковка занимают время. Пока станция занята, перейдите к другому заказу. Клавиши 1–5 выбирают заказ, E запускает текущий этап, P ставит смену на паузу.'], ['Как получить три звезды','Выполните третий порог очков, удержите качество от 95% и не превысьте лимит просрочек. Улучшения приобретаются за гайки между сменами.'] ];
function nextStep(j:Job):Station|'send'|null {
  switch(j.phase){case 'draft':return 'assembly';case 'qa-ready':return 'qa';case 'checked':return 'pack';case 'packed':return 'send';default:return null;}
}
const active=(s:FactoryState)=>s.jobs.filter(j=>['assembling','checking','packing'].includes(j.phase)).length;

function FactoryScene({state, motion, quality}:{state:FactoryState|null;motion:boolean;quality:ChristmasGameProps['settings']['quality']}) {
  const low=quality==='low';
  const running=state?.status==='playing'&&active(state)>0;
  return <div className="xf-scene" data-moving={motion&&running} data-low={low} aria-hidden="true">
    <Scene3D location="factory" motion={motion} quality={quality}/>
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
  const [tab,setTab]=useState<WorkTab>('brief');
  const [lobby,setLobby]=useState<'stages'|'shop'|'help'>('stages');
  const [page,setPage]=useState(0);
  const [short,setShort]=useState(false);
  const [compact,setCompact]=useState(false);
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

  useEffect(()=>{
    const el=gameRef.current;if(!el||typeof ResizeObserver==='undefined')return;
    const measure=()=>{setShort(el.clientHeight<400);setCompact(el.clientWidth<600);};
    measure(); const obs=new ResizeObserver(measure);obs.observe(el);return ()=>obs.disconnect();
  },[]);
  const switchTab=(next:WorkTab)=>{setTab(next);setPage(0);};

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
    setChosen(index);setSelected('');setRole('');setQuery('');setCategory('all');setLobby('stages');setConfirm(false);switchTab('brief');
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
  function chooseOrder(id:string){setSelected(id);setCategory('all');setRole('');setQuery('');switchTab('brief');sound('select');}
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
  const status=state?.status;
  const maxSlots=state?slotsFor(state.stage,state.upgrades.belt??0):1;
  const pendingIncident=state&&shifts[state.stage].events[state.incident];
  const warning=Boolean(state&&pendingIncident&&pendingIncident.at-state.now<=6&&pendingIncident.at-state.now>0);
  const showingResult=finishing&&lobby==='stages'&&Boolean(state);
  const stepKey=job&&nextStep(job);
  const notReady=job&&(!job.items.length&&job.phase==='draft'||job.phase==='qa-ready'&&Boolean(state&&state.now<state.outageUntil)||stepKey!=='send'&&Boolean(state&&active(state)>=maxSlots));
  const slices={queue:short?1:compact?2:5,brief:short?2:compact?4:8,library:short?2:compact?4:6,layout:short?1:compact?3:6,properties:short?2:compact?3:8,qa:short?1:compact?2:4};
  function paginate<T,>(items:readonly T[],size:number) {
    const pages=Math.max(1,Math.ceil(items.length/size)), current=Math.min(pages-1,page);
    return { rows:items.slice(current*size,(current+1)*size),
      controls:pages>1&&<div className="xf-pagination" aria-label="Страницы">
        <GameButton aria-label="Предыдущая страница" disabled={current===0} onClick={()=>setPage(current-1)}>←</GameButton>
        <span aria-live="polite">{current+1} / {pages}</span>
        <GameButton aria-label="Следующая страница" disabled={current===pages-1} onClick={()=>setPage(current+1)}>→</GameButton>
      </div>};
  }
  const goLobby=(value:typeof lobby)=>{setLobby(value);setPage(0);};
  const itemCount=job?.items.length??0;

  return <section className="xf-factory" ref={gameRef} onKeyDown={keyboard} data-phase={status??'lobby'} data-motion={inMotion} data-short={short}>
    <FactoryScene state={state} motion={inMotion&&!paused} quality={settings.quality}/>
    <div className="xf-shade" aria-hidden="true"/>
    <header className="xf-head">
      <div className="xf-masthead"><span className="x-kicker">ПРОИЗВОДСТВО / 03</span><strong>Design<br/>Factory</strong></div>
      {state&&!finishing ? <div className="xf-hud" aria-label="Состояние смены">
        <h2 tabIndex={-1} ref={workTitle} className="xf-sr">{cfg.title}</h2>
        <div><small>ВРЕМЯ</small><strong data-urgent={cfg.seconds-state.now<25}>{clock(cfg.seconds-state.now)}</strong></div>
        <div><small>ОЧКИ</small><strong>{state.score}</strong></div><div><small>СЕРИЯ</small><strong>×{state.combo}</strong></div>
        <div><small>ЛЕНТЫ</small><strong>{active(state)}/{maxSlots}</strong></div>
        <GameButton aria-label={status==='paused'?'Продолжить смену из HUD':'Пауза'} disabled={paused} onClick={()=>apply({type:status==='paused'?'resume':'pause'})}>{status==='paused'?'▶':'Ⅱ'}</GameButton>
      </div> : <div className="xf-wallet"><small>ГАЙКИ</small><strong>{progress.gears}</strong></div>}
    </header>

    <div className="xf-floating" aria-live="polite">
      {warning ? <span>Меняется работа цеха · {clock(pendingIncident!.at-state!.now)}</span> :
        playing&&state&&active(state)>0&&<span>Лента работает · {active(state)} / {maxSlots}</span>}
    </div>

    <div className="xf-dock">
    {(!state||finishing)&&<>
      {showingResult&&state ? <div className="xf-pane xf-result x-result">
        <div className="xf-caption">ТАБЕЛЬ / СМЕНА {state.stage+1}</div>
        <div className="xf-result-head"><h2>{stars?'Смена завершена':'Смену не удалось закрыть'}</h2><Stars count={stars}/></div>
        <div className="xf-stats"><span>Очки <b>{state.score}</b></span><span>Гайки <b>+{state.gears}</b></span><span>Отправлено <b>{state.sent}/{state.jobs.length}</b></span><span>Качество <b>{state.sent?Math.round(state.quality*100/state.sent):0}%</b></span></div>
        <p>Просрочки: {state.misses} · Лучшая серия: {state.peakCombo}</p>
        <div className="xf-actions">
          <GameButton primary onClick={()=>start(stars&&state.stage<9?state.stage+1:state.stage)}>{stars&&state.stage<9?'Следующий этап':'Повторить смену'}</GameButton>
          {stars>0&&state.stage<9&&<GameButton onClick={()=>start(state.stage)}>Повторить</GameButton>}
          <GameButton onClick={()=>goLobby('shop')}>Улучшения</GameButton>
          <GameButton onClick={()=>{shiftChoice(state.stage);goLobby('stages');}}>Смены</GameButton>
        </div>
      </div>:<>
        <nav className="xf-tabs xf-lobby-tabs" aria-label="Меню цеха">
          {(['stages','shop','help'] as const).map((view,i)=><GameButton key={view} aria-pressed={lobby===view} onClick={()=>goLobby(view)}>{['Смены','Станки','Справка'][i]}</GameButton>)}
        </nav>
        {lobby==='stages'&&<div className="xf-pane">
          <div className="xf-caption">ГРАФИК / {String(chosen+1).padStart(2,'0')} ИЗ 10</div>
          <div className="xf-step-control">
            <GameButton aria-label="Предыдущая смена" disabled={chosen===0} onClick={()=>setChosen(n=>n-1)}>←</GameButton>
            <div><h2>{cfg.title}</h2><p>{clock(cfg.seconds)} · {cfg.orderIDs.length} заказов · {unlocked(chosen)?'Доступна':'Откроется после предыдущей'}</p></div>
            <GameButton aria-label="Следующая смена" disabled={chosen===9} onClick={()=>setChosen(n=>n+1)}>→</GameButton>
          </div>
          {!short&&<p>{cfg.brief}</p>}
          <p>Цели: {cfg.thresholds.join(' / ')} · Просрочки для золота: ≤{cfg.goldMisses}</p>
          <div className="xf-actions"><GameButton primary disabled={!unlocked(chosen)} onClick={()=>start(chosen)}>Начать смену</GameButton><Stars count={progress.marks.factory[chosen]?.stars??0}/></div>
        </div>}
        {lobby==='shop'&&(()=> {
          const tools=Object.keys(upgrades) as Upgrade[], index=Math.min(page,tools.length-1), key=tools[index], data=upgrades[key];
          const level=progress.upgrades.factory[key]??0, cost=prices[level];
          return <div className="xf-pane xf-shop" aria-label="Улучшения фабрики">
            <div className="xf-caption">{progress.gears} ГАЕК В КОШЕЛЬКЕ · СТАНОК {index+1}/{tools.length}</div>
            <div className="xf-step-control"><GameButton aria-label="Предыдущее улучшение" disabled={!index} onClick={()=>setPage(index-1)}>←</GameButton>
              <div><h2>{data.title}</h2><p>{data.detail}</p></div>
              <GameButton aria-label="Следующее улучшение" disabled={index===tools.length-1} onClick={()=>setPage(index+1)}>→</GameButton></div>
            <div className="xf-actions"><GameButton primary disabled={level>=3||progress.gears<cost} onClick={()=>{if(buy(key)){sound('purchase');setNotice(data.title+': уровень '+(level+1)+'.');}}}>{level>=3?'Улучшено до максимума':'Улучшить · '+cost+' гаек'}</GameButton><span>Уровень {level} / 3</span></div>
            <p className="xf-shop-notice" role="status">{notice}</p>
            {finishing&&<GameButton onClick={()=>goLobby('stages')}>Итоги смены</GameButton>}
          </div>;
        })()}
        {lobby==='help'&&(()=>{const info=paginate(HELP,1);const item=info.rows[0];return <div className="xf-pane">
          <h2>{item[0]}</h2><p>{item[1]}</p>{info.controls}</div>;})()}
      </>}
    </>}

    {state&&!finishing&&(
      status==='paused' ? <div className="xf-pane">
        <div className="xf-caption">СМЕНА / СОХРАНЕНА</div><h2>Лента на паузе</h2>
        <p>{confirm?'Очки и гайки этой попытки не сохранятся.':'Время остановлено. Все заказы и макеты на месте.'}</p>
        <div className="xf-actions">
          {confirm?<><GameButton onClick={()=>setConfirm(false)}>Отмена</GameButton><GameButton primary onClick={abort}>Да, закончить</GameButton></>:
            <><GameButton primary disabled={paused} onClick={()=>apply({type:'resume'})}>Продолжить смену</GameButton><GameButton onClick={()=>setConfirm(true)}>Закончить без результата</GameButton></>}
        </div>
      </div>
      : <>
        <nav className="xf-tabs xf-work-tabs" aria-label="Рабочие станции">
          {(Object.keys(tabNames) as WorkTab[]).map(t=><GameButton key={t} aria-pressed={t===tab} disabled={!job&&t!=='queue'} onClick={()=>switchTab(t)}>{tabNames[t]}</GameButton>)}
        </nav>
        {(!job||tab==='queue')&&(()=>{
          const view=paginate(accessibleJobs,slices.queue);
          return <div className="xf-pane xf-queue-pane"><div className="xf-caption">ЛЕНТА / {state.sent} ИЗ {state.jobs.length} ОТПРАВЛЕНО</div>
            {accessibleJobs.length?<><div className="xf-queue" aria-label="Лента заказов">
              {view.rows.map(j=><GameButton key={j.id} className="xf-ticket" onClick={()=>chooseOrder(j.id)} aria-pressed={job?.id===j.id}>
                <span>{j.id}{configFor(j).priority?' · СРОЧНО':''}</span><b>{configFor(j).title}</b><small>{clock(j.due-state.now)} · {phases[j.phase]}</small>
              </GameButton>)}</div>{view.controls}</>:<p>Конвейер свободен. Новый бриф через {clock((state.jobs.find(j=>j.at>state.now)?.at??state.now)-state.now)}.</p>}
            {(state.upgrades.coffee??0)>0&&<GameButton disabled={state.usedCoffee||paused} onClick={()=>apply({type:'coffee'})}>{state.usedCoffee?'Кофе использован':'Налить кофе'}</GameButton>}
          </div>;
        })()}
        {job&&order&&tab==='brief'&&(()=>{
          const view=paginate(order.required,slices.brief);
          return <div className="xf-pane xf-assembly">
            <div className="xf-caption">{job.id} / {orderPoints[order.difficulty]} ОЧКОВ · {clock(job.due-state.now)} ДО СРОКА</div>
            <h2>{order.title}</h2>
            {!short&&<p>{order.story}</p>}
            <div className="xf-requirements" aria-label="Требования брифа">{view.rows.map(cap=>
              <GameButton key={cap} aria-label={'Детали: '+capTitles[cap]} onClick={()=>{setRole(cap);setCategory('all');setQuery('');switchTab('library');}}>{capTitles[cap]}</GameButton>)}
            </div>{view.controls}
            <p className="xf-spec">{job.revisedLayout||order.layout==='stack'?'Вертикально':'Две колонки'} · {job.revisedSpacing??order.spacing} px{order.mobile?' · адаптив':''}{order.accessible?' · доступность':''}{job.extraHover?' · Hover':''}{job.needRelink?' · восстановить связи':''}</p>
          </div>;
        })()}
        {job&&tab==='library'&&(()=>{
          const view=paginate(filters,slices.library);
          return <div className="xf-pane xf-library">
            <div className="xf-toolbar">
              <input aria-label="Найти компонент" value={query} onChange={e=>{setQuery(e.currentTarget.value);setPage(0);}} placeholder="Найти компонент" type="search" maxLength={70}/>
              <select aria-label="Категория компонентов" value={category} onChange={e=>{setCategory(e.currentTarget.value as Category|'all');setPage(0);}}>
                <option value="all">Все детали</option>{(Object.keys(categories) as Category[]).map(k=><option key={k} value={k}>{categories[k]}</option>)}
              </select>
            </div>
            {role&&<GameButton className="xf-active-role" onClick={()=>{setRole('');setPage(0);}}>Сбросить: {capTitles[role]}</GameButton>}
            <div className="xf-components">
              {view.rows.map(c=>{
                const locked=(c.system??0)>(state.upgrades.system??0);
                return <GameButton key={c.id} draggable={craft&&!locked} disabled={!craft||locked}
                  title={locked?'Нужна Design System уровня '+c.system:c.includes.map(k=>capTitles[k]).join(', ')}
                  onDragStart={e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('pait-factory/component',c.id);}}
                  onClick={()=>apply({type:'add',job:job.id,part:c.id})}>
                    <span>{c.label}</span>{!short&&<small>{locked?'Требуется DS '+c.system:c.includes.map(k=>capTitles[k]).join(' · ')}</small>}
                  </GameButton>;
              })}
              {!view.rows.length&&<p>Ничего не найдено.</p>}
            </div>
            {view.controls}
            <div className="xf-drop" onDragOver={e=>{if(craft)e.preventDefault();}} onDrop={transfer}>
              <GameButton onClick={()=>switchTab('layout')}>Макет · {itemCount}/10 деталей</GameButton><span>Перетащите сюда или нажмите на деталь.</span>
            </div>
          </div>;
        })()}
        {job&&tab==='layout'&&(()=>{
          const view=paginate(job.items.map((id,i)=>({id,i})),slices.layout);
          return <div className="xf-pane">
            <div className="xf-caption">МАКЕТ / {itemCount} ИЗ 10 ДЕТАЛЕЙ · {job.spacing} PX</div>
            <div className="xf-layout" data-layout={job.layout} data-mobile={job.mobile} data-strong={job.strong}
              onDragOver={e=>{if(craft)e.preventDefault();}} onDrop={transfer} aria-label="Собранный макет">
              {!view.rows.length&&<p>Пока пусто. Добавьте первую деталь в библиотеке.</p>}
              {view.rows.map(({id,i})=><div className="xf-piece" key={id+'-'+i} data-category={componentById[id].category}>
                <strong>{i+1} · {componentById[id].label}</strong>
                <div>{([-1,1] as const).map(delta=><GameButton key={delta} aria-label={(delta<0?'Выше: ':'Ниже: ')+componentById[id].label}
                  disabled={!craft||(delta<0?i===0:i===job.items.length-1)} onClick={()=>apply({type:'move',job:job.id,index:i,delta})}>{delta<0?'↑':'↓'}</GameButton>)}
                  <GameButton aria-label={'Удалить: '+componentById[id].label} disabled={!craft} onClick={()=>apply({type:'remove',job:job.id,index:i})}>×</GameButton></div>
              </div>)}
            </div>{view.controls}
          </div>;
        })()}
        {job&&tab==='properties'&&(()=>{
          const flags=[['mobile','Адаптив'],['labels','Подписи'],['strong','Высокий контраст'],['focus','Видимый фокус'],['hover','Состояние Hover'],['linked','Связи компонентов']] as const;
          const all = ['layout','spacing',...flags] as const;
          const view=paginate(all,slices.properties);
          return <div className="xf-pane xf-properties"><div className="xf-caption">СВОЙСТВА / {job.id}</div>
            <fieldset disabled={!craft} aria-label="Свойства макета">
              {view.rows.map(f=>f==='layout'?<label key={f}>Колонки<select aria-label="Колонки" value={job.layout} onChange={e=>apply({type:'set',job:job.id,key:'layout',value:e.currentTarget.value})}>
                <option value="stack">Вертикально</option><option value="split">Две колонки</option></select></label>:
              f==='spacing'?<label key={f}>Отступ<select aria-label="Отступ" value={job.spacing} onChange={e=>apply({type:'set',job:job.id,key:'spacing',value:Number(e.currentTarget.value)})}>{[8,16,24].map(v=><option key={v} value={v}>{v} px</option>)}</select></label>:
              <label className="xf-check" key={f[0]}><input type="checkbox" checked={job[f[0]]} aria-label={f[1]} onChange={e=>apply({type:'set',job:job.id,key:f[0],value:e.currentTarget.checked})}/>{f[1]}</label>)}
            </fieldset>{view.controls}
          </div>;
        })()}
        {job&&tab==='qa'&&(()=>{
          const view=paginate([...job.errors,...job.notes],slices.qa);
          return <div className="xf-pane xf-qa">
            <div className="xf-caption">QA / {job.id} · {phases[job.phase]} {job.work>0&&clock(job.work)}</div>
            {job.quality>0&&<h2>Качество {Math.round(job.quality*100)}%</h2>}
            {view.rows.length?<ul>{view.rows.map(message=><li key={message}>{message}</li>)}</ul>:
              <p>{job.phase==='draft'?'Откройте макет, когда готовы к сборке.':job.phase==='packed'?'Подарок готов к передаче.':'Сборка → Проверка → Упаковка → Разработка'}</p>}{view.controls}
            {(job.phase==='checked'||job.phase==='qa-ready')&&<GameButton onClick={()=>{apply({type:'edit',job:job.id});switchTab('layout');}}>Вернуть в редактор</GameButton>}
          </div>;
        })()}
        {job&&<footer className="xf-action-bar">
          <span>{job.id} · {phases[job.phase]} {job.work>0&&clock(job.work)}</span>
          {stepKey&&<GameButton primary disabled={paused||Boolean(notReady)} onClick={()=>{step(job);switchTab(stepKey==='send'?'brief':'qa');}}>{actionLabels[stepKey]}</GameButton>}
        </footer>}
        <span className="xf-sr" role="status">{state.log[0]}</span>
      </>
    )}
    </div>
  </section>;
}
