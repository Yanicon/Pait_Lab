import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { usePrefersReducedMotion } from '../demos/useClock';
import { useAuth } from '../auth/AuthContext';
import { loadingScene, PageLoading } from '../components/ui/PageLoading';
import { COURSE_URL, GAMES_URL, TOWN_LOCATIONS, gameURL, type GamesRoute, type TownDestination } from '../games/winterRoutes';
import { ACHIEVEMENTS, buyUpgrade, commitGame, loadProgress, registerPlayer, storeDraft, storeSettings } from './progress';
import { GESSR_TARGET, SENSE_TARGET, TOWN_MAX, loadTown, storeGessr, storeSense, townLeaderboard, townSummary, type GessrResult, type SenseResult, type TownBook, type TownRanking } from './townProgress';
import { GameButton, GameDialog, Panel } from './kit';
import { createChristmasAudio } from './audio';
import { cancelMapSoundtrack, mapSoundtrack, startMapSoundtrack } from './mapMusic';
import { isMapEntryClick, stopMapMusicIntro } from './mapMusicIntro';
import { armSantaRoomAudio, quietSantaRoomAudio } from './santa/roomAudio';
import { MapMusicCredits } from './MapMusicCredits';
import { restoredParts } from '../snowquest/progress';
import type { ChristmasProgress, GameCommit, Settings, SoundCue } from './contract';
import './kit.css';
import './immersive.css';
import './music.css';

const SantaHouse = lazy(() => import('./santa/SantaHouse'));
const TownMap = lazy(() => import('./city/TownMap'));
const ColorSense = lazy(() => import('./colorSense/ColorSense'));
const ColorGessr = lazy(() => import('./colorGessr/ColorGessr'));
const Airlines = lazy(() => import('./airlines'));
const SnowQuest = lazy(() => import('../snowquest/SnowQuest'));
const format = new Intl.NumberFormat('ru');
const plurals = new Intl.PluralRules('ru');
function quantity(n:number, forms:[string,string,string]) {
  const form=plurals.select(n);
  return format.format(n)+'\u00a0'+forms[form==='one'?0:form==='few'?1:2];
}
const answers = (n:number) => quantity(n,['ответ','ответа','ответов']);
const points = (n:number) => quantity(n,['очко','очка','очков']);
function Arrow({back=false}:{back?:boolean}) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
    <path d={back?'M20 12H4M11 5l-7 7 7 7':'m9 6 6 6-6 6'}/>
  </svg>;
}
function Check() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>;
}

const AIR_AWARDS=ACHIEVEMENTS.filter(r=>r.game==='airlines');
type Overlay = 'menu'|'settings'|'progress'|'ratings'|'awards'|'help'|null;

class GameError extends Component<{ children: ReactNode; onSettled:()=>void },{ failed:boolean }> {
  state={failed:false};
  static getDerivedStateFromError(){ return {failed:true}; }
  componentDidCatch(){this.props.onSettled();}
  render(){return this.state.failed ? <Panel title="Не удалось загрузить сцену"><p role="alert">Сохранённые результаты не потеряны.</p><div className="x-actions"><GameButton primary onClick={()=>window.location.reload()}>Повторить загрузку</GameButton><a className="x-button" href={GAMES_URL}>На карту</a></div></Panel> : this.props.children;}
}
function SceneMounted({onReady}:{onReady:()=>void}) {
  useLayoutEffect(onReady,[onReady]);
  return null;
}
function SettingsPanel({settings,change,reduced}:{settings:Settings;change:(patch:Partial<Settings>)=>void;reduced:boolean}) {
  return <div className="x-settings">
    <fieldset className="x-settings-group">
      <legend>Звук</legend>
      <CheckboxInput label="Игровые звуки" value={settings.sound} onChange={sound=>change({sound})}/>
      <CheckboxInput label="Музыка на карте" value={settings.music} onChange={music=>change({music})}/>
      <p className="x-small">Музыка звучит в городе. Если браузер не запустил её сам, нажмите на карту. В играх и на скрытой вкладке музыка на паузе.</p>
      <MapMusicCredits/>
    </fieldset>
    <fieldset className="x-settings-group">
      <legend>Графика и движение</legend>
      <CheckboxInput label="Декоративное движение" value={settings.motion} onChange={motion=>change({motion})}/>
      <label className="x-settings-quality">Качество декора
        <select value={settings.quality} onChange={e=>change({quality:e.target.value as Settings['quality']})}>
          <option value="auto">Авто</option><option value="low">Пониженное</option><option value="high">Полное</option>
        </select>
      </label>
      {reduced&&<p className="x-small">Системное ограничение движения включено.</p>}
    </fieldset>
  </div>;
}
function Pager({page,count,onPage}:{page:number;count:number;onPage:(next:number)=>void}) {
  if(count<=1)return null;
  return <div className="x-imm-pages"><GameButton aria-label="Предыдущая страница" disabled={page===0} onClick={()=>onPage(page-1)}>←</GameButton>
  <output aria-live="polite">{page+1} / {count}</output><GameButton aria-label="Следующая страница" disabled={page>=count-1} onClick={()=>onPage(page+1)}>→</GameButton></div>;
}
const RANKS = {all:'Город',sense:'Color Sense',gessr:'Color Gessr',airlines:'Figma Airlines'} as const;
function Ratings({profile}:{profile:string}) {
  const [tab,setTab]=useState<TownRanking>('all'),[page,setPage]=useState(0);
  const list=townLeaderboard(tab), count=3;
  const score={all:(n:number)=>format.format(n)+' ★',sense:answers,gessr:points,airlines:(n:number)=>format.format(n)+' м'}[tab];
  return <><p className="x-small">Результаты профилей в этом браузере.</p>
    <div className="x-ranking-tabs" role="group" aria-label="Категории рейтинга">
      {(Object.keys(RANKS) as TownRanking[]).map(id=><GameButton key={id} icon={tab===id?<Check/>:undefined} aria-pressed={tab===id} onClick={()=>{setTab(id);setPage(0);}}>{RANKS[id]}</GameButton>)}
    </div>
    {!list.length?<p>Пока нет результатов.</p>:<ol className="x-ranking">{list.slice(page*count,(page+1)*count).map((row,i)=><li value={page*count+i+1} key={row.profileId}>
      <div><span><b data-verbatim>{row.name}</b>{row.profileId===profile?' (вы)':''}</span><strong>{score(row.score)}</strong></div>
    </li>)}</ol>}
    <Pager page={page} count={Math.ceil(list.length/count)} onPage={setPage}/>
  </>;
}
function Awards({progress,book,summary}:{progress:ChristmasProgress;book:TownBook;summary:ReturnType<typeof townSummary>}) {
  const items = [
    {id:'sense',name:'Глаз-алмаз',condition:'Найдите 30 отличающихся плиток за одну игру.',earned:book.sense.best>=SENSE_TARGET},
    {id:'gessr',name:'Точный оттенок',condition:'Наберите 14 500 очков в Color Gessr.',earned:book.gessr.best>=GESSR_TARGET},
    {id:'town',name:'Город зажёгся',condition:'Соберите все 120 звёзд.',earned:summary.perfect},
    ...AIR_AWARDS.map(r=>{
      const earned = Boolean(progress.achievements[r.id]);
      const secret = r.hidden && !earned;
      return {id:r.id,name:secret?'Секретное достижение':r.name,
        condition:secret?'Условие пока скрыто.':r.condition,earned};
    }),
  ];
  return <>
    <p className="x-awards-summary">Получено {items.filter(item=>item.earned).length} из {items.length}</p>
    <ul className="x-awards" role="list" aria-label="Все достижения">
      {items.map(({id,name,condition,earned})=>
        <li key={id} className="x-award" data-earned={earned}>
          <div className="x-award-heading">
            <strong>{name}</strong>
            <span className="x-award-status" title={earned?'Получено':'Не получено'}>
              {earned?<Check/>:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
                <rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>
              </svg>}
              <span className="x-sr">{earned?'Получено':'Не получено'}</span>
            </span>
          </div>
          <p>{condition}</p>
        </li>)}
    </ul>
  </>;
}
function downloadTownDiploma(name:string, source:HTMLElement){
  // This SVG is standalone: resolve the scoped, active theme before serializing.
  const palette=getComputedStyle(source);
  const color=(key:string)=>palette.getPropertyValue('--ui-'+key).trim();
  const ink=color('ink');
  const doc=document.implementation.createDocument('http://www.w3.org/2000/svg','svg');
  const root=doc.documentElement;
  root.setAttribute('viewBox','0 0 1000 640');root.setAttribute('width','1000');root.setAttribute('height','640');
  const node=(type:string,attrs:Record<string,string>,content?:string)=>{
    const el=doc.createElementNS(root.namespaceURI,type);
    Object.entries(attrs).forEach(([key,value])=>el.setAttribute(key,value));
    if(content)el.textContent=content;
    root.append(el);
  };
  node('rect',{width:'1000',height:'640',fill:color('surface')});
  node('rect',{x:'32',y:'32',width:'936',height:'576',rx:'12',fill:'none',stroke:color('edge'),'stroke-width':'2'});
  node('rect',{x:'420',y:'166',width:'160',height:'160',rx:'12',fill:color('well')});
  const label=(content:string,y:number,size:number,weight:string)=>{
    node('text',{x:'500',y:String(y),'text-anchor':'middle','font-family':'system-ui,sans-serif','font-size':String(size),'font-weight':weight,fill:ink},content);
  };
  label('PAIT LAB / ЗИМНИЙ ГОРОД',103,24,'650');label('★',284,90,'750');label('Золотой диплом',404,52,'750');
  label(name,484,Math.min(42,Math.floor(830/Math.max(1,Array.from(name).length))),'700');label('Все 120 звёзд · Город украшен',552,24,'550');
  const file=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)],{type:'image/svg+xml'}));
  const link=document.createElement('a');link.href=file;link.download='PAIT-Lab-Zimniy-Gorod.svg';link.click();
  setTimeout(()=>URL.revokeObjectURL(file),2000);
}
const titles={menu:'Игровое меню',settings:'Настройки',ratings:'Рейтинг',awards:'Достижения',help:'Как играть',progress:'Мой прогресс'};
function ChristmasRoute({profile,name,route}:{profile:string;name:string;route:GamesRoute}) {
  const [progress,setProgress]=useState(()=>loadProgress(profile));
  const [book,setBook]=useState(()=>loadTown(profile));
  const [questOpen,setQuestOpen]=useState(false);
  const [overlay,setOverlay]=useState<Overlay>(null);
  const [toast,setToast]=useState('');
  const [hidden,setHidden]=useState(()=>document.hidden);
  const systemReduced=usePrefersReducedMotion();
  const current=useRef(progress), currentBook=useRef(book), toastTimer=useRef<ReturnType<typeof setTimeout>>(undefined);
  const audio=useRef<ReturnType<typeof createChristmasAudio>>(undefined);
  if(!audio.current)audio.current=createChristmasAudio();
  const santaAudioGesture=useRef<((event: Event) => void) | null>(null);
  const game=route.screen==='game'?route.game:null;
  const [presented,setPresented]=useState({game,ready:false});
  if(presented.game!==game)setPresented({game,ready:false});
  const sceneReady=presented.game===game&&presented.ready;
  const showScene=useCallback(()=>setPresented(old=>old.game===game&&!old.ready?{game,ready:true}:old),[game]);
  const scene=game?TOWN_LOCATIONS[game]:null;
  useEffect(()=>{document.title=(scene?.title??'Зимний город')+' · PAIT Lab';},[scene]);
  const title=useRef<HTMLHeadingElement>(null);
  const summary=townSummary(book,progress);
  const reduced=systemReduced||!progress.settings.motion;
  const low=progress.settings.quality==='low'||(progress.settings.quality==='auto'&&((navigator.hardwareConcurrency||4)<4||screen.width<=550));
  const paused=hidden||overlay!==null;
  useEffect(()=>{
    registerPlayer(profile,name);
    const observe=()=>setHidden(document.hidden);
    document.addEventListener('visibilitychange',observe);
    return ()=>{document.removeEventListener('visibilitychange',observe);clearTimeout(toastTimer.current);};
  },[profile,name]);
  const allowSound=!hidden&&(overlay===null||overlay==='settings');
  const mapAllowsMusic=!game&&!hidden&&!questOpen;
  const musicWanted=mapAllowsMusic&&progress.settings.music;
  useEffect(()=>()=>{audio.current?.close();cancelMapSoundtrack();},[]);
  useEffect(()=>{audio.current?.settings(progress.settings.sound,false,!allowSound);},[progress.settings.sound,allowSound]);
  useEffect(()=>{mapSoundtrack.setEnabled(musicWanted);if(!musicWanted)stopMapMusicIntro(true);},[musicWanted]);
  const handleAudioGesture=({nativeEvent}: {nativeEvent: Event})=>{
    if(!nativeEvent.isTrusted) return;
    if(nativeEvent instanceof KeyboardEvent && (nativeEvent.repeat ||
      ['Alt','Control','Meta','Shift','Escape'].includes(nativeEvent.key))) return;
    if(progress.settings.sound && allowSound) audio.current?.gesture();
    // Pointer down may not grant media playback on touch browsers.
    if(nativeEvent.type==='pointerdown') return;
    const target=nativeEvent.target;
    const leavesMap=target instanceof Element && target.closest('.town-pin,.x-imm-back,.town-snowquest');
    if(!leavesMap){
      if(musicWanted)startMapSoundtrack();
    }
    if(game==='santa') santaAudioGesture.current?.(nativeEvent);
  };
  useLayoutEffect(()=>{
    setOverlay(null);
    clearTimeout(toastTimer.current);setToast('');
    window.scrollTo({top:0,behavior:'instant'});
  },[game]);
  useLayoutEffect(()=>{
    // The Figma Airlines briefing has its own autofocus in the native dialog.
    if(sceneReady && !document.querySelector('dialog[open]'))title.current?.focus({preventScroll:true});
  },[sceneReady,game]);
  const play=useCallback((cue:SoundCue)=>audio.current?.play(cue),[]);
  const showStars=useCallback((difference:number)=>{
    if(!difference)return;
    clearTimeout(toastTimer.current);
    setToast('+'+difference+' ★ · Ёлка наряжается');
    play('reward');
    toastTimer.current=setTimeout(()=>setToast(''),3600);
  },[play]);
  const syncFlight=useCallback((next:ChristmasProgress)=>{
    const prior=townSummary(currentBook.current,current.current).stars;
    current.current=next;
    setProgress(next);
    showStars(townSummary(currentBook.current,next).stars-prior);
  },[showStars]);
  const syncBook=useCallback((next:TownBook)=>{
    const prior=townSummary(currentBook.current,current.current).stars;
    currentBook.current=next;
    setBook(next);
    showStars(townSummary(next,current.current).stars-prior);
  },[showStars]);
  const commit=useCallback((r:GameCommit)=>syncFlight(commitGame(profile,'airlines',r)),[profile,syncFlight]);
  const saveDraft=useCallback((v:unknown)=>{current.current=storeDraft(profile,'airlines',v);setProgress(current.current);},[profile]);
  const buy=useCallback((id:string)=>{
    const result=buyUpgrade(profile,'airlines',id,current.current.upgrades.airlines[id]);
    syncFlight(result.progress);play(result.bought?'purchase':'error');return result.bought;
  },[profile,syncFlight,play]);
  const commitSense=useCallback((r:SenseResult)=>syncBook(storeSense(profile,r)),[profile,syncBook]);
  const commitGessr=useCallback((r:GessrResult)=>syncBook(storeGessr(profile,r)),[profile,syncBook]);
  const travel=useCallback((destination:'santa'|'first'|'second'|'flight')=>{
    const route:Record<typeof destination,TownDestination>={santa:'santa',first:'sense',second:'gessr',flight:'airlines'};
    if(destination==='santa'){
      mapSoundtrack.setEnabled(false);stopMapMusicIntro(true);
      if(current.current.settings.sound)armSantaRoomAudio(profile);
    }
    play('select');window.location.hash=gameURL(route[destination]);
  },[play,profile]);
  const openQuest=useCallback(()=>{
    mapSoundtrack.setEnabled(false);stopMapMusicIntro(true);play('select');
    setQuestOpen(true);
  },[play]);
  const closeQuest=useCallback(()=>setQuestOpen(false),[]);
  const unlockQuestEffects=useCallback(()=>audio.current?.gesture(),[]);
  const colorOptions={reducedMotion:reduced,sound:progress.settings.sound,paused};
  if(!game&&questOpen) return <GameError onSettled={showScene}><Suspense fallback={<PageLoading scene="game"/>}>
    <SnowQuest profile={profile} onExit={closeQuest} reduced={reduced} startsMuted={!progress.settings.sound} musicEnabled={progress.settings.music} unlockEffects={unlockQuestEffects} play={play}/>
  </Suspense></GameError>;
  return <section className="x-christmas x-immersive x-town" data-game={game??undefined} data-motion={reduced?'low':'full'} data-quality={low?'low':'high'} data-inactive={paused}
      onPointerDownCapture={handleAudioGesture} onPointerUpCapture={handleAudioGesture} onClickCapture={handleAudioGesture} onKeyDownCapture={handleAudioGesture} aria-labelledby="x-page-title">
    {!sceneReady&&<PageLoading scene={loadingScene(route)}/>}
    <header className="x-imm-top" inert={!sceneReady}>
      <Button className="x-button x-imm-back" variant="secondary" size="lg" href={game?GAMES_URL:COURSE_URL}
        label={game?'К карте':'PAIT Lab'} icon={<Arrow back/>}
        onClick={e=>{
          if(!game || !isMapEntryClick(e.nativeEvent))return;
          if(game==='santa')quietSantaRoomAudio();
          if(progress.settings.music)startMapSoundtrack();
        }}><span className="x-back-label">{game?'К карте':'PAIT Lab'}</span></Button>
      <div className="x-imm-route"><small>{scene?.site??'PAIT Lab · Зимний сезон'}</small>
        <h1 id="x-page-title" tabIndex={-1} ref={title}>{scene?.title??'Зимний город'}</h1></div>
      {game&&<nav className="x-imm-top-actions" aria-label="Игровая навигация">
        {game==='santa'&&<div id="santa-room-shortcuts"/>}
        {game&&game!=='santa'&&<span className="x-imm-star" aria-label={summary.stars+' из '+TOWN_MAX+' звёзд'} title={toast||'Украшения города'} data-earned={Boolean(toast)}>★ {summary.stars}<span>{toast?' · '+toast.split(' ')[0]:' / '+TOWN_MAX}</span></span>}
        <GameButton primary className="x-menu-toggle" aria-haspopup="dialog" aria-expanded={Boolean(overlay)} onClick={()=>{play('select');setOverlay('menu');}}>Меню</GameButton>
      </nav>}
    </header>
    <div className="x-imm-arena" data-mode={game?'game':'town'} inert={!sceneReady}>
      <div className="x-game-wrap" key={game??'town'}><GameError onSettled={showScene}><Suspense fallback={null}>
        {!game&&<TownMap stars={summary.stars} onSnowQuest={openQuest} snowQuestDone={restoredParts(profile)===3} onTravel={travel} onReady={showScene} gameNames={{first:TOWN_LOCATIONS.sense.title,second:TOWN_LOCATIONS.gessr.title}} reducedMotion={reduced} lowGraphics={low} sound={progress.settings.sound&&!paused}/>}
        {game==='santa'&&profile!=='guest'&&<SantaHouse profile={profile} motion={!reduced} sound={progress.settings.sound} paused={paused} gesture={santaAudioGesture} onReady={showScene}/>}
        {game==='sense'&&<ColorSense best={book.sense.best} onFinish={commitSense} {...colorOptions}/>}
        {game==='gessr'&&<ColorGessr best={book.gessr.best} onFinish={commitGessr} {...colorOptions}/>}
        {game==='airlines'&&<Airlines profileId={profile} progress={progress} settings={{...progress.settings,motion:!reduced,quality:low?'low':progress.settings.quality}}
          draft={current.current.drafts.airlines} saveDraft={saveDraft} commit={commit} buy={buy} sound={play} paused={paused}/>}
        {game&&(game!=='santa'||profile==='guest')&&<SceneMounted onReady={showScene}/>}
      </Suspense></GameError></div>
    </div>
    {toast&&<span className="x-sr" role="status">{toast}</span>}
    {game&&overlay&&<GameDialog scrollContent className={'x-imm-overlay town-overlay'+(overlay==='awards'?' town-overlay--awards':'')} title={titles[overlay]} onClose={()=>setOverlay(null)}
      onBack={overlay==='menu'?undefined:()=>setOverlay('menu')}>
      {overlay==='menu'&&<><p className="x-imm-menu-info"><strong>{name}</strong><span>★ {summary.stars} / {TOWN_MAX}</span></p>
        <div className="x-imm-menu-grid">
          <GameButton endContent={<Arrow/>} onClick={()=>setOverlay('settings')}>Настройки</GameButton>
          <GameButton endContent={<Arrow/>} onClick={()=>setOverlay('progress')}>Мой прогресс</GameButton>
          <GameButton endContent={<Arrow/>} onClick={()=>setOverlay('awards')}>Достижения</GameButton>
          <GameButton endContent={<Arrow/>} onClick={()=>setOverlay('ratings')}>Рейтинг</GameButton>
          <GameButton endContent={<Arrow/>} onClick={()=>setOverlay('help')}>Помощь</GameButton>
          {summary.perfect&&<GameButton primary onClick={e=>downloadTownDiploma(name,e.currentTarget)}>Скачать диплом</GameButton>}
        </div><p className="x-small">Результаты сохраняются для профиля в этом браузере.</p></>}
      {overlay==='settings'&&<SettingsPanel settings={progress.settings} reduced={systemReduced} change={patch=>{
        if(patch.music===true){
          if(mapAllowsMusic)startMapSoundtrack();
        }else if(patch.music===false){cancelMapSoundtrack();}
        syncFlight(storeSettings(profile,patch));
      }}/>}
      {overlay==='ratings'&&<Ratings profile={profile}/>}
      {overlay==='awards'&&<Awards progress={progress} book={book} summary={summary}/>}
      {overlay==='progress'&&<div className="town-menu-progress">
        <ProgressBar label="Color Sense" value={summary.sense} max={45} hasValueLabel
          formatValueLabel={()=>summary.sense+' / 45 ★ · '+answers(book.sense.best)}/>
        <ProgressBar label="Color Gessr" value={summary.gessr} max={45} hasValueLabel
          formatValueLabel={()=>summary.gessr+' / 45 ★ · '+points(book.gessr.best)}/>
        <ProgressBar label="Figma Airlines" value={summary.airlines} max={30} hasValueLabel
          formatValueLabel={()=>summary.airlines+' / 30 ★ · '+format.format(Math.floor(Math.max(progress.bestDistance,progress.endlessDistance)))+' м'}/>
        {(summary.sense<45||summary.gessr<45)&&<div className="town-next-goals">
          <strong>Чтобы получить следующую звезду</strong>
          {summary.sense<45&&<p>Color Sense: {answers(Math.ceil((summary.sense+1)*SENSE_TARGET/45))} за игру.</p>}
          {summary.gessr<45&&<p>Color Gessr: {points(summary.gessr===0?1:Math.ceil((summary.gessr+1)*GESSR_TARGET/45))} за игру.</p>}
        </div>}
        <p className="x-small">{summary.perfect?'Город украшен полностью.':summary.archive?'В архиве прежних игр: '+summary.archive+' ★.':'Звёзды за рекорды украшают город.'}</p>
      </div>}
      {overlay==='help'&&<><p>На карте четыре дороги: в дом Санты с праздничной открыткой, к двум цветовым играм и на аэродром.</p><p>Звёзды за лучшие результаты наряжают ёлку и оживляют город. Слабая попытка не отнимает звёзд. В меню во время игры таймер стоит.</p><p>В настройках можно отключить декоративное движение и звуки.</p></>}
    </GameDialog>}
  </section>;
}
export function Christmas({route}:{route:GamesRoute}){
  const {user}=useAuth();
  return <ChristmasRoute key={user?.id??'guest'} profile={user?.id??'guest'} name={user?.name??'Гость'} route={route}/>;
}
