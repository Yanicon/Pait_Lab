import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GameButton, Stars } from '../kit';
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
const PAGES=['Пульт','Задача','Этапы','Отчёт'] as const;
function Pages({items,label}:{items:ReactNode[];label:string}){
 const [page,setPage]=useState(0),i=Math.min(page,items.length-1);
 if(!items.length)return null;
 return <div className="eux-pages" aria-label={label}>{items[i]}{items.length>1&&<div className="eux-pager"><GameButton aria-label={label+': назад'} disabled={!i} onClick={()=>setPage(i-1)}>←</GameButton><span aria-live="polite">{i+1} / {items.length}</span><GameButton aria-label={label+': дальше'} disabled={i+1===items.length} onClick={()=>setPage(i+1)}>→</GameButton></div>}</div>;
}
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
  const [dock,setDock]=useState(0),[editor,setEditor]=useState('line');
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
    props.sound(result.stars?'reward':'error');setDock(3);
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
    const value={stage:index,moves:[]};setState(value);props.saveDraft(value);setRun(undefined);setFeedback(null);setSelected('start');setRole('');setDock(0);setEditor('line');choose('select');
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
    setDock(3);props.sound('train');
  };
  const submittedWin=result?.stars&&stage<UX_LEVELS.length-1;
  const hint = tool==='link'?(origin?'Выбери станцию назначения.':'Выбери станцию отправления.'):tool==='merge'?(origin?'Выбери следующую станцию на той же линии.':'Выбери первую станцию для объединения.'):'Выбери станцию или перетащи её к другой, чтобы проложить рельсы.';
  const playableRoleText=l.roles.map(r=>ROLE_LABEL[r]).join(', ');
  const metric=run?.result;
  const updateEdge=(edge:Track)=>modify({type:'unlink',edge});
  const cancelReport=()=>{setRun(undefined);setClock(0);choose('select');setDock(0);};
  const nodeOptions=graph.nodes.map(s=><option key={s.id} value={s.id}>{labelStation(s)}</option>);
  const targets=graph.nodes.filter(s=>s.id!==node.id).map(s=><option key={s.id} value={s.id}>{labelStation(s)}</option>);
  const outbound=graph.edges.filter(e=>e.from===node.id);
  const dockTitle='eux-panel';
  return <section className="eux" aria-label="UX Express" onKeyDown={event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&moves.length&&!running){event.preventDefault();undo();}
  }}>
    <div className="eux-yard">
      <Railway key={stage} graph={graph} run={metric} t={clock} selected={node.id} origin={origin} onStation={selectStation}
        editing={!running} motion={props.settings.motion&&!hold&&!props.paused} quality={props.settings.quality} buildPulse={buildPulse}
        onDropStation={(from,to)=>modify(tool==='merge'?{type:'merge',from,to}:{type:'link',edge:{from,to,role:role||undefined}})}/>
      <div className="eux-plate"><span>02 / СЕВЕРНАЯ ЛИНИЯ</span><strong>{l.name}</strong><small>{stage+1} / 10 · {l.population} пассажиров</small></div>
      {feedback&&<p className="eux-note eux-status" data-tone={feedback.tone} role="status">{feedback.text}</p>}
      {!feedback&&dock===0&&editor==='line'&&!running&&<p className="eux-note eux-status eux-tool-hint">{hint}</p>}
    </div>
    <aside className="eux-dock" aria-label="Диспетчерский пульт">
      <nav className="eux-tabs" aria-label="Диспетчерский пульт">
        {PAGES.map((name,i)=><GameButton key={name} aria-current={dock===i?'true':undefined} aria-controls={dockTitle} onClick={()=>setDock(i)}>{name}</GameButton>)}
      </nav>
      <div className="eux-dock-content" id={dockTitle} aria-label={PAGES[dock]}>
      {dock===0&&<>
        <div className="eux-controls">
          <label><span>Инструмент</span><select aria-label="Инструмент" disabled={running} value={tool} onChange={e=>choose(e.target.value as Tool)}><option value="select">Осмотр</option><option value="link">Соединить · 1</option><option value="merge">Объединить · 2</option></select></label>
          <label><span>Раздел</span><select aria-label="Раздел пульта" value={editor} onChange={e=>setEditor(e.target.value)}><option value="line">Пути</option><option value="station">Станция</option><option value="patterns">Улучшения</option><option value="rails">Рельсы</option></select></label>
        </div>
        {editor==='line'&&<>
          <div className="eux-controls">
            <label><span>Из</span><select aria-label="Станция отправления" value={node.id} onChange={e=>setSelected(e.target.value)}>{nodeOptions}</select></label>
            <label><span>В</span><select aria-label="Станция назначения" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Выбери станцию</option>{targets}</select></label>
          </div>
          <div className="eux-controls">
            <GameButton disabled={running||!target||left<1} onClick={()=>target&&modify({type:'link',edge:{from:node.id,to:target,role:role||undefined}})}>Добавить путь · 1</GameButton>
            <GameButton disabled={running||!target||left<2} onClick={()=>target&&modify({type:'merge',from:node.id,to:target})}>Совместить · 2</GameButton>
          </div>
          {l.roles.length>1&&<label className="eux-inline"><span>Ветка для</span><select aria-label="Аудитория ветки" value={role} onChange={e=>setRole(e.target.value as Role|'')}><option value="">Всех</option>{l.roles.map(r=><option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></label>}
        </>}
        {editor==='station'&&<>
          <label className="eux-inline"><span>Станция</span><select aria-label="Выбрать станцию" value={node.id} onChange={e=>setSelected(e.target.value)}>{nodeOptions}</select></label>
          <p className="eux-note"><b>{labelStation(node)}</b> · {isAnchor(node)?'граница маршрута':lockReasons(l,node).length?'обязательная станция':'необязательная станция'}</p>
          <div className="eux-node-stats" aria-label="Базовые параметры станции"><span>{stats.capacity} окн.</span><span>{sec(stats.service)}</span><span>{pct(stats.risk*100)} риск</span></div>
          {running?<p className="eux-note">Ждут сейчас: {metric?.waits.filter(w=>w.node===node.id&&w.start<=clock&&clock<w.end).length??0}</p>:
            <GameButton disabled={isAnchor(node)||Boolean(lockReasons(l,node).length)||left<1} onClick={()=>modify({type:'remove',id:node.id})}>Убрать станцию · 1</GameButton>}
        </>}
        {editor==='patterns'&&<>
          <label className="eux-inline"><span>Станция</span><select aria-label="Выбрать станцию" value={node.id} onChange={e=>setSelected(e.target.value)}>{nodeOptions}</select></label>
          {l.patterns.length?<Pages key={stage+'-'+node.id} label="Улучшения" items={l.patterns.map((pattern:Pattern)=><div key={pattern} className="eux-entry">
            <p className="eux-note"><b>{PATTERNS[pattern].label}</b> {PATTERNS[pattern].description}</p>
            <GameButton disabled={running||isAnchor(node)||node.patterns.includes(pattern)||left<2} onClick={()=>modify({type:'pattern',id:node.id,pattern})}>{node.patterns.includes(pattern)?'Установлено':'Добавить · 2'}</GameButton>
          </div>)}/>:<p className="eux-note">Улучшения появятся на следующих этапах.</p>}
        </>}
        {editor==='rails'&&<>
          <label className="eux-inline"><span>Станция</span><select aria-label="Выбрать станцию" value={node.id} onChange={e=>setSelected(e.target.value)}>{nodeOptions}</select></label>
          {outbound.length?<Pages key={node.id} label="Исходящие рельсы" items={outbound.map(edge=><div className="eux-entry" key={edge.to+'-'+edge.role}>
            <p className="eux-note">→ {labelStation(graph.nodes.find(s=>s.id===edge.to)!)} · {edge.role?ROLE_LABEL[edge.role]:'для всех'}</p>
            <GameButton disabled={running||left<1} onClick={()=>updateEdge(edge)} aria-label={'Убрать путь к '+labelStation(graph.nodes.find(s=>s.id===edge.to)!)+(edge.role?', '+ROLE_LABEL[edge.role]:'')}>Убрать · 1</GameButton>
          </div>)}/>:<p className="eux-note">Отсюда нет рельсов.</p>}
        </>}
        
      </>}
      {dock===1&&<Pages key={stage} label="Карточка задания" items={[
        <div className="eux-entry" key="brief"><b>{l.name}</b><p className="eux-note">{l.brief}</p><p className="eux-note">{l.population} пассажиров · {playableRoleText}</p></div>,
        <div className="eux-entry" key="threshold"><b>Цели и бюджет</b><p className="eux-note">1 звезда: ≥ {l.threshold[0]}% доставок. 2 звезды: ≥ {l.threshold[1]}%. 3 звезды: также ≤ {l.threshold[2]} с и ≤ {l.threshold[3]} ходов.</p><p className="eux-note">Осталось {left} из {l.budget} ходов.</p></div>,
        ...l.roles.map(r=><div className="eux-entry" key={r}><b>{ROLE_LABEL[r]}</b><p className="eux-note">Обязательные этапы: {l.needs[r]?.map(k=>STATIONS[k].short).join(' → ')}</p>{validation.invalid.includes(r)&&<p className="eux-note eux-status" data-tone="error">Нет допустимого пути. Проверь порядок станций.</p>}</div>),
        <div className="eux-entry" key="legend"><RailLegend roles={l.roles}/></div>,
        ...Object.values(PERSONAS).map(p=><div className="eux-entry" key={p.label}><b>{p.label}</b><p className="eux-note">Покидает станцию примерно через {p.patience} с ожидания. Пассажиры выбирают маршрут, ждут окно и повторяют действие после ошибки.</p></div>)
      ]}/>}
      {dock===2&&<><b>Маршрут {stage+1} из 10</b><nav className="eux-levels" aria-label="Уровни UX Express">
        {UX_LEVELS.map((row,i)=><GameButton key={row.name} disabled={i>highest||running} aria-current={i===stage?'step':undefined} aria-label={'Уровень '+(i+1)+': '+row.name+(i>highest?', закрыт':'')} onClick={()=>go(i)}>
          <b>{i+1}</b><Stars count={marks[i]?.stars??0}/></GameButton>)}
      </nav><p className="eux-note">Новый этап открывается после первой звезды.</p></>}
      {dock===3&&!run&&<p className="eux-note">Запусти рейс, чтобы увидеть движение поездов, очереди и доставку.</p>}
      {dock===3&&running&&<div className="eux-entry">
        <b>{hold?'Рейс на паузе':'Рейс в пути'}</b>
        <progress aria-label="Время воспроизведения" value={clock} max={metric!.duration||1}/>
        <p className="eux-note">{Math.floor(clock)} / {Math.ceil(metric!.duration)} с · прибыли {partial.arrived} · доставили {partial.delivered} · отказались {partial.failed}.</p>
        <label className="eux-inline"><span>Темп просмотра</span><select aria-label="Темп просмотра" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,4,8,16].map(k=><option key={k} value={k}>{k}×</option>)}</select></label>
      </div>}
      {dock===3&&result&&<>
        <div className="eux-results-title"><b>{result.stars?'Подарки доставлены':'Маршрут требует правок'}</b><Stars count={result.stars}/></div>
        <Pages key={result.id} label="Страница отчёта" items={[
          <div className="eux-summary" key="outcomes"><span>Доставка <b>{pct(baseline.conversion)} → {pct(result.result.conversion)}</b></span><span>Среднее время <b>{sec(baseline.average)} → {sec(result.result.average)}</b></span><span>Очередь <b>{sec(baseline.averageWait)} → {sec(result.result.averageWait)}</b></span><span>Успех / отказ <b>{result.result.delivered} / {result.result.population-result.result.delivered}</b></span></div>,
          <div className="eux-entry" key="failure"><b>Почему отказались</b><p className="eux-note">{Object.entries(result.result.reasons).filter(([,n])=>n>0).map(([k,n])=>n+' '+FAILURE_LABEL[k as keyof typeof FAILURE_LABEL]).join('; ')||'Все подарки на месте.'}</p></div>,
          ...result.result.roles.map(r=><div className="eux-entry" key={r.role}><b>{ROLE_LABEL[r.role]}</b><p className="eux-note">Доставили подарки: {r.delivered} / {r.total}</p></div>),
          ...result.result.bottlenecks.filter(b=>b.max||b.errors).map(b=><div className="eux-entry" key={b.id}><b>{labelStation(graph.nodes.find(n=>n.id===b.id)!)}</b><p className="eux-note">Макс. очередь: {b.max}; ожидание: {sec(b.wait)}; ошибок: {b.errors}; ушли: {b.abandoned}.</p></div>)
        ]}/>
      </>}
      </div>
      <div className="eux-dispatch">
        {running?<><GameButton onClick={()=>setHold(h=>!h)}>{hold?'Продолжить поезд':'Пауза'}</GameButton><GameButton primary onClick={()=>setClock(metric!.duration)}>К отчёту</GameButton></>:
          result&&dock===3?<>{submittedWin&&<GameButton primary onClick={()=>go(stage+1)}>Следующий этап</GameButton>}<GameButton primary={!submittedWin} onClick={cancelReport}>{submittedWin?'Повторить':'Попробовать ещё раз'}</GameButton></>:
          <><span className="eux-budget"><b>{left}/{l.budget}</b><small>правок</small></span>{dock===0&&<><GameButton className="eux-rewind" aria-label="Отменить" title="Отменить" disabled={!moves.length} onClick={undo}>↶</GameButton><GameButton className="eux-rewind" aria-label="Сбросить" title="Сбросить" disabled={!moves.length} onClick={reset}>↺</GameButton></>}<GameButton primary onClick={launch}>Запустить симуляцию</GameButton></>}
      </div>
    </aside>
  </section>;
}
