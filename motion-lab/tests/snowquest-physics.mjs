import assert from 'node:assert/strict';
import { freshRun, makeLevel, trackCenter, trackHeight, trackWidth, surfaceAt, hazardX, hazardPose, isMovingHazard, finishSnowStart, isBridge, boostCenters, courseDistance, courseFeatures, featurePose, courseEvent, boostRemaining, BOOST_DURATION, BOOST_MULTIPLIER, bearBody, stepRun } from '../src/snowquest/physics.ts';

const dt = 1 / 120;
const idle = { left: false, right: false, fast: false, brake: false, jump: false };
function sample(l, r, s, t = 0) {
  for (let i=0; i < Math.round(s/dt);i++) stepRun(l,r,typeof t==='function'?t(r):idle,dt);
  return r;
}
function fixture(hazards = [], sectors = []) {
  return {...makeLevel(0,0), length: 160, target:1.75, hazards, sectors};
}
function seededRoute(level, config={sample:.10,edge:1.30,dead:.19,risk:18}) {
  const run = freshRun();
  let intended = 0;
  let nextChoice = 0;
  let jumpUntil = 0;
  const growthScore = { drift: 2.8, powder: 1.65, packed: .29, ice: .08, stone: 0 };
  function choose() {
    const current = run.x - trackCenter(level,run.z);
    const pace = Math.max(run.speed,5);
    const nearby = level.hazards.filter(h=>h.z >= run.z - 2 && h.z <= run.z + 27);
    const icy = [0,5,11].some(d=>surfaceAt(level,run.z+d,trackCenter(level,run.z+d)+current)==='ice');
    const available = Math.min(...[0,7,14,24].map(d=>trackWidth(level,run.z+d)))-(icy?1.55:.88)-run.radius*.24;
    let best=-Infinity;
    for (let offset=-4.5;offset<=4.51;offset+=.3) {
      if(Math.abs(offset)>available) continue;
      let s= -config.dead*Math.abs(offset-current) - .08*Math.abs(offset-intended);
      for(const depth of [4,8,12,16,20,24]){
        const eta=depth/pace;
        const test = current + Math.min(Math.abs(offset-current), eta*4.05)*Math.sign(offset-current);
        s += (.88+(.15*eta))*growthScore[surfaceAt(level,run.z+depth,trackCenter(level,run.z+depth)+test)];
      }
      for(const h of nearby){
        const eta=Math.max(0,(h.z-run.z)/pace);
        const test = current + Math.min(Math.abs(offset-current), eta*4.15)*Math.sign(offset-current);
        const pose=hazardPose(level,h,run.time+eta);
        if(!pose.active) continue;
        const obstacle=pose.x-trackCenter(level,h.z);
        const separation=Math.abs(test-obstacle);
        const rotorReach=Math.abs(Math.cos(pose.angle))*h.radius + .17;
        const room=(h.kind==='rotator'?rotorReach:h.radius)+run.radius*(isMovingHazard(h)?1:.77)+(h.kind==='deer'?.85:.64);
        if(separation<room) s -= (room-separation)*(isMovingHazard(h)?config.risk:13);
      }
      if(s>best){best=s; intended=offset;}
    }
  }
  for(let n=0;n<120*175 && run.status==='running';n++){
    if(run.time>=nextChoice){ choose(); nextChoice=run.time+config.sample; }
    const offset=run.x-trackCenter(level,run.z);
    const h=level.hazards.find(h=>h.z-run.z>3.1 && h.z-run.z<5.4&&h.kind!=='roller'&&Math.abs(hazardX(level,h,run.time)-trackCenter(level,h.z)-offset) < h.radius+run.radius*.84);
    if(h && run.altitude===0) jumpUntil=run.time+.19;
    const delta=intended-offset;
    const edge = trackWidth(level,run.z) - .22*run.radius;
    const inward = Math.abs(offset) > edge - config.edge;
    stepRun(level,run,{ ...idle, left:inward?offset>0:delta<-config.dead, right:inward?offset<0:delta>config.dead, jump:run.time<jumpUntil },dt);
  }
  return run;
}

for(const seed of [0,1,7,42,99,2027,0xdeadbeef,0xffffffff,4,13,31,114,234,1476,9564,0x1aba]){
  const levels=[0,1,2].map(i=>makeLevel(i,seed));
  assert.deepEqual(levels,[0,1,2].map(i=>makeLevel(i,seed)));
  if(seed!==7) assert.notDeepEqual(levels[2].hazards,makeLevel(2,7).hazards);
  for(const [i,l] of levels.entries()){
    assert.equal(l.length,[660,990,1485][i]);
    if(i>0)assert.equal(l.length/levels[i-1].length,1.5);
    assert.equal(trackCenter(l,0),0);
    assert.ok(trackHeight(l,0)>20 && Math.abs(trackHeight(l,l.length))<1e-8);
    assert.ok(l.hazards.every((h,j)=>h.z>0&&h.z<l.length&&(!j||h.z>=l.hazards[j-1].z)));
    const moving = l.hazards.filter(isMovingHazard);
    assert.equal(l.hazards.length, [40,80,160][i]);
    assert.ok(l.hazards.some(h=>h.kind==='tree'));
    assert.equal(moving.length,[18,36,72][i]);
    assert.deepEqual([...new Set(moving.map(h=>h.kind))].sort(),['deer','gate','roller','rotator']);
    assert.ok(l.hazards.every(h=>h.z<finishSnowStart(l)-8));
    // The full playable width receives fresh snow; even a very large ball
    // has real clearance from at least one side of each moving trap phase.
    for(const z of [finishSnowStart(l),l.length-1]){
      const center=trackCenter(l,z), edge=trackWidth(l,z);
      assert.equal(surfaceAt(l,z,center-edge+.01),'drift');
      assert.equal(surfaceAt(l,z,center+edge-.01),'drift');
    }
    for(const h of moving){
      for(let ms=0;ms<8000;ms+=120){
        const p=hazardPose(l,h,ms/1000);
        const w=trackWidth(l,h.z)-.22*1.82;
        assert.ok(!p.active || w+Math.abs(p.x-trackCenter(l,h.z)) > h.radius+1.82+.2);
      }
    }
    const bridge=i===1 ? courseDistance(l,423) : i===2 ? courseDistance(l,708) : null;
    if(bridge!==null){
      assert.ok(isBridge(l,bridge));
      assert.ok(trackWidth(l,bridge)<4);
      assert.equal(surfaceAt(l,bridge,trackCenter(l,bridge)),'stone');
      assert.ok(Math.abs(trackHeight(l,bridge)-trackHeight(l,bridge-7))<1e-6);
    }
    let pass=seededRoute(l);
    // Try several ordinary key-input driving styles. Some take an earlier
    // steering line to avoid tighter consecutive obstacles and shifting wind.
    if(pass.status!=='won' || pass.hits>3) pass=seededRoute(l,{sample:.075,edge:1.18,dead:.15,risk:16});
    for(const config of [
      {sample:.06,edge:1.35,dead:.13,risk:27}, {sample:.10,edge:1.36,dead:.23,risk:30},
      {sample:.05,edge:1.35,dead:.16,risk:39}, {sample:.095,edge:1.03,dead:.15,risk:45},
    ]){
      if(pass.status==='won'&&pass.hits<=3)break;
      const alternate=seededRoute(l,config);
      if(alternate.status==='won'&&(pass.status!=='won'||alternate.hits<pass.hits))pass=alternate;
    }
    console.log(`track ${i+1} seed ${String(seed).padStart(10)}: ${pass.status} ${pass.time.toFixed(2)}s, r=${pass.radius.toFixed(3)}/${l.target}, hp=${pass.hp}, hits=${pass.hits}, z=${pass.z.toFixed(1)}`);
    if(!process.env.SNOW_TUNE){
      assert.equal(pass.status,'won');
      assert.ok(pass.hits<=3);
      const [min,max]=[[60,80],[95,120],[135,165]][i];
      assert.ok(pass.time>=min&&pass.time<=max, `route ${i+1}: ${pass.time} not in ${min}..${max}`);
    }
  }
}

{
  const packed=fixture();
  const powder=fixture([],[{start:0,end:160,x:0,width:20,surface:'powder'}]);
  const drift=fixture([],[{start:0,end:160,x:0,width:20,surface:'drift'}]);
  const ice=fixture([],[{start:0,end:160,x:0,width:20,surface:'ice'}]);
  const r=[packed,powder,drift,ice].map(l=>sample(l, freshRun(),3));
  assert.ok(r[2].radius>r[1].radius && r[1].radius>r[0].radius && r[0].radius>r[3].radius);
  assert.ok(r[2].speed<r[1].speed&&r[1].speed<r[0].speed&&r[0].speed<r[3].speed);
  assert.equal(r[3].radius,.36);
  const a=freshRun(),b=freshRun();
  sample(ice,a,.5,()=>({...idle,right:true}));
  sample(packed,b,.5,()=>({...idle,right:true}));
  const ai=a.x-trackCenter(ice,a.z);
  const bp=b.x-trackCenter(packed,b.z);
  assert.ok(ai < bp-.25);
  sample(ice,a,1.05); sample(packed,b,1.05);
  assert.ok((a.x-trackCenter(ice,a.z)-ai) > (b.x-trackCenter(packed,b.z)-bp)+.90,
    'an ordinary steering tap slides substantially farther after release on ice');
  assert.equal(sample(ice,freshRun(),22).status,'small');
}
for (const [kind,damage] of [['branch',5],['rock',15],['log',20],['roller',25]]){
  const h={z:35,x:0,kind,radius:kind==='log'?1.5:.85,height:kind==='roller'?1.9:.62};
  const l=fixture([h]);
  const run=freshRun();
  if(kind==='roller') {
    // At the impact moment this moving ball's centre crosses the middle lane.
    h.phase=-1.43 * 3.2;
    h.radius=1.20;
  }
  run.radius=.8;
  sample(l,run,5.5);
  assert.equal(run.hits,1,kind);
  assert.equal(run.hp,100-damage,kind);
  assert.ok(run.radius<sample(fixture(),Object.assign(freshRun(),{radius:.8}),5.5).radius);
}
{
  const l=fixture([{z:48,x:0,kind:'log',radius:1.35,height:.67}]);
  const fast=sample(l,freshRun(),5,()=>({...idle,fast:true}));
  assert.equal(fast.hp,65);
  let launched=false;
  const jumping=sample(l,freshRun(),7,r=>{
    if(r.z>42&&r.z<43)launched=true;
    return {...idle,jump:launched};
  });
  assert.equal(jumping.hp,100);
  assert.equal(jumping.altitude,0);
  assert.ok(launched);
  const boring=sample(fixture(),freshRun(),2,()=>({...idle,right:true}));
  assert.equal(boring.status,'lost');
  const same1=sample(l,freshRun(),4);
  const same2=sample(l,freshRun(),4);
  assert.deepEqual(same1,same2);
}

// Independently exercise every impact total at the start of the final snow.
// Impacts are independently checked above and in the solid cooldown fixture.
// Airborne play still gains size continuously instead of jumping at the flag.
for(let id=0; id<3; id++){
  for(const hits of [0,1,2,3,4]){
    const l=makeLevel(id,101);
    const start=finishSnowStart(l);
    l.sectors=[{start:0,end:start-.001,x:0,width:20,surface:'ice'},{start,end:l.length,x:0,width:20,surface:'drift'}];
    l.hazards=[];
    const run=Object.assign(freshRun(),{z:start-6,x:trackCenter(l,start-6),hits,hp:100-15*hits});
    let beforeFinish=0, delta=0, direct=0, finishes=0;
    for(let n=0;n<120*62 && run.status==='running';n++){
      const before=run.radius;
      const jump=run.z>=start && n%2===0;
      stepRun(l,run,{...idle,jump,fast:run.z>=start},dt);
      if(run.z>=start) delta=Math.max(delta,run.radius-before);
      if(run.z>=l.length-1 && !beforeFinish) beforeFinish=before;
      if (run.z>=start) { finishes++; if(run.altitude>.1) direct++; }
    }
    assert.equal(run.hits,hits);
    if(hits<=3){
      assert.equal(run.status,'won');
      assert.ok(beforeFinish>=l.target-1e-8,'reached required radius before crossing the line');
      assert.ok(delta<.012,'growth must be continuous on each fixed step');
      assert.ok(run.radius>=l.target && direct>finishes*.4,'jumping over the fresh corridor still collects snow');
    }else{
      assert.equal(run.status,'small');
      assert.ok(run.radius<l.target);
      const ample=Object.assign(freshRun(),{z:start,x:trackCenter(l,start),hits,radius:l.target+.15,hp:80});
      assert.equal(sample(l,ample,15).status,'won','4 hits may win naturally if the size is sufficient');
    }
  }
}

{
  const makeHit=(h,time,dx,dz,altitude=0)=>{
    const l=fixture([h]);
    const p=hazardPose(l,h,time);
    const r=Object.assign(freshRun(),{z:h.z+dz,x:p.x+dx,altitude,time});
    stepRun(l,r,idle,dt);
    return r;
  };
  const makeTrap=(kind,phase)=>({kind,z:70,x:0,phase,radius:kind==='deer'?.73:kind==='roller'?1.2:1.55,height:kind==='roller'?2.4:kind==='deer'?1.5:.79});
  assert.equal(makeHit(makeTrap('rotator',0),0,1.3,0).hits,1);
  assert.equal(makeHit(makeTrap('rotator',Math.PI/2),0,1.3,0).hits,0,'empty side of spinner is not a collider');
  assert.equal(makeHit(makeTrap('rotator',Math.PI/2),0,0,1.3).hits,1);
  assert.equal(makeHit(makeTrap('rotator',0),0,1.3,0,1.4).hits,0,'jump clears the beam');
  assert.equal(makeHit(makeTrap('rotator',Math.PI/4),0,1.1,1.1).hits,1,'diagonal orientation follows renderer');
  assert.equal(makeHit(makeTrap('rotator',Math.PI/4),0,1.1,-1.1).hits,0,'same bounding box opposite diagonal is empty');
  assert.equal(makeHit(makeTrap('gate',0),0,0,0).hits,1);
  assert.equal(makeHit(makeTrap('gate',0),0,2.1,0).hits,0,'gate does not close its lane outside its mesh');
  assert.equal(makeHit(makeTrap('roller',0),0,0,0).hits,1);
  assert.equal(makeHit(makeTrap('roller',0),0,0,0,2.8).hits,0,'roller uses sphere contact in XYZ');
  const deer=makeTrap('deer',0);
  const l=fixture([deer]);
  const crossing=1.35+(3.85+trackWidth(l,deer.z)*.12)/2;
  assert.equal(hazardPose(l,deer,0).active,false,'deer waits visibly off course before crossing');
  assert.equal(hazardPose(l,deer,crossing).active,true);
  assert.equal(makeHit(deer,crossing,0,0).hits,1);
  const center=Object.assign(freshRun(),{z:deer.z,x:trackCenter(l,deer.z)});
  stepRun(l,center,idle,dt);
  assert.equal(center.hits,0,'waiting deer does not fill the crossing');
  // The next solid obstacle is still a wall while damage is on cooldown.
  // Place directly before each body to isolate the same exact swept phase.
  const second=fixture([55,61].map(z=>({z,x:0,kind:'log',radius:1.55,height:.68})));
  const onContact=Object.assign(freshRun(),{z:54.52,x:trackCenter(second,55),speed:9});
  stepRun(second,onContact,idle,dt);
  assert.equal(onContact.hits,1);
  assert.ok(onContact.z<54.60&&onContact.speed<7);
  const oldHP=onContact.hp;
  Object.assign(onContact,{z:60.52,x:trackCenter(second,61),speed:9,altitude:0});
  stepRun(second,onContact,idle,dt);
  assert.equal(onContact.hits,1);
  assert.equal(onContact.hp,oldHP);
  assert.ok(onContact.z<60.60&&onContact.speed<7,'physical response persists during damage cooldown');
  // A controlled lethal phase that does not depend on the speed along the route.
  const death=Object.assign(freshRun(),{hp:15,z:70,x:trackCenter(l,70),time:crossing});
  stepRun(l,death,idle,dt);
  assert.equal(death.status,'lost');
  assert.equal(death.hp,0);
}

for(let id=0;id<3;id++){
  const l=makeLevel(id,423);
  l.hazards=[];
  const features=courseFeatures(l);
  assert.equal(features.filter(f=>f.kind==='spring').length,3);
  assert.equal(features.filter(f=>f.kind==='wind').length,[1,2,4][id]);
  assert.equal(features.filter(f=>f.kind==='bear').length,id);
  assert.equal(features.filter(f=>f.kind==='boost').length,[2,2,3][id]);
  const spring=features.find(f=>f.kind==='spring');
  const pad=Object.assign(freshRun(),{z:spring.start-.60,x:trackCenter(l,spring.start-.60)+spring.x});
  let peak=0, push=0;
  sample(l,pad,1.3,r=>{peak=Math.max(peak,r.altitude);push=Math.max(push,((r.x-trackCenter(l,r.z))-spring.x)*spring.direction);return idle;});
  assert.equal(courseEvent(pad).kind,'spring');
  assert.ok(peak>1.8&&push>.23,'spring launches and transfers sideways momentum');
  assert.equal(pad.hp,100);
  const strip=features.find(f=>f.kind==='boost');
  assert.equal((strip.start+strip.end)/2,boostCenters(l)[0]);
  const start=strip.start+.15;
  const launch=Object.assign(freshRun(),{z:start,x:trackCenter(l,start),speed:10});
  stepRun(l,launch,idle,dt);
  assert.equal(courseEvent(launch).kind,'boost');
  assert.ok(Math.abs(launch.speed/10-BOOST_MULTIPLIER)<.035,'grounded boost enters with immediate +30%');
  assert.equal(boostRemaining(launch),BOOST_DURATION);
  let largestAlt=0;
  sample(l,launch,1.3,r=>{largestAlt=Math.max(largestAlt,r.altitude);return idle;});
  assert.equal(largestAlt,0,'strip never jumps without Space');
  assert.ok(Math.abs(boostRemaining(launch)-1.10)<.02);
  sample(l,launch,1.15);
  assert.equal(boostRemaining(launch),0);
  Object.assign(launch,{z:start,x:trackCenter(l,start),altitude:0});
  stepRun(l,launch,idle,dt);
  assert.equal(boostRemaining(launch),0,'same strip cannot be reactivated during this run');
  const manual=Object.assign(freshRun(),{z:start,x:trackCenter(l,start)});
  stepRun(l,manual,idle,dt);
  sample(l,manual,.40,()=>({...idle,jump:true}));
  assert.ok(manual.altitude>1.0&&boostRemaining(manual)>1.9,'Space can deliberately jump during boost');
  const wind=features.find(f=>f.kind==='wind');
  const blown=Object.assign(freshRun(),{z:wind.start+9,x:trackCenter(l,wind.start+9)});
  sample(l,blown,1.8);
  assert.ok((blown.x-trackCenter(l,blown.z))*wind.direction>1.75,'strong wind physically pushes on a no-input run');
  sample(l,blown,5);
  assert.equal(blown.hp,100,'wind alone never forces an edge loss from a central start');
  for(const bear of features.filter(f=>f.kind==='bear')){
    const cautious=Object.assign(freshRun(),{z:bear.start-.05,x:trackCenter(l,bear.start-.05),speed:11,radius:1.06});
    const slow=Object.assign(freshRun(),{z:bear.start-.05,x:trackCenter(l,bear.start-.05),speed:4.7,radius:1.06});
    const timeline=(run,brake,seconds)=>{
      const events=[], poses=[];
      let previous=null;
      for(let n=0;n<seconds/dt;n++){
        stepRun(l,run,{...idle,brake},dt);
        const event=courseEvent(run);
        if(event&&event!==previous){events.push({kind:event.kind,altitude:run.altitude,hp:run.hp});previous=event;}
        poses.push({...featurePose(l,bear,run),altitude:run.altitude});
      }
      return {events,poses};
    };
    const quick=timeline(cautious,false,11), slowRun=timeline(slow,true,11);
    for(const result of [quick,slowRun]){
      assert.equal(result.events[0].kind,'bear-enter');
      const first=result.poses.find(p=>p.active);
      assert.equal(first.bearPhase,'approach');
      assert.ok((first.x-trackCenter(l,first.z))*bear.direction>trackWidth(l,first.z)+7,
        'the first visible pose is in the woods on the correct side');
      assert.ok(result.poses.some(p=>p.bearPhase==='chase'));
      const retreat=result.poses.filter(p=>p.bearPhase==='retreat'&&p.active);
      assert.ok(retreat.length>140,'the camera has time to show the return to forest');
      const last=retreat.at(-1);
      assert.ok((last.x-trackCenter(l,last.z))*bear.direction>trackWidth(l,last.z)+7);
      assert.equal(result.poses.at(-1).active,false,'bear disappears only once it is in woods');
      assert.equal(result.events.filter(e=>e.kind==='bear-exit').length,1);
    }
    assert.equal(cautious.hp,100,'a clean line outruns the chase');
    assert.equal(slow.hits,1,'the bear delivers a single paw strike, not continuous touch damage');
    assert.equal(slow.hp,75);
    assert.deepEqual(slowRun.events.map(e=>e.kind),['bear-enter','bear-hit','bear-exit']);
    assert.ok(slowRun.poses.some(p=>p.bearPhase==='strike'&&p.attack>.42&&p.attack<.50));
    assert.ok(slowRun.poses.some(p=>p.bearPhase==='strike'&&p.altitude>.10),'the paw physically knocks the ball upward');
  }
}

{
  const tree={z:79,x:0,kind:'tree',radius:.34,height:4.15};
  const l=fixture([tree]);
  const start=79-.34-.36+.012;
  const aimed=Object.assign(freshRun(),{z:start,x:trackCenter(l,tree.z),speed:9.5});
  stepRun(l,aimed,idle,dt);
  assert.equal(aimed.hits,1);
  assert.equal(aimed.hp,85);
  assert.ok(aimed.speed<3 && aimed.z<start,'a direct tree trunk hit separates the ball backward');
  const dodge=Object.assign(freshRun(),{z:start-5,x:trackCenter(l,start-5)+1.55});
  sample(l,dodge,1.8);
  assert.ok(dodge.z>tree.z+3 && dodge.hp===100,'the same real tree can be steered around');
}
for(let n=0;n<128;n++){
  const seed=Math.imul(n+1,0x9e3779b9);
  for(let i=0;i<3;i++){
    const l=makeLevel(i,seed);
    assert.equal(l.hazards.length, [40,80,160][i]);
    assert.equal(l.hazards.filter(isMovingHazard).length,[18,36,72][i]);
    const trees=l.hazards.filter(h=>h.kind==='tree');
    assert.ok(trees.length>0);
    for(const tree of trees){
      assert.ok(Math.abs(tree.x)<trackWidth(l,tree.z)-.20);
      assert.ok(l.hazards.every(h=>h===tree||Math.abs(h.z-tree.z)>(i===0?7.1:3.1)));
      assert.ok(!isBridge(l,tree.z));
    }
  }
}

{
  const open={...fixture(),length:2700};
  const strip=courseFeatures(open).find(f=>f.kind==='boost');
  for(const keys of [idle,{...idle,fast:true},{...idle,brake:true}]){
    const from=(z)=>Object.assign(freshRun(),{z,x:trackCenter(open,z),speed:10});
    const fast=sample(open,from(strip.start+.2),1.8,()=>keys);
    const plain=sample(open,from(18),1.8,()=>keys);
    const ratio=fast.speed/plain.speed;
    assert.ok(ratio>1.265&&ratio<1.334,'+30% active rolling target also applies to the held input');
  }
  const obstacle={z:strip.start+3.1,x:0,kind:'tree',radius:.36,height:4.15};
  const solid={...open,hazards:[obstacle]};
  const run=Object.assign(freshRun(),{z:strip.start+.15,x:trackCenter(solid,strip.start+.15),speed:10});
  for(let n=0;n<100&&run.hits===0;n++)stepRun(solid,run,idle,dt);
  assert.equal(run.hits,1);
  assert.ok(run.z<obstacle.z&&run.speed<5&&boostRemaining(run)>0,'solid contact stops the boosted ball before the tree');
}
console.log('Snowball Quest collision, surfaces, growth, trajectories and run status checks passed.');
