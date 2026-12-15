import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({
 stdin:{contents:"export * from './src/christmas/city/nightSceneData';export * from './src/christmas/city/nightProjection';export * from './src/christmas/city/nightLife';",resolveDir:process.cwd()},
 bundle:true,format:'esm',write:false,
});
const {wide,tall,rail,initialPhase,nightFrame,nightProject,nightRail,nightCar,NIGHT_LAP,townLots}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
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
  assert.ok(f.plate===(w/h<1.31?tall:wide));
  for(const p of Object.values(townLots)){
    const [x,y]=nightProject(f,...p);
    assert.ok(x>7&&x<w-7&&y>5&&y<h-5);
  }
  for(const i of [0,.10,.26,.41,.61,.96,1]) {
    const p=nightRail(total*i);
    assert.ok(Math.abs(Math.hypot(p.dx,p.dy)-1)<1e-9);
  }
}
const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const turn=(a,b)=>Math.atan2(Math.abs(a.dx*b.dy-a.dy*b.dx),a.dx*b.dx+a.dy*b.dy);
let walked=0;
for(const [i,span] of spans.entries()){
  const p=nightRail(walked),before=nightRail(walked-1e-6),after=nightRail(walked+1e-6);
  assert.ok(Math.hypot(p.x-rail[i][0],p.y-rail[i][1])<1e-7,'sample '+i);
  assert.ok(delta(before,after)<2.1e-6&&turn(before,after)<1e-6,'continuity '+i);
  walked+=span;
}
// Follow the entire train over the loop seam, not only the engine.
const step=total/NIGHT_LAP/60;
let maxTurn=0,maxMiss=0,maxError=0;
for(let frame=0;frame<NIGHT_LAP*60;frame++)for(let car=0;car<4;car++){
  const d=total*initialPhase+frame*step-car*1.91,p=nightCar(d);
  assert.ok(delta(p,nightCar(d-total))<1e-7);
  maxError=Math.max(maxError,Math.abs(delta(nightRail(d),nightRail(d+step))/step-1));
  maxTurn=Math.max(maxTurn,turn(p,nightCar(d+step)));
  for(const axle of [-.58,.59]){
    const target=nightRail(d+axle);
    maxMiss=Math.max(maxMiss,delta({x:p.x+p.dx*axle,y:p.y+p.dy*axle},target));
  }
}
assert.ok(maxTurn<Math.PI/180,'yaw must not jump one degree in a frame');
assert.ok(maxMiss<.002,'axle centres must stay within 2 mm of the rail centreline');
assert.ok(maxError<.0004,'travel must be uniform in world space');
console.log('450 Blender rail samples, six cameras, 19,200 axle checks and closed loop verified.',{
  maxTurnDegrees:maxTurn*180/Math.PI,maxAxleOffsetMm:maxMiss*1000,maxSpeedErrorPercent:maxError*100,
});
