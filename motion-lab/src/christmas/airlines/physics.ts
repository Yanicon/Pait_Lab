export type UpgradeId = 'power'|'speed'|'sliding';
export type Upgrades = Record<UpgradeId,number>;
export const PRICES = [0,0,50,80,120,180,260,370,520,720,1000] as const;
export const STEP = 1/120;
export const RELEASE_DISTANCE = 5000;
export const START:Upgrades = {power:1,speed:1,sliding:1};
export const MISSIONS = [
  ['Первый handoff',100,'Совершите прыжок'],
  ['Макет покинул Figma',250,'Соберите 10 монет'],
  ['Первые правки',500,'Обойдите три препятствия'],
  ['На согласовании',750,'Поймайте два ускорителя'],
  ['Передали аналитику',1000,'Соберите 30 монет'],
  ['В спринте',1500,'Перепрыгните Legacy'],
  ['Почти разработали',2000,'Поймайте пять ускорителей'],
  ['На тестировании',3000,'Соберите 60 монет'],
  ['Релиз-кандидат',4000,'Не более трёх столкновений'],
  ['Production',5000,'На финише скорость не ниже 5 м/с'],
] as const;
export const BIOMES = [
  {from:0,name:'Дизайн-отдел',sky:'#c7e0e9',horizon:'#f8eadd',mount:'#a4bdc7',trees:'#47635e',snow:'#f5f1e8',surface:'snow'},
  {from:250,name:'Лес правок',sky:'#bad5d5',horizon:'#dee9db',mount:'#91b5aa',trees:'#476b58',snow:'#f2eee4',surface:'snow'},
  {from:750,name:'Болото аналитики',sky:'#c5d5e0',horizon:'#e3ddd7',mount:'#949fa9',trees:'#51676b',snow:'#c9d6db',surface:'wetSnow'},
  {from:1500,name:'Долина разработки',sky:'#afc8dc',horizon:'#ddedee',mount:'#7699af',trees:'#365b69',snow:'#dbeaf3',surface:'ice'},
  {from:2500,name:'Горы Legacy',sky:'#aab9cf',horizon:'#ecdcd5',mount:'#7e859f',trees:'#50536a',snow:'#e2e4eb',surface:'legacy'},
  {from:3500,name:'Коридор согласований',sky:'#b8a7c3',horizon:'#ffdfbc',mount:'#807b97',trees:'#4b495f',snow:'#efe9e5',surface:'ice'},
  {from:5000,name:'Production',sky:'#60788d',horizon:'#ffd79e',mount:'#516f83',trees:'#294c4a',snow:'#e8edf2',surface:'snow'},
] as const;
export type Biome = typeof BIOMES[number];
export function biomeAt(x:number):Biome { for(let i=BIOMES.length-1;i>=0;i--)if(x>=BIOMES[i].from)return BIOMES[i];return BIOMES[0]; }
export const powerVelocity=(level:number)=>30+4*(level-1);
export const speedCap=(level:number)=>40+4*(level-1);
export const slideEfficiency=(level:number)=>.15+.05*(level-1);
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const sin=Math.sin;
export function ground(x:number) {
  const edge=clamp(x/50,0,1);
  // Long shallow transitions with local rolling terrain and continuously varying slopes.
  return edge*(1.15*sin(x*.016)+.48*sin(x*.039)+1.2*sin(x*.004)) +
    (x>2500&&x<3500?2.3*sin((x-2500)*Math.PI/1000)*sin(x*.013):0);
}
export function surfaceAt(x:number) {
  const s=biomeAt(x).surface, i=Math.floor(x/66)%6;
  return i===2 || (s==='legacy'&&i===4) ? 'ice' : s;
}
export type Bonus='coffee'|'layout'|'approved'|'spring'|'deer'|'shield';
export type Obstacle='product'|'bug'|'analyst'|'legacy'|'grinch'|'wall'|'docs'|'drift'|'server';
export type Kind=Bonus|Obstacle|'coin'|'largeCoin'|'gold';
export const BONUS: readonly Bonus[]=['coffee','layout','approved','spring','deer','shield'];
export const OBSTACLES: readonly Obstacle[]=['product','bug','analyst','legacy','grinch','wall','docs','drift','server'];
export const isObstacle=(k:Kind):k is Obstacle=>(OBSTACLES as readonly string[]).includes(k);
export const NAMES:Record<Kind,string>={coffee:'Кофе разработчика · +1 прыжок',layout:'Auto Layout · разгон',approved:'Согласовано! · разгон',spring:'Трамплин дизайн-системы',deer:'Олень · разгон и прыжок',shield:'Новогоднее чудо · щит',product:'Тут буквально на пять минут',bug:'У меня локально работает',analyst:'А где это в требованиях?',legacy:'Это нельзя трогать с 2014 года',grinch:'Давайте немного повау',wall:'Ждём ответ от ещё пяти человек',docs:'Эта гора документации важнее релиза',drift:'Правки занесло снегом',server:'Сервер ушёл на каникулы',coin:'+1 монета',largeCoin:'+5 монет',gold:'+10 монет'};
export type Item={id:string; kind:Kind; x:number; y:number; half:number; height:number};
const rand=(x:number)=>{x^=x>>>16;x=Math.imul(x,0x7feb352d);x^=x>>>15;x=Math.imul(x,0x846ca68b);return ((x^(x>>>16))>>>0)/4294967296;};
export type Track = {seed:number; endless:boolean; chunks:Map<number,Item[]>};
export const makeTrack=(seed:number,endless=false):Track=>({seed,endless,chunks:new Map()});
const trackLimit=RELEASE_DISTANCE;
// Curated cells provide a readable low lane and a higher-risk jump lane.
// Mirroring position offsets with a seed varies timing without blocking both lanes.
export function chunk(track:Track,i:number):Item[] {
  const hit=track.chunks.get(i);if(hit)return hit;
  if(i<0||(!track.endless&&i*100>trackLimit+25))return [];
  const x=i*100, rr=(j:number)=>rand(track.seed+991*i+173*j);
  const items:Item[]=[];
  const put=(kind:Kind,at:number,y:number,half=1.6,height=1.7)=>items.push({id:i+'-'+items.length,kind,x:x+at,y,half,height});
  const base=(i%3)*1.5;
  if(i===0) {
    for(let n=0;n<6;n++)put(n===4?'largeCoin':'coin',14+n*9,13-1.6*n,2.4,2.8);
    put('coffee',26,5,3.8,4.5);put('layout',59,3.5,4,4);
    put('coffee',82,1.6,3,2.8);put('approved',96,2,3.5,2.5);
  } else {
    const shift=rr(1)*4-2;
    for(let n=0;n<5;n++) {
      put(n===2 ? 'largeCoin':'coin',8+n*7+shift,1.25,2.2,1.3);
      if(n<4)put(n===2&&i%3===0?'gold':'coin',17+n*7+shift,8+base+n*.8,1.8,1.6);
    }
    const fast= i%6===4?'deer':i%4===0?'approved':'layout';
    // Short, readable gaps. Overlap is deliberately avoided so no accidental chain stacking.
    put(fast,22+shift,1.7,3.6,2.2);
    put(i%7===5?'shield':'coffee',40+shift,1.9,3.3,1.8);
    if(i<52||i%4!==1)put(i%5===3?'spring':i%2===0?'approved':'layout',72+shift,2.1,3.6,2.4);
    if(i<52||i%5!==3)put(i%5===3?'approved':'layout',93+shift,1.9,3.4,2.1);
    put(i%7===2?'deer':'layout',52+shift,10.5+base,2.1,2.7);
    if(i===13)put('legacy',56+shift,1.6,2.2,1.65);
    else if(i%12===6)put('bug',56+shift,1.35,2.1,1.5);
    else if(i%4===0 || i>=50)put(OBSTACLES[(i>=50?i+2:i)%6],55+shift,i%3===0?2:17,2.25,i%3===0?2:3.5);
    else put(i%3===0?'bug':i>6&&i%7===1?'docs':i>6&&i%7===2?'drift':i>14&&i%7===4?'server':'product',56+shift,12.0+i%3*3,2.0,2.2);
    if(i>8 && i%5===2)put('wall',84+shift,i%10===2?14:2.1,2.0,1.8);
  }
  items.sort((a,b)=>a.x-b.x); track.chunks.set(i,items);return items;
}
export type Stats={distance:number; velocity:number; maxSpeed:number; maxHeight:number; jumps:number; coins:number; boosts:number; bumps:number; bugs:number; avoids:number; legacy:number; cups:number; glide:number};
type RunEvent={time:number; kind:Kind|'jump'|'biome'; message:string; x:number; y:number};
export type Run={x:number;y:number;vx:number;vy:number;elapsed:number;angle:number;quality:number;charges:number;cooldown:number;shield:number;immune:number;cap:number;grounded:boolean;idle:number;done:boolean;release:boolean;track:Track;upgrades:Upgrades;stats:Stats;marks:number[];events:RunEvent[];hit:Set<string>;crossed:Set<string>;lastCause:string;lastImpact:number;lastBiome:Biome};
export function createRun(angle:number,quality:number,upgrades:Upgrades,seed:number,endless=false):Run {
  angle=clamp(angle,15,60);quality=clamp(quality,0,1);
  const v=powerVelocity(upgrades.power)*(.45+.55*quality);
  const a=angle*Math.PI/180,vx=v*Math.cos(a);
  return {x:0,y:1.55,vx,vy:v*Math.sin(a),elapsed:0,angle,quality,charges:3,cooldown:0,shield:0,immune:0,cap:Math.max(vx,speedCap(upgrades.speed)),grounded:false,idle:0,done:false,release:false,track:makeTrack(seed,endless),upgrades,stats:{distance:0,velocity:vx,maxSpeed:vx,maxHeight:1.55,jumps:0,coins:0,boosts:0,bumps:0,bugs:0,avoids:0,legacy:0,cups:0,glide:0},marks:Array(10).fill(0),events:[],hit:new Set(),crossed:new Set(),lastCause:'Макет потерял скорость',lastImpact:-Infinity,lastBiome:BIOMES[0]};
}
function announce(r:Run,kind:RunEvent['kind'],message:string){r.events.push({time:r.elapsed,kind,message,x:r.x,y:r.y});if(r.events.length>18)r.events.shift();}
export function tryJump(r:Run):boolean {
  if(r.done||r.charges<1||r.cooldown>1e-5)return false;
  r.charges--;r.cooldown=.7;r.vy=Math.min(18,Math.max(0,r.vy)+9);r.vx*=.95;r.grounded=false;r.stats.jumps++;
  announce(r,'jump',r.stats.jumps===1?'На чистом энтузиазме':'Прыжок · заряд израсходован');return true;
}
const slowdown:Record<Obstacle,number>={product:.8,bug:.85,analyst:.7,legacy:.55,grinch:.65,wall:.4,docs:.8,drift:.8,server:.8};
const coeff={snow:1,ice:.35,wetSnow:1.5,legacy:2.2};
function effect(r:Run,item:Item) {
  const k=item.kind;
  if(isObstacle(k)) {
    if(r.shield>0){announce(r,k,'Щит защитил макет');return;}
    if(r.immune>0)return;
    r.immune=.8;r.vx*=slowdown[k];r.stats.bumps++;r.lastCause=NAMES[k];r.lastImpact=r.x;
    if(k==='bug'){r.stats.bugs++;r.vy=Math.max(r.vy,3);r.grounded=false;}
    if(k==='grinch')r.charges=Math.max(0,r.charges-1);
  } else if(k==='coin'||k==='largeCoin'||k==='gold')r.stats.coins+=k==='gold'?10:k==='largeCoin'?5:1;
  else if(k==='coffee'){r.stats.cups++;r.charges=Math.min(3,r.charges+1);}
  else if(k==='shield')r.shield=6;
  else if(k==='spring'){r.vy=Math.max(r.vy,16);r.vx=Math.min(r.cap,1.13*r.vx);r.grounded=false;r.stats.boosts++;}
  else {
    r.vx=Math.min(r.cap,r.vx*(k==='layout'?1.25:k==='approved'?1.35:1.2));
    if(k==='deer')r.charges=Math.min(3,r.charges+1);
    r.stats.boosts++;
  }
  announce(r,k,NAMES[k]);
}
const conditions = (s:Stats)=>[s.jumps>=1,s.coins>=10,s.avoids>=3,s.boosts>=2,s.coins>=30,s.legacy>=1,s.boosts>=5,s.coins>=60,s.bumps<=3,s.velocity>=5];
export function crossedMarks(r:Run){if(r.track.endless)return;const yes=conditions(r.stats);
  MISSIONS.forEach((v,j)=>{if(!r.marks[j]&&r.x>=v[1])r.marks[j]=yes[j]?(r.quality>=.9&&r.stats.bumps<=3?3:2):1;});
}
export function tick(r:Run) {
  if(r.done)return;
  r.elapsed+=STEP;r.cooldown=Math.max(0,r.cooldown-STEP);r.immune=Math.max(0,r.immune-STEP);r.shield=Math.max(0,r.shield-STEP);
  const prevX=r.x, prevY=r.y, wasGround=r.grounded;
  if(r.grounded) {
    const slope=(ground(r.x+.5)-ground(r.x-.5));
    const a=8*(1-slideEfficiency(r.upgrades.sliding))*coeff[surfaceAt(r.x)]+12*slope;
    r.vx=clamp(r.vx-STEP*a,0,r.cap);
    r.x+=r.vx*STEP;r.y=ground(r.x)+1.05;r.vy=0;
    r.stats.glide+=r.x-prevX;
  } else {
    const drag=.08*(1-.045*(r.upgrades.speed-1));
    r.vx*=Math.exp(-drag*STEP);r.vy-=12*STEP;
    r.x+=r.vx*STEP;r.y+=r.vy*STEP;
    const floor=ground(r.x)+1.05;
    if(r.y<=floor) {
      const slope=ground(r.x+.5)-ground(r.x-.5);
      const n=(r.vy-r.vx*slope)/(1+slope*slope);
      r.y=floor;
      if(n<0){
        r.vx=clamp(r.vx+(1+.42)*n*slope,0,r.cap);
        r.vy=Math.max(0,r.vy-(1+.42)*n);
      }
      if(r.vy-r.vx*slope<2.1){r.grounded=true;r.vy=0;}
    }
  }
  for(let i=Math.floor((prevX-5)/100);i<=Math.floor((r.x+5)/100);i++)for(const item of chunk(r.track,i)){
    // Swept horizontal interval and vertical interpolation; fixed step bounds vertical travel.
    if(r.x>=item.x-item.half-.9&&prevX<=item.x+item.half+.9&&!r.hit.has(item.id)){
      const fraction=clamp((item.x-prevX)/Math.max(.00001,r.x-prevX),0,1);
      const y=prevY+(r.y-prevY)*fraction-ground(item.x);
      if(Math.abs(y-item.y)<=item.height+.65){r.hit.add(item.id);effect(r,item);}
    }
    if(isObstacle(item.kind)&&!r.crossed.has(item.id)&&r.x>=item.x+item.half+.9) {
      r.crossed.add(item.id);
      if(!r.hit.has(item.id)){r.stats.avoids++;if(item.kind==='legacy'&&!wasGround&&r.y-ground(r.x)>item.y+item.height)r.stats.legacy++;}
    }
  }
  if(r.track.chunks.size>16){const low=Math.floor(r.x/100)-6;for(const k of r.track.chunks.keys())if(k<low)r.track.chunks.delete(k);}
  r.stats.distance=r.x;r.stats.velocity=r.vx;r.stats.maxSpeed=Math.max(r.stats.maxSpeed,Math.hypot(r.vx,r.vy));r.stats.maxHeight=Math.max(r.stats.maxHeight,r.y-ground(r.x));
  crossedMarks(r);
  const biome=biomeAt(r.x);if(biome!==r.lastBiome){r.lastBiome=biome;announce(r,'biome',biome.name);}
  if(r.grounded&&r.vx<.5)r.idle+=STEP;else r.idle=0;
  if(!r.track.endless&&r.x>=RELEASE_DISTANCE){r.release=true;r.done=true;}
  else if(r.idle>=1){r.done=true;if(r.x-r.lastImpact>60)r.lastCause='Макет потерял скорость: '+r.lastBiome.name.toLowerCase();}
}
export const reward=(r:Run,paidRecord:number) => {
  const distance=Math.floor(r.stats.distance);
  const distanceCoins=Math.floor(distance/10);
  const record=distance>=paidRecord+10?20:0;
  return {distanceCoins, record, total:r.stats.coins+distanceCoins+record};
};
