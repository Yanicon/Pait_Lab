import { storage } from '../storage';
import { loadProgress, registeredPlayers } from './progress';
import type { ChristmasProgress } from './contract';

export type SenseResult = { score:number; maxGrid:number; wrong:number };
export type GuessRound = { target:string;guess:string|null;deltaE:number|null;score:number };
export type GessrResult = { score:number; rounds:GuessRound[] };
type ScoreBook<T> = { best:number; attempts:number; recent:T|null };
export type TownBook = { sense:ScoreBook<SenseResult>; gessr:ScoreBook<GessrResult>; mail:1|2|3|null; parcel:boolean };
const LIMIT=1_000_000;
const clamp = (n: unknown, max = LIMIT) => typeof n === 'number' && Number.isFinite(n) ? Math.min(max,Math.max(0,Math.floor(n))) : 0;
const record = (v:unknown):Record<string,unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string,unknown> : {};
const hex = (v:unknown):v is string => typeof v==='string' && /^#[0-9a-f]{6}$/i.test(v);
const key = (profile:string) => 'winter-town/score-v1/'+encodeURIComponent(profile);
const senseResult=(value:unknown):SenseResult=>{
  const data=record(value);
  return {score:clamp(data.score),maxGrid:Math.max(2,clamp(data.maxGrid,8)),wrong:clamp(data.wrong)};
};
const gessrResult=(value:unknown):GessrResult|null=>{
  const data=record(value);
  if(!Array.isArray(data.rounds)||data.rounds.length!==15)return null;
  const rounds:GuessRound[]=[];
  for(const candidate of data.rounds){
    const row=record(candidate);
    if(!hex(row.target)||(row.guess!==null&&!hex(row.guess)))return null;
    const deviation=row.deltaE;
    rounds.push({target:row.target,guess:row.guess,deltaE:row.guess===null?null:typeof deviation==='number'&&Number.isFinite(deviation)?Math.min(150,Math.max(0,deviation)):null,score:row.guess===null?0:clamp(row.score,1000)});
  }
  return {rounds,score:rounds.reduce((sum,row)=>sum+row.score,0)};
};
export function loadTown(profile:string):TownBook{
  let data:Record<string,unknown>={};
  try {data=record(JSON.parse(storage.getItem(key(profile))??'{}'));}catch { /* corrupted browser cache */ }
  const s=record(data.sense),g=record(data.gessr);
  const sense=s.recent?senseResult(s.recent):null,gessr=gessrResult(g.recent);
  return {sense:{best:Math.max(clamp(s.best),sense?.score??0),attempts:clamp(s.attempts),recent:sense},
    gessr:{best:Math.max(clamp(g.best,15000),gessr?.score??0),attempts:clamp(g.attempts),recent:gessr},
    mail:data.mail===1||data.mail===2||data.mail===3?data.mail:null,parcel:data.parcel===true};
}
export function storeSense(profile:string,input:SenseResult){
  const book=loadTown(profile), result=senseResult(input);
  book.sense={recent:result,best:Math.max(book.sense.best,result.score),attempts:Math.min(LIMIT,book.sense.attempts+1)};
  storage.setItem(key(profile),JSON.stringify(book));
  return book;
}
export function storeGessr(profile:string,input:GessrResult){
  const book=loadTown(profile),result=gessrResult(input);
  if(!result)return book;
  book.gessr={recent:result,best:Math.max(book.gessr.best,result.score),attempts:Math.min(LIMIT,book.gessr.attempts+1)};
  storage.setItem(key(profile),JSON.stringify(book));
  return book;
}
export function leaveLetter(profile:string, id:NonNullable<TownBook['mail']>){
  const next=loadTown(profile);next.mail=id;
  storage.setItem(key(profile),JSON.stringify(next));return next;
}


export function unwrapParcel(profile:string){
  const next=loadTown(profile);next.parcel=true;
  storage.setItem(key(profile),JSON.stringify(next));return next;
}

export const TOWN_MAX=120;
export const SENSE_TARGET=30;
export const GESSR_TARGET=14500;
export function townSummary(book:TownBook, legacy:ChristmasProgress){
  const sense=book.sense.best?Math.min(45,Math.floor(book.sense.best*45/SENSE_TARGET)):0;
  const gessr=book.gessr.best?Math.min(45,Math.max(1,Math.floor(book.gessr.best*45/GESSR_TARGET))):0;
  const airlines=legacy.marks.airlines.reduce((sum,m)=>sum+m.stars,0);
  const archive=(['santa','ux','factory'] as const).flatMap(id=>legacy.marks[id]).reduce((sum,m)=>sum+m.stars,0);
  const stars=sense+gessr+airlines;
  return {sense,gessr,airlines,archive,stars,perfect:stars===TOWN_MAX};
}
export type TownRanking='all'|'sense'|'gessr'|'airlines';
export function townLeaderboard(group:TownRanking){
  return registeredPlayers().flatMap(row=>{
    const legacy=loadProgress(row.profileId), book=loadTown(row.profileId),summary=townSummary(book,legacy);
    const score=group==='all'?summary.stars:group==='sense'?book.sense.best:group==='gessr'?book.gessr.best:Math.floor(Math.max(legacy.bestDistance,legacy.endlessDistance));
    return score>0?[{profileId:row.profileId,name:row.name,score}]:[];
  }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'ru'));
}
