/** The terrain, wheels, couplers and exhaust all sample this one path.
 * Units are world distances, not projected pixels or fractions of the viewport.
 */
export const HALF_GAUGE=.35, RAIL_HEIGHT=.095, WHEEL_RADIUS=.214, LAP_SECONDS=40;
export const CAR_SPACING=2.09, HALF_WHEELBASE=.57;
// Signed distances in the camera-facing ground basis (right = x-z, depth = x+z).
// The circuit takes separate bends around slopes outside the four village streets;
// the west and east curves leave the view on narrow screens.
const route=[
  [17.8,15.8], [9.4,18.3], [2,17.4], [-7.3,18.1], [-17.2,12.4], [-25.5,6.1],
  [-27.1,-3.0], [-21.2,-11.8], [-15.8,-19.8], [-8.0,-20.3], [.2,-17.2],
  [9.5,-18.0], [17.6,-14.8], [25.9,-10.9], [28.2,-3.3], [24.9,8.0],
] as const;
const subdivisions=46,count=route.length*subdivisions;
const curve=(a:number,b:number,c:number,d:number,t:number)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
const knot=(i:number)=>route[(i+route.length)%route.length];
const nodes=Array.from({length:count+1},(_,i)=>{
  const j=Math.floor(i/subdivisions),t=i%subdivisions/subdivisions;
  const [a,b,c,d]=[knot(j-1),knot(j),knot(j+1),knot(j+2)];
  const u=curve(a[0],b[0],c[0],d[0],t),v=curve(a[1],b[1],c[1],d[1],t);
  return {x:(u+v)/2,z:(v-u)/2,s:0};
});
export function distanceToTrack(x:number,z:number) {
  let nearest=Infinity;
  for(let i=0;i<count;i+=4)nearest=Math.min(nearest,(x-nodes[i].x)**2+(z-nodes[i].z)**2);
  return Math.sqrt(nearest);
}
for(let i=1;i<=count;i++) {
  const curr=nodes[i],prev=nodes[i-1];
  curr.s=prev.s+Math.hypot(curr.x-prev.x,curr.z-prev.z);
}
export const TRACK_LENGTH=nodes[count].s;
export const travelDistance=(seconds:number)=>TRACK_LENGTH*(.143+seconds/LAP_SECONDS);
// Arc-length sampling keeps the train at constant physical speed on both curves
// and straights, including the seam where a trailing truck crosses zero.
export function railAt(distance:number) {
  const s=((distance%TRACK_LENGTH)+TRACK_LENGTH)%TRACK_LENGTH;
  let a=0,b=count;
  while(b-a>1) {
    const mid=(a+b)>>1;
    if(nodes[mid].s<=s)a=mid;else b=mid;
  }
  const p=nodes[a],q=nodes[b],t=(s-p.s)/(q.s-p.s);
  const x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t;
  const before=nodes[(a+count-1)%count],after=nodes[(b+1)%count];
  const dx=(q.x-before.x)*(1-t)+(after.x-p.x)*t,dz=(q.z-before.z)*(1-t)+(after.z-p.z)*t;
  const len=Math.hypot(dx,dz),tx=dx/len,tz=dz/len;
  return {x,z,tx,tz,at:(across:number,h=RAIL_HEIGHT):[number,number,number]=>[x+tz*across,z-tx*across,h]};
}
export function trainAt(distance:number,wagons:number) {
  return Array.from({length:wagons+1},(_,index)=>{
    const s=distance-index*CAR_SPACING;
    const rear=railAt(s-HALF_WHEELBASE),front=railAt(s+HALF_WHEELBASE);
    const x=(front.x+rear.x)/2,z=(front.z+rear.z)/2;
    const span=Math.hypot(front.x-rear.x,front.z-rear.z);
    const tx=(front.x-rear.x)/span,tz=(front.z-rear.z)/span;
    return {index,s,x,z,tx,tz,rear,front,
      at:(along:number,across:number,h:number):[number,number,number]=>[x+tx*along+tz*across,z+tz*along-tx*across,RAIL_HEIGHT+h]};
  });
}
