import { nightProject, worldPixel, type NightFrame, type XYZ } from './nightProjection';

export type ActorBox={left:number;top:number;right:number;bottom:number};
export const noActorBoxes:readonly ActorBox[]=[];
export const intersects=(a:ActorBox,b:ActorBox,gap=0)=>
  a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;

export function sweep(points:readonly (readonly [number,number])[],left:number,top:number,right:number,bottom:number):ActorBox{
  return {
    left:Math.min(...points.map(p=>p[0]))-left, top:Math.min(...points.map(p=>p[1]))-top,
    right:Math.max(...points.map(p=>p[0]))+right, bottom:Math.max(...points.map(p=>p[1]))+bottom,
  };
}

export const roadWalks=[
  {icon:'courier',phase:.31,pace:18,from:[-8.1,-.38],via:[-8.2,-1.34],to:[-8.97,-1.46],height:1.04},
  {icon:'elf',phase:.69,pace:22,from:[.45,3.8],via:[.49,4.92],to:[.46,6.03],height:.89},
  {icon:'courier',phase:.93,pace:26,from:[4.8,-.25],via:[5.44,-.38],to:[6.05,-.36],height:1.01},
] as const;
export function roadWalkBoxes(f:NightFrame){
  const u=worldPixel(f);
  return roadWalks.map(w=>sweep([w.from,w.via,w.to].map(p=>nightProject(f,p[0],p[1],-.052)),
    .46*u,1.10*u,.46*u,.06*u));
}

export function projectPath(f:NightFrame,path:readonly XYZ[]){
  return path.map(p=>nightProject(f,...p));
}
