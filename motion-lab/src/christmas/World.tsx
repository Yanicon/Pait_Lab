import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { gameURL } from '../games/winterRoutes';
import { LOCATIONS, type Location } from './locations';
import { GameArt, GameButton } from './kit';
import MapLife from './MapLife';
import { cityProgress } from './mapProgress';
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
function LandScenery({ stage, ornaments }: { stage:number; ornaments:number }) {
  return <div className="x-diorama-decor" aria-hidden="true">
    <GameArt name="cloud" className="x-cloud cloud-a"/><GameArt name="cloud" className="x-cloud cloud-b"/>
    <div className="x-smoke smoke-a"><i/><i/><i/></div><div className="x-smoke smoke-b"><i/><i/><i/></div>
    <div className="x-factory-engine"><i/><i/><i/></div>
    <GameArt name="lantern" className="x-city-lantern lamp-a"/><GameArt name="lantern" className="x-city-lantern lamp-b"/>
    <div className="x-map-train"><GameArt name="train" eager/><GameArt className="x-map-wagon" name="wagon" eager/><span><i/><i/><i/></span></div>
    <GameArt name="plane" className="x-map-flight"/>
    <GameArt name="pine" className="x-pine x-pine-a"/><GameArt name="pine" className="x-pine x-pine-b"/>
    <GameArt name="pine" className="x-pine x-pine-c"/>
    {stage>=1 && <div className="x-lights">{Array.from({length:9},(_,i)=><i key={i} style={{'--i':i} as CSSProperties}/>)}</div>}
    {stage>=2 && <><GameArt name="gift" className="x-map-gift gift-a"/><GameArt name="gift" className="x-map-gift gift-b"/><GameArt name="snowman" className="x-map-snowman"/></>}
    {Array.from({length:ornaments},(_,i)=><img key={i} className="x-living-decor" alt="" src={import.meta.env.BASE_URL+'christmas/art/decor-'+i%20+'.webp'}
      style={{left:[31,58,39,12,86,60,35,48,53,24,69,26,65,41,38,53,15,85,54,33,45,57,38,65,88,14,30,68,17,76][i]+'%',top:[65,54,47,63,62,81,69,50,59,90,64,28,21,32,84,75,82,40,40,26,73,71,79,80,74,45,53,59,70,53][i]+'%'}}/>)}
    <div className="x-snowflakes">{dust.map(({x,y,v,s},i)=><i key={i} style={{'--x':x+'%','--y':y+'%','--v':v+'s','--s':s+'px'} as CSSProperties}/>)}</div>
  </div>;
}
export function World({progress,stage,stars,selected,setSelected,preload,sound,canFinish,openFinal,motion,quality}:{
  progress:ChristmasProgress;stage:number;stars:number;selected:GameId|null;setSelected:(id:GameId)=>void;
  preload:(id:GameId)=>void;sound:(cue:SoundCue)=>void;canFinish:boolean;openFinal:()=>void;motion:boolean;quality:'auto'|'low'|'high';
}) {
  const [leaving,setLeaving]=useState(false);
  const city=cityProgress(stars);
  const timeout=useRef<ReturnType<typeof setTimeout>>();
  const scene=useRef<HTMLDivElement>(null);
  const location=LOCATIONS.find(loc=>loc.id===selected);
  useEffect(()=>()=>{ clearTimeout(timeout.current); },[]);
  const select=(game:GameId)=>{setSelected(game);sound('select');preload(game);};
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
    <div className="x-map-scroll" role="region" aria-label="Интерактивная карта. Выбери одну из четырёх локаций.">
      <div className="x-world-scene" data-stage={stage} data-life-stage={city.level} data-leaving={leaving} ref={scene}>
        <GameArt name="world" className="x-world-ground" eager/>
        <LandScenery stage={stage} ornaments={city.ornaments}/>
        <MapLife stage={city.level} motion={motion} quality={quality}/>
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
    <div className="x-map-hud" id="world-location-info" aria-live="polite">
      {location ? <div className="x-map-detail">
        <div className="x-map-about"><small>{location.detail}</small><strong>{location.id==='airlines'?'Figma Airlines':location.title}</strong><p>{location.copy}</p></div>
        <a className="x-button x-dock-cta" href={gameURL(location.id)} onClick={e=>play(e,location)}>{starsOf(progress,location.id)>0?'Продолжить':'Играть'} →</a>
      </div> : <div className="x-map-detail"><div className="x-map-about"><small>{city.label.toUpperCase()}</small><strong>Выбери локацию</strong></div>
        {canFinish ? <GameButton className="x-dock-cta" aria-label={stars===120?'Сцена и диплом':'Смотреть финал'} onClick={openFinal}>{stars===120?'Диплом':'Финал'} →</GameButton> : <span className="x-map-hud-total">★ {stars}/120{city.next!==null&&<small>Следующий этап · {city.next} ★</small>}</span>}</div>}
      <nav className="x-locations-nav" aria-label="Локации карты">{LOCATIONS.map((loc,i)=>
        <GameButton key={loc.id} aria-label={loc.site} aria-pressed={selected===loc.id} onClick={()=>select(loc.id)}><b>0{i+1}</b><span>{['Штаб','Вокзал','Фабрика','Аэродром'][i]}</span></GameButton>)}</nav>
      {canFinish&&location&&<GameButton className="x-world-finale-button" onClick={openFinal}>{stars===120?'Сцена и диплом':'Смотреть финал'}</GameButton>}
    </div>
  </div>;
}
