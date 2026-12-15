import assert from 'node:assert/strict';
import {scene,cropStats} from './rail-camera-measure.mjs';
const {nightFrame,nightProject,plateArea,plateArt,townLots}=scene;
const sizes=[[320,256],[320,568],[390,844],[430,932],[568,320],[700,300],[768,1024],[1280,720],[1440,900],[1920,1080],[2560,760]];
const stats=[];
for(const [w,h] of sizes){
  const f=nightFrame(w,h),a=plateArea(f),pixels=plateArt(f.plate);
  assert.ok(a.width>0&&a.height>0&&f.s>0);
  assert.ok(Math.abs(a.width/a.height-pixels.width/pixels.height)<1e-12);
  assert.ok(a.left<=.01&&a.top<=.01&&a.left+a.width>=w-.01&&a.top+a.height>=h-.01,`Actual Blender plate must cover ${w}×${h}`);
  for(const [x,y,z] of Object.values(townLots)){
    const [u,v]=nightProject(f,x,y,z);
    assert.ok(u>7&&u<w-7&&v>5&&v<h-5,'the plaza destinations remain in frame');
  }
  const crop=cropStats(f);
  assert.ok(crop.total<20,'the train is present on the map for most of the lap');
  const standard=([320,390,430].includes(w)&&h>=500)||[568,700,1280,1440,1920].includes(w);
  if(standard)assert.ok(crop.longest<=4.2,`cropped bend must be brief on ${w}×${h}: ${crop.longest}s`);
  stats.push([w,h,Number(f.s.toFixed(3)),Number(crop.longest.toFixed(2)),Number(crop.total.toFixed(2))]);
}
assert.ok(nightFrame(390,772).s>.44&&nightFrame(1440,828).s>.82,'the actual map has its closer composition');
console.table(stats.map(([width,height,scale,longest,total])=>({width,height,scale,longestSecondsOutside:longest,totalSecondsOutside:total})));
console.log('Native-aspect map fills the viewport, destinations remain visible, and the painted train continues its complete loop behind normal screen crops.');
