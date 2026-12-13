import { useId, useMemo, type CSSProperties } from 'react';
import { christmasArt, GameArt } from '../kit';
import { PERSONAS, ROLE_LABEL, STATIONS, labelStation, type Graph, type Persona, type Role, type Simulation, type Station } from './engine';

const W=1000,H=500;
const PERSON_ART: Record<Persona,string>={hurry:'elf',snow:'snowman',deer:'reindeer',loyal:'elf',new:'elf'};
const ROLE_COLOR:Record<Role,string>={local:'#405e51',pickup:'#815f31',parent:'#555e7d',child:'#6c5082',abroad:'#914e4b'};
const P=(n:Station)=>({x:n.x*W/100,y:n.y*H/100});
const snow=Array.from({length:16},(_,i)=>({x:(i*137+34)%997,y:(i*97+27)%300,d:4+i%6,s:1+i%3}));
function rail(a:Station,b:Station) {
  const x=P(a),y=P(b),mx=(x.x+y.x)/2;
  const sign=a.id<b.id?1:-1, my=(x.y+y.y)/2+18*sign;
  return {x,y,mx,my,path:`M ${x.x} ${x.y} Q ${mx} ${my}, ${y.x} ${y.y}`};
}
export function Railway({graph,run,t,selected,onStation,editing,origin,motion,quality,buildPulse,onDropStation}:{
  graph:Graph;run:Simulation|undefined;t:number;selected:string;onStation:(id:string)=>void;
  editing:boolean;origin:string;motion:boolean;quality:'auto'|'low'|'high';buildPulse:number;onDropStation:(from:string,to:string)=>void;
}) {
  const markerId=useId().replaceAll(':','');
  const nodes=useMemo(()=>new Map(graph.nodes.map(n=>[n.id,n])),[graph.nodes]);
  const queues:Record<string,{id:number;persona:Persona}[]>=Object.create(null);
  if(run)for(const wait of run.waits)if(wait.start<=t&&t<wait.end)(queues[wait.node]??=[]).push(wait);
  const maxTraffic=quality==='low'?10:quality==='high'?32:22;
  const moving=run?.travel.filter(r=>r.start<=t&&t<r.end).sort((a,b)=>a.id-b.id).slice(0,maxTraffic)??[];
  const arrivals=run?.events.filter(e=>e.kind==='delivered'&&t>=e.t&&t-e.t<1.8).slice(-4)??[];
  return <div className="eux-rail-scroll" tabIndex={0} role="region" aria-label="Сеть Северной железной дороги. На телефоне карту можно прокручивать.">
    <div className="eux-railway" data-motion={motion?'full':'low'} data-quality={quality} data-wide={graph.nodes.length>6}>
      <GameArt name="ux-railway" className="eux-land" eager/>
      <svg className="eux-rails" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <defs>
          <marker id={markerId} markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto" markerUnits="strokeWidth">
            <path d="M0,0 L6,3 L0,6" fill="none" stroke="#243832" strokeWidth="1.4"/>
          </marker>
        </defs>
        <rect x="14" y="12" width="256" height="27" fill="#263b47" fillOpacity=".90"/>
        <text x="23" y="30" fill="#fffdf5" fontSize="12" fontFamily="monospace" letterSpacing="2">СЕВЕРНАЯ ЖЕЛЕЗНАЯ ДОРОГА</text>
        {graph.edges.map((e,i)=>{
          const a=nodes.get(e.from),b=nodes.get(e.to);if(!a||!b)return null;
          const sameDirection=graph.edges.slice(0,i).filter(r=>r.from===e.from&&r.to===e.to).length;
          const q=rail(a,b), centerX=(q.x.x+q.y.x+2*q.mx)/4,centerY=(q.x.y+q.y.y+2*q.my)/4;
          const color=e.role?ROLE_COLOR[e.role]:'#304941';
          const p=sameDirection?`M ${q.x.x} ${q.x.y} Q ${q.mx} ${q.my+22*sameDirection}, ${q.y.x} ${q.y.y}`:q.path;
          const len=Math.hypot(q.y.x-q.x.x,q.y.y-q.x.y)||1;
          const dx=(q.y.x-q.x.x)/len,dy=(q.y.y-q.x.y)/len,cy=centerY+sameDirection*11;
          const mark=`M ${centerX-7*dx} ${cy-7*dy} L ${centerX+4*dx} ${cy+4*dy}`;
          return <g key={e.from+'-'+e.to+'-'+e.role} className={a.id===origin?'eux-spur':''}>
            <path d={p} stroke="#ede8d9" strokeWidth="13" opacity=".92" fill="none"/>
            <path d={p} stroke="#564d40" strokeWidth="9" strokeDasharray="2 7" opacity=".68" fill="none"/>
            <path d={p} stroke={color} strokeWidth="3.6" fill="none"/>
            <path d={mark} fill="none" stroke={color} strokeWidth="2" markerEnd={`url(#${markerId})`}/>
          </g>;
        })}
        {moving.map(r=>{
          const a=nodes.get(r.from),b=nodes.get(r.to);if(!a||!b)return null;
          const q=rail(a,b),v=(t-r.start)/(r.end-r.start),iv=1-v;
          const x=q.x.x*iv*iv+q.mx*2*iv*v+q.y.x*v*v, y=q.x.y*iv*iv+q.my*2*iv*v+q.y.y*v*v;
          const left=q.y.x<q.x.x;
          return <g key={r.id} transform={`translate(${x} ${y})`}>
            <ellipse rx="25" ry="5.5" fill="#12242d" opacity=".35"/>
            <g transform={left?'scale(-1 1)':undefined}>
              <image href={christmasArt('train')} width="51" height="30" x="-26" y="-23"/>
              {motion&&quality!=='low'&&[[-15.3,-.25],[-4.8,2.1],[5.7,4.35]].map(([wx,wy])=>
                <g key={wx} transform={`rotate(${(v*Math.hypot(q.y.x-q.x.x,q.y.y-q.x.y)*18)%360} ${wx} ${wy})`}>
                  <circle cx={wx} cy={wy} r="2.05" fill="#d3b785"/>
                  <path d={`M ${wx-1.42} ${wy} h 2.84 M ${wx} ${wy-1.42} v 2.84`} stroke="#81584a" strokeWidth=".55"/>
                </g>)}
            </g>
            {motion&&quality!=='low'&&<g className="eux-puff"><circle cx={left?14:-14} cy="-17" r="3" fill="#fff" opacity=".55"/></g>}
          </g>;
        })}
        {arrivals.map(e=>{ const n=nodes.get(e.node);if(!n||!motion)return null;const p=P(n),f=(t-e.t)/1.8;
          return <image key={e.id} href={christmasArt('gift')} x={p.x+12+f*16} y={p.y-30-f*24} width="26" height="26" opacity={1-f}/>;
        })}
        {motion&&quality!=='low'&&snow.map(p=><circle key={p.x} className="eux-snow" cx={p.x} cy={p.y} r={p.s} fill="#fbf8ed" style={{'--eux-duration':p.d+'s','--eux-delay':(-p.d*.63)+'s'} as CSSProperties}/>)}
      </svg>
      {graph.nodes.map(n=>{
        const passengers=queues[n.id]??[], colors=STATIONS[n.kinds[0]], lit=run?.events.some(e=>e.node===n.id&&e.kind==='delivered'&&e.t<=t&&t-e.t<3);
        return <div key={n.id} className="eux-stop" style={{left:n.x+'%',top:n.y+'%','--eux-dye':colors.dye} as CSSProperties} data-selected={selected===n.id} data-built={buildPulse>0&&selected===n.id?(buildPulse%2?'odd':'even'):undefined} data-queue={passengers.length>3} data-lit={lit}>
          <button type="button" aria-label={`Станция ${labelStation(n)}`} aria-pressed={selected===n.id} onClick={()=>onStation(n.id)} data-origin={origin===n.id}
            draggable={editing} onDragStart={e=>{
              if (!editing) {e.preventDefault();return;}
              e.dataTransfer.effectAllowed='link';
              e.dataTransfer.setData('application/x-pait-station',n.id);
            }} onDragOver={e=>{if(editing&&e.dataTransfer.types.includes('application/x-pait-station')){e.preventDefault();e.dataTransfer.dropEffect='link';}}}
            onDrop={e=>{
              if(!editing)return;
              const from=e.dataTransfer.getData('application/x-pait-station');
              if(!nodes.has(from)||from===n.id)return;
              e.preventDefault();onDropStation(from,n.id);
            }}>
            <GameArt name={'station-'+(Object.keys(STATIONS).indexOf(n.kinds[0])%15)} className="eux-hut" eager/>
            <span className="eux-hut-signal" aria-hidden="true"/>
            <span className="eux-name">{labelStation(n)}</span>
            {passengers.length>0&&<span className="eux-queue" aria-label={`В очереди ${passengers.length}`}>{passengers.length}</span>}
          </button>
          {!editing&&passengers.length>0&&<span className="eux-passengers" aria-hidden="true">{passengers.slice(0,5).map(a=><GameArt key={a.id} name={PERSON_ART[a.persona]} alt={PERSONAS[a.persona].label}/>)}</span>}
        </div>;
      })}
    </div>
  </div>;
}

export function RailLegend({roles}:{roles:Role[]}){
  return <ul className="eux-legend" aria-label="Обозначения веток">
    <li><i style={{background:'#304941'}}/> Все пассажиры</li>
    {roles.map(role=><li key={role}><i style={{background:ROLE_COLOR[role]}}/> {ROLE_LABEL[role]}</li>)}
  </ul>;
}
