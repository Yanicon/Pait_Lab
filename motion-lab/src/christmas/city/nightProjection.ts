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
function railBounds(plate:Plate,points:readonly XY[]){
  // Enclose the rigid car footprint at any heading, plus stack / roof height
  // and a little headroom between spline knots. The texture's transparent
  // border is not part of this visible envelope.
  const [padX,padY]=railPadding(plate);
  return {
    left:Math.min(...points.map(p=>p[0]))-padX,
    right:Math.max(...points.map(p=>p[0]))+padX,
    top:Math.min(...points.map(p=>p[1]))-padY-1.6*Math.abs(plate.dz[1]),
    bottom:Math.max(...points.map(p=>p[1]))+padY,
  };
}
const route={wide:railBounds(wide,routeWide),tall:railBounds(tall,routeTall)};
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
  const r=portrait?route.tall:route.wide, art=plateArt(plate);
  const marginX=Math.min(24,w*.027),marginY=Math.min(24,h*.055);
  // The progress panel is bottom-centred at every size, including a
  // laptop's short landscape viewport. Reserve its occupied lane for the
  // whole train, not just for compact phones. The fitter shifts up before
  // the scale is affected when the current projection already fits.
  const lowerMargin=shortRailControls(w,h)?109:h<325?Math.min(104,h*.36):104;
  const s=Math.min((w-2*marginX)/(r.right-r.left),(h-marginY-lowerMargin)/(r.bottom-r.top));
  const aim=h<305?h*.389:w/h>2.3?h*.425:portrait?h*.46:h*.485;
  function fit(frame:number,goal:number,imageMin:number,imageSize:number,low:number,high:number,leadingMargin:number,trailingMargin=leadingMargin){
    const fromRoute=leadingMargin-low*s,toRoute=frame-trailingMargin-high*s;
    // Fill the viewport with real art if the aspect permits it, but never
    // shift a rail back offscreen for the sake of filling an extreme viewport.
    const from=Math.max(fromRoute,frame-(imageMin+imageSize)*s);
    const to=Math.min(toRoute,-imageMin*s);
    return from<=to?Math.max(from,Math.min(to,goal)):Math.max(fromRoute,Math.min(toRoute,goal));
  }
  const left=fit(w,w*(portrait?.514:.50)-plate.zero[0]*s,art.left,art.width,r.left,r.right,marginX);
  const top=fit(h,aim-plate.zero[1]*s,art.top,art.height,r.top,r.bottom,marginY,lowerMargin);
  return {w,h,plate,s,left,top};
}
export function nightProject(f:NightFrame,x:number,y:number,z:number):XY{
  const [a,b]=raw(f.plate,x,y,z);
  return [f.left+a*f.s,f.top+b*f.s];
}
export const worldPixel=(frame:NightFrame)=>Math.hypot(...frame.plate.dz)*frame.s;
