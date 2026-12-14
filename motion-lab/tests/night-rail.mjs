import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({
 stdin:{contents:"export * from './src/christmas/city/nightSceneData';export * from './src/christmas/city/nightProjection';export * from './src/christmas/city/nightLife';",resolveDir:process.cwd()},
 bundle:true,format:'esm',write:false,
});
const {wide,tall,rail,initialPhase,nightFrame,nightProject,nightRail,townLots}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
assert.equal(rail.length,450);
const spans=rail.map(([x,y],i)=>Math.hypot(x-rail[(i+1)%rail.length][0],y-rail[(i+1)%rail.length][1]));
const total=spans.reduce((a,b)=>a+b,0);
assert.ok(Math.abs(total-119.897375)<.001,'rail path differs from the Blender scene');
assert.ok(spans.every(d=>d>.24&&d<.3),'uniformly sampled seamless track');
assert.ok(rail.every(p=>Math.abs(p[2]-.119)<1e-4));
const start=nightRail(total*initialPhase);
assert.ok(Math.hypot(start.x-9.50494,start.y+9.62906)<.012,'starts on the approved frame position');
const expected=[[520.056493,380.584559],[1084.213042,380.584620],[520.056493,706.300554],[1084.213042,706.300616]];
for(const [i,p] of Object.values(townLots).entries())assert.ok(Math.hypot(...nightProject({plate:wide,left:0,top:0,s:1},...p).map((v,j)=>v-expected[i][j]))<.001);
for(const [w,h] of [[320,210],[390,770],[568,272],[768,820],[1440,828],[2560,760]]){
  const f=nightFrame(w,h);
  assert.ok(f.plate===(w/h<.91?tall:wide));
  for(const p of Object.values(townLots)){
    const [x,y]=nightProject(f,...p);
    assert.ok(x>7&&x<w-7&&y>5&&y<h-5);
  }
  for(const i of [0,.10,.26,.41,.61,.96,1]) {
    const p=nightRail(total*i);
    assert.ok(Math.abs(Math.hypot(p.dx,p.dy)-1)<1e-9);
  }
}
console.log('450 Blender rail samples, exact entrances, equal camera scale at six sizes, and closed rail loop verified.');
