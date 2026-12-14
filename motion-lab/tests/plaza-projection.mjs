import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {OrthographicCamera,Vector3} from 'three';

const {outputFiles} = await build({
  stdin:{contents:"export { metric, project } from './src/christmas/city/model.ts'; export * from './src/christmas/city/plazaProjection.ts';",resolveDir:process.cwd()},
  bundle:true,format:'esm',write:false,external:['three'],
});
let js=outputFiles[0].text.replaceAll('from "three"',`from "${import.meta.resolve('three')}"`);
const {metric,project,plazaFrame,matchPlazaCamera} = await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const dimensions=[[320,480],[390,764],[568,272],[768,820],[1024,654],[1440,832],[1920,1080]];
const landmarks=[[0,0,0],[-1.94,.99,0],[1.84,.81,1.76],[-.96,.36,.08],[.3,.16,3.8],[0,0,5.48],[1.4,-1.7,.45]];
for(const [w,h] of dimensions){
  const m=metric(w,h), frame=plazaFrame(m), camera=new OrthographicCamera(-1,1,1,-1,.1,80);
  matchPlazaCamera(camera,frame);
  for(const [x,z,y] of landmarks){
    const p=new Vector3(x,y,z).project(camera);
    const actual=[frame.left+(p.x+1)*frame.width/2,frame.top+(1-p.y)*frame.height/2];
    const expected=project(m,x,z,y);
    assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1])<1e-6,`${w}×${h}: ${actual} ≠ ${expected}`);
    assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<=1,`Plaza geometry clipped at ${w}×${h}`);
  }
}
console.log(`${landmarks.length} landmarks at ${dimensions.length} sizes: plaza and map anchors match, no clipped features.`);
