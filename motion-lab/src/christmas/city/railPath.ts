/** The terrain, wheels, couplers and exhaust all sample this one path.
 * Units are world distances, not projected pixels or fractions of the viewport.
 */
export const HALF_GAUGE=.35, RAIL_HEIGHT=.095, WHEEL_RADIUS=.214, LAP_SECONDS=37;
export const CAR_SPACING=2.09, HALF_WHEELBASE=.57;
const count=512, tau=Math.PI*2;
export function trackRadius(angle:number) {
  // Long shallow bends pull the railway in at the sides of the snow island.
  return 15.18+.79*Math.cos(4*angle+.12)+.28*Math.sin(3*angle-.4);
}
const nodes=Array.from({length:count+1},(_,i)=>{
  const a=tau*i/count,r=trackRadius(a);
  return {x:r*Math.cos(a),z:r*Math.sin(a),s:0};
});
for(let i=1;i<=count;i++) {
  const curr=nodes[i],prev=nodes[i-1];
  curr.s=prev.s+Math.hypot(curr.x-prev.x,curr.z-prev.z);
}
export const TRACK_LENGTH=nodes[count].s;
export const travelDistance=(seconds:number)=>TRACK_LENGTH*(.173+seconds/LAP_SECONDS);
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
