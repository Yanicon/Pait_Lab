import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { gameURL } from '../games/winterRoutes';
import { LOCATIONS, type Location } from './locations';
import { GameArt, GameButton, Meter, Panel } from './kit';
import type { ChristmasProgress, GameId, SoundCue } from './contract';

const dust = Array.from({length:24},(_,i)=>({x:(i*37+9)%100,y:(i*21+13)%100,v:4+i%5,s:1+i%3}));
const starsOf = (p:ChristmasProgress,id:GameId) => p.marks[id].reduce((n,mark)=>n+mark.stars,0);
function stateOf(p:ChristmasProgress,id:GameId) {
  const series = p.marks[id], n=starsOf(p,id);
  if (n===30) return ['Золотой результат','gold'];
  if (series.every(m=>m.stars>0)) return ['Пройдено','complete'];
  if (series.some(m=>m.stars>0)||p.drafts[id]) return ['В процессе','started'];
  return ['Новая игра','new'];
}
function LandScenery({ stage }: { stage:number }) {
  return <div className="x-diorama-decor" aria-hidden="true">
    <GameArt name="cloud" className="x-cloud cloud-a"/><GameArt name="cloud" className="x-cloud cloud-b"/>
    <div className="x-smoke smoke-a"><i/><i/><i/></div><div className="x-smoke smoke-b"><i/><i/><i/></div>
    <div className="x-factory-engine"><i/><i/><i/></div>
    <GameArt name="lantern" className="x-city-lantern lamp-a"/><GameArt name="lantern" className="x-city-lantern lamp-b"/>
    <div className="x-map-train"><GameArt name="train" eager/><GameArt className="x-map-wagon" name="wagon" eager/><span><i/><i/><i/></span></div>
    <GameArt name="elf" className="x-map-elf"/><GameArt name="reindeer" className="x-map-deer"/>
    <GameArt name="plane" className="x-map-flight"/>
    <GameArt name="pine" className="x-pine x-pine-a"/><GameArt name="pine" className="x-pine x-pine-b"/>
    <GameArt name="pine" className="x-pine x-pine-c"/>
    {stage>=1 && <div className="x-lights">{Array.from({length:9},(_,i)=><i key={i} style={{'--i':i} as CSSProperties}/>)}</div>}
    {stage>=2 && <><GameArt name="gift" className="x-map-gift gift-a"/><GameArt name="gift" className="x-map-gift gift-b"/><GameArt name="snowman" className="x-map-snowman"/></>}
    {stage>=3 && <GameArt name="elf" className="x-map-elf elf-b"/>}
    {Array.from({length:stage*5},(_,i)=><img key={i} className="x-living-decor" alt="" src={import.meta.env.BASE_URL+'christmas/art/decor-'+i+'.webp'}
      style={{left:[31,58,39,12,86,60,35,48,53,24,69,26,65,41,38,53,15,85,54,33][i]+'%',top:[65,54,47,63,62,81,69,50,59,94,64,28,21,32,89,75,82,40,40,26][i]+'%'}}/>)}
    <div className="x-snowflakes">{dust.map(({x,y,v,s},i)=><i key={i} style={{'--x':x+'%','--y':y+'%','--v':v+'s','--s':s+'px'} as CSSProperties}/>)}</div>
  </div>;
}
export function World({progress,stage,stars,selected,setSelected,preload,sound,canFinish,openFinal}:{
  progress:ChristmasProgress;stage:number;stars:number;selected:GameId|null;setSelected:(id:GameId)=>void;
  preload:(id:GameId)=>void;sound:(cue:SoundCue)=>void;canFinish:boolean;openFinal:()=>void;
}) {
  const [leaving,setLeaving]=useState(false);
  const timeout=useRef<ReturnType<typeof setTimeout>>();
  const scene=useRef<HTMLDivElement>(null);
  const info=useRef<HTMLDivElement>(null);
  const location=LOCATIONS.find(loc=>loc.id===selected);
  useEffect(()=>()=>{ clearTimeout(timeout.current); },[]);
  const select=(game:GameId)=>{setSelected(game);sound('select');preload(game);
    requestAnimationFrame(()=>{
      const node=info.current;
      if (node && node.getBoundingClientRect().bottom+24 > window.innerHeight)
        node.scrollIntoView({block:'end',behavior:progress.settings.motion&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'});
    });
  };
  function play(e:MouseEvent<HTMLAnchorElement>,loc:Location) {
    if (e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0) return;
    preload(loc.id); sound('confirm');
    if (!progress.settings.motion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    if (leaving) return;
    scene.current?.style.setProperty('--focus-x',loc.x+'%');
    scene.current?.style.setProperty('--focus-y',loc.y+'%');
    setLeaving(true); timeout.current=setTimeout(()=>{window.location.hash=gameURL(loc.id);},390);
  }
  return <div className="x-map-wrapper">
    <div className="x-world-caption"><span className="x-kicker">01 / КАРТА МИРА</span><p>Выбери локацию. Порядок свободный.</p></div>
    <div className="x-map-scroll" tabIndex={0} role="region" aria-label="Интерактивная карта. На узком экране доступна прокрутка.">
      <div className="x-world-scene" data-stage={stage} data-leaving={leaving} ref={scene}>
        <GameArt name="world" className="x-world-ground" eager/>
        <LandScenery stage={stage}/>
        <div className="x-central-tree" aria-hidden="true"><GameArt name={'tree-'+stage} eager/><span>ПРАЗДНИЧНАЯ ПЛОЩАДЬ</span></div>
        {LOCATIONS.map(loc=>{
          const [label,status]=stateOf(progress,loc.id);
          return <button type="button" className="x-location" key={loc.id} data-id={loc.id} data-status={status}
            aria-label={loc.title+', '+label+', '+starsOf(progress,loc.id)+' из 30 звёзд'}
            aria-pressed={selected===loc.id} aria-controls="world-location-info"
            style={{'--spot-x':loc.x+'%','--spot-y':loc.y+'%'} as CSSProperties}
            onClick={()=>select(loc.id)}>
            <GameArt name={loc.art} eager/>
            {(status==='complete'||status==='gold')&&<GameArt name={status==='gold'?'star':'wreath'} className="x-location-prize" eager/>}
            <span className="x-location-plaque"><b>{loc.site}</b><small>{loc.id==='airlines'?'Figma Airlines':loc.title} · {starsOf(progress,loc.id)}/30</small><span className="x-location-state">{label}</span></span>
          </button>;
        })}
      </div>
    </div>
    <nav className="x-locations-nav" aria-label="Локации карты">{LOCATIONS.map((loc,i)=>
      <GameButton key={loc.id} aria-pressed={selected===loc.id} onClick={()=>select(loc.id)}><b>0{i+1}</b> {loc.site}</GameButton>)}</nav>
    <div className="x-location-info" id="world-location-info" ref={info} aria-live="polite">
      {location ? <Panel kicker={location.stage} title={location.title}><div className="x-location-info-grid"><div><p>{location.copy}</p>
        <p className="x-small">{location.detail} · {stateOf(progress,location.id)[0]}</p>
        <Meter label="Звёзды локации" value={starsOf(progress,location.id)} max={30}/>
        <p className="x-small">Лучший результат: {Math.max(...progress.marks[location.id].map(m=>m.score)) || 'ещё нет попыток'}{location.id==='airlines'&&progress.bestDistance>0?' · '+progress.bestDistance+' м':''}</p>
        <p className="x-small">Достижения: {Object.keys(progress.achievements).filter(id=>id.startsWith(location.id+'_')).length}</p></div>
        <a className="x-button x-primary" href={gameURL(location.id)} onClick={e=>play(e,location)}>{starsOf(progress,location.id)>0?'Продолжить':'Играть'} →</a>
      </div></Panel> : <Panel kicker="ОБЩАЯ ЦЕЛЬ" title="Спаси новогодний релиз"><p>У всех игр свой маршрут. Каждые 30 звёзд украшают город и ёлку.</p><Meter label="Прогресс мира" value={stars} max={120}/></Panel>}
    </div>
    {canFinish && <Panel kicker="ФИНАЛ ОТКРЫТ" title={stars===120?'Золотой релиз':'Ура, каникулы!'}><GameButton primary onClick={openFinal}>{stars===120?'Сцена и диплом':'Смотреть финал'}</GameButton></Panel>}
  </div>;
}
