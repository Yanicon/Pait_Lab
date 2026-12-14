/** Figma Airlines is a fixed side elevation: x is travel, y is height. */
export const AIRLINES_VIEW='side-orthographic';
/** The billboard can pitch along the flight path in the screen plane; the camera never tilts. */
export function flightRoll(airborne:boolean,vx:number,vy:number){
  return airborne?Math.max(-.60,Math.min(.60,Math.atan2(vy,Math.max(1,vx)))):0;
}
