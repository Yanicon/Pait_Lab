import type { CSSProperties } from 'react';
import { christmasArt } from './kit';
import './map-life.css';

type LifeProps = { stage: number; motion: boolean; quality?: 'auto' | 'low' | 'high' };
type Position = Record<`--${string}`, string | number>;
const motionPins = [
  { id:'eve', sprite:'elf', stage:0, x:39, y:42, dx:10, dy:6, duration:12, wait:-2, action:'walk' },
  { id:'post', sprite:'courier', stage:1, x:56, y:65, dx:11, dy:-7, duration:17, wait:-8, action:'walk' },
  { id:'hoof', sprite:'reindeer', stage:1, x:30, y:67, dx:11, dy:-7, duration:16, wait:-5, action:'walk' },
  { id:'bell', sprite:'conductor', stage:2, x:38, y:63, dx:8, dy:7, duration:14, wait:-9, action:'walk' },
  { id:'paula', sprite:'designer', stage:2, x:65, y:42, dx:-9, dy:7, duration:18, wait:-11, action:'walk' },
  { id:'cocoa', sprite:'support', stage:3, x:50, y:76, dx:10, dy:-3, duration:20, wait:-13, action:'walk' },
  { id:'frost', sprite:'reindeer', stage:3, x:51, y:46, dx:7, dy:-7, duration:12, wait:-8, action:'walk' },
  { id:'glow', sprite:'test-elf', stage:4, x:32, y:79, dx:11, dy:-7, duration:14, wait:-4, action:'celebrate' },
  { id:'zip', sprite:'developer', stage:4, x:61, y:72, dx:-9, dy:5, duration:14, wait:-8, action:'celebrate' },
  { id:'merry', sprite:'courier', stage:5, x:32, y:43, dx:10, dy:9, duration:13, wait:-8, action:'walk' },
  { id:'hoof-b', sprite:'reindeer', stage:5, x:61, y:60, dx:10, dy:-11, duration:14, wait:-4, action:'walk' },
  { id:'ivory', sprite:'support', stage:6, x:28, y:47, dx:8, dy:10, duration:16, wait:-9, action:'celebrate' },
  { id:'lumi', sprite:'analyst', stage:6, x:32, y:70, dx:12, dy:7, duration:12, wait:-4, action:'walk' },
  { id:'gift-run', sprite:'courier', stage:6, x:68, y:62, dx:-11, dy:9, duration:13, wait:-10, action:'walk' },
] as const;
const decor = [
  { art:'snowbank', x:35, y:52, at:0 },{ art:'snowbank', x:65, y:54, at:0 },
  { art:'decor-4', x:50, y:65, at:1 },{ art:'decor-6', x:44, y:74, at:1 },
  { art:'decor-7', x:54, y:69, at:2 },{ art:'decor-10', x:34, y:58, at:2 },
  { art:'decor-15', x:62, y:76, at:2 },{ art:'decor-12', x:38, y:71, at:3 },
  { art:'decor-17', x:57, y:76, at:3 },{ art:'decor-1', x:46, y:58, at:3 },
  { art:'decor-18', x:65, y:62, at:4 },{ art:'decor-19', x:42, y:68, at:4 },
  { art:'decor-13', x:47, y:79, at:4 },{ art:'decor-3', x:58, y:66, at:4 },
  { art:'decor-5', x:48, y:66, at:5 },{ art:'decor-9', x:64, y:58, at:5 },
  { art:'wreath', x:35, y:63, at:5 },{ art:'decor-16', x:50, y:75, at:6 },
  { art:'decor-11', x:54, y:78, at:6 },{ art:'decor-14', x:65, y:68, at:6 },
] as const;

const pos=(p:Position)=>p as CSSProperties;
function Sprite({ name, className }: { name:string; className?:string }) {
  return <img alt="" role="presentation" draggable={false} src={christmasArt(name)} className={className} decoding="async" />;
}
function Spark({className=''}:{className?:string}) {
  return <span className={'ml-spark '+className}><i/><i/><i/><i/></span>;
}

function SnowballFight({ stage }: { stage:number }) {
  return <div className="ml-snowball-game" data-life-action="snowball" data-phase-actors={stage>=4?3:2}>
    <span className="ml-fighter ml-fighter-a"><Sprite name="elf"/><i className="ml-ground"/></span>
    <span className="ml-fighter ml-fighter-b"><Sprite name="snowman"/><i className="ml-ground"/></span>
    {stage>=4&&<span className="ml-fighter ml-fighter-c"><Sprite name="test-elf"/><i className="ml-ground"/></span>}
    <Sprite name="snowbank" className="ml-fight-snowbank"/>
    <span className="ml-snow-projectile"><i/></span><span className="ml-snow-impact"><i/><i/><i/><i/></span>
    {stage>=3&&<><span className="ml-snow-projectile ml-snow-back"><i/></span><span className="ml-snow-impact ml-snow-back"><i/><i/><i/><i/></span></>}
    <span className="ml-rest-ball"/>
  </div>;
}
function GiftExchange({ stage }: { stage:number }) {
  return <div className="ml-exchange" data-life-action="gift">
    <span className="ml-giver"><Sprite name="elf"/><i className="ml-ground"/></span>
    <span className="ml-receiver"><Sprite name={stage>=4?'designer':'support'}/><i className="ml-ground"/></span>
    <span className="ml-transfer"><Sprite name="gift"/></span>
    <Spark className="ml-thanks"/><span className="ml-exchange-note">СПАСИБО!</span>
    {stage>=3&&<Sprite name="decor-3" className="ml-exchange-pile"/>}
  </div>;
}
function Flyby({ stage }: { stage:number }) {
  const scale=stage>=3;
  const payloads=[
    { id:'one', x:32, art:'gift', site:'left' },
    { id:'two', x:55, art:'decor-0', site:'mid' },
    { id:'three', x:70, art:'decor-3', site:'right' },
  ].slice(0,stage>=3?3:stage>=1?2:1);
  return <>
    <div className="ml-flyby-track" data-life-action="flyby" data-map-flyby>
      <div className="ml-flyby-team">
        <div className="ml-santa-sled"><Sprite name="sleigh"/><Sprite name="santa" className="ml-pilot"/></div>
        <svg className="ml-reins" viewBox="0 0 170 58" preserveAspectRatio="none" focusable="false" aria-hidden="true">
          <path d="M37 33C54 44 69 44 89 35S124 25 166 32M37 38C53 48 73 47 89 40S127 33 166 36"/>
          <path d="M77 40L93 36M102 39L123 34M128 35L143 32"/>
        </svg>
        <Sprite name="reindeer" className="ml-lead-deer ml-deer-1"/>
        <Sprite name="reindeer" className="ml-lead-deer ml-deer-2"/>
        <Sprite name="reindeer" className="ml-lead-deer ml-deer-3"/>
        {scale&&<Sprite name="reindeer" className="ml-lead-deer ml-deer-4"/>}
        <Spark className="ml-flight-trail"/>
        <Spark className="ml-flight-trail ml-trail-b"/>
      </div>
    </div>
    {payloads.map(p=><div key={p.id} className={'ml-drop ml-drop-'+p.id} data-life-action="gift-drop" data-drop={p.site}
      style={pos({'--throw-x':p.x+'%'})}>
      <Sprite name={p.art}/><Spark className="ml-landing"/>
    </div>)}
  </>;
}
/** Ambient actors are visual only: milestones, location buttons and games stay owned by World. */
export default function MapLife({stage,motion,quality='auto'}:LifeProps) {
  const tier=Math.min(6,Math.max(0,Math.floor(stage)||0));
  const walkers=motionPins.filter(person=>person.stage<=tier);
  return <div className="ml-population" aria-hidden="true" data-map-life data-stage={tier}
    data-motion={motion?'animated':'reduced'} data-quality={quality} data-population={walkers.length+4+(tier>=1?2:0)+(tier>=2?2:0)+(tier>=3?1:0)+(tier>=4?4:0)}
    style={pos({'--ml-flight-cycle':[32,31,30,29,28,26,24][tier]+'s'})}>
    {decor.filter(v=>v.at<=tier).map(v=><span className="ml-prop" data-map-decor key={v.art+v.x} style={pos({'--mx':v.x+'%','--my':v.y+'%'})}>
      <Sprite name={v.art}/>
    </span>)}
    {walkers.map(p=><span className="ml-walker" data-life-action={p.action} data-actor={p.id} key={p.id}
      style={pos({'--mx':p.x+'%','--my':p.y+'%','--dx':p.dx+'cqw','--dy':p.dy+'cqh','--duration':p.duration+'s','--wait':p.wait+'s'})}>
      <span className="ml-walker-feet"><Sprite name={p.sprite}/><i className="ml-ground"/></span>
    </span>)}
    {tier>=1&&<SnowballFight stage={tier}/>}
    {tier>=2&&<GiftExchange stage={tier}/>}
    {tier>=4&&<div className="ml-jubilee" data-life-action="celebrate">
      <span className="ml-dancer ml-dancer-a"><Sprite name="conductor"/><i className="ml-ground"/></span>
      <span className="ml-dancer ml-dancer-b"><Sprite name="courier"/><i className="ml-ground"/></span>
      <span className="ml-dancer ml-dancer-c"><Sprite name="reindeer"/><i className="ml-ground"/></span>
      <Spark className="ml-jubilee-spark"/><Sprite name="trophy" className="ml-ceremony"/>
      {tier>=5&&<Spark className="ml-jubilee-spark ml-jubilee-spark-extra"/>}
      {tier>=6&&<><Spark className="ml-jubilee-spark ml-jubilee-spark-gold"/><Sprite name="garland" className="ml-jubilee-banner"/></>}
    </div>}
    <Flyby stage={tier}/>
  </div>;
}
