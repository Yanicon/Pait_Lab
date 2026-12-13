import { useEffect, useMemo, useRef, useState } from 'react';
import { GameArt, GameButton, Meter, Panel, ResultPanel, Stars } from '../kit';
import type { ChristmasGameProps } from '../contract';
import { Railway, RailLegend } from './Scene';
import { UX_LEVELS } from './levels';
import { FAILURE_LABEL, PATTERNS, PERSONAS, ROLE_LABEL, STATIONS, applyMove, isAnchor, labelStation, lockReasons,
  moveCost, replayMoves, simulate, simulateRating, stationStats, uxAwards, validateGraph,
  type Move, type Pattern, type Role, type Simulation, type Track } from './engine';
import './ux.css';

type Tool = 'select'|'link'|'merge';
type Draft = {stage:number;moves:Move[]};
type Run={id:string;result:Simulation;stars:number;awards:string[];score:number};
const uid=()=>globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2)+'-'+Date.now();
const emptyMark={stars:0,score:0};
const pct=(value:number)=>value.toLocaleString('ru-RU',{maximumFractionDigits:1})+'%';
const sec=(value:number|null)=>value===null?'нет завершений':value.toLocaleString('ru-RU',{maximumFractionDigits:1})+' с';
function moveShape(t:unknown):t is Move {
  if(typeof t!=='object'||!t)return false;
  const r=t as Record<string,unknown>,S=(x:unknown)=>typeof x==='string'&&x.length<50;
  if(r.type==='link'||r.type==='unlink'){
    if(typeof r.edge!=='object'||!r.edge)return false;
    const e=r.edge as Record<string,unknown>;return S(e.from)&&S(e.to)&&(e.role===undefined||typeof e.role==='string'&&e.role in ROLE_LABEL);
  }
  if(r.type==='remove')return S(r.id);
  if(r.type==='merge')return S(r.from)&&S(r.to);
  if(r.type==='pattern')return S(r.id)&&typeof r.pattern==='string'&&r.pattern in PATTERNS;
  return false;
}
function readDraft(raw:unknown,available:number):Draft {
  if(typeof raw==='object'&&raw!==null){
    const value=raw as Record<string,unknown>, r=Number(value.stage);
    if(Number.isInteger(r)&&r>=0&&r<=available&&Array.isArray(value.moves)&&value.moves.length<=25&&value.moves.every(moveShape)){
      if(!replayMoves(UX_LEVELS[r],value.moves).error)return {stage:r,moves:value.moves};
    }
  }
  return {stage:available,moves:[]};
}

export default function UXExpress(props:ChristmasGameProps){
  const marks=props.progress.marks.ux;
  const first=marks.findIndex(m=>!m.stars), highest=first<0?UX_LEVELS.length-1:first;
  const [state,setState]=useState(()=>readDraft(props.draft,highest));
  const [tool,setTool]=useState<Tool>('select'), [selected,setSelected]=useState('start'), [origin,setOrigin]=useState('');
  const [role,setRole]=useState<Role|''>(''),[target,setTarget]=useState('');
  const [feedback,setFeedback]=useState<{tone:'error'|'success';text:string}|null>(null);
  const [buildPulse,setBuildPulse]=useState(0);
  const [run,setRun]=useState<Run>(),[clock,setClock]=useState(0),[speed,setSpeed]=useState(8),[hold,setHold]=useState(false);
  const committed=useRef(new Set<string>()), lastDelivery=useRef(0), lastSoundAt=useRef(0);
  const {stage,moves}=state,l=UX_LEVELS[stage];
  const baseline=useMemo(()=>simulate(l,l.graph),[l]);
  const {graph,spent}=useMemo(()=>replayMoves(l,moves),[l,moves]);
  const validation=useMemo(()=>validateGraph(l,graph),[l,graph]);
  const node=graph.nodes.find(n=>n.id===selected)??graph.nodes[0];
  const stats=stationStats(node);
  const left=l.budget-spent, running=Boolean(run&&clock<run.result.duration), result=run&&!running?run:undefined;
  const partial=useMemo(()=>{
    const r=run?.result;if(!r)return {arrived:0,delivered:0,failed:0};
    let arrived=0,delivered=0,failed=0;
    for(const e of r.events){if(e.t>clock)break;if(e.kind==='arrive')arrived++;else if(e.kind==='delivered')delivered++;else failed++;}
    return {arrived,delivered,failed};
  },[run,clock]);

  useEffect(()=>{
    if(!run||!running||hold||props.paused)return;
    let id=0,last=0,carry=0;
    const frame=(now:number)=>{
      if(last&& !document.hidden){
        carry+=Math.min(.045,(now-last)/1000);
        if(carry>=.033){const delta=carry*speed;carry=0;setClock(old=>Math.min(run.result.duration,old+delta));}
      }
      last=now;id=requestAnimationFrame(frame);
    };
    id=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(id);
  },[run,running,hold,props.paused,speed]);
  useEffect(()=>{
    if(!run||!running||hold||props.paused)return;
    const ts=performance.now();
    if(partial.delivered>lastDelivery.current&&ts-lastSoundAt.current>450){props.sound('arrive');lastSoundAt.current=ts;}
    lastDelivery.current=partial.delivered;
  },[partial.delivered,run,running,hold,props.paused,props.sound]);
  useEffect(()=>{
    if(!result||committed.current.has(result.id))return;
    committed.current.add(result.id);
    props.commit({runId:result.id,marks:[{stage,stars:result.stars,score:result.score}],award:result.awards});
    props.sound(result.stars?'reward':'error');
  },[result,stage,props.commit,props.sound]);

  const modify=(m:Move) => {
    if(running)return;
    if(moveCost(m)>left){setFeedback({tone:'error',text:'Не хватает ходов. Отмени правку или начни заново.'});props.sound('error');return;}
    const r=applyMove(l,graph,m);
    if(!r.graph){setFeedback({tone:'error',text:r.error??'Эту правку нельзя применить.'});props.sound('error');return;}
    const next={stage,moves:[...moves,m]};setState(next);props.saveDraft(next);
    if(m.type==='remove'&&selected===m.id)setSelected('start');
    if(m.type==='merge')setSelected(m.from);
    setRun(undefined);setOrigin('');setTarget('');setBuildPulse(v=>v+1);
    setFeedback({tone:'success',text:m.type==='merge'?'Станции объединены.':m.type==='link'?'Рельсы проложены.':m.type==='pattern'?'Станция улучшена.':m.type==='remove'?'Станция снята с маршрута.':'Связь удалена.'});props.sound('confirm');
  };
  const selectStation=(id:string)=>{
    if(!graph.nodes.some(n=>n.id===id))return;
    if(tool==='select'||running){setSelected(id);props.sound('select');return;}
    if(!origin){setOrigin(id);setSelected(id);props.sound('select');return;}
    if(id===origin){setOrigin('');return;}
    if(tool==='link')modify({type:'link',edge:{from:origin,to:id,role:role||undefined}});
    else modify({type:'merge',from:origin,to:id});
  };
  const choose=(value:Tool)=>{setTool(value);setOrigin('');setTarget('');setFeedback(null);};
  const go=(index:number)=>{
    if(index<0||index>=UX_LEVELS.length||index>highest||running)return;
    const value={stage:index,moves:[]};setState(value);props.saveDraft(value);setRun(undefined);setFeedback(null);setSelected('start');setRole('');choose('select');
  };
  const undo=()=>{
    if(!moves.length||running)return;
    const next={stage,moves:moves.slice(0,-1)};setState(next);props.saveDraft(next);setRun(undefined);setOrigin('');setTarget('');
    setFeedback({tone:'success',text:'Последняя правка отменена, ходы возвращены.'});
    props.commit({runId:'ux-undo-'+uid(),counters:{ux_undos:1},award:(props.progress.counters.ux_undos??0)>=19?['ux_undo']:[]});props.sound('select');
  };
  const reset=()=>{
    if(running)return;
    const next={stage,moves:[]};setState(next);props.saveDraft(next);setRun(undefined);setFeedback(null);setSelected('start');choose('select');props.sound('select');
  };
  const launch=()=>{
    const s=simulate(l,graph),stars=simulateRating(l,s,spent,validation.invalid);
    const score=Math.round(s.conversion*7+(s.average===null?0:Math.min(170,l.threshold[2]/Math.max(1,s.average)*100))+(stars?Math.max(0,120-spent*6):0));
    setClock(0);setHold(false);setRun({id:'ux-'+uid(),result:s,stars,awards:uxAwards(stage,stars,s,l.threshold[2]),score});
    setFeedback(null);setOrigin('');lastDelivery.current=0;lastSoundAt.current=0;
    props.sound('train');
  };
  const submittedWin=result?.stars&&stage<UX_LEVELS.length-1;
  const hint = tool==='link'?(origin?'Выбери станцию назначения.':'Выбери станцию отправления.'):tool==='merge'?(origin?'Выбери следующую станцию на той же линии.':'Выбери первую станцию для объединения.'):'Выбери станцию или перетащи её к другой, чтобы проложить рельсы.';
  const playableRoleText=l.roles.map(r=>ROLE_LABEL[r]).join(', ');
  const metric=run?.result;
  const updateEdge=(edge:Track)=>modify({type:'unlink',edge});
  return <section className="eux" aria-label="UX Express" onKeyDown={event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&moves.length&&!running){event.preventDefault();undo();}
  }}>
    <Panel title={l.name} kicker={`СЕВЕРНЫЙ ВОКЗАЛ / ${String(stage+1).padStart(2,'0')} ИЗ 10`} className="eux-hero">
      <div className="eux-brief"><div><p>{l.brief}</p><p className="eux-small">Аудитории: {playableRoleText}. Выборка: {l.population} пассажиров, seed {l.seed}.</p></div><GameArt name="train" className="eux-hero-train" eager/></div>
      <nav className="eux-levels" aria-label="Уровни UX Express">
        {UX_LEVELS.map((row,i)=><GameButton key={row.name} disabled={i>highest||running} aria-current={i===stage?'step':undefined} aria-label={`Уровень ${i+1}: ${row.name}${i>highest?', закрыт':''}`} onClick={()=>go(i)}>
          <b>{i+1}</b><Stars count={(marks[i]??emptyMark).stars}/></GameButton>)}
      </nav>
      <div className="eux-metrics">
        <Meter label="Бюджет правок" value={left} max={l.budget} valueLabel={left+' / '+l.budget+' ходов'} tone={left<=2?'warn':'normal'}/>
        <div className="x-stat"><small>Целевая доставка</small><strong>{l.threshold[0]}% / {l.threshold[1]}%</strong></div>
        <div className="x-stat"><small>Три звезды</small><strong>≤ {l.threshold[2]} с · ≤ {l.threshold[3]} ходов</strong></div>
        <div className="x-stat"><small>{running?'Доставлено в ходе прогона':'Доставлено'}</small><strong>{run?(running?partial.delivered:metric!.delivered)+' / '+metric!.population:'—'}</strong></div>
      </div>
    </Panel>
    <div className="eux-grid">
      <Panel kicker="СЕТЬ СТАНЦИЙ" className="eux-field">
        <div className="x-actions eux-toolbar" aria-label="Инструменты железной дороги">
          <GameButton aria-pressed={tool==='select'} onClick={()=>choose('select')} disabled={running}>Осмотр</GameButton>
          <GameButton aria-pressed={tool==='link'} onClick={()=>choose('link')} disabled={running}>Соединить · 1</GameButton>
          <GameButton aria-pressed={tool==='merge'} onClick={()=>choose('merge')} disabled={running}>Объединить · 2</GameButton>
          <GameButton disabled={!moves.length||running} onClick={undo}>Отменить</GameButton>
          <GameButton disabled={!moves.length||running} onClick={reset}>Сбросить</GameButton>
        </div>
        <p className="eux-small eux-direction">{running?'Поезда двигаются по рассчитанным рейсам; счётчик станции — фактическая очередь.':hint}</p>
        <Railway graph={graph} run={metric} t={clock} selected={node.id} origin={origin} onStation={selectStation}
          editing={!running} motion={props.settings.motion&&!hold&&!props.paused} quality={props.settings.quality} buildPulse={buildPulse}
          onDropStation={(from,to)=>modify(tool==='merge'?{type:'merge',from,to}:{type:'link',edge:{from,to,role:role||undefined}})}/>
        {graph.nodes.length>6&&<p className="eux-mobile-pan eux-small">На узком экране проведи по карте влево, чтобы увидеть продолжение. Все станции есть и в списке.</p>}
        {l.roles.length>1&&<RailLegend roles={l.roles}/>}
        <div className="eux-run x-actions">
          <GameButton primary onClick={launch} disabled={running}>Запустить симуляцию</GameButton>
          {run&&<><GameButton onClick={()=>setHold(h=>!h)} disabled={!running}>{hold?'Продолжить поезд':'Пауза'}</GameButton>
            <label>Темп <select aria-label="Темп просмотра" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
              {[1,4,8,16].map(k=><option key={k} value={k}>{k}×</option>)}</select></label>
            <GameButton disabled={!running} onClick={()=>setClock(metric!.duration)}>К отчёту</GameButton></>}
        </div>
        {run&&<Meter label="Время воспроизведения" value={clock} max={metric!.duration||1} valueLabel={Math.floor(clock)+' с / '+Math.ceil(metric!.duration)+' с'}/>}
        {running&&<p className="eux-small">Прибыли: {partial.arrived} · доставили: {partial.delivered} · отказались: {partial.failed}.</p>}
        {validation.invalid.length>0&&<p className="x-feedback eux-notice" data-tone="error">Нет допустимого пути для: {validation.invalid.map(r=>ROLE_LABEL[r]).join(', ')}. Обязательные этапы должны быть пройдены в указанном порядке.</p>}
        {feedback&&<p className="x-feedback eux-notice" data-tone={feedback.tone} role="status">{feedback.text}</p>}
      </Panel>
      <Panel title="Пульт проводника" kicker="ДИСПЕТЧЕРСКАЯ" className="eux-inspector">
        <label>Станция <select aria-label="Выбрать станцию" value={node.id} onChange={e=>setSelected(e.target.value)}>
          {graph.nodes.map(s=><option key={s.id} value={s.id}>{labelStation(s)}</option>)}</select></label>
        <p className="eux-small"><b>{labelStation(node)}</b> · {node.kinds.map(k=>STATIONS[k].label).join(' → ')}</p>
        <p className="eux-small">{isAnchor(node)?'Неизменяемая граница':lockReasons(l,node).length?'Обязательно: '+lockReasons(l,node).map(r=>ROLE_LABEL[r]).join(', '):'Необязательная станция'}</p>
        <div className="eux-node-stats" aria-label="Базовые параметры станции"><span>{stats.capacity} окн.</span><span>{sec(stats.service)}</span><span>{pct(stats.risk*100)} риск</span></div>
        {running&&<p className="eux-small">{metric?.waits.filter(w=>w.node===node.id&&w.start<=clock&&clock<w.end).length??0} пассажиров ждут сейчас</p>}
        <details open><summary>Обязательные этапы</summary><ul className="eux-requirements">
          {l.roles.map(r=><li key={r}><b>{ROLE_LABEL[r]}</b><span>{l.needs[r]?.map(k=>STATIONS[k].short).join(' → ')}</span></li>)}
        </ul></details>
        {!running&&<div className="eux-editor">
          <div className="eux-pair">
            <label>Из <select aria-label="Станция отправления" value={node.id} onChange={e=>setSelected(e.target.value)}>{graph.nodes.map(s=><option key={s.id} value={s.id}>{labelStation(s)}</option>)}</select></label>
            <label>В <select aria-label="Станция назначения" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Выбери станцию</option>{graph.nodes.filter(s=>s.id!==node.id).map(s=><option key={s.id} value={s.id}>{labelStation(s)}</option>)}</select></label>
          </div>
          {l.roles.length>1&&<label>Ветка для <select aria-label="Аудитория ветки" value={role} onChange={e=>setRole(e.target.value as Role|'')}>
            <option value="">Всех</option>{l.roles.map(r=><option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>}
          <div className="x-actions">
            <GameButton disabled={!target||left<1} onClick={()=>target&&modify({type:'link',edge:{from:node.id,to:target,role:role||undefined}})}>Добавить путь · 1</GameButton>
            <GameButton disabled={!target||left<2} onClick={()=>target&&modify({type:'merge',from:node.id,to:target})}>Совместить · 2</GameButton>
            <GameButton disabled={isAnchor(node)||Boolean(lockReasons(l,node).length)||left<1} onClick={()=>modify({type:'remove',id:node.id})}>Убрать станцию · 1</GameButton>
          </div>
          {graph.edges.some(e=>e.from===node.id)&&<details><summary>Исходящие рельсы</summary><ul className="eux-edges">
            {graph.edges.filter(e=>e.from===node.id).map(edge=><li key={edge.to+'-'+edge.role}>
              <span>{labelStation(graph.nodes.find(s=>s.id===edge.to)!)} · {edge.role?ROLE_LABEL[edge.role]:'для всех'}</span>
              <GameButton disabled={left<1} onClick={()=>updateEdge(edge)} aria-label={'Убрать путь к '+labelStation(graph.nodes.find(s=>s.id===edge.to)!)+(edge.role?', '+ROLE_LABEL[edge.role]:'')}>Убрать · 1</GameButton>
            </li>)}
          </ul></details>}
          {!!l.patterns.length&&<details open><summary>Инструменты станции</summary><ul className="eux-edges">
            {l.patterns.map((pattern:Pattern)=><li key={pattern}><span><b>{PATTERNS[pattern].label}</b> {PATTERNS[pattern].description}</span>
            <GameButton disabled={isAnchor(node)||node.patterns.includes(pattern)||left<2} onClick={()=>modify({type:'pattern',id:node.id,pattern})}>{node.patterns.includes(pattern)?'Установлено':'Добавить · 2'}</GameButton></li>)}
          </ul></details>}
        </div>}
      </Panel>
    </div>
    {result&&<ResultPanel title={result.stars?'Подарки доставлены':'Маршрут требует правок'} stars={result.stars} retry={()=>{setRun(undefined);setClock(0);choose('select');}}
      next={submittedWin?()=>go(stage+1):undefined}>
      <div className="eux-summary">
        <div><b>Доставка</b><span>{pct(baseline.conversion)} → {pct(result.result.conversion)}</span></div>
        <div><b>Среднее время</b><span>{sec(baseline.average)} → {sec(result.result.average)}</span></div>
        <div><b>Ожидание на станции</b><span>{sec(baseline.averageWait)} → {sec(result.result.averageWait)}</span></div>
        <div><b>Успехов / отказов</b><span>{result.result.delivered} / {result.result.population-result.result.delivered}</span></div>
      </div>
      <p className="eux-small">
        {result.result.reasons.queue>0?(''+result.result.reasons.queue+' пассажиров ушли из очереди: им уже пора зажигать ёлку. ')
        :result.result.delivered===result.result.population?'Все подарки на месте. Никто не поехал домой с одним только номером заявки. ':'Очереди не остановили поезд. '}
        {Object.entries(result.result.reasons).filter(([,n])=>n>0).map(([k,n])=>n+' '+FAILURE_LABEL[k as keyof typeof FAILURE_LABEL]).join('; ')}
      </p>
      <ul className="eux-requirements eux-roster">{result.result.roles.map(r=><li key={r.role}><b>{ROLE_LABEL[r.role]}</b><span>{r.delivered} / {r.total}</span></li>)}</ul>
      {result.result.bottlenecks.some(b=>b.max>0||b.errors>0)&&<details open><summary>Узкие места</summary><ul className="eux-requirements">
        {result.result.bottlenecks.filter(b=>b.max||b.errors).slice(0,4).map(b=><li key={b.id}><b>{labelStation(graph.nodes.find(n=>n.id===b.id)!)}</b><span>Макс. очередь: {b.max}; ожидание: {sec(b.wait)}; ошибок: {b.errors}; ушли: {b.abandoned}</span></li>)}
      </ul></details>}
    </ResultPanel>}
    <details className="eux-guide">
      <summary>Пассажиры и правила расчёта</summary>
      <ul>{Object.values(PERSONAS).map(p=><li key={p.label}><b>{p.label}</b> · терпение около {p.patience} с ожидания.</li>)}</ul>
      <p>Пассажир выбирает доступный путь, ждёт окно, повторяет действие при ошибке либо покидает маршрут. Новый покупатель и олень чаще ошибаются без подсказки; снеговик может начать заново без сохранения; постоянный покупатель быстрее с автозаполнением. Темп просмотра меняет только воспроизведение.</p>
    </details>
  </section>;
}
