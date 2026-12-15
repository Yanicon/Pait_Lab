import type { NightFrame } from './nightProjection';

export type SnowPlayAtlases = {
  snowWide?: HTMLImageElement;
  snowCompact?: HTMLImageElement;
};

const atlas = {
  width: 256, height: 156, columns: 13,
  groundX: 128, groundY: 114, pixelsPerWorldUnit: 44,
  fps: 8, build: 64, toss: 40,
} as const;

type Point = { x: number; y: number };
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
  // Starting in reduced-motion mode shows the finished snowman. Mid-play
  // pause and preference changes retain the exact pose shown before freezing.
  const quietStart = still && time <= 0.0001;
  const frame = (part: number, length: number) => Math.floor(part * atlas.fps) % length;
  draw(toss, atlas.build + (quietStart ? 9 : frame(time + 1.22, atlas.toss)));
  draw(build, quietStart ? 56 : frame(time + .59, atlas.build));
}
