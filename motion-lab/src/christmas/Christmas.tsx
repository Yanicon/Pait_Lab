import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useAuth } from '../auth/AuthContext';
import { COURSE_URL, GAMES_URL, gameURL, type GamesRoute } from '../games/winterRoutes';
import { LOCATIONS } from './locations';
import { ACHIEVEMENTS, buyUpgrade, commitGame, loadProgress, localLeaderboard, registerPlayer, storeDraft, storeSettings, summarize } from './progress';
import { christmasArt, GameArt, GameButton, GameDialog, Meter, Panel } from './kit';
import { World } from './World';
import { createChristmasAudio } from './audio';
import type { ChristmasGameProps, ChristmasProgress, GameCommit, GameId, Settings, SoundCue } from './contract';
import './kit.css';
import './world.css';

const modules = import.meta.glob<{ default:ComponentType<ChristmasGameProps> }>('./*/index.tsx');
const loadGame = (id:GameId) => {
  const loader = modules['./'+id+'/index.tsx'];
  if (!loader) return Promise.reject(new Error('Game module missing: '+id));
  return loader();
};
const gameViews = {
  santa:lazy(()=>loadGame('santa')),ux:lazy(()=>loadGame('ux')),
  factory:lazy(()=>loadGame('factory')),airlines:lazy(()=>loadGame('airlines')),
};
const russianNumber = new Intl.NumberFormat('ru');
const dateFmt = new Intl.DateTimeFormat('ru',{dateStyle:'medium'});

class GameError extends Component<{ children: ReactNode },{ failed:boolean }> {
  state={failed:false};
  static getDerivedStateFromError(){ return {failed:true}; }
  render(){return this.state.failed ? <Panel title="Не удалось загрузить игру"><p role="alert">Прогресс сохранён. Обнови страницу или вернись на карту.</p><div className="x-actions"><GameButton primary onClick={()=>window.location.reload()}>Повторить загрузку</GameButton><a className="x-button" href={GAMES_URL}>На карту</a></div></Panel> : this.props.children;}
}
function SettingsPanel({settings,change,reduced}:{settings:Settings;change:(patch:Partial<Settings>)=>void;reduced:boolean}) {
  return <div className="x-settings">
    <label>Игровые звуки<input type="checkbox" checked={settings.sound} onChange={e=>change({sound:e.target.checked})}/></label>
    <label>Зимняя музыка<input type="checkbox" checked={settings.music} onChange={e=>change({music:e.target.checked})}/></label>
    <label>Декоративное движение<input type="checkbox" checked={settings.motion} onChange={e=>change({motion:e.target.checked})}/></label>
    <label>Качество декора<select value={settings.quality} onChange={e=>change({quality:e.target.value as Settings['quality']})}>
      <option value="auto">Авто</option><option value="low">Пониженное</option><option value="high">Полное</option>
    </select></label>
    <p className="x-small">Движение, необходимое для игры, сохраняется. {reduced?'Системное ограничение движения включено. ':''}Звук запускается после взаимодействия.</p>
  </div>;
}
function Ratings({profile}:{profile:string}) {
  const [tab,setTab]=useState<GameId|'all'>('all');
  const list=localLeaderboard(tab);
  return <><p className="x-small">Результаты профилей в этом браузере. Серверного рейтинга нет.</p>
    <div className="x-ranking-tabs" role="group" aria-label="Категории рейтинга">
      <GameButton aria-pressed={tab==='all'} onClick={()=>setTab('all')}>Общий</GameButton>
      {LOCATIONS.map(x=><GameButton key={x.id} aria-pressed={tab===x.id} onClick={()=>setTab(x.id)}>{x.id==='airlines'?'Figma Airlines':x.title}</GameButton>)}
    </div>
    {!list.length?<p>Пока нет завершённых попыток.</p>:<ol className="x-ranking">{list.map(row=><li value={row.rank} key={row.profileId}>
      <b>{row.name}</b>{row.profileId===profile?' (ты)':''} · {tab==='all'?row.stars+' звёзд · '+row.xp+' XP':russianNumber.format(row.score)}
      {row.mode?(row.mode==='endless'?' м · бесконечный режим':' м · кампания'):' '}
    </li>)}</ol>}
  </>;
}
function Awards({progress}:{progress:ChristmasProgress}) {
  return <><p>{Object.keys(progress.achievements).length} / {ACHIEVEMENTS.length} · 50 XP за каждое</p>
  <div className="x-awards">{ACHIEVEMENTS.map((item,i)=>{
    const date=progress.achievements[item.id], hidden=item.hidden&&!date;
    return <article key={item.id} data-earned={Boolean(date)}><img className="x-award-icon" src={christmasArt('badge-'+i)} alt="" loading="lazy"
        onError={e=>{e.currentTarget.hidden=true;}}/><b>{hidden?'Секретное достижение':item.name}</b>
      <p>{hidden?'Условие откроется после получения.':item.condition}</p>
      {date?<time dateTime={date}>{dateFmt.format(new Date(date))}</time>:<p>Не получено</p>}
    </article>;
  })}</div></>;
}
const escape = (x:string)=>x.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
function diploma(name:string) {
  const d='<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="660" viewBox="0 0 1000 660"><rect width="1000" height="660" fill="#F5F1E8"/><rect x="30" y="30" width="940" height="600" fill="none" stroke="#0a0a0a" stroke-width="2"/><rect x="49" y="49" width="902" height="562" fill="none" stroke="#D5B46C" stroke-width="4"/><g text-anchor="middle" fill="#0a0a0a" font-family="system-ui"><text x="500" y="120" font-family="monospace" font-size="24">PAIT LAB / CHRISTMAS RELEASE</text><path fill="#D5B46C" stroke="#0a0a0a" stroke-width="2" d="M500 180l26 55 60 8-44 42 11 60-53-30-53 30 11-60-44-42 60-8z"/><text x="500" y="395" font-size="40" font-weight="700">Золотой диплом</text><text x="500" y="461" font-size="38">'+escape(name)+'</text><text x="500" y="530" font-family="monospace" font-size="22">40 заданий • 120 из 120 звёзд</text></g></svg>';
  const url=URL.createObjectURL(new Blob([d],{type:'image/svg+xml'})); const a=document.createElement('a');a.href=url;a.download='PAIT-Lab-Christmas-Release.svg';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function Finale({summary,name}:{summary:ReturnType<typeof summarize>;name:string}) {
  return <section className="x-finale"><div className="x-finale-art"><GameArt name="production" className="x-finale-office" eager/>
      <GameArt name={'tree-'+(summary.perfect?4:summary.stage)} className="x-finale-tree" eager/>
      <GameArt name="plane" className="x-finale-plane" eager/><GameArt name="elf" className="x-finale-elf" eager/>
      {summary.perfect && Array.from({length:18},(_,i)=><i key={i} style={{'--x':(i*47)%100+'%','--y':(i*39)%54+'%','--v':2+i%4+'s'} as React.CSSProperties}/>)}</div>
    <p><b>{name}, новогоднее обновление в Production!</b></p><p>Письма дошли, подарки готовы, макет прилетел. Эльф нажал Deploy и выключил рабочие уведомления.</p>
    <p>{summary.perfect?'Город украшен полностью. Все 120 звёзд твои!':'Из разработки передали: «Тут после релиза одна небольшая правочка». Но это уже в январе.'}</p>
    {summary.perfect&&<GameButton primary onClick={()=>diploma(name)}>Скачать золотой диплом</GameButton>}
  </section>;
}
type Overlay='settings'|'ratings'|'awards'|'help'|'final'|'progress'|null;
function ChristmasRoute({profile,name,route}:{profile:string;name:string;route:GamesRoute}) {
  const [progress,setProgress]=useState(()=>loadProgress(profile));
  const [, touchDraft]=useState(0);
  const [selected,setSelected]=useState<GameId|null>(route.screen==='game'?route.game:null);
  const [overlay,setOverlay]=useState<Overlay>(null);
  const [toast,setToast]=useState('');
  const [hidden,setHidden]=useState(()=>document.hidden);
  const reduced=Boolean(useReducedMotion());
  const current=useRef(progress), toastTimer=useRef<ReturnType<typeof setTimeout>>();
  const audio=useRef<ReturnType<typeof createChristmasAudio>>();
  if (!audio.current) audio.current=createChristmasAudio();
  const scene=route.screen==='game'?LOCATIONS.find(loc=>loc.id===route.game):undefined;
  const game=scene?.id;
  const title=useRef<HTMLHeadingElement>(null);
  const summary=summarize(progress);
  const motion=progress.settings.motion&&!reduced;
  const low=progress.settings.quality==='low'||(progress.settings.quality==='auto'&&((navigator.hardwareConcurrency||4)<4||(screen.width<=550)));
  const paused=hidden||overlay!==null;
  useEffect(()=>{
    registerPlayer(profile,name);
    const observe=()=>setHidden(document.hidden);
    document.addEventListener('visibilitychange',observe);
    return ()=>{document.removeEventListener('visibilitychange',observe); clearTimeout(toastTimer.current);};
  },[profile,name]);
  useEffect(()=>()=>audio.current?.close(),[]);
  useEffect(()=>{audio.current?.settings(progress.settings.sound,progress.settings.music,hidden||(overlay!==null&&overlay!=='settings'));},[progress.settings.sound,progress.settings.music,hidden,overlay]);
  useLayoutEffect(()=>{
    title.current?.focus({preventScroll:true}); window.scrollTo({top:0,behavior:'instant'});
    if (game){setSelected(game); if(window.location.hash==='#/games/release-rush') history.replaceState(null,'',gameURL(game));}
  },[game]);
  const sound=useCallback((cue:SoundCue)=>audio.current?.play(cue),[]);
  const sync=useCallback((next:ChristmasProgress)=>{
    const newAwards=ACHIEVEMENTS.filter(r=>next.achievements[r.id]&&!current.current.achievements[r.id]);
    current.current=next; setProgress(next);
    if(newAwards.length){
      clearTimeout(toastTimer.current);setToast(newAwards[0].name+(newAwards.length>1?' + '+(newAwards.length-1):''));
      sound('reward'); toastTimer.current=setTimeout(()=>setToast(''),3600);
    }
  },[sound]);
  const commit=useCallback((result:GameCommit)=>{if(game)sync(commitGame(profile,game,result));},[game,profile,sync]);
  const saveDraft=useCallback((value:unknown)=>{if(game){current.current=storeDraft(profile,game,value);touchDraft(v=>v+1);}},[game,profile]);
  const buy=useCallback((id:string)=>{
    if(game!=='factory'&&game!=='airlines')return false;
    const {progress:next,bought}=buyUpgrade(profile,game,id,current.current.upgrades[game][id]);
    sync(next);sound(bought?'purchase':'error');return bought;
  },[game,profile,sync,sound]);
  const change=(patch:Partial<Settings>)=>sync(storeSettings(profile,patch));
  const preload=(id:GameId)=>{void loadGame(id).catch(()=>undefined);};
  const titles={settings:'Настройки',ratings:'Рейтинг',awards:'Достижения',help:'Как играть',final:'Рождественский финал',progress:'Мой прогресс'};
  const Game=game?gameViews[game]:null;
  return <section className="x-christmas" data-game={game} data-motion={motion?'full':'low'} data-quality={low?'low':'high'} data-inactive={paused}
      onPointerDownCapture={()=>audio.current?.gesture()} onKeyDownCapture={()=>audio.current?.gesture()} aria-labelledby="x-page-title">
    <nav className="x-world-tools" aria-label="Навигация Christmas Release">
      <a className="x-button" href={game?GAMES_URL:COURSE_URL}>{game?'← К карте':'← PAIT Lab'}</a>
      <GameButton onClick={()=>setOverlay('settings')}>Настройки</GameButton>
      <GameButton onClick={()=>setOverlay('ratings')}>Рейтинг</GameButton>
    </nav>
    <header className="x-world-top" data-game={Boolean(game)}><div>
      <p className="x-kicker">{scene?scene.site:'PAIT LAB / CHRISTMAS RELEASE'}</p>
      <h1 id="x-page-title" tabIndex={-1} ref={title}>{scene?scene.title:'Christmas Release'}</h1>
      <p>{scene?scene.copy:'Четыре игры, от первой гипотезы до новогоднего релиза.'}</p>
    </div></header>
    <div className="x-world-profile" aria-label="Общий игровой прогресс">
      <div className="x-stat"><small>Профиль</small><strong>{name}</strong></div>
      <div className="x-stat"><small>Уровень {summary.level}</small><strong>{summary.title}</strong></div>
      <div className="x-stat"><small>Опыт</small><strong>{summary.xp} XP</strong></div>
      <div className="x-stat"><small>Звёзды мира</small><strong>{summary.stars} / 120</strong></div>
    </div>
    {Game&&game?<div className="x-game-wrap" key={game}><GameError><Suspense fallback={<p role="status" className="x-game-load">Готовим игровую площадку…</p>}>
      <Game profileId={profile} progress={progress} settings={{...progress.settings,motion,quality:low?'low':progress.settings.quality}}
        draft={current.current.drafts[game]} saveDraft={saveDraft} commit={commit} buy={buy} sound={sound} paused={paused}/>
    </Suspense></GameError></div>:<World progress={current.current} stage={summary.stage} stars={summary.stars} selected={selected}
      setSelected={setSelected} preload={preload} sound={sound} canFinish={summary.finale} openFinal={()=>{sound('final');setOverlay('final');}}/>}
    <nav className="x-world-bottom" aria-label="Прогресс и помощь">
      <GameButton onClick={()=>setOverlay('progress')}>Мой прогресс</GameButton>
      <GameButton onClick={()=>setOverlay('awards')}>Достижения · {Object.keys(progress.achievements).length}/24</GameButton>
      <GameButton onClick={()=>setOverlay('help')}>Помощь</GameButton>
    </nav>
    <p className="x-world-message">Прогресс сохраняется для профиля в этом браузере.</p>
    {toast&&<div className="x-award-toast" role="status"><span className="x-kicker">ДОСТИЖЕНИЕ</span><br/><b>{toast}</b></div>}
    {overlay&&<GameDialog title={titles[overlay]} onClose={()=>setOverlay(null)}>
      {overlay==='settings'&&<SettingsPanel settings={progress.settings} reduced={reduced} change={change}/>}
      {overlay==='ratings'&&<Ratings profile={profile}/>}
      {overlay==='awards'&&<Awards progress={progress}/>}
      {overlay==='final'&&summary.finale&&<Finale summary={summary} name={name}/>}
      {overlay==='progress'&&<div className="x-settings">
        <Meter label="Звёзды мира" value={summary.stars} max={120}/>
        {LOCATIONS.map(loc=><Meter key={loc.id} label={loc.title} value={progress.marks[loc.id].reduce((n,m)=>n+m.stars,0)} max={30}/>)}
        <p>Пройдено этапов: {summary.completed} / 40{summary.nextXP?' · следующий уровень с '+summary.nextXP+' XP':''}.</p>
        <p>Figma Airlines: {progress.coins} мон. · Design Factory: {progress.gears} гаек.</p>
        {progress.legacy&&<p className="x-small">Предыдущая версия: {progress.legacy.awardedStages} этапов и {progress.legacy.nominalCoins} монет сохранены в архиве. Валюты и оценки разных версий не смешиваются.</p>}
      </div>}
      {overlay==='help'&&<><p>Выбери станцию на карте или кнопкой под ней. У каждой игры свой цикл, а этапы открываются последовательно.</p><p>Каждая новая звезда приносит 20 XP, достижение — 50 XP. Повтор улучшает результат, но не отнимает звёзды. Монеты тратятся только в Figma Airlines, гайки — только на фабрике.</p><p>Браузерный «Назад» возвращает на карту. При выключенных эффектах управление и ход игры сохраняются.</p></>}
    </GameDialog>}
  </section>;
}
export function Christmas({route}:{route:GamesRoute}){
  const {user}=useAuth();
  return <ChristmasRoute key={user?.id??'guest'} profile={user?.id??'guest'} name={user?.name??'Гость'} route={route}/>;
}
