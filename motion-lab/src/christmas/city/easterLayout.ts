import type { NightFrame } from './nightProjection';
import { sceneGeometry } from './easterArt';
export const easterSpots=[
  {id:'baubles',label:'Палитра ёлочных шаров',on:'Цвета разошлись по ёлочным шарам',off:'Ёлочные шары вернулись к зимней палитре'},
  {id:'postcard',label:'Почта дизайнеров',on:'Пиксельная открытка доставлена на площадь',off:'Открытка вернулась в почтовый ящик'},
  {id:'easing',label:'Мастерская кривых',on:'Заводная гирлянда подхватила плавный ритм',off:'Заводная гирлянда остановилась'},
  {id:'type',label:'Снежная типография',on:'Типография отпечатала дизайнерские снежинки',off:'Типографский отпечаток присыпало снегом'},
] as const;
export type EggId=typeof easterSpots[number]['id'];
export type Eggs=Record<EggId,{on:boolean;at:number}>;
export type Rect={left:number;top:number;right:number;bottom:number};
export type Spot={x:number;y:number;size:number;id:EggId};
export const initialEggs=()=>Object.fromEntries(easterSpots.map(p=>[p.id,{on:false,at:0}])) as Eggs;
// The workshop is a world-only interaction; it never creates an overflow row.
export function compactEggEntries(spots: readonly Spot[]) {
  return easterSpots.filter(({id})=>id!=='easing'&&!spots.some(spot=>spot.id===id));
}

const touches=(a:Rect,b:Rect,gap:number)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
export function eggLayout(f:NightFrame,forbidden:Rect[],scale:number):Spot[]{
  const result:Spot[]=[],obstacles=forbidden.slice();
  const scene=sceneGeometry(f);
  for(const {id} of easterSpots){
    const model=scene.sites[id],size=Math.max(40,Math.min(54,scale*1.6)),half=Math.max(44,size+4)/2;
    const anchors=[model.at,model.foot,[model.foot[0],model.foot[1]+9]] as const;
    for(const src of anchors){
      const x=f.left+src[0]*f.s,y=f.top+src[1]*f.s;
      const rect={left:x-half,top:y-half,right:x+half,bottom:y+half};
      if(rect.left<1||rect.top<1||rect.right>f.w-1||rect.bottom>f.h-1||obstacles.some(r=>touches(rect,r,1)))continue;
      result.push({x,y,size,id});obstacles.push(rect);break;
    }
  }
  return result;
}
export function eggTarget(s:Spot){return {left:s.x,top:s.y,width:Math.max(44,s.size+4),height:Math.max(44,s.size+4)};}
export function compactEggTarget(f:NightFrame,forbidden:Rect[],spots:Spot[]){
  const obstacles=forbidden.concat(spots.map(s=>{
    const t=eggTarget(s);
    return {left:s.x-t.width/2,top:s.y-t.height/2,right:s.x+t.width/2,bottom:s.y+t.height/2};
  }));
  let best:{left:number;top:number}|null=null, score=Infinity;
  for(let y=6;y+44<=f.h-6;y+=8)for(let x=6;x+44<=f.w-6;x+=8){
    const r={left:x,top:y,right:x+44,bottom:y+44};
    if(obstacles.some(o=>touches(r,o,2)))continue;
    const cost=Math.hypot((f.w-50-x)*.74,y-6);
    if(cost<score){score=cost;best={left:x,top:y};}
  }
  return best;
}
