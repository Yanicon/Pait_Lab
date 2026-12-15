import type { NightFrame } from './nightProjection';

export type SnowPlayAtlases = {
  snowWide?: HTMLImageElement;
  snowCompact?: HTMLImageElement;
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
const buildClocks=new WeakMap<CanvasRenderingContext2D,{start:number;alreadyQuiet:boolean}>();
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
) {
  // The two field positions share a camera projection, but not a light field.
  // Don't borrow the colder meadow sprites for the warm inside of the plaza.
  const sheet = openLawns ? atlases.snowWide : atlases.snowCompact;
  if (!sheet?.complete || !sheet.naturalWidth || f.w <= 1 || f.h <= 1) return;
  const scale = u / atlas.pixelsPerWorldUnit;
  const draw = (pt: Point, index: number) => {
    const sx = index % atlas.columns * atlas.width;
    const sy = Math.floor(index / atlas.columns) * atlas.height;
    c.drawImage(
      sheet, sx, sy, atlas.width, atlas.height,
      pt.x - atlas.groundX * scale, pt.y - atlas.groundY * scale,
      atlas.width * scale, atlas.height * scale,
    );
  };
  // Starting in reduced motion shows the still tableau. A mid-play pause
  // or preference change freezes the current pose, not a different stage.
  const quietStart=still&&time<=.0001;
  let clock=buildClocks.get(c);
  if(!clock){clock={start:time,alreadyQuiet:quietStart};buildClocks.set(c,clock);}
  const tossFrame=Math.floor((time+1.22)*atlas.fps)%atlas.toss;
  draw(toss,atlas.build+(quietStart?9:tossFrame));
  draw(build,clock.alreadyQuiet?atlas.build-1:snowBuildFrame(time-clock.start));
}
