import { catalogue, componentById, capTitles, orderGears, orderPoints, orders, shifts } from './data';
import type { Capability, EventKind, Order, Upgrade } from './data';
export type Phase = 'draft'|'assembling'|'qa-ready'|'checking'|'checked'|'packing'|'packed'|'sent'|'expired';
export type Job = { id:string; order:number; at:number; due:number; phase:Phase; work:number; items:string[]; spacing:number;
  layout:'stack'|'split'; mobile:boolean; labels:boolean; strong:boolean; focus:boolean; hover:boolean; linked:boolean;
  extraHover:boolean; needRelink:boolean; revisedSpacing:number|null; revisedLayout:boolean; quality:number; errors:string[]; notes:string[]; corrections:number };
type Upgrades=Partial<Record<Upgrade,number>>;
export type FactoryState = { version:1; runId:string; stage:number; status:'playing'|'paused'|'done'; now:number; jobs:Job[];
  upgrades:Upgrades; score:number; gears:number; quality:number; combo:number; peakCombo:number; sent:number; misses:number;
  clean:boolean; pixel:boolean; incident:number; outageUntil:number; coffeeUntil:number; usedCoffee:boolean; log:string[] };
export type Station = 'assembly'|'qa'|'pack';
export type Action =
  | {type:'tick'; dt:number}
  | {type:'pause'|'resume'|'coffee'}
  | {type:'add';job:string;part:string}
  | {type:'remove'|'move'; job:string; index:number; delta?:number}
  | {type:'set';job:string;key:'spacing'|'layout'|'mobile'|'labels'|'strong'|'focus'|'hover'|'linked'; value:number|string|boolean}
  | {type:'station';job:string;station:Station}
  | {type:'edit'|'send';job:string};

const inStation = (phase: Phase):boolean => phase === 'assembling' || phase === 'checking' || phase === 'packing';
const phaseFor: Record<Station,Phase>={assembly:'assembling',qa:'checking',pack:'packing'};
const START_PHASE:Record<Station,Phase>={assembly:'draft',qa:'qa-ready',pack:'checked'};
const EVENTS:Record<EventKind,string>={
  outage:'Figma недоступна: QA ждёт 6 секунд, к дедлайнам добавлены 8.',
  hover:'«А где hover?» В бриф добавлено состояние; дедлайн продлён.',
  unlink:'«Разработчик отвязал компоненты». Восстановите связь в свойствах; время добавлено.',
  legacy:'«Сделайте как в старом интерфейсе». Заказ перешёл на вертикальную компоновку; время добавлено.',
  rewrite:'«Продукт поменял ТЗ». Бриф теперь требует другой отступ; время добавлено.',
};
const RELEASE_REPLY=[
  'Эльф-разработчик: «Фокус работает даже в рукавицах».',
  'Эльф-разработчик: «Кнопка влезла. И вторая тоже!»',
  'Снегурочка: «Спасибо, теперь ошибка объясняет, что делать».',
  'Релиз-инженер: «Подарок в разработке, бант в production».',
];
export const configFor=(job:Job)=>orders[job.order];
export const slotsFor=(stage:number,upgrade:number)=>Math.min(5,(stage===8?1:stage===0?1:2)+upgrade);
export const pending = (job:Job,state:FactoryState) => job.at<=state.now && job.phase!=='sent' && job.phase!=='expired';
const withLog=(s:FactoryState,note:string):FactoryState=>({...s,log:[note,...s.log].slice(0,7)});
const lvl=(s:FactoryState,u:Upgrade):number=>s.upgrades[u]??0;
const bonus=(s:FactoryState)=>s.now<s.coffeeUntil;
function stationSeconds(state:FactoryState,job:Job,key:Station) {
  const d=configFor(job).difficulty;
  if (key==='assembly')return (1.7+.35*job.items.length)*(1-.10*lvl(state,'layout'));
  if (key==='qa')return (3+d*1.35)*(1-.15*lvl(state,'qa'));
  return (2.5+.75*d)*(1-.23*lvl(state,'pack'));
}
export function createFactory(stage:number, upgrades:Upgrades={}, runId=`factory-${Date.now()}-${Math.random().toString(36).slice(2,8)}`):FactoryState {
  const cfg=shifts[stage];
  if (!cfg) throw new RangeError('Factory shift missing');
  const jobs:Job[]=cfg.orderIDs.map((order,index)=>{
    const at=index*cfg.spacing, info=orders[order];
    return {id:`F${stage+1}.${String(index+1).padStart(2,'0')}`,order,at,due:Math.min(cfg.seconds, at+cfg.deadline+(info.priority?-9:0)),
      phase:'draft',work:0,items:[],spacing:16,layout:'stack',mobile:false,labels:true,strong:true,focus:false,hover:false,linked:true,extraHover:false,needRelink:false,
      revisedSpacing:null,revisedLayout:false,quality:0,errors:[],notes:[],corrections:0};
  });
  return {version:1,runId,stage,status:'playing',now:0,jobs,upgrades:{...upgrades},score:0,gears:0,quality:0,combo:0,peakCombo:0,sent:0,misses:0,clean:false,pixel:false,incident:0,outageUntil:0,coffeeUntil:0,usedCoffee:false,log:['Замечания QA появляются после проверки. Новый бриф можно открыть, пока станции работают.']};
}
export function visibleJobs(state:FactoryState) {
 return state.jobs.filter(j=>pending(j,state)).slice(0,shifts[state.stage].concurrent);
}
const layerCaps=(job:Job)=>job.items.map(id=>componentById[id]?.includes??[]);
export function inspect(job:Job) {
  const o=configFor(job), errors:string[]=[], notes:string[]=[];
  const flags=layerCaps(job);
  const position=(cap:Capability)=>flags.findIndex(q=>q.includes(cap));
  for (const need of o.required) if(position(need)===-1)errors.push(`Не хватает: ${capTitles[need]}.`);
  const heading=position('heading'), cta=position('action');
  if(heading!==-1&&heading!==0)errors.push('Заголовок должен быть первым.');
  if(cta!==-1 && (['identity','email','password','number','address','payment','total','choice','consent','date'] as const).some(role=>position(role)>cta))
    errors.push('Сначала данные и выбор, потом главное действие.');
  if (o.mobile&&!job.mobile)errors.push('Бриф требует адаптивной версии.');
  if (o.accessible&&!job.labels)errors.push('Подпишите поля и важные действия.');
  if (o.accessible&&!job.strong)errors.push('Нужен высокий контраст.');
  if (o.accessible&&!job.focus)errors.push('Добавьте заметный фокус.');
  if (job.extraHover&&!job.hover)errors.push('Согласовано новое состояние Hover.');
  if (job.needRelink&&!job.linked)errors.push('Восстановите связи компонентов.');
  const layout=job.revisedLayout?'stack':o.layout;
  if (job.layout!==layout)errors.push(layout==='stack'?'Требуется вертикальная компоновка.':'Бриф требует две колонки на большом экране.');
  let quality=1;
  if(job.spacing!==(job.revisedSpacing??o.spacing)){quality-=.12;notes.push('Отступ отличается от брифа.');}
  if(!job.focus){quality-=.06;notes.push('Добавьте фокус для управления с клавиатуры.');}
  if(!job.labels){quality-=.06;notes.push('Проверьте подписи.');}
  if(!job.strong){quality-=.08;notes.push('Усильте контраст.');}
  const extras=flags.filter(caps=>!caps.some(cap=>o.required.includes(cap))).length;
  if(extras){quality-=Math.min(.15,.03*extras);notes.push('В макете есть лишние компоненты.');}
  if(new Set(job.items).size < job.items.length){quality-=.06;notes.push('Удалите дубликаты слоёв.');}
  return {errors,notes,quality:errors.length?0:Math.max(0,Math.round(quality*100)/100)};
}
export function starsFor(s:FactoryState) {
  const cfg=shifts[s.stage], avg=s.sent?s.quality/s.sent:0, [a,b,c]=cfg.thresholds;
  return s.score>=c&&avg>=.95&&s.misses<=cfg.goldMisses?3:s.score>=b&&avg>=.80?2:s.score>=a&&s.sent>0?1:0;
}
export function factoryAwards(s:FactoryState, priorAttempts:number) {
  if(s.status!=='done') return [];
  const stars=starsFor(s), awards:string[]=[];
  if(s.clean)awards.push('factory_clean');
  if(s.pixel)awards.push('factory_pixel');
  if(s.stage>=7&&stars===3&&priorAttempts===0)awards.push('factory_first_try');
  if(s.peakCombo>=10)awards.push('factory_combo');
  if(s.stage===9&&stars===3)awards.push('factory_final_three');
  return awards;
}
const endCheck=(s:FactoryState):FactoryState=>s.jobs.every(j=>j.phase==='sent'||j.phase==='expired')?{...s,status:'done'}:s;
const oneJob=(s:FactoryState,j:Job):FactoryState=>({...s,jobs:s.jobs.map(x=>x.id===j.id?j:x)});
const expire=(s:FactoryState,j:Job) => withLog({...oneJob(s,{...j,phase:'expired',work:0}),misses:s.misses+1,combo:0},`Дедлайн: «${configFor(j).title}» остался на фабрике.`);
function event(s:FactoryState,kind:EventKind) {
  const limit=shifts[s.stage].seconds;
  if (kind==='outage') {
    return withLog({...s,outageUntil:s.now+6,jobs:s.jobs.map(j=>pending(j,s)?{...j,due:Math.min(limit,j.due+8)}:j)},EVENTS[kind]);
  }
  const target=visibleJobs(s).find(j=>j.phase==='draft') ?? s.jobs.find(j=>j.at>s.now&&j.phase==='draft');
  if(!target) return withLog(s,'Правка пришла после сборки и перенесена на следующий релиз.');
  const update:Partial<Job>=kind==='hover'?{extraHover:true}:kind==='unlink'?{needRelink:true,linked:false}:kind==='legacy'?{revisedLayout:true}:{
    revisedSpacing:(target.revisedSpacing??configFor(target).spacing)===8?16:8,
  };
  return withLog(oneJob(s,{...target,...update,due:Math.min(limit,target.due+14)}),EVENTS[kind]+' Заказ '+target.id+'.');
}
function tick(old:FactoryState, dt:number):FactoryState {
  const cfg=shifts[old.stage], frame=Math.min(dt,cfg.seconds-old.now);
  let s:FactoryState={...old,now:old.now+frame};
  const next=cfg.events[s.incident];
  if(next && s.now>=next.at) s=event({...s,incident:s.incident+1},next.kind);
  // Speed is derived once per frame. Station timing is independent of React rendering.
  const speed=bonus(s)?2:1, freeze=s.now<s.outageUntil;
  const releases:string[]=[];
  s={...s,jobs:s.jobs.map(j=>{
    if(!inStation(j.phase)||(j.phase==='checking'&&freeze))return j;
    const work=j.work-frame*speed;
    if(work>0)return {...j,work};
    if(j.phase==='assembling')return {...j,phase:'qa-ready',work:0};
    if(j.phase==='packing'){releases.push('Подарок '+j.id+' упакован.');return {...j,phase:'packed',work:0};}
    const result=inspect(j);
    if(result.errors.length) {
      releases.push('QA вернул '+j.id+' на сборку.');
      return {...j,phase:'draft',work:0,...result,corrections:j.corrections+1};
    }
    releases.push('Проверка '+j.id+' прошла. Качество: '+Math.round(result.quality*100)+'%.');
    return {...j,phase:lvl(s,'pack')===3?'packing':'checked',work:lvl(s,'pack')===3?stationSeconds(s,j,'pack'):0,...result};
  })};
  for(const note of releases) s=withLog(s,note);
  for (const j of s.jobs) if(j.due<=s.now && j.phase!=='sent' && j.phase!=='expired') s=expire(s,j);
  if(s.now>=cfg.seconds)return {...s,status:'done'};
  return endCheck(s);
}
export function updateFactory(s:FactoryState,a:Action):FactoryState {
  if(a.type==='pause'&&s.status==='playing')return {...s,status:'paused'};
  if(a.type==='resume'&&s.status==='paused')return {...s,status:'playing'};
  if(s.status!=='playing')return s;
  if(a.type==='tick') {
    if(!Number.isFinite(a.dt)||a.dt<=0)return s;
    let v=s, remainder=Math.min(a.dt,300);
    while(remainder>1e-6&&v.status==='playing') {const f=Math.min(remainder,.25); v=tick(v,f); remainder-=f;}
    return v;
  }
  if(a.type==='coffee')return s.usedCoffee||!lvl(s,'coffee')?s:withLog({...s,usedCoffee:true,coffeeUntil:s.now+5*(lvl(s,'coffee')+1)},'Горячий кофе: станции работают вдвое быстрее.');
  if (a.type==='pause'||a.type==='resume'||!('job' in a))return s;
  const j=visibleJobs(s).find(x=>x.id===a.job);
  if(!j)return s;
  if(a.type==='send') {
    if(j.phase!=='packed')return s;
    const o=configFor(j), left=Math.min(1,Math.max(0,(j.due-s.now)/Math.max(1,j.due-j.at)));
    const combo=s.combo+1, multiplier=Math.min(3,1+.2*Math.floor(s.combo/2));
    const points=Math.floor(orderPoints[o.difficulty]*(1+.5*left+.3*j.quality)*multiplier);
    const gears=orderGears[o.difficulty]+(j.quality>=.95?2:0);
    const sent=s.sent+1;
    return endCheck(withLog({
      ...oneJob(s,{...j,phase:'sent'}),sent,combo,peakCombo:Math.max(s.peakCombo,combo),
      score:s.score+points,quality:s.quality+j.quality,gears:s.gears+gears,
      clean:s.clean||j.corrections===0,pixel:s.pixel||j.quality===1,
    },`${j.id} · +${points} очков, +${gears} гаек. ${RELEASE_REPLY[(sent-1)%RELEASE_REPLY.length]}`));
  }
  if (a.type==='station') {
    if(j.phase!==START_PHASE[a.station])return s;
    if(a.station==='assembly'&&!j.items.length)return withLog(s,'На станцию сборки нужно положить хотя бы один компонент.');
    if(a.station==='qa'&&s.now<s.outageUntil)return withLog(s,'Станция QA пока недоступна.');
    if(s.jobs.filter(x=>inStation(x.phase)).length>=slotsFor(s.stage,lvl(s,'belt')))return withLog(s,'Конвейеры заняты. Пока можно редактировать другие заказы.');
    return oneJob(s,{...j,phase:phaseFor[a.station],work:stationSeconds(s,j,a.station)});
  }
  if(a.type==='edit' && (j.phase==='checked'||j.phase==='qa-ready'))return oneJob(s,{...j,phase:'draft',work:0,notes:[]});
  if(j.phase!=='draft')return s;
  if(a.type==='add') {
    const part=componentById[a.part];
    if(!part||j.items.length>=10||(part.system??0)>lvl(s,'system'))return s;
    return oneJob(s,{...j,items:[...j.items,a.part]});
  }
  if(a.type==='remove' && Number.isInteger(a.index))return oneJob(s,{...j,items:j.items.filter((_,i)=>i!==a.index)});
  if(a.type==='move' && Number.isInteger(a.index) && [1,-1].includes(a.delta??0)){
    const index=a.index, swap=index+(a.delta??0), items=[...j.items];
    if (index<0||index>=items.length||swap<0||swap>=items.length) return s;
    [items[index],items[swap]]=[items[swap],items[index]];
    return oneJob(s,{...j,items});
  }
  if(a.type==='set') {
    if(a.key==='spacing'&&![8,16,24].includes(a.value as number))return s;
    if(a.key==='layout'&&a.value!=='stack'&&a.value!=='split')return s;
    if(!['spacing','layout'].includes(a.key)&&typeof a.value!=='boolean')return s;
    return oneJob(s,{...j,[a.key]:a.value});
  }
  return s;
}
export function restoreFactory(value:unknown):FactoryState|null {
  if(!value||typeof value!=='object')return null;
  const v=value as FactoryState;
  if(v.version!==1||!Number.isInteger(v.stage)||!shifts[v.stage]||!['playing','paused','done'].includes(v.status)||typeof v.runId!=='string')return null;
  if(!Number.isFinite(v.now)||v.now<0||v.now>shifts[v.stage].seconds||!v.upgrades||!Array.isArray(v.log)||!Array.isArray(v.jobs)||v.jobs.length!==shifts[v.stage].orderIDs.length)return null;
  if(v.jobs.some(j=>!j||typeof j.id!=='string'||!orders[j.order]||!Array.isArray(j.errors)||!Array.isArray(j.notes)||!Array.isArray(j.items)||j.items.some(i=>!catalogue.some(c=>c.id===i))))return null;
  return v.status==='playing'?{...v,status:'paused'}:v;
}
