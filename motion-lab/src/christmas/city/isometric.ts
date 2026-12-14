/** One orthographic camera for every world-space layer; CSS pixels are square. */
export const ISO_ELEVATION=Math.atan(1/Math.SQRT2);
const ISO_TILT=1/Math.sqrt(3);
export type Metric={w:number;h:number;unit:number;sx:number;sy:number;sz:number;ox:number;oy:number;portrait:boolean};
export const metric=(w:number,h:number):Metric=>{
  const aspect=w/h,portrait=aspect<.8;
  const clamp=(n:number)=>Math.max(0,Math.min(1,n));
  // Responsive framing changes zoom and crop, never camera orientation or axis scale.
  const unit=Math.min(w/(29.5+10.5*clamp((aspect-.65)/.55)),h/(22.5+6.3*clamp((h-274)/200)));
  const focus=.37+.09*clamp((h-210)/176)+.005*(1-clamp((aspect-.65)/.55))*clamp((h-380)/95);
  return {w,h,unit,sx:unit/20.3,sy:unit*ISO_TILT/10.33,sz:unit*2*ISO_TILT/24.5,
    ox:w*.5,oy:h*focus,portrait};
};
export function project(m:Metric,x:number,z:number,y=0):[number,number]{
  return [m.ox+(x-z)*m.unit,m.oy+(x+z-2*y)*m.unit*ISO_TILT];
}

export const rasterSources=[['wide',1300,760],['tall',550,1050],['panorama',1420,420]] as const;
/** Render a margin around the framing reference to cover similar window shapes without stretching. */
export function rasterMetric(w:number,h:number):Metric {
  const view=metric(w,h);
  const dw=Math.ceil(w*.22),dh=Math.ceil(h*.22);
  return {...view,w:w+2*dw,h:h+2*dh,ox:view.ox+dw,oy:view.oy+dh};
}
export function rasterFrame(m:Metric) {
  const [name,w,h]=[...rasterSources].sort((a,b)=>Math.abs(Math.log((a[1]/a[2])/(m.w/m.h)))-Math.abs(Math.log((b[1]/b[2])/(m.w/m.h))))[0];
  const source=rasterMetric(w,h),scale=m.unit/source.unit;
  return {name,width:source.w*scale,height:source.h*scale,left:m.ox-source.ox*scale,top:m.oy-source.oy*scale};
}
