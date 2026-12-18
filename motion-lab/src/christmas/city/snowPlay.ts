import type { NightFrame } from './nightProjection';
import type { SnowFamily } from './snowFamily';

export type SnowPlayAtlases = {
  snowWide?: HTMLImageElement;
  snowCompact?: HTMLImageElement;
  familyWide?: HTMLImageElement;
  familyCompact?: HTMLImageElement;
  questSnowman?: boolean;
};

const atlas = {
  width: 256, height: 156, columns: 13,
  groundX: 128, groundY: 114, pixelsPerWorldUnit: 44,
  fps: 8, build: 100, toss: 40,
} as const;

type Point = { x: number; y: number };

// Use the existing canvas as the visit identity. A viewport change can
// choose another atlas without restarting the action. Wait for the real
// image before advancing this clock, so a cold load starts with ball one.
const buildClocks=new WeakMap<CanvasRenderingContext2D,{start:number;alreadyQuiet:boolean;familyStart?:number}>();
export function snowBuildFrame(elapsed:number) {
  return Math.max(0,Math.min(atlas.build-1,Math.floor(elapsed*atlas.fps)));
}

export function paintSnowPlay(
  c: CanvasRenderingContext2D,
  f: NightFrame,
  atlases: SnowPlayAtlases,
  build: Point,
  toss: Point,
  u: number,
  time: number,
  still: boolean,
  openLawns: boolean,
  family?: SnowFamily,
) {
  // The two field positions share a camera projection, but not a light field.
  // Don't borrow the colder meadow sprites for the warm inside of the plaza.
  const fieldWide=openLawns||f.h>=260;
  const sheet = fieldWide ? atlases.snowWide : atlases.snowCompact;
  if (!sheet?.complete || !sheet.naturalWidth || f.w <= 1 || f.h <= 1) return;
  const scale = u / atlas.pixelsPerWorldUnit;
  const draw = (pt: Point, index: number, atScale=scale) => {
    const sx = index % atlas.columns * atlas.width;
    const sy = Math.floor(index / atlas.columns) * atlas.height;
    c.drawImage(
      sheet, sx, sy, atlas.width, atlas.height,
      pt.x - atlas.groundX * atScale, pt.y - atlas.groundY * atScale,
      atlas.width * atScale, atlas.height * atScale,
    );
  };
  // Starting in reduced motion shows the still tableau. A mid-play pause
  // or preference change freezes the current pose, not a different stage.
  const quietStart=still&&time<=.0001;
  let clock=buildClocks.get(c);
  if(!clock){clock={start:time,alreadyQuiet:quietStart};buildClocks.set(c,clock);}
  const tossFrame=Math.floor((time+1.22)*atlas.fps)%atlas.toss;
  draw(toss,atlas.build+(quietStart?9:tossFrame));
  const since=time-clock.start+(atlases.questSnowman?13.65:0);
  const first=family?.anchor??build, firstScale=(family?.unit??u)/atlas.pixelsPerWorldUnit;
  const additions=fieldWide?atlases.familyWide:atlases.familyCompact;
  if(!family?.people.length || !additions?.complete || !additions.naturalWidth || (!clock.alreadyQuiet&&since<13.65)){
    draw(first,clock.alreadyQuiet||atlases.questSnowman?atlas.build-1:snowBuildFrame(since),firstScale);
    return;
  }
  if(clock.familyStart===undefined)clock.familyStart=time;
  paintFamily(c,additions,family,clock.alreadyQuiet?Infinity:time-clock.familyStart);

}

const pct=(v:number)=>Math.max(0,Math.min(1,v));
const eased=(v:number)=>{const a=pct(v);return a*a*(3-2*a);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
type Layer={x:number;y:number;scale:number;cell:number;rise?:number;turn?:number;mirror?:boolean};

/** Reuse the exact approved first 100 poses, then build each additional
 * sculpture before starting the next. Completed figures have no resident in
 * their plate; a single live resident moves between the successive positions. */
function paintFamily(c:CanvasRenderingContext2D,sheet:HTMLImageElement,family:SnowFamily,t:number){
  const [first,...next]=family.people, layers:Layer[]=[{...first,cell:8}];
  const phases=[4.1,4.1,4.1,3.8];
  const unit=family.unit;
  const stay=(p:Point,sign:number)=>({x:p.x+sign*.82*unit,y:p.y+.11*unit});
  let previous={x:family.anchor.x-.04*unit,y:family.anchor.y+.49*unit};
  let facing=1, active=false;
  for(let i=0;i<next.length;i++){
    const p=next[i],dog=i===3,span=phases[i];
    const side=previous.x<=p.x?-1:1;
    const here=stay(p,side);
    if(t>=span){
      layers.push({...p,cell:dog?7:8});
      t-=span;previous=here;facing=-side;
      continue;
    }
    const walk=eased(t/.82),work=Math.max(0,t-.82);
    const actor={x:lerp(previous.x,here.x,walk),y:lerp(previous.y,here.y,walk)};
    if(t>.82)actor.x+=-side*Math.sin(work*3.2)*.10*unit;
    layers.push({...actor,scale:unit*.94,cell:10+(t<.82?Math.floor(t*11)%4:Math.floor(work*4)%3),mirror:t<.82?here.x<previous.x:side>0});
    if(t>.82){
      if(dog){
        layers.push({...p,cell:Math.min(7,Math.floor(work/.32))});
      }else if(work>=2.64){
        layers.push({...p,cell:8});
      }else{
        const phase=work<.99?0:work<1.78?1:2;
        const begins=[0,.99,1.78], spans=[.99,.79,.86];
        const rise=[0,.58,.98],balls=[1,.72,.54];
        for(let j=0;j<=phase;j++){
          const a=j<phase?1:eased((work-begins[j])/spans[j]);
          const x=p.x+side*(1-a)*p.scale*(j===0?.73:.45);
          const lift=rise[j]*a+(j>0?Math.sin(Math.PI*a)*.28:0);
          layers.push({x,y:p.y,scale:p.scale*balls[j]*(j===0?lerp(.54,1,a):1),cell:9,
            rise:lift*p.scale,turn:j===0?(1-a)*1.1:0});
        }
      }
    }
    active=true;break;
  }
  if(!active)layers.push({...previous,scale:unit*.94,cell:10,mirror:facing<0});
  // Ground-contact order carries the same depth convention as the main map.
  layers.sort((a,b)=>a.y-b.y);
  for(const p of layers){
    const s=p.scale/atlas.pixelsPerWorldUnit;
    c.save();c.translate(p.x,p.y-(p.rise??0));
    if(p.mirror)c.scale(-1,1);
    if(p.turn){c.translate(0,-24*s);c.rotate(p.turn);c.translate(0,24*s);}
    c.drawImage(sheet,p.cell%5*atlas.width,Math.floor(p.cell/5)*atlas.height,atlas.width,atlas.height,
      -atlas.groundX*s,-atlas.groundY*s,atlas.width*s,atlas.height*s);
    c.restore();
  }
}
