import { rail, wide, tall } from './nightSceneData';

export type XYZ=readonly [number,number,number];
export type XY=readonly [number,number];
export type Plate={width:number;height:number;zero:XY;dx:XY;dy:XY;dz:XY;file:string};
export type NightFrame={w:number;h:number;plate:Plate;s:number;left:number;top:number};
export const townLots={
  santa:[-9,0,0], first:[0,9,0], second:[0,-9,0], flight:[9,0,0],
} as const satisfies Record<string,XYZ>;
function raw(plate:Plate,x:number,y:number,z:number):XY{
  return [plate.zero[0]+x*plate.dx[0]+y*plate.dy[0]+z*plate.dz[0],
    plate.zero[1]+x*plate.dx[1]+y*plate.dy[1]+z*plate.dz[1]];
}
// Coordinates of the expanded Cycles render relative to the original source
// plate. Keep that calibration stable for every world position, stall, and
// sprite crop; the extra image area is real geometry, not stretched edges.
const overscan = {
  wide: {left:-220,top:-145,width:2080,height:1315},
  tall: {left:-210,top:-505,width:1170,height:2700},
};
export const plateArt=(plate:Plate)=>plate.width===tall.width?overscan.tall:overscan.wide;
export function plateArea(frame:NightFrame){
  const area=plateArt(frame.plate);
  return {left:frame.left+area.left*frame.s,top:frame.top+area.top*frame.s,width:area.width*frame.s,height:area.height*frame.s};
}
const routeWide=rail.map(([x,y,z])=>raw(wide,x,y,z));
const routeTall=rail.map(([x,y,z])=>raw(tall,x,y,z));
function railPadding(plate:Plate){
  return [1.38*Math.hypot(plate.dx[0],plate.dy[0]),1.38*Math.hypot(plate.dx[1],plate.dy[1])] as const;
}
// The safe lower edge for a label inside the loop depends on its actual
// horizontal span. The near-side rail curves inward on laptop layouts.
export function southRailTop(f:NightFrame,left:number,right:number){
  const [padX,padY]=railPadding(f.plate);
  const localLeft=(left-f.left)/f.s-padX,localRight=(right-f.left)/f.s+padX;
  const points=f.plate===wide?routeWide:routeTall;
  let y=Infinity;
  for(const [x,v] of points){
    if(x>=localLeft&&x<=localRight&&v>=f.plate.zero[1])y=Math.min(y,v);
  }
  return f.top+(y-padY-1.6*Math.abs(f.plate.dz[1]))*f.s;
}
export const shortRailControls=(w:number,h:number)=> w>=535&&h>=230&&h<325;
export function nightFrame(w:number,h:number):NightFrame{
  const portrait=w/h<1.31,plate:Plate=portrait?tall:wide;
  const art=plateArt(plate),a=raw(plate,-9,0,0),b=raw(plate,9,0,0);
  const xRoom=Math.max(62,w-(w<700?Math.min(82,w*.18):Math.min(170,w*.18)));
  const yRoom=Math.max(50,h-(h<300?103:h<420?127:172));
  const oldCover=Math.max(w/plate.width,h/plate.height);
  const oldZoom=portrait?w/673:Math.min(oldCover,w/1324);
  const desired=Math.min(oldZoom,xRoom/Math.abs(b[0]-a[0]),yRoom/Math.abs(b[1]-a[1]));
  // The town, not the entire railway loop, determines the crop. Keep the
  // original plaza scale where the aspect allows it, but limit the deepest
  // side crops so the whole train is not gone for most of a bend. Neither
  // limit changes its route, speed, depth, or pose.
  const sideLimit=portrait?w*.79/673:w*.955/1640;
  const heightLimit=h/(portrait?460:808);
  // Use the real Blender overscan at extreme aspect ratios rather than
  // leaving side bars of empty snow. Everything shares this one scale.
  const cover=Math.max(w/art.width,h/art.height);
  const s=Math.max(cover,Math.min(desired,sideLimit,heightLimit));
  // Lower the artwork a little so the upper firs and roofs have room.
  // Leave the short-layout control dock extra clearance and keep the new
  // aim inside the actual overscan via fit(), without changing zoom.
  const aim=h<325?h*.475+Math.min(7,h*.026):h*.46+Math.min(32,h*.0375);
  const fit=(size:number,origin:number,viewport:number,goal:number)=>
    Math.min(-origin*s,Math.max(viewport-(origin+size)*s,goal));
  const left=fit(art.width,art.left,w,w*.48-plate.zero[0]*s);
  const top=fit(art.height,art.top,h,aim-plate.zero[1]*s);
  return {w,h,plate,s,left,top};
}
export function nightProject(f:NightFrame,x:number,y:number,z:number):XY{
  const [a,b]=raw(f.plate,x,y,z);
  return [f.left+a*f.s,f.top+b*f.s];
}
export const worldPixel=(frame:NightFrame)=>Math.hypot(...frame.plate.dz)*frame.s;
