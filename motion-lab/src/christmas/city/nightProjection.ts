import { wide, tall } from './nightSceneData';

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
export function nightFrame(w:number,h:number):NightFrame{
  const portrait=w/h<1.31,plate:Plate=portrait?tall:wide;
  const px=raw(plate,0,0,0), a=raw(plate,-9,0,0),b=raw(plate,9,0,0);
  const xRoom=Math.max(62,w-(w<700?Math.min(82,w*.18):Math.min(170,w*.18)));
  const yRoom=Math.max(50,h-(h<300?103:h<420?127:172));
  const cover=Math.max(w/plate.width,h/plate.height);
  // The left playing field and the right mail counter occupy one fixed world.
  // Limit portrait zoom to retain the left child's whole silhouette, without
  // changing any object's real-world coordinates when the window is resized.
  const sightline=portrait?w/673:w/1324;
  const s=Math.min(portrait?sightline:Math.min(cover,sightline),xRoom/(Math.abs(b[0]-a[0])),yRoom/(Math.abs(b[1]-a[1])));
  const aim=h<305?h*.389:w/h>2.3?h*.425:portrait?h*.46:h*.485;
  const imageOffset=(size:number,frame:number,guess:number)=>size>=frame?Math.min(0,Math.max(frame-size,guess)):guess;
  // Deliberate off-centre portrait framing maximises the visible scale of
  // both groups without cropping the snowball player's left hand.
  const left=imageOffset(plate.width*s,w,w*(portrait?.534:.50)-px[0]*s);
  const top=imageOffset(plate.height*s,h,aim-px[1]*s);
  return {w,h,plate,s,left,top};
}
export function nightProject(f:NightFrame,x:number,y:number,z:number):XY{
  const [a,b]=raw(f.plate,x,y,z);
  return [f.left+a*f.s,f.top+b*f.s];
}
export const worldPixel=(frame:NightFrame)=>Math.hypot(...frame.plate.dz)*frame.s;
