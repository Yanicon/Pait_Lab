import { intersects, sweep, type ActorBox } from './actorSpace';
import { rail } from './nightSceneData';
import { nightProject, worldPixel, type NightFrame } from './nightProjection';

export type Point = {x:number;y:number};
export type SnowSculpture = Point & {scale:number};
export type SnowFamily = {anchor:Point;unit:number;people:SnowSculpture[];boxes:ActorBox[]};
const pairs = (p:Point) => [p.x,p.y] as const;
const field = [
  [[-.70,.80,.79],[.54,1.94,.67],[1.84,1.53,.61],[2.12,.16,.68]],
  [[-.46,-.56,.63],[.66,1.78,.57],[1.94,.33,.54],[-.20,2.50,.50]],
  [[-1.10,-.04,.63],[-.36,1.65,.53],[1.16,1.74,.56],[1.88,.45,.50]],
  [[1.87,.08,.65],[1.58,1.60,.55],[.35,1.80,.51],[-.82,1.08,.56]],
] as const;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);

export function snowFamilyLayout(f:NightFrame, base:Point, unit:number, wide:boolean, blocked:readonly ActorBox[]):SnowFamily {
  const limits={left:3,top:2,right:f.w-3,bottom:f.h-3};
  const inside=(b:ActorBox)=>b.left>=limits.left&&b.top>=limits.top&&b.right<=limits.right&&b.bottom<=limits.bottom;
  const line=rail.map(p=>nightProject(f,...p));
  const rails=line.map((a,i)=>sweep([a,line[(i+1)%line.length]],.41*unit,.32*unit,.41*unit,.32*unit));
  const onRail=(p:Point,r:number)=>rails.some(o=>intersects(o,sweep([pairs(p)],r,r*.68,r,r*.44)));
  const [plazaX,plazaY]=nightProject(f,0,0,0);
  const projected=wide?unit:worldPixel(f);
  // On portrait, the old windmill vignette fits only one figure. The
  // nearby snowy patch beside the Color Sense roof is clear of buildings.
  const preferred=wide?base:f.h<260?{x:f.w*.79,y:f.h*.455}:{x:plazaX+11.18*projected,y:plazaY-3.65*projected};
  const offsets:Point[]=[preferred];
  // The short two-column map has pins at the sides and a progress dock
  // below. These gaps are the remaining snow beside the buildings.
  if(f.w>=500&&f.w<=550&&f.h<245){
    for(const x of [.694,.685,.705,.290,.302,.314,.93,.96])
      for(const y of [.35,.32,.39,.45,.58])offsets.push({x:f.w*x,y:f.h*y});
  }
  for(let k=1;k<=(wide||f.h<260?5:3);k++)for(const [x,y] of [[0,-1],[1,-.4],[-1,-.4],[.72,-.8],[-.75,-.9],[.5,.75],[-.6,.6],[1.08,0],[-1.02,0]]){
    offsets.push({x:preferred.x+x*k*projected*.35,y:preferred.y+y*k*projected*.35});
  }
  if(f.h<290){
    for(const x of [f.w*.81,f.w*.87,f.w*.14,f.w*.19])
      for(const y of [f.h*.38,f.h*.31,f.h*.46])offsets.push({x,y});
  }
  const staticBox=(p:SnowSculpture,dog=false)=>{
    const u=p.scale;
    return sweep([pairs(p)],(dog?.77:.71)*u,(dog?.65:1.88)*u,(dog?.95:.87)*u,.21*u);
  };
  const clean=(box:ActorBox)=>inside(box)&&!blocked.some(b=>intersects(b,box,1));
  const portraitField=[[-.52,.62,.63],[.93,1.70,.57],[2.05,.55,.54],[-.68,1.67,.50]] as const;
  for(const factor of wide?[1,.88,.76,.64,.56,.47]:[.66,.59,.53,.47,.42]){
    const u=projected*factor;let best:SnowFamily|undefined, score=Infinity;
    for(const anchor of offsets){
      const offset=distance(anchor,preferred);
      if(offset>=score)continue;
      const box=sweep([pairs(anchor)],1.86*u,1.62*u,1.74*u,.59*u);
      const first={x:anchor.x+.76*u,y:anchor.y+.36*u,scale:u};
      if(!clean(box)||onRail(first,.46*u))continue;
      for(const template of wide ? field : f.h<260 ? [field[1],field[2],field[0],field[3],portraitField] : [portraitField,field[1],field[2]]){
        for(const mirror of [1,-1]){
          const siblings=template.map(([x,y,scale])=>({x:anchor.x+(.76+(x-.76)*mirror)*u,y:anchor.y+y*u,scale:scale*u}));
          const people=[first,...siblings];
          const boxes=people.map((p,i)=>staticBox(p,i===4));
          if(boxes.some((b,i)=>!clean(b)||onRail(people[i],people[i].scale*(i===4?.39:.35))||
            boxes.slice(i+1).some(other=>intersects(b,other,-.10*u))))continue;
          const cost=offset+Math.abs(mirror-1)*unit*.08;
          if(cost<score){score=cost;best={anchor,unit:u,people,boxes:[box,...boxes]};}
        }
      }
    }
    if(best)return best;
  }
  // With very little room the existing vignette is safer than drawing across
  // a destination or the railway. Keep the original close-up in that case.
  return {anchor:base,unit,people:[],boxes:[sweep([pairs(base)],1.86*unit,1.62*unit,1.74*unit,.59*unit)]};
}
