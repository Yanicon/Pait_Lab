export type Role = 'local' | 'pickup' | 'parent' | 'child' | 'abroad';
export const ROLE_LABEL: Record<Role, string> = {local:'обычный заказ',pickup:'самовывоз',parent:'взрослый',child:'ребёнок',abroad:'за границу'};
export type Persona = 'hurry' | 'snow' | 'deer' | 'loyal' | 'new';
export const PERSONAS: Record<Persona,{label:string; patience:number; speed:number; risk:number}> = {
  hurry:{label:'Торопливый эльф',patience:8,speed:.88,risk:.94},
  snow:{label:'Забывчивый снеговик',patience:18,speed:1.04,risk:1},
  deer:{label:'Невнимательный олень',patience:16,speed:1.03,risk:1.55},
  loyal:{label:'Постоянный клиент',patience:21,speed:.93,risk:.82},
  new:{label:'Новый покупатель',patience:15,speed:1.12,risk:1.34},
};
export const STATIONS = {
  start:{label:'Вход',short:'Вход',service:.6,capacity:16,error:0,dye:'#455f68'},
  letter:{label:'Письмо',short:'Письмо',service:2.4,capacity:6,error:0,dye:'#9b5854'},
  stamp:{label:'Бюро печатей',short:'Печати',service:16,capacity:1,error:.18,dye:'#666781'},
  catalog:{label:'Каталог',short:'Каталог',service:4,capacity:5,error:.04,dye:'#456653'},
  search:{label:'Поиск',short:'Поиск',service:10,capacity:2,error:.18,dye:'#677c92'},
  gift:{label:'Выбор подарка',short:'Подарок',service:5,capacity:5,error:.06,dye:'#a55c4a'},
  login:{label:'Регистрация',short:'Вход в учётку',service:9,capacity:2,error:.17,dye:'#7b5f74'},
  sms:{label:'Код SMS',short:'Код SMS',service:12,capacity:2,error:.24,dye:'#526f84'},
  email:{label:'Контакты',short:'Контакты',service:5,capacity:4,error:.10,dye:'#518177'},
  address:{label:'Адрес',short:'Адрес',service:7,capacity:4,error:.11,dye:'#52806a'},
  review:{label:'Проверка',short:'Проверка',service:4,capacity:5,error:.06,dye:'#607e8e'},
  pay:{label:'Оплата',short:'Оплата',service:6,capacity:4,error:.10,dye:'#9e7660'},
  delivery:{label:'Доставка',short:'Доставка',service:6,capacity:5,error:.06,dye:'#537867'},
  return:{label:'Заявка на возврат',short:'Возврат',service:5,capacity:5,error:.10,dye:'#a16b74'},
  form:{label:'Анкета',short:'Анкета',service:12,capacity:2,error:.19,dye:'#746982'},
  refund:{label:'Подтверждение возврата',short:'Возмещение',service:6,capacity:5,error:.07,dye:'#9a7661'},
  support:{label:'Поддержка',short:'Поддержка',service:18,capacity:1,error:.12,dye:'#98635a'},
  bundle:{label:'Разделить подарки',short:'Разделение',service:6,capacity:4,error:.12,dye:'#9a6f42'},
  pickup:{label:'Пункт выдачи',short:'Самовывоз',service:4,capacity:5,error:.06,dye:'#5d758c'},
  consent:{label:'Согласие взрослого',short:'Согласие',service:6,capacity:5,error:.09,dye:'#a07355'},
  customs:{label:'Таможенные данные',short:'Таможня',service:8,capacity:3,error:.14,dye:'#68778b'},
  captcha:{label:'Капча',short:'Капча',service:13,capacity:2,error:.23,dye:'#825966'},
  finish:{label:'Финиш',short:'Финиш',service:1,capacity:16,error:0,dye:'#74905d'},
} satisfies Record<string,{label:string;short:string;service:number;capacity:number;error:number;dye:string}>;
export type Kind = keyof typeof STATIONS;
export type Pattern = 'hint'|'fill'|'save'|'capacity';
export const PATTERNS: Record<Pattern,{label:string; description:string}> = {
  hint:{label:'Подсказка',description:'Снижает риск ошибки, особенно для новых покупателей и оленей.'},
  fill:{label:'Автозаполнение',description:'Ускоряет ввод; особенно помогает постоянным покупателям.'},
  save:{label:'Автосохранение',description:'Сохраняет шаги снеговика при сбое.'},
  capacity:{label:'Второе окно',description:'Открывает ещё два окна обслуживания на станции.'},
};

export type Station = {id:string; kinds:Kind[]; x:number; y:number; patterns:Pattern[]};
export type Track = {from:string; to:string; role?:Role};
export type Graph = {nodes:Station[]; edges:Track[]};
export type Move = {type:'link'|'unlink'; edge:Track}|{type:'remove'; id:string}|{type:'merge'; from:string;to:string}|{type:'pattern'; id:string; pattern:Pattern};
export type Level = {name:string; brief:string; seed:number; population:number; arrival:number; roles:Role[];
  needs:Partial<Record<Role,Kind[]>>; graph:Graph; patterns:Pattern[]; threshold:[number,number,number,number]; budget:number; reference:Move[]};

export function labelStation(n:Station) {return n.kinds.map(k=>STATIONS[k].short).join(' + ')}
export function moveCost(m:Move){return m.type==='merge'||m.type==='pattern'?2:1;}
const same=(a:Track,b:Track)=>a.from===b.from&&a.to===b.to&&a.role===b.role;
export function isAnchor(n:Station){return n.kinds.some(k=>k==='start'||k==='finish');}
export function lockReasons(level:Level,n:Station) {
  return level.roles.filter((r)=>level.needs[r]?.some(k=>n.kinds.includes(k)));
}
export function applyMove(level:Level, g:Graph, m:Move): {graph?:Graph; error?:string} {
  const err=(error:string)=>({error});
  const get=(id:string)=>g.nodes.find(n=>n.id===id);
  if (m.type==='link' || m.type==='unlink') {
    const {edge}=m;
    const a=get(edge.from), b=get(edge.to), match=g.edges.some(e=>same(e,edge));
    if (!a||!b || a.id===b.id) return err('Укажи две разные существующие станции.');
    if (m.type==='unlink') return match ? {graph:{...g,edges:g.edges.filter(e=>!same(e,edge))}} : err('Такой связи нет.');
    if (a.kinds.includes('finish')||b.kinds.includes('start')) return err('У входа нет входящих путей, а от финиша нельзя отправлять поезд дальше.');
    if (match || g.edges.some(e=>e.from===a.id&&e.to===b.id&&(!e.role||!edge.role))) return err('Между этими станциями есть такой маршрут.');
    if (edge.role&&!level.roles.includes(edge.role)) return err('На этом уровне нет такой аудитории.');
    return {graph:{...g,edges:[...g.edges,edge]}};
  }
  if(m.type==='remove'){
    const n=get(m.id);
    if(!n||isAnchor(n)) return err('Вход и финиш удалять нельзя.');
    if(lockReasons(level,n).length) return err('Эта станция выполняет обязательный шаг.');
    return {graph:{nodes:g.nodes.filter(o=>o.id!==n.id),edges:g.edges.filter(e=>e.from!==n.id&&e.to!==n.id)}};
  }
  if(m.type==='pattern'){
    const n=get(m.id);
    if(!n||isAnchor(n)||!level.patterns.includes(m.pattern)||n.patterns.includes(m.pattern)) return err('Это улучшение здесь недоступно или уже установлено.');
    return {graph:{...g,nodes:g.nodes.map(o=>o.id===n.id?{...o,patterns:[...o.patterns,m.pattern]}:o)}};
  }
  if(m.type!=='merge') return err('Неизвестный ход.');
  const a=get(m.from), b=get(m.to);
  if(!a||!b||a.id===b.id||isAnchor(a)||isAnchor(b)||a.kinds.length+b.kinds.length>3) return err('Объединять можно до трёх действий без входа или финиша.');
  // Без развилок перед B или после A: объединение не меняет доступность и не создаёт проходов.
  const forward=g.edges.filter(e=>e.from===a.id);
  if(forward.length!==1||forward[0].to!==b.id||forward[0].role||g.edges.filter(e=>e.to===b.id).length!==1) return err('Объединяются только соседние станции на общей линии без развилки между ними.');
  const combined:Station={...a,x:(a.x+b.x)/2,y:(a.y+b.y)/2,kinds:[...a.kinds,...b.kinds],patterns:[...new Set([...a.patterns,...b.patterns])]};
  return {graph:{nodes:g.nodes.filter(n=>n.id!==b.id).map(n=>n.id===a.id?combined:n),
    edges:g.edges.filter(e=>e.from!==a.id).map(e=>({...e,from:e.from===b.id?a.id:e.from,to:e.to===b.id?a.id:e.to}))}};
}

class Heap<T>{
  private a:[number,number,T][]=[];private seq=0;
  push(k:number,v:T){const a=this.a,x:[number,number,T]=[k,this.seq++,v];let i=a.length;a.push(x);
    while(i>0){const j=(i-1)>>1;if(!Heap.less(x,a[j])) break;a[i]=a[j];i=j;}a[i]=x;}
  private static less<T>(a:[number,number,T],b:[number,number,T]){return a[0]<b[0]||(a[0]===b[0]&&a[1]<b[1]);}
  pop(){const a=this.a,r=a[0],x=a.pop();if(!r||!x)return undefined;if(a.length){let i=0;
    for(;;){let j=i*2+1;if(j>=a.length)break;if(j+1<a.length&&Heap.less(a[j+1],a[j]))j++;
      if(!Heap.less(a[j],x))break;a[i]=a[j];i=j;}a[i]=x;}return r;}
}
function uniform(seed:number, ...parts:(string|number)[]){
  let h=(seed^0x9e3779b9)>>>0;
  for(const p of parts){for(const c of String(p)){h=Math.imul(h^c.charCodeAt(0),0x01000193);}}
  h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);return ((h^(h>>>16))>>>0)/4294967296;
}

function advance(needs:Kind[], achieved:number, n:Station){
  let k=achieved;
  for(const v of n.kinds){const i=needs.indexOf(v); if(i===k&&i>=0)k++;else if(i>k)return -1;}
  return k;
}
const trip=(a:Station,b:Station)=>.65+Math.hypot(a.x-b.x,a.y-b.y)*.027;
function service(n:Station){return Math.max(.45,n.kinds.reduce((s,k)=>s+STATIONS[k].service,0)-(n.kinds.length-1)*1.6);}
function capacity(n:Station){return Math.min(...n.kinds.map(k=>STATIONS[k].capacity))+(n.patterns.includes('capacity')?2:0);}
function risk(n:Station){return Math.max(...n.kinds.map(k=>STATIONS[k].error))+(n.kinds.length-1)*.025;}
export function stationStats(n:Station){return {service:service(n),capacity:capacity(n),risk:risk(n)};}

function plan(g:Graph, source:string, attained:number, role:Role, needs:Kind[], congestion:(id:string)=>number=()=>0){
  const node=new Map(g.nodes.map(n=>[n.id,n]));
  const heap=new Heap<{id:string;k:number;first?:string}>(), best=new Map<string,number>();
  heap.push(0,{id:source,k:attained});
  while(true){
    const row=heap.pop();if(!row)return undefined;
    const [cost,,current]=row,key=current.id+'/'+current.k;
    if((best.get(key)??Infinity)<=cost)continue;
    best.set(key,cost);
    if(current.id==='finish'&&current.k===needs.length)return current.first??'finish';
    const a=node.get(current.id);if(!a)continue;
    for(const edge of g.edges){
      if(edge.from!==current.id||(edge.role&&edge.role!==role))continue;
      const b=node.get(edge.to);if(!b)continue;
      const k=advance(needs,current.k,b);if(k<0 || (b.id==='finish'&&k<needs.length))continue;
      heap.push(cost+trip(a,b)+service(b)+congestion(b.id),{id:b.id,k,first:current.first??b.id});
    }
  }
}

export function validateGraph(level:Level, graph:Graph){
  const invalid=level.roles.filter(role=>!plan(graph,'start',0,role,level.needs[role]??[]));
  const disconnected=graph.nodes.filter(n=>!isAnchor(n)&&!graph.edges.some(e=>e.to===n.id)).map(n=>n.id);
  return {invalid, disconnected};
}
export function replayMoves(level:Level,moves:Move[]){
  let graph=level.graph,spent=0;
  for(const move of moves){spent+=moveCost(move);if(spent>level.budget)return {graph,spent,error:'Закончился бюджет правок.'};
    const next=applyMove(level,graph,move);if(!next.graph)return {graph,spent,error:next.error};graph=next.graph;}
  return {graph,spent};
}

type Mean = {sum:number; n:number};
const mean=(a:Mean)=>a.n?a.sum/a.n:0;
export type Failure = 'queue'|'error'|'blocked'|'timeout';
export const FAILURE_LABEL:Record<Failure,string>={queue:'ушли из очереди',error:'не прошли шаг после ошибки',blocked:'не нашли рабочий путь',timeout:'не успели завершить заказ'};
type Agent = {id:number; persona:Persona; role:Role; arrived:number; patience:number; k:number;
  retries:number; visits:number; forgotten:boolean; active:boolean; finish?:number; reason?:Failure};
export type RailJourney = {id:number;persona:Persona;from:string;to:string;start:number;end:number};
export type QueueVisit = {id:number;persona:Persona;node:string;start:number;end:number};
export type EventRecord = {t:number;kind:'arrive'|'delivered'|Failure;id:number;node:string};
type Waiting={a:Agent;since:number;expires:number;visit?:QueueVisit};
type Queue={items:Waiting[];busy:number;max:number;done:number;errors:number;abandoned:number;wait:Mean};
type SimEvent = {type:'arrive'|'done'|'leave'; a:Agent; node:string; since?:number};
export type Simulation = {
  population:number; delivered:number; conversion:number; average:number|null; averageWait:number;
  reasons:Record<Failure,number>; bottlenecks:{id:string;max:number;wait:number;errors:number;abandoned:number}[];
  travel:RailJourney[]; waits:QueueVisit[]; events:EventRecord[]; duration:number;
  roles:{role:Role;total:number;delivered:number}[];
};

export function simulate(level:Level,g:Graph):Simulation{
  const heap=new Heap<SimEvent>(), agents:Agent[]=[], travel:RailJourney[]=[], waits:QueueVisit[]=[], events:EventRecord[]=[];
  const station=new Map(g.nodes.map(n=>[n.id,n]));
  const queues=new Map(g.nodes.map(n=>[n.id,{items:[],busy:0,max:0,done:0,errors:0,abandoned:0,wait:{sum:0,n:0}} as Queue]));
  const reasons:Record<Failure,number>={queue:0,error:0,blocked:0,timeout:0};
  let spawnedAt=0, end=0;
  const P=Object.keys(PERSONAS) as Persona[];
  for(let id=0;id<level.population;id++){
    const persona=P[Math.floor(uniform(level.seed,id,'persona')*5)];
    const role=level.roles[id%level.roles.length]; // all configured roles are represented in every repeat
    spawnedAt+=level.arrival*(.54+uniform(level.seed,id,'arrival')*.96);
    const a:Agent={id,persona,role,arrived:spawnedAt,patience:PERSONAS[persona].patience*(.82+uniform(level.seed,id,'patience')*.5),
      k:0,retries:0,visits:0,forgotten:false,active:true};
    agents.push(a);heap.push(spawnedAt,{type:'arrive',a,node:'start'});
  }
  function finish(a:Agent,t:number,node:string,reason?:Failure){
    a.active=false;end=Math.max(t,end);
    if(reason){a.reason=reason;reasons[reason]++;}else a.finish=t;
    events.push({t,node,kind:reason??'delivered',id:a.id});
  }
  const estimate=(id:string)=>{const n=station.get(id),q=queues.get(id);return n&&q?q.items.length/capacity(n)*service(n):0;};
  function next(a:Agent,from:Station,t:number,target:string){
    const dest=station.get(target);if(!dest)return finish(a,t,from.id,'blocked');
    const end=t+trip(from,dest)*PERSONAS[a.persona].speed;
    travel.push({id:a.id,persona:a.persona,from:from.id,to:target,start:t,end});
    heap.push(end,{type:'arrive',a,node:target});
  }
  function dispatch(n:Station,q:Queue,t:number){
    while(q.items.length&&q.busy<capacity(n)){
      const row=q.items.shift()!,a=row.a;
      if(row.visit)row.visit.end=t;
      if(!a.active)continue;
      if(row.expires<t){q.abandoned++;q.wait.sum+=t-row.since;q.wait.n++;finish(a,t,n.id,'queue');continue;}
      const elapsed=t-row.since;
      a.patience-=elapsed;q.wait.sum+=elapsed;q.wait.n++;
      const fill=n.patterns.includes('fill')?(a.persona==='loyal'?.55:.71):1;
      const speed=(.8+uniform(level.seed,a.id,n.id,a.visits,'speed')*.36)*PERSONAS[a.persona].speed;
      let duration=service(n)*speed*fill;
      if(n.patterns.includes('hint')&&(a.persona==='new'||a.persona==='deer'))duration*=.91;
      q.busy++;heap.push(t+duration,{type:'done',a,node:n.id,since:row.since});
    }
  }
  while(true){
    const row=heap.pop();if(!row)break;
    const [t,,event]=row,n=station.get(event.node),q=queues.get(event.node),a=event.a;
    if(!n||!q)continue;
    if(event.type==='done')q.busy=Math.max(0,q.busy-1);
    if(!a.active){if(event.type==='done')dispatch(n,q,t);continue;}
    const needs=level.needs[a.role]??[];
    if(event.type==='leave'){
      const i=q.items.findIndex(r=>r.a===a&&r.since===event.since);
      if(i<0)continue;
      const [old]=q.items.splice(i,1);if(old.visit)old.visit.end=t;
      q.abandoned++;q.wait.sum+=t-old.since;q.wait.n++;finish(a,t,n.id,'queue');dispatch(n,q,t);continue;
    }
    if(t-a.arrived>Math.max(58,level.threshold[2]*2.8) || a.visits>=38){
      finish(a,t,n.id,'timeout');dispatch(n,q,t);continue;
    }
    if(event.type==='arrive'){
      if(n.id==='start'&&a.visits===0)events.push({t,node:n.id,kind:'arrive',id:a.id});
      if(n.id==='start' && !plan(g,'start',a.k,a.role,needs)){
        finish(a,t,n.id,'blocked');continue;
      }
      const expires=t+Math.max(0,a.patience);
      const waiting:Waiting={a,since:t,expires};q.items.push(waiting);
      if(q.items.length>Math.max(0,capacity(n)-q.busy)){
        const visit:QueueVisit={id:a.id,persona:a.persona,node:n.id,start:t,end:expires};
        waits.push(visit);waiting.visit=visit;
      }
      dispatch(n,q,t);q.max=Math.max(q.max,q.items.length);
      heap.push(expires+1e-5,{type:'leave',a,node:n.id,since:t});
      continue;
    }
    a.visits++;
    const persona=PERSONAS[a.persona];
    const hint=n.patterns.includes('hint')?(a.persona==='new'||a.persona==='deer'?.30:.59):1;
    const fill=n.patterns.includes('fill')?(a.persona==='loyal'?.45:.76):1;
    const errorChance=Math.min(.70,risk(n)*hint*fill*persona.risk);
    if(uniform(level.seed,a.id,n.id,a.visits,'error')<errorChance){
      q.errors++;
      a.retries++;
      if(a.retries>=3 || a.patience<=1){
        finish(a,t,n.id,'error');
      }else if(a.persona==='snow'&&!n.patterns.includes('save')&&!a.forgotten&&a.k>0&&uniform(level.seed,a.id,n.id,a.visits,'forget')<.58){
        a.k=0;a.forgotten=true;a.patience-=1.1;next(a,n,t,'start');
      }else{
        a.patience-=.6;heap.push(t+1,{type:'arrive',a,node:n.id});
      }
    }else{
      q.done++;
      const k=advance(needs,a.k,n);
      if(k<0){finish(a,t,n.id,'blocked');}
      else{
        a.k=k;
        if(n.id==='finish')finish(a,t,n.id,a.k===needs.length?undefined:'blocked');
        else{
          const target=plan(g,n.id,a.k,a.role,needs,estimate);
          if(!target)finish(a,t,n.id,'blocked');
          else next(a,n,t,target);
        }
      }
    }
    dispatch(n,q,t);
  }
  const delivered=agents.filter(a=>a.finish!==undefined);
  const overall:Mean={n:0,sum:0};for(const q of queues.values()){overall.n+=q.wait.n;overall.sum+=q.wait.sum;}
  return {
    population:agents.length,delivered:delivered.length,conversion:100*delivered.length/agents.length,
    average:delivered.length?delivered.reduce((s,a)=>s+(a.finish!-a.arrived),0)/delivered.length:null,
    averageWait:mean(overall),reasons,
    bottlenecks:[...queues].map(([id,q])=>({id,max:q.max,wait:mean(q.wait),errors:q.errors,abandoned:q.abandoned})).sort((a,b)=>b.abandoned-a.abandoned||b.wait-a.wait),
    travel,waits,events,duration:end,
    roles:level.roles.map(role=>({role,total:agents.filter(a=>a.role===role).length,delivered:delivered.filter(a=>a.role===role).length})),
  };
}

export function simulateRating(level:Level,s:Simulation,spent:number,invalid:Role[]){
  const [min,better,seconds,actions]=level.threshold;
  if(invalid.length||s.conversion<min)return 0;
  if(s.conversion<better)return 1;
  return s.average!==null&&s.average<=seconds&&spent<=actions?3:2;
}

export function uxAwards(stage:number, stars:number, s:Simulation, limitSeconds:number){
  return [
    ...(stage===0&&stars===3?['ux_first_three']:[]),
    ...(stage===4&&stars>=1&&s.average!==null&&s.average<=limitSeconds?['ux_return_time']:[]),
    ...(s.population>=50&&s.delivered===s.population?['ux_perfect_delivery']:[]),
    ...(stage===9&&stars===3?['ux_final_three']:[]),
  ];
}
