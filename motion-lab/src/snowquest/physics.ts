/** Deterministic, metre-based simulation. Rendering may interpolate it, but never changes gameplay. */
export type Surface = 'packed' | 'powder' | 'drift' | 'ice' | 'stone';
export type RunStatus = 'running' | 'won' | 'lost' | 'small';
export type Input = { left: boolean; right: boolean; fast: boolean; brake: boolean; jump: boolean };

export interface Hazard {
  z: number;
  /** Offset from the centre of the trail; use hazardX() to get world X. */
  x: number;
  kind: 'branch' | 'rock' | 'log' | 'roller' | 'rotator' | 'deer' | 'gate' | 'tree';
  /** Ground footprint: sphere/trunk radius, half beam length, or half body width. */
  radius: number;
  /** World metres from ground to the top of the obstacle. */
  height: number;
  phase?: number;
}
export interface Sector {
  start: number;
  end: number;
  /** Centre offset from the trail; width is the full width in metres. */
  x: number;
  width: number;
  surface: Surface;
}
export interface Level {
  id: number;
  title: string;
  subtitle: string;
  length: number;
  target: number;
  hazards: Hazard[];
  sectors: Sector[];
  seed: number;
}
export interface CourseFeature {
  kind: 'spring' | 'boost' | 'wind' | 'bear';
  start: number;
  end: number;
  /** Offset from the trail centre; width is the entire footprint. */
  x: number;
  width: number;
  direction: -1 | 1;
  phase: number;
}
export interface Run {
  z: number;
  x: number;
  altitude: number;
  radius: number;
  hp: number;
  speed: number;
  time: number;
  status: RunStatus;
  hits: number;
}

const ROUTE_STRETCH = [1, 990 / 870, 1485 / 1120] as const;
const alongRoute = (i:number,z:number) => z*ROUTE_STRETCH[i];

const COURSES = [
  {
    title: 'Большой спуск', subtitle: 'Горный склон · основание снеговика', length: 660, target: 1.16,
    peak: 29, halfWidth: 6.05, speed: 10.1, density: 0.58, interval: 16, movers: 18, finishSnow: 52, bridge: null, boosts: [174, 411],
  },
  {
    title: 'Ледяной лес', subtitle: 'Еловый лес и замёрзшая река · средний шар', length: 990, target: 0.96,
    peak: 25, halfWidth: 5.75, speed: 10, density: .30 / ROUTE_STRETCH[1], interval: 14, movers: 36, finishSnow: 56, bridge: [alongRoute(1,393), alongRoute(1,453)], boosts: [alongRoute(1,274), alongRoute(1,586)],
  },
  {
    title: 'Последний снежок', subtitle: 'Открытый перевал · голова снеговика', length: 1485, target: 0.78,
    peak: 44, halfWidth: 6.05, speed: 10.7, density: .17 / ROUTE_STRETCH[2], interval: 13, movers: 72, finishSnow: 61, bridge: [alongRoute(2,693), alongRoute(2,735)], boosts: [alongRoute(2,316), alongRoute(2,848), alongRoute(2,1004)],
  },
] as const;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const ease = (n: number) => { const p = clamp(n, 0, 1); return p * p * (3 - 2 * p); };
const course = (level: Level) => COURSES[clamp(level.id - 1, 0, COURSES.length - 1)];
const START_RADIUS = 0.36;
const MAX_RADIUS = 1.82;
const ATTENUATION = {
  packed: { speed: 1, turn: 1, grip: 7.5, growth: .00115 },
  powder: { speed: .90, turn: .94, grip: 8.6, growth: .0066 },
  drift: { speed: .78, turn: .81, grip: 9.8, growth: .0108 },
  ice: { speed: 1.12, turn: 1.04, grip: 1.10, growth: 0 },
  stone: { speed: 1.00, turn: .96, grip: 8.4, growth: 0 },
} satisfies Record<Surface, { speed: number; turn: number; grip: number; growth: number }>;

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    let n = state = (state + 0x6d2b79f5) >>> 0;
    n = Math.imul(n ^ n >>> 15, n | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

function bridgeAt(level: Level): readonly [number, number] | null { return course(level).bridge; }
export function isBridge(level: Level, z: number): boolean {
  const b = bridgeAt(level);
  return !!b && z >= b[0] && z <= b[1];
}
/** Converts legacy layout metres to the same point on the longer route. */
export const courseDistance = (level:Level,z:number) => alongRoute(level.id-1,z);
export function boostCenters(level: Level): readonly number[] { return course(level).boosts; }
export function finishSnowStart(level: Level): number { return level.length - course(level).finishSnow; }

const featureList = (i: number): readonly CourseFeature[] => {
  const make = (kind: CourseFeature['kind'], start: number, end: number, x: number, width: number, direction: -1 | 1, phase: number): CourseFeature =>
    ({kind,start,end,x,width,direction,phase});
  const spring = (z: number, x: number, direction: -1 | 1) => {
    const pos=alongRoute(i,z);
    return make('spring',pos-1.9,pos+1.9,x,2.4+i*.12,direction,0);
  };
  const zone = (kind: 'wind'|'bear', a: number, b: number, direction: -1 | 1, phase: number) => make(kind,alongRoute(i,a),alongRoute(i,b),0,20,direction,phase);
  const features = i === 0
    ? [spring(112,-2.1,1),spring(296,2.25,-1),spring(540,-2.1,1),zone('wind',215,254,1,.71)]
    : i === 1
      ? [spring(132,-2,1),spring(500,2,-1),spring(745,-2,1),zone('wind',210,255,-1,.29),
        zone('wind',618,666,1,1.9),zone('bear',300,343,-1,.72)]
      : [spring(162,-2,1),spring(522,2,-1),spring(942,-2,1),zone('wind',194,255,1,1.4),
        zone('wind',395,474,-1,.61),zone('wind',742,811,1,2.60),zone('wind',900,935,-1,.26),
        zone('bear',332,385,1,2.1),zone('bear',873,926,-1,-.38)];
  return [...features,...COURSES[i].boosts.map(z=>make('boost',z-9,z+9,0,20,1,0))].sort((a,b)=>a.start-b.start);
};
const FEATURES = COURSES.map((_,i)=>featureList(i));
export function courseFeatures(level: Level): readonly CourseFeature[] {
  const features=FEATURES[clamp(level.id - 1,0,2)];
  return level.length === course(level).length ? features : features.filter(f=>f.end<finishSnowStart(level));
}

export const springTopHeight = .22;
export const treeTrunkScale = .72;
export const bearBody = { halfLength: 1.35, halfWidth: .69, height: 1.75 } as const;

type BearPhase = 'approach' | 'chase' | 'strike' | 'retreat';
type BearPose = {x:number; z:number; angle:number; active:boolean; strength:number; attack?:number; bearPhase?:BearPhase};
interface BearMotion {
  feature: CourseFeature;
  phase: BearPhase;
  since: number;
  gap: number;
  lane: number;
  start: {x:number;z:number;angle:number};
  struck: boolean;
}
const bearApproachSeconds=1.38;
const bearRetreatSeconds=1.65;
const lerp = (a:number,b:number,t:number) => a+(b-a)*t;
const yawMix=(a:number,b:number,p:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*p;
function forestBear(level:Level,f:CourseFeature,z:number,intoTrail:boolean){
  return {x:trackCenter(level,z)+f.direction*(trackWidth(level,z)+8.4),z,
    angle:((intoTrail?-f.direction:f.direction)>0?.23:Math.PI-.23)};
}
export function featurePose(level: Level, f: CourseFeature, run: Run): BearPose {
  const active = run.z >= f.start && run.z <= f.end;
  const z = f.kind === 'wind' ? clamp(run.z,f.start,f.end) : (f.start+f.end)/2;
  if (f.kind === 'bear') {
    const motion=state.get(run)?.bear;
    if(!motion || motion.feature!==f){
      return {...forestBear(level,f,f.start+.30,true),active:false,strength:0};
    }
    const age=run.time-motion.since;
    const pursuitZ=run.z-motion.gap;
    const yaw=Math.PI*.5;
    const pressure=1-clamp((motion.gap-1.42)/3.03,0,1);
    if(motion.phase==='retreat'){
      const p=clamp(age/bearRetreatSeconds,0,1);
      const xz=forestBear(level,f,motion.start.z+13.2,false);
      return {x:lerp(motion.start.x,xz.x,ease(p)),z:lerp(motion.start.z,xz.z,p),
        angle:yawMix(motion.start.angle,xz.angle,ease(p*1.7)),active:p<1,strength:0,bearPhase:'retreat'};
    }
    if(motion.phase==='approach'){
      const p=clamp(age/bearApproachSeconds,0,1);
      return {x:lerp(motion.start.x,trackCenter(level,pursuitZ)+motion.lane,ease(p)),
        z:lerp(motion.start.z,pursuitZ,p),angle:yawMix(motion.start.angle,yaw,ease(p)),
        active:true,strength:pressure*p,bearPhase:'approach'};
    }
    const attack=motion.phase==='strike'?clamp(age/.51,0,1):0;
    return {x:trackCenter(level,pursuitZ)+motion.lane,z:pursuitZ,angle:yaw,
      active:true,strength:pressure,attack,bearPhase:motion.phase};
  }
  if (f.kind === 'wind') {
    const fade = ease((run.z-f.start)/7)*ease((f.end-run.z)/8);
    return {x:trackCenter(level,z),z,angle:0,active,strength:fade*(.53+.47*(1+Math.sin(run.time*1.67+f.phase))/2)};
  }
  return {x:trackCenter(level,z)+f.x,z,angle:0,active,strength:active?1:0};
}

export function trackCenter(level: Level, z: number): number {
  const q = clamp(z, 0, level.length);
  const a = level.id - 1;
  const envelope = ease(q / 46) * ease((level.length - q) / 75);
  const bend = 5.4 * Math.sin(q / (40 - a * 2.5)) + (2.8 + a * 1.15) * Math.sin(q / 91);
  return envelope * bend;
}

export function trackWidth(level: Level, z: number): number {
  const c = course(level);
  const q = clamp(z, 0, level.length);
  const p = q / level.length;
  const regular = c.halfWidth + .49 * Math.sin(q / 58) + .36 * Math.sin(q / 27)
    + 1.2 * (1 - ease(q / 50) + ease((p - .9) / .1));
  const b = c.bridge;
  if (!b) return regular;
  const narrow = ease((q - b[0] + 23) / 23) * ease((b[1] + 23 - q) / 23);
  return regular * (1 - narrow) + (level.id === 3 ? 3.25 : 3.51) * narrow;
}

function rawGround(level: Level, z: number): number {
  const p = z / level.length;
  return course(level).peak * Math.pow(1 - p, 1.32)
    + (2.1 + (level.id - 1) * .75) * Math.sin(z / 61) * Math.sin(Math.PI * p) ** 2
    + .72 * Math.sin(z / 21) * Math.sin(Math.PI * p);
}

export function trackHeight(level: Level, z: number): number {
  const q = clamp(z, 0, level.length);
  let y = rawGround(level, q);
  const b = bridgeAt(level);
  if (b) {
    const deck = ease((q - b[0] + 10) / 10) * ease((b[1] + 10 - q) / 10);
    y += (rawGround(level, (b[0] + b[1]) / 2) - y) * deck;
  }
  return y;
}

export function surfaceAt(level: Level, z: number, x: number): Surface {
  const dx = x - trackCenter(level, z);
  for (let i = level.sectors.length - 1; i >= 0; i--) {
    const s = level.sectors[i];
    if (z >= s.start && z <= s.end && Math.abs(dx - s.x) <= s.width / 2) return s.surface;
  }
  return 'packed';
}

type HazardPose = { x: number; angle: number; active: boolean };

export function isMovingHazard(h: Hazard): boolean {
  return h.kind === 'roller' || h.kind === 'rotator' || h.kind === 'deer' || h.kind === 'gate';
}

/** The one pose used for both rendering and collisions. Positive turn takes +X toward track +Z (world −Z). */
export function hazardPose(level: Level, h: Hazard, time: number): HazardPose {
  const centre = trackCenter(level, h.z);
  const width = trackWidth(level, h.z);
  const phase = h.phase ?? 0;
  let x = centre + h.x;
  let angle = 0;
  let active = true;
  if (h.kind === 'roller') {
    const room = width - h.radius - .35;
    const amplitude = Math.min(2.6, Math.max(.5, room - Math.abs(h.x)));
    x = centre + clamp(h.x + amplitude * Math.sin(time * 1.43 + phase), -room, room);
  } else if (h.kind === 'rotator') {
    const direction = phase < Math.PI ? 1 : -1;
    angle = phase + direction * time * (.79 + level.id * .092);
  } else if (h.kind === 'gate') {
    const room = Math.max(.4, width - h.radius - .3);
    const wave = Math.sin(time * (1.05 + level.id * .16) + phase);
    // Pause gently at each side so the opening reads before the next sweep.
    const shaped = Math.sign(wave) * (1 - (1 - Math.abs(wave)) ** 1.42);
    x = centre + clamp(h.x + room * .84 * shaped, -room, room);
  } else if (h.kind === 'deer') {
    const period = 9.35 - level.id * .37;
    const crossing = 3.85 + width * .12;
    const clock = time + phase / (2 * Math.PI) * period;
    const lap = Math.floor(clock / period);
    const local = clock - lap * period;
    const direction = ((lap % 2 + 2) % 2 === 0 ? 1 : -1) * (h.x < 0 ? -1 : 1);
    const p = clamp((local - 1.35) / crossing, 0, 1);
    const range = width + h.radius + .9;
    // Keep the crossing speed legible through the travel lane, with eased entry and exit.
    x = centre + (p * .73 + ease(p) * .27 - .5) * 2 * direction * range;
    active = local >= 1.35 && local <= 1.35 + crossing;
    angle = direction > 0 ? 0 : Math.PI;
  }
  return { x, angle, active };
}

export function hazardX(level: Level, h: Hazard, time: number): number {
  return hazardPose(level, h, time).x;
}

export function makeLevel(index: number, seed: number): Level {
  const i = clamp(Math.trunc(index), 0, COURSES.length - 1);
  const c = COURSES[i];
  const rand = random((seed >>> 0) ^ Math.imul(i + 1, 0x9e3779b9));
  const level: Level = {
    id: i + 1, title: c.title, subtitle: c.subtitle, length: c.length, target: c.target,
    hazards: [], sectors: [], seed: seed >>> 0,
  };
  const addSurface = (start: number, end: number, x: number, width: number, surface: Surface) =>
    level.sectors.push({ start, end, x, width, surface });
  // Unbroken shoulder snow, interrupted by material changes and special sections.
  addSurface(0, c.length, -c.halfWidth + .7, 1.45, 'powder');
  addSurface(0, c.length, c.halfWidth - .7, 1.45, 'powder');
  if (i === 0) {
    addSurface(alongRoute(i,81), alongRoute(i,103), 1.0, 4.65, 'stone');
    addSurface(alongRoute(i,519), alongRoute(i,543), -1.7, 4.2, 'stone');
  } else if (i === 1) {
    addSurface(alongRoute(i,112), alongRoute(i,208), 0, 18, 'ice');
    addSurface(alongRoute(i,344), alongRoute(i,391), 0, 18, 'ice');
    addSurface(alongRoute(i,457), alongRoute(i,525), 0, 18, 'ice');
    addSurface(alongRoute(i,612), alongRoute(i,729), -.6, 8.6, 'ice');
  } else {
    addSurface(alongRoute(i,116), alongRoute(i,179), 0, 9.4, 'ice');
    addSurface(alongRoute(i,367), alongRoute(i,418), 0, 8.1, 'stone');
    addSurface(alongRoute(i,482), alongRoute(i,554), -1.1, 6.0, 'ice');
    addSurface(alongRoute(i,585), alongRoute(i,685), 0, 11, 'ice');
    addSurface(alongRoute(i,738), alongRoute(i,802), 1.1, 8.6, 'ice');
    addSurface(alongRoute(i,914), alongRoute(i,968), 1.2, 6.6, 'stone');
  }

  // Composed snow strips alternate sides; each has room for a deliberate approach on the marked surface.
  const pace = [64, 59, 57][i];
  const snowMark = new Map<number, number>();
  for (let n = 0, z = 26; z < c.length - 24; n++, z += pace) {
    const start = z + Math.floor(rand() * 9);
    const span = (i === 0 ? 32 : 30) + Math.floor(rand() * 10);
    const flank = (n % 4 === 3 ? 0 : n % 2 === 0 ? -1 : 1);
    const x = flank * (i === 0 ? 2.7 : 2.45) + (rand() - .5) * .65;
    addSurface(start, Math.min(start + span, c.length - 7), x, i === 0 ? 3.55 : 3.2, 'powder');
    addSurface(start + 9, Math.min(start + span - 5, c.length - 7), x + .21 * flank, 1.42, 'drift');
    if (n % 3 === 1) addSurface(start + 5, Math.min(start + span - 8, c.length - 7), -x * .88, 2.0, 'powder');
    snowMark.set(start, x);
  }
  const b = c.bridge;
  if (b) addSurface(b[0], b[1], 0, 18, 'stone');

  // The final descent is fresh, through the whole playable width.
  const finalApproach = finishSnowStart(level);
  addSurface(finalApproach, c.length, 0, 20, 'drift');

  const slots: number[] = [];
  const boostSites: readonly number[] = c.boosts;
  const springs = courseFeatures(level).filter(f=>f.kind==='spring');
  const minZ = 48 + Math.floor(rand() * 6);
  for (let z = minZ; z < finalApproach - 10; z += c.interval + Math.floor(rand() * (i === 2 ? 5 : 6))) {
    if (b && z >= b[0] - 18 && z <= b[1] + 18) continue;
    if (boostSites.some(strip => z >= strip-12 && z <= strip+16)) continue;
    if (springs.some(f=>z >= f.start-3.1 && z<=f.end+5.4)) continue;
    slots.push(z);
  }
  // Reserve a small number of well-spaced alternate slots so the exact
  // moving count never depends on which random spacings hit relief zones.
  if(i>0&&slots.length<=c.movers){
    for(let z=minZ+2;z<finalApproach-10&&slots.length<=c.movers;z+=2.31){
      if(b&&z>=b[0]-18&&z<=b[1]+18)continue;
      if(boostSites.some(strip=>z>=strip-12&&z<=strip+16))continue;
      if(springs.some(f=>z>=f.start-3.1&&z<=f.end+5.4))continue;
      if(slots.every(other=>Math.abs(other-z)>=8.4))slots.push(z);
    }
    slots.sort((a,b)=>a-b);
  }
  const movingKinds: readonly Hazard['kind'][] = i === 0
    ? ['rotator', 'gate', 'deer', 'roller', 'rotator']
    : i === 1 ? ['deer', 'gate', 'roller', 'deer', 'rotator', 'gate']
      : ['roller', 'gate', 'rotator', 'deer', 'roller', 'rotator', 'gate', 'deer'];
  const fixedKinds = ['rock', 'branch', 'rock', 'log', 'branch', 'log'] as const;
  const movingCount = Math.min(slots.length - 1, c.movers);
  let mi = 0, fi = 0;
  for (const [n, z] of slots.entries()) {
    // Spread each type over the whole track instead of presenting a cluster of identical hazards.
    const moving = n > 0
      && Math.floor(n * movingCount / (slots.length - 1)) > Math.floor((n - 1) * movingCount / (slots.length - 1));
    const kind = moving ? movingKinds[mi++ % movingKinds.length] : fixedKinds[fi++ % fixedKinds.length];
    const radius = kind === 'rotator' ? Math.min(1.65 + rand() * .55,trackWidth(level,z)-2.57)
      : kind === 'deer' ? .64 + rand() * .19
        : kind === 'gate' ? 1.20 + rand() * .34
          : kind === 'log' ? 1.47 + rand() * .28
            : kind === 'rock' ? .64 + rand() * .35
              : kind === 'roller' ? 1 + rand() * .34 : .53 + rand() * .25;
    const height = kind === 'rotator' ? .66 + rand() * .17
      : kind === 'deer' ? 1.36 + rand() * .18
        : kind === 'gate' ? 1.01 + rand() * .19
          : kind === 'log' ? .67 : kind === 'rock' ? .85 + rand() * .31
            : kind === 'roller' ? radius * 2 : .43;
    const nearestSnow = [...snowMark].find(([start]) => z >= start + 2 && z <= start + 27);
    const flank = nearestSnow && Math.abs(nearestSnow[1]) > 1 ? -Math.sign(nearestSnow[1]) : n % 2 ? -1 : 1;
    const x = kind === 'deer' ? flank
      : moving ? (rand() - .5) * (kind === 'rotator' ? .9 : 1.2)
        : flank * (n % 4 === 2 ? .55 + rand() * 1.06 : 1.63 + rand() * 1.10);
    level.hazards.push({ z, x, kind, radius, height, ...(moving ? { phase: rand() * 2 * Math.PI } : {}) });
  }
  // Fixed, readable logs after a boost; either flank remains open without jumping.
  if (i === 0) {
    level.hazards.push({ z: 180, x: 0, kind: 'log', radius: 1.75, height: .64 });
    level.hazards.push({ z: 418, x: 0, kind: 'log', radius: 1.83, height: .72 });
  } else if (i === 2) {
    level.hazards.push({ z: alongRoute(i,855), x: 0, kind: 'log', radius: 1.8, height: .78 });
  }
  // A second, independent seeded pass places small solid scenery on the
  // playable shoulders. It must not move any established obstacle or fill the
  // open middle of a gate, jump approach, bridge, or chase section.
  const goal = [40,45,51][i];
  const decor = random((seed >>> 0) ^ Math.imul(i + 11, 0x85ebca6b));
  const candidates: number[] = [];
  const zones = courseFeatures(level);
  for (let z=36+decor()*3; z<finalApproach-12; z+=2.05) {
    if (b && z>b[0]-23 && z<b[1]+23) continue;
    if (zones.some(f=>f.kind!=='wind' && z>f.start-4.1 && z<f.end+5.9)) continue;
    candidates.push(z+decor()*.85);
  }
  let added=0;
  while (level.hazards.length<goal || !level.hazards.some(h=>h.kind==='tree')) {
    let best=-1, bestScore=7.15;
    for (const [j,z] of candidates.entries()){
      const gap=level.hazards.reduce((m,h)=>Math.min(m,Math.abs(z-h.z)),90);
      if(gap>bestScore){bestScore=gap;best=j;}
    }
    if(best<0){
      // A dense seed can already have every ordinary slot occupied. Replace
      // its earliest small fixed rock on a free shoulder rather than omit the
      // tree or squeeze it against a different obstacle.
      const fixed=level.hazards.find(h=>h.kind==='rock' && (!b || h.z<b[0]-23 || h.z>b[1]+23)
        && !zones.some(f=>f.kind!=='wind' && h.z>f.start-4.1 && h.z<f.end+5.9));
      const replacement=fixed??level.hazards.find(h=>h.kind==='rock');
      if(replacement&&!level.hazards.some(h=>h.kind==='tree')){
        replacement.kind='tree';
        replacement.radius=.32;
        replacement.height=4.05;
        replacement.x=(replacement.x<0?-1:1)*(trackWidth(level,replacement.z)-.44);
      }
      break;
    }
    const z=candidates.splice(best,1)[0];
    const nearest=level.hazards.reduce<Hazard|null>((a,h)=>!a||Math.abs(h.z-z)<Math.abs(a.z-z)?h:a,null);
    const wind=zones.find(f=>f.kind==='wind'&&z>=f.start&&z<=f.end);
    const snow=[...snowMark].find(([start])=>z>=start&&z<=start+31);
    const flank=wind?-wind.direction:snow&&Math.abs(snow[1])>1
      ? -Math.sign(snow[1]):nearest&&Math.abs(nearest.x)>.8?-Math.sign(nearest.x):(added%2===0?-1:1);
    const kind = (['tree','rock','branch','tree','rock'] as const)[added%5];
    const radius=kind==='tree'?.28+decor()*.09:kind==='rock'?.39+decor()*.17:.42+decor()*.17;
    const height=kind==='tree'?3.8+decor()*.65:kind==='rock'?.54+decor()*.22:.35+decor()*.11;
    const x=flank*(trackWidth(level,z)-(.35+decor()*.19));
    level.hazards.push({z,x,kind,radius,height});
    added++;
  }
  // Keep the first route's established length/density; add readable staggered
  // lanes to later routes without crowding boosts, bridges or chase entrances.
  const baseline = 40;
  if (i===0) {
    while (level.hazards.length>baseline) {
      const idx=level.hazards.findIndex(h=>h.kind==='branch');
      if(idx<0)break;
      level.hazards.splice(idx,1);
    }
  } else {
    const target=baseline*(2**i);
    const staggered:number[]=[];
    for(let z=40+decor()*2;z<finalApproach-12;z+=1.64){
      if (b && z>b[0]-19 && z<b[1]+19) continue;
      if (zones.some(f=>f.kind!=='wind' && z>f.start-3 && z<f.end+5)) continue;
      staggered.push(z+decor()*.32);
    }
    let lastExtra=-90;
    for(let pass=0;pass<2&&level.hazards.length<target;pass++){
      lastExtra=-90;
      for(const z of staggered){
        if(level.hazards.length>=target)break;
        if(Math.abs(z-lastExtra)<3.12 || level.hazards.some(h=>Math.abs(h.z-z)<(h.kind==='tree'?3.16:isMovingHazard(h)?3.65:3.11)))continue;
        const nearest=level.hazards.reduce((a,h)=>Math.abs(h.z-z)<Math.abs(a.z-z)?h:a);
        const important=nearest.kind!=='tree'&&Math.abs(nearest.x)<2.2&&Math.abs(nearest.z-z)<7.2;
        const flank=important&&Math.abs(nearest.x)>.55?Math.sign(nearest.x):added%2===0?-1:1;
        const width=trackWidth(level,z);
        const kind=(['branch','rock','log','branch','rock'] as const)[added%5];
        const x=flank*(width-(important?.58:.76+decor()*.41));
        const radius=kind==='log'?.93+decor()*.12:kind==='rock'?.55+decor()*.23:.62+decor()*.21;
        const height=kind==='log'?.64:kind==='rock'?.72+decor()*.17:.48;
        level.hazards.push({z,x,kind,radius,height});
        added++;lastExtra=z;
      }
      staggered.reverse();
    }
  }
  level.hazards.sort((a, b) => a.z - b.z);
  return level;
}

export const BOOST_DURATION = 2.4;
export const BOOST_MULTIPLIER = 1.30;
type CourseEvent = { kind: 'spring' | 'boost' | 'impact' | 'bear-enter' | 'bear-hit' | 'bear-exit'; time: number; hazard?: Hazard['kind'] };
interface Dynamics {
  sideSpeed: number;
  verticalSpeed: number;
  jumpHeld: boolean;
  lastHit: number;
  lastHazard: Hazard | null;
  privateTime: number;
  finishEntryArea: number | null;
  recoil: number;
  veer: number;
  veerUntil: number;
  wind: number;
  spring: CourseFeature | null;
  bear: BearMotion | null;
  bearVisits: Set<CourseFeature>;
  stripUses: Set<CourseFeature>;
  boostUntil: number;
  event: CourseEvent | null;
}
const state = new WeakMap<Run, Dynamics>();
const dynamics = (): Dynamics => ({ sideSpeed: 0, verticalSpeed: 0, jumpHeld: false, lastHit: -99, lastHazard: null, privateTime: 0, finishEntryArea: null,
  recoil: 0, veer: 0, veerUntil: 0, wind: 0, spring: null, bear: null, bearVisits: new Set(), stripUses: new Set(), boostUntil: 0, event: null,
});
export function courseEvent(run: Run): CourseEvent | null { return state.get(run)?.event ?? null; }
export function boostRemaining(run: Run): number {
  return Math.max(0, (state.get(run)?.boostUntil ?? 0) - run.time);
}

export function freshRun(): Run {
  const run: Run = { z: 0, x: 0, altitude: 0, radius: START_RADIUS, hp: 100, speed: 7.7, time: 0, status: 'running', hits: 0 };
  state.set(run, dynamics());
  return run;
}

const DAMAGE = { branch: 5, rock: 15, log: 20, roller: 25, rotator: 15, deer: 20, gate: 20, tree: 15 } as const;
const SHRINK = { branch: .022, rock: .073, log: .107, roller: .137, rotator: .073, deer: .107, gate: .107, tree: .073 } as const;

export const hazardHalfDepth = { rotator: .17, deer: .30, gate: .31 } as const;
const protectedFinishHits = 3;
const bearGapTarget = (speed:number) => clamp(1.48+(speed-4.85)*.60,1.44,4.45);

type Contact = { nx:number; nz:number; depth:number };

function normalOf(x:number,z:number,edge:number,forward:number):Contact|null {
  const d=Math.hypot(x,z);
  if(d>=edge) return null;
  return d>1e-6 ? {nx:x/d,nz:z/d,depth:edge-d} : {nx:0,nz:forward,depth:edge};
}

function orientedContact(dx:number,dz:number,dy:number,r:number,w:number,h:number,angle:number,forward:number):Contact|null {
  if(Math.abs(dy)>=r) return null;
  const reach=Math.sqrt(r*r-dy*dy);
  const c=Math.cos(angle),s=Math.sin(angle);
  const x=dx*c+dz*s,z=-dx*s+dz*c;
  const qx=clamp(x,-w,w),qz=clamp(z,-h,h);
  let u=x-qx,v=z-qz,depth:number;
  const d=Math.hypot(u,v);
  if(d>=reach) return null;
  if(d>1e-7){u/=d; v/=d; depth=reach-d;}
  else if(w-Math.abs(x)<h-Math.abs(z)){u=x<0?-1:1;v=0;depth=reach+w-Math.abs(x);}
  else{u=0;v=Math.abs(z)<1e-7?forward*(c<0?-1:1):Math.sign(z);depth=reach+h-Math.abs(z);}
  return {nx:u*c-v*s,nz:u*s+v*c,depth};
}

function collider(level:Level,h:Hazard,x:number,z:number,alt:number,r:number,time:number):Contact|null {
  const pose=hazardPose(level,h,time);
  if(!pose.active) return null;
  const dx=x-pose.x,dz=z-h.z;
  if(Math.abs(dx)>h.radius+r+.42||Math.abs(dz)>h.radius+r+.42)return null;
  const ground=trackHeight(level,h.z);
  const y=alt+trackHeight(level,z)+r-ground;
  if(h.kind==='tree'){
    const dy=y-clamp(y,0,h.height*treeTrunkScale);
    return dy<r ? normalOf(dx,dz,Math.sqrt(Math.max(0,r*r-dy*dy))+h.radius,-1) : null;
  }
  if(h.kind==='roller'||h.kind==='rock'){
    const ball=h.kind==='roller';
    const ry=ball ? h.radius : .65*h.height;
    const dy=y-(ball ? h.radius : .43*h.height);
    if(Math.abs(dy)>=r+ry)return null;
    if(ball) return normalOf(dx,dz,Math.sqrt((r+ry)**2-dy*dy),-1);
    // Rounded footprint of the angular rock, when approached low enough.
    const vertical=Math.sqrt(Math.max(0,1-(dy/(r+ry))**2));
    const a=pose.angle+.72, c=Math.cos(a),s=Math.sin(a);
    const u=dx*c+dz*s,v=-dx*s+dz*c;
    const rx=(r+h.radius*.98)*vertical,rz=(r+h.radius*.81)*vertical;
    if(rx<.01||rz<.01||Math.hypot(u/rx,v/rz)>=1)return null;
    const dist=Math.hypot(dx,dz);
    if(dist<1e-7)return {nx:0,nz:-1,depth:Math.min(rx,rz)};
    const edge=dist/Math.hypot(u/rx,v/rz);
    return {nx:dx/dist,nz:dz/dist,depth:edge-dist};
  }
  if(h.kind==='log'||h.kind==='branch'){
    // The local-X trunk carries bark, snow, and twigs; its rounded contact
    // uses the same yaw and footprint instead of a swept rectangular barrier.
    const log=h.kind==='log';
    const a=log?.11:.37,c=Math.cos(a),s=Math.sin(a);
    const width=h.radius*(log?1:.875), thick=h.height*(log?.42:.24);
    const q=dx*c+dz*s,v=-dx*s+dz*c;
    const left=q-clamp(q,-width+thick*.45,width-thick*.45);
    const reach=r+thick,dy=y-thick*.87;
    if(Math.abs(dy)>=reach)return null;
    const overlap=normalOf(left,v,Math.sqrt(reach*reach-dy*dy),-1);
    return overlap && {nx:overlap.nx*c-overlap.nz*s,nz:overlap.nx*s+overlap.nz*c,depth:overlap.depth};
  }
  if(h.kind==='rotator'){
    const dy=y-clamp(y,0,h.height+.075);
    const pivot=dy<r ? normalOf(dx,dz,Math.sqrt(Math.max(0,r*r-dy*dy))+.125,-1) : null;
    const beamY=y-clamp(y,.36*h.height,h.height);
    return orientedContact(dx,dz,beamY,r,h.radius,hazardHalfDepth.rotator,pose.angle,-1) ?? pivot;
  }
  const dy=y-clamp(y,h.kind==='gate'?.07*h.height:0,h.height);
  return orientedContact(dx,dz,dy,r,h.radius,hazardHalfDepth[h.kind],pose.angle,-1);
}

function bearCollider(level:Level,f:CourseFeature,run:Run,swipe=0):Contact|null {
  const p=featurePose(level,f,run);
  if(!p.active)return null;
  const dx=run.x-p.x,dz=run.z-p.z,r=run.radius;
  if(Math.abs(dx)>r+bearBody.halfLength+swipe||Math.abs(dz)>r+bearBody.halfLength+swipe)return null;
  const y=run.altitude+trackHeight(level,run.z)+r-trackHeight(level,p.z);
  return orientedContact(dx,dz,y-clamp(y,0,bearBody.height),r,bearBody.halfLength+swipe,bearBody.halfWidth+swipe*.3,p.angle,1);
}

/** Contacts are solved every fixed step, independently from the HP cooldown. */
function separate(level:Level,run:Run,d:Dynamics,hit:Contact,grip:number,reflect:boolean):void {
  const {nx,nz,depth}=hit;
  const z=clamp(run.z+nz*(depth+.012),0,level.length);
  const cx=trackCenter(level,z);
  const span=Math.max(.4,trackWidth(level,z)-.22*run.radius-.08);
  const pushX=run.x+nx*(depth+.012);
  run.z=z;
  run.x=clamp(pushX,cx-span,cx+span);

  const incomingZ=run.speed+d.recoil;
  const into=d.sideSpeed*nx+incomingZ*nz;
  if(into<0&&reflect){
    const targetX=d.sideSpeed-1.22*into*nx;
    const targetZ=incomingZ-1.22*into*nz;
    const offset=run.x-cx;
    const safeSide=targetX>=0 ? span-offset : span+offset;
    const cap=Math.min(3.35,Math.max(0,safeSide-.18)*Math.max(2.1,grip)*.71);
    if (Math.abs(nx)>.06) d.sideSpeed=clamp(targetX,-cap,cap);
    run.speed=clamp(targetZ,0,run.speed);
    d.recoil=clamp(targetZ,-3.15,0);
    if(nz<-.54&&Math.abs(nx)<.46){
      // A near head-on rebound tips away from the obstruction, avoiding both
      // an indefinite bumper-to-bumper lock and a teleport through the solid.
      d.veer=Math.abs(offset)>.55?Math.sign(offset):offset>=0?-1:1;
      if(span-offset*d.veer<1.6)d.veer*=-1;
      d.veerUntil=run.time+.82;
    }
  }
}

function applyDamage(run:Run,d:Dynamics,kind:Hazard['kind']|'bear',speed:number):void {
  const heavy=speed>=14.15;
  const resilience=clamp((run.radius-.68)*.13,0,.13);
  run.hp=Math.max(0,run.hp-(heavy?35:kind==='bear'?25:DAMAGE[kind]));
  run.radius=Math.max(START_RADIUS,run.radius*(1-(heavy?.18:kind==='bear'?.137:SHRINK[kind])*(1-resilience)));
  d.lastHit=run.time;
  d.event=kind==='bear'?{kind:'bear-hit',time:run.time}:{kind:'impact',time:run.time,hazard:kind};
  run.hits++;
  if(run.hp===0)run.status='lost';
}

function packFinishSnow(level: Level, run: Run, d: Dynamics, prevZ: number, material: Surface): void {
  const start = finishSnowStart(level);
  if (run.z < start || run.z <= prevZ || material !== 'drift' || run.hits > protectedFinishHits) return;
  if (d.finishEntryArea === null) d.finishEntryArea = run.radius * run.radius;
  const targetArea = level.target * level.target;
  const deficit = Math.max(0, targetArea - d.finishEntryArea);
  if (deficit <= 0) return;
  // A soft mixture of snow underfoot and suspended flakes fills the remaining layer with
  // distance, even on a jump. No health recovery, no resize triggered by crossing the line.
  const fraction = ease((run.z - start) / (level.length - start - 1.5));
  const coveredArea = d.finishEntryArea + deficit * fraction;
  if (coveredArea > run.radius * run.radius) run.radius = Math.sqrt(coveredArea);
}

function advance(level: Level, run: Run, input: Input, dt: number) {
  let d = state.get(run);
  if (!d || run.time + 1e-6 < d.privateTime) {
    d = dynamics();
    state.set(run, d);
  }
  const prevZ = run.z;
  const prevGround = trackHeight(level, prevZ);
  const prevX = run.x;
  const prevAlt = run.altitude;
  const center = trackCenter(level, prevZ);
  const surface = surfaceAt(level, prevZ, prevX);
  const response = ATTENUATION[surface];
  const airborne = prevAlt > .001 || d.verticalSpeed > 0;
  const jumpPressed = input.jump && !d.jumpHeld;
  d.jumpHeld = input.jump;
  run.time += dt;
  d.privateTime = run.time;

  const features=courseFeatures(level);
  if(!airborne){
    const strip=features.find(f=>f.kind==='boost'&&prevZ>=f.start&&prevZ<=f.end
      && Math.abs(prevX-center-f.x)<=f.width/2 && !d.stripUses.has(f));
    if(strip){
      d.stripUses.add(strip);
      // A grounded kick at entry, followed by a timed rolling target.
      // Subsequent impacts still naturally remove speed in the contact solver.
      if(run.time>=d.boostUntil) run.speed*=BOOST_MULTIPLIER;
      d.boostUntil=run.time+BOOST_DURATION;
      d.event={kind:'boost',time:run.time};
    }
  }

  const downhill = (prevGround - trackHeight(level, prevZ + 1.5)) / 1.5;
  const baseSpeed = (course(level).speed + clamp(6.7 * downhill, -.95, 1.4) + (run.radius - .36) * .4) * response.speed;
  const boosted=run.time<d.boostUntil;
  const desired = (input.brake ? 4.45 * response.speed : input.fast ? baseSpeed + 4.85 : baseSpeed)
    * (boosted ? BOOST_MULTIPLIER : 1);
  const acceleration = input.brake ? (surface === 'ice' ? 1.68 : 5.6) : airborne ? .95 : boosted ? 3.15 : 2.30;
  run.speed += (desired - run.speed) * (1 - Math.exp(-acceleration * dt));
  d.recoil *= Math.exp(-7.3*dt);
  const nextZ = clamp(prevZ + (run.speed + d.recoil) * dt,0,level.length);
  const dz = nextZ - prevZ;
  const turn = Number(input.right) - Number(input.left);
  const moveRate = (input.brake ? 5.3 : 6.45) * response.turn * (1 - Math.max(0, run.radius - .45) * .14);
  const icy = surface==='ice';
  const counterSteer = icy && turn*d.sideSpeed<0;
  // Ice resists a new edge, holds lateral momentum for a long time after
  // release, and still lets a deliberate counter-steer arrest a skid.
  const grip = (counterSteer ? 1.62 : icy&&turn===0 ? .50 : response.grip)*(airborne?.39:1);
  const gust=features.find(f=>f.kind==='wind'&&prevZ>=f.start&&prevZ<=f.end);
  const windSide=gust?.direction??0;
  const edgeRoom=trackWidth(level,prevZ)-.22*run.radius-(prevX-center)*windSide;
  const windSpeed=gust && featurePose(level,gust,run).strength * windSide
    * (1.29+level.id*.64) * ease((edgeRoom-.44)/1.50) * (airborne?1.19:1) * (surface==='ice'?1.11:1);
  d.wind += ((windSpeed||0)-d.wind)*(1-Math.exp(-2.2*dt));
  const ai=turn===0 && run.time<d.veerUntil ? d.veer*(d.veerUntil-run.time)*3.95 : 0;
  d.sideSpeed += (turn * moveRate + ai - d.sideSpeed) * (1 - Math.exp(-grip * dt));
  run.z = nextZ;
  const steeringOffset=prevX-center+d.sideSpeed*dt;
  if (Math.abs(d.wind)<1e-4) d.wind=0;
  let windShift=0;
  if (d.wind!==0) {
    const windDir=Math.sign(d.wind);
    // Leave room for the visible narrowing ahead as well as today's edge.
    // Only the wind is limited: the solver does not silently correct a player's steering.
    let safeWidth=trackWidth(level,nextZ);
    for(let ahead=9;ahead<=54;ahead+=9) safeWidth=Math.min(safeWidth,trackWidth(level,nextZ+ahead));
    const windRoom=Math.max(0,safeWidth-.22*run.radius-.52-steeringOffset*windDir);
    windShift=windDir*Math.min(Math.abs(d.wind)*dt,windRoom*.42);
  }
  run.x = trackCenter(level,nextZ)+steeringOffset+windShift;

  const pad=features.find(f=>f.kind==='spring'&&nextZ>=f.start&&prevZ<=f.end
    && Math.abs(run.x-featurePose(level,f,run).x) <= f.width/2);
  if (pad && pad!==d.spring && prevAlt <= springTopHeight+.055 && d.verticalSpeed<=0) {
    d.spring=pad;
    d.verticalSpeed=8.1;
    d.sideSpeed+=pad.direction*2.7;
    d.recoil=-2.4;
    run.speed*=.85;
    d.event={kind:'spring',time:run.time};
  } else if (!airborne && jumpPressed) {
    d.verticalSpeed = 6.45 - Math.max(0, run.radius - .42) * .32;
  }
  if (airborne || d.verticalSpeed > 0) {
    d.verticalSpeed -= 13.4 * dt;
    run.altitude = Math.max(0, prevGround + prevAlt + d.verticalSpeed * dt - trackHeight(level, nextZ));
    if (run.altitude === 0 && d.verticalSpeed < 0) d.verticalSpeed = 0;
  }

  // An edge reached by the player's actual movement still fails; obstacle
  // projections below are not allowed to eject the ball by a correction.
  if (Math.abs(run.x - trackCenter(level, nextZ)) > trackWidth(level, nextZ) - .22 * run.radius) {
    run.hp = 0;
    run.status = 'lost';
    return;
  }

  const beforeImpact=run.speed;
  for (const h of level.hazards) {
    if (h.z > Math.max(run.z,prevZ)+4.35) break;
    if (h.z < Math.min(run.z,prevZ)-4.35) continue;
    const mayHit=d.lastHazard!==h&&run.time-d.lastHit>=.84;
    let contact=collider(level,h,run.x,run.z,run.altitude,run.radius,run.time);
    if (!contact) {
      // Swept midpoint pairing keeps phase, altitude and collision aligned.
      const middle=collider(level,h,(run.x+prevX)*.5,(run.z+prevZ)*.5,(run.altitude+prevAlt)*.5,run.radius,run.time-dt*.5);
      if(!middle)continue;
      contact=middle;
    }
    const originalContact=contact;
    for(let n=0;n<3 && contact;n++){
      separate(level,run,d,contact,grip,n===0);
      contact=collider(level,h,run.x,run.z,run.altitude,run.radius,run.time);
    }
    if(mayHit){
      d.lastHazard=h;
      applyDamage(run,d,h.kind,beforeImpact);
      if(run.status==='lost')return;
    } else if(run.time-d.lastHit>=.84 && Math.abs(originalContact.nz)>.30
      && d.event?.kind!=='impact') d.event={kind:'impact',time:run.time,hazard:h.kind};
  }

  const nearbyBear=features.find(f=>f.kind==='bear'&&run.z>=f.start&&run.z<=f.end);
  if(!d.bear&&nearbyBear&&!d.bearVisits.has(nearbyBear)){
    d.bearVisits.add(nearbyBear);
    d.bear={feature:nearbyBear,phase:'approach',since:run.time,gap:4.45,
      lane:nearbyBear.direction*.75,start:forestBear(level,nearbyBear,nearbyBear.start+.30,true),struck:false};
    if(d.event?.time!==run.time)d.event={kind:'bear-enter',time:run.time};
  }
  if(d.bear){
    const motion=d.bear, f=motion.feature;
    const age=run.time-motion.since;
    if(motion.phase==='retreat'){
      if(age>=bearRetreatSeconds)d.bear=null;
    }else{
      const retreat=()=>{
        motion.start=featurePose(level,f,run);
        motion.phase='retreat';motion.since=run.time;
        if(d.event?.time!==run.time)d.event={kind:'bear-exit',time:run.time};
      };
      if(run.z>f.end){retreat();}
      else{
        const offset=run.x-trackCenter(level,run.z);
        const targetLane=clamp(offset*.90,-trackWidth(level,run.z)*.76,trackWidth(level,run.z)*.76);
        motion.lane+=(targetLane-motion.lane)*(1-Math.exp(-1.85*dt));
        if(motion.phase==='approach'&&age>=bearApproachSeconds){motion.phase='chase';motion.since=run.time;}
        if(motion.phase==='chase'){
          motion.gap+=(bearGapTarget(run.speed)-motion.gap)*(1-Math.exp(-2.10*dt));
          if(run.time-d.lastHit>=.84&&bearCollider(level,f,run,.70)){
            motion.phase='strike';motion.since=run.time;
          }else{
            const solid=bearCollider(level,f,run);
            if(solid)separate(level,run,d,solid,grip,false);
          }
        }else if(motion.phase==='strike'){
          if(age>=.23&&!motion.struck&&bearCollider(level,f,run,.92)){
            const sx=Math.sign(run.x-featurePose(level,f,run).x)||f.direction;
            motion.struck=true;
            const solid=bearCollider(level,f,run);
            if(solid)separate(level,run,d,solid,grip,false);
            const span=trackWidth(level,run.z)-.22*run.radius;
            const edge=span-(run.x-trackCenter(level,run.z))*sx;
            d.sideSpeed=sx*Math.min(4.0,Math.max(0,edge-.28)*2.1);
            d.verticalSpeed=2.7;
            run.speed+=1.38;
            applyDamage(run,d,'bear',beforeImpact);
            if(run.status==='lost')return;
          }
          if(age>=.51){
            if(motion.struck)retreat();
            else {motion.phase='chase';motion.since=run.time;motion.gap=Math.max(motion.gap,2.4);}
          }
        }
      }
    }
  }

  const landedSurface = surfaceAt(level,run.z,run.x);
  if (run.altitude < .055 && run.z > prevZ) {
    const density = course(level).density;
    const growth = ATTENUATION[landedSurface].growth * Math.hypot(run.z-prevZ, d.sideSpeed*dt+windShift) * density;
    run.radius = Math.min(MAX_RADIUS, Math.sqrt(run.radius * run.radius + growth));
  }

  packFinishSnow(level, run, d, prevZ, landedSurface);
  if (run.z >= level.length) run.status = run.radius + 1e-6 >= level.target ? 'won' : 'small';
}

export function stepRun(level: Level, run: Run, input: Input, dt: number): void {
  if (run.status !== 'running' || !Number.isFinite(dt) || dt <= 0) return;
  // Fixed-step callers use 1/120. Cap irregular callers and subdivide coarser steps.
  const elapsed = Math.min(dt, .1);
  const count = Math.ceil(elapsed * 120 - 1e-9);
  for (let i = 0; i < count && run.status === 'running'; i++) advance(level, run, input, elapsed / count);
}
