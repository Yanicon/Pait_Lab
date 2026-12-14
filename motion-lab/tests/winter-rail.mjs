import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const path=fileURLToPath(new URL('../src/christmas/city/railPath.ts',import.meta.url));
const {outputFiles}=await build({entryPoints:[path],bundle:true,format:'esm',write:false});
const {HALF_GAUGE,HALF_WHEELBASE,RAIL_HEIGHT,TRACK_LENGTH,LAP_SECONDS,CAR_SPACING,
  trainAt,travelDistance,railAt}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,'expected '+x+' ≈ '+y);
let contacts=0;
for(const cars of [2,3]){
  const lap=t=>trainAt(travelDistance(t),cars);
  for(let n=0;n<256;n++){
    const t=n*LAP_SECONDS/256, sample=lap(t),next=lap(t+1/30);
    assert.equal(sample.length,cars+1);
    for(const [i,row] of sample.entries()){
      // Both axles align with their own tangents; left/right wheels match the
      // physical rails at separated points, including a truck on either side of zero.
      near(Math.hypot(row.tx,row.tz),1);
      const offset=travelDistance(t)-i*CAR_SPACING;
      for(const [sign,axle] of [[-1,row.rear],[1,row.front]]) {
        const rail=railAt(offset+sign*HALF_WHEELBASE);
        for(const lateral of [-HALF_GAUGE,HALF_GAUGE]){
          const contact=axle.at(lateral);
          near(dist(contact,rail.at(lateral)),0);
          near(contact[2],RAIL_HEIGHT);contacts++;
        }
        near(dist(axle.at(-HALF_GAUGE),axle.at(HALF_GAUGE)),2*HALF_GAUGE);
        near((axle.x-row.x)*row.tx+(axle.z-row.z)*row.tz,sign*HALF_WHEELBASE,.003);
      }
      const moved=dist(row.at(0,0,0),next[i].at(0,0,0));
      near(moved,TRACK_LENGTH/(LAP_SECONDS*30),.002);
      if(i){
        const prev=sample[i-1],coupling=dist(prev.at(-.94,0,.4),row.at(.94,0,.4));
        assert.ok(coupling>.17&&coupling<.27);
        // Given one carriage interval, this wagon follows its leader's ground path.
        const later=lap(t+CAR_SPACING*LAP_SECONDS/TRACK_LENGTH)[i];
        near(dist(prev.front.at(0),later.front.at(0)),0);
      }
    }
  }
  for(const [i,car] of lap(0).entries())near(dist(car.front.at(0),lap(LAP_SECONDS)[i].front.at(0)),0);
}
const before=railAt(TRACK_LENGTH-.0001),after=railAt(.0001);
near(dist(before.at(0),after.at(0)),.0002,1e-7);
near(before.tx*after.tx+before.tz*after.tz,1,1e-6);
console.log('Winter rail: '+contacts+' wheel contacts, articulated couplers, 2/3 wagons, constant-speed steps and seamless wraps.');
