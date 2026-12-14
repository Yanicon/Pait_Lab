import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {OrthographicCamera,Vector3} from 'three';

const {outputFiles} = await build({
  stdin:{contents:"export { metric, project } from './src/christmas/city/model.ts'; export * from './src/christmas/city/plazaProjection.ts'; export {rasterFrame,rasterMetric,rasterSources} from './src/christmas/city/isometric.ts'; export {railAt,trainAt,TRACK_LENGTH,HALF_GAUGE} from './src/christmas/city/railPath.ts';",resolveDir:process.cwd()},
  bundle:true,format:'esm',write:false,external:['three'],
});
let js=outputFiles[0].text.replaceAll('from "three"',`from "${import.meta.resolve('three')}"`);
const {metric,project,plazaFrame,matchPlazaCamera,rasterFrame,rasterMetric,rasterSources,railAt,trainAt,TRACK_LENGTH,HALF_GAUGE} = await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const dimensions=[[320,210],[320,480],[390,764],[568,272],[768,820],[1024,654],[1440,832],[1920,1080],[2560,760]];
const landmarks=[[0,0,0],[-1.94,.99,0],[1.84,.81,1.76],[-.96,.36,.08],[.3,.16,3.8],[0,0,5.48],[1.4,-1.7,.45]];
for(const [w,h] of dimensions){
  const m=metric(w,h), frame=plazaFrame(m), camera=new OrthographicCamera(-1,1,1,-1,.1,80);
  matchPlazaCamera(camera,frame);
  const center=project(m,0,0),axes=[[1,0,0],[0,1,0],[0,0,1]].map(axis=>project(m,...axis).map((v,i)=>v-center[i]));
  const lengths=axes.map(([x,y])=>Math.hypot(x,y));
  for(let i=0;i<3;i++){
    assert.ok(Math.abs(lengths[i]-lengths[0])<1e-8,'World axes have different scales');
    const j=(i+1)%3, dot=axes[i][0]*axes[j][0]+axes[i][1]*axes[j][1];
    assert.ok(Math.abs(dot/(lengths[i]*lengths[j])+.5)<1e-8,'World axes do not form 120° angles');
  }
  assert.ok(Math.abs(Math.atan2(axes[0][1],axes[0][0])-Math.PI/6)<1e-8,'Road axis does not have a 30° slope');
  const raster=rasterFrame(m),[_,rw,rh]=rasterSources.find(([name])=>name===raster.name),image=rasterMetric(rw,rh);
  const sx=raster.width/image.w,sy=raster.height/image.h;
  assert.ok(Math.abs(sx-sy)<1e-8,'Raster fallback uses unequal axis scales');
  for(const corner of [[0,0],[1,1],[-9,-6],[0,9]]){
    const p=project(image,...corner),q=project(m,...corner);
    assert.ok(Math.hypot(raster.left+p[0]*sx-q[0],raster.top+p[1]*sy-q[1])<1e-6,'Raster fallback moved a map landmark');
  }
  for(let i=0;i<32;i++){
    for(const car of trainAt(i/32*TRACK_LENGTH,3))for(const axle of [car.front,car.rear])for(const side of [-1,1]){
      const contact=axle.at(side*HALF_GAUGE),rail=railAt(axle===car.front?car.s+.57:car.s-.57).at(side*HALF_GAUGE);
      assert.ok(Math.hypot(...project(m,...contact).map((n,j)=>n-project(m,...rail)[j]))<1e-6,'Wheel left its projected rail');
    }
  }
  for(const [x,z,y] of landmarks){
    const p=new Vector3(x,y,z).project(camera);
    const actual=[frame.left+(p.x+1)*frame.width/2,frame.top+(1-p.y)*frame.height/2];
    const expected=project(m,x,z,y);
    assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<1e-6,`${w}×${h}: ${actual} ≠ ${expected}`);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<=1,`Plaza geometry clipped at ${w}×${h}`);
  }
}
console.log(`${landmarks.length} landmarks at ${dimensions.length} sizes: equal axes at 120°, plaza and raster align, all wheel contacts on the rails.`);
