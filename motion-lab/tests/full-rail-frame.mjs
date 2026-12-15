import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({
  stdin:{contents:"export * from './src/christmas/city/nightSceneData';export * from './src/christmas/city/nightProjection';export * from './src/christmas/city/nightLife';",resolveDir:process.cwd()},
  bundle:true,format:'esm',write:false,
});
const {rail,nightFrame,nightProject,nightCar,plateArea,plateArt,shortRailControls,NIGHT_LAP,initialPhase}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].text).toString('base64'));
const length=rail.reduce((d,[x,y],i)=>{const [a,b]=rail[(i+1)%rail.length];return d+Math.hypot(x-a,y-b)},0);
const sizes=[[320,256],[320,568],[390,844],[430,932],[568,320],[700,300],[768,1024],[1280,720],[1440,900],[1920,1080],[2560,760]];
const stats=[];
for(const [w,h] of sizes){
  const f=nightFrame(w,h),a=plateArea(f),pixels=plateArt(f.plate);
  assert.ok(a.width>0&&a.height>0&&f.s>0);
  assert.ok(Math.abs(a.width/a.height-pixels.width/pixels.height)<1e-12);
  let nearest=Infinity;
  // Actual four rigid bodies from the production pose, through all 2,400
  // ticks in a full lap. Test the exhaust stack, wheels and whole footprint,
  // not just centre points at a couple of hand-picked phases.
  for(let i=0;i<NIGHT_LAP*60;i++)for(let j=0;j<4;j++){
    const p=nightCar(length*(initialPhase+i/NIGHT_LAP/60)-j*1.91);
    for(const z of [.118,1.56])for(const forward of [-1.12,1.12])for(const side of [-.47,.47]){
      const [x,y]=nightProject(f,p.x+forward*p.dx-side*p.dy,p.y+forward*p.dy+side*p.dx,z);
      nearest=Math.min(nearest,x,y,w-x,h-y);
      if(shortRailControls(w,h))assert.ok(y<h-104,'compact controls never cover the railway');
      assert.ok(x>=a.left&&x<=a.left+a.width&&y>=a.top&&y<=a.top+a.height,
        `Car ${j} at ${i} must stay over the real image on ${w}×${h}`);
    }
  }
  assert.ok(nearest>=7,`Every car should fit the viewport at ${w}×${h}; clearance=${nearest}`);
  stats.push([w,h,Number(nearest.toFixed(2))]);
}
console.table(stats.map(([width,height,min_px])=>({width,height,min_px})));
console.log('Full locomotive and three wagon silhouettes retained in one continuous lap across 11 viewport shapes.');
