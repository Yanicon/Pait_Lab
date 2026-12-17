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
export type Spot={x:number;y:number;size:number;id:EggId;marker?:true};
export const initialEggs=()=>Object.fromEntries(easterSpots.map(p=>[p.id,{on:false,at:0}])) as Eggs;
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
  // Clipped stations get a direct marker near their world position rather
  // than a second menu. Keep the workshop discovery on the world only.
  const half=22,edge=6;
  for(const id of ['postcard','baubles','type'] as const){
    if(result.some(spot=>spot.id===id))continue;
    const [u,v]=scene.sites[id].at;
    const idealX=Math.max(edge+half,Math.min(f.w-edge-half,f.left+u*f.s));
    const idealY=Math.max(edge+half,Math.min(f.h-edge-half,f.top+v*f.s));
    let best:Spot|undefined,bestRect:Rect|undefined,score=Infinity;
    for(let y=edge+half;y+half<=f.h-edge;y+=4)for(let x=edge+half;x+half<=f.w-edge;x+=4){
      const cost=(x-idealX)**2+(y-idealY)**2;
      if(cost>=score)continue;
      const rect={left:x-half,top:y-half,right:x+half,bottom:y+half};
      if(obstacles.some(r=>touches(rect,r,4)))continue;
      best={x,y,size:40,id,marker:true};bestRect=rect;score=cost;
    }
    if(best&&bestRect){result.push(best);obstacles.push(bestRect);}
  }
  return result;
}
export function eggTarget(s:Spot){return {left:s.x,top:s.y,width:Math.max(44,s.size+4),height:Math.max(44,s.size+4)};}
