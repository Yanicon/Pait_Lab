/* PAIT Lab winter canvas. The foreground follows the course grid and accent.
   Adapted OpenMoji sprites and Kenney scenery are in public/winter (see ASSETS.md). */
export const WINTER = {
  sky: '#edeae2', skyDark: '#d9ded8', snow: '#fdfcf8', ice: '#d5ddd8',
  iceShadow: '#b5c1bb', ink: '#0a0a0a', inkSoft: '#292b28', red: '#cc2f00',
  white: '#fdfcf8', grey: '#555b55',
} as const;

export type Ctx = CanvasRenderingContext2D;
const files = ['snowfield.svg','candy-cane.png','snowball.png','penguin.svg','orca.svg','seal.svg'] as const;
type Asset = typeof files[number];
const sprites = new Map<Asset, HTMLImageElement>();
function sprite(name: Asset) {
  let img = sprites.get(name);
  if (!img && typeof Image !== 'undefined') {
    img = new Image();
    img.src = `${import.meta.env.BASE_URL}winter/${name}`;
    sprites.set(name, img);
  }
  return img?.complete && img.naturalWidth > 0 ? img : null;
}

export function drawWinterSky(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = WINTER.sky;
  ctx.fillRect(0, 0, w, h);
  const scene = sprite('snowfield.svg');
  if (scene) {
    const scale = Math.max(w / scene.naturalWidth, h / scene.naturalHeight);
    const sw = w / scale, sh = h / scale;
    ctx.drawImage(scene, (scene.naturalWidth - sw) * .68, (scene.naturalHeight - sh) * .525, sw, sh, 0, 0, w, h);
  }
  const cane = sprite('candy-cane.png');
  if (cane) {
    ctx.globalAlpha = 0.9;
    ctx.drawImage(cane, w - 42, h * 0.25, 30, 42);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export interface Flake { x: number; y: number; r: number; speed: number; sway: number; phase: number; }
export function makeSnow(count: number, w: number, h: number): Flake[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * w, y: Math.random() * h, r: 1.2 + Math.random() * 1.9,
    speed: 10 + Math.random() * 15, sway: 3 + Math.random() * 11, phase: Math.random() * 6.28,
  }));
}
export function drawSnow(ctx: Ctx, flakes: Flake[], dt: number, w: number, h: number): void {
  ctx.save(); ctx.fillStyle = WINTER.ink;
  for (const f of flakes) {
    f.y = (f.y + f.speed * dt) % (h + 4);
    f.x = (f.x + Math.cos(f.phase + f.y * 0.03) * f.sway * dt + w + 4) % (w + 4);
    ctx.globalAlpha = .10 + f.r * .07;
    ctx.fillRect(f.x, f.y, f.r * 1.3, f.r * 1.3);
  }
  ctx.restore();
}

function character(ctx: Ctx, image: Asset, x: number, y: number, size: number, rotation = 0, facing = 1) {
  const img = sprite(image);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.scale(facing, 1);
  if (img) ctx.drawImage(img, -size / 2, -size / 2, size, size);
  else {
    ctx.fillStyle = WINTER.ink; ctx.fillRect(-size * .24, -size * .24, size * .48, size * .48);
    ctx.fillStyle = WINTER.red; ctx.fillRect(-size * .24, 0, size * .48, size * .1);
  }
  ctx.restore();
}
export function drawPenguin(ctx: Ctx, x: number, y: number, r: number, angle = 0): void {
  character(ctx, 'penguin.svg', x, y, r * 2.8, angle);
}
export function drawSealHead(ctx: Ctx, x: number, y: number, r: number, flip = false): void {
  character(ctx, 'seal.svg', x, y, r * 3.1, 0, flip ? -1 : 1);
}
export function drawOrca(ctx: Ctx, x: number, y: number, s: number, rise: number): void {
  character(ctx, 'orca.svg', x, y - 45 * rise, s * 122);
}

export function drawYeti(ctx: Ctx, x: number, y: number, s: number, arm: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = WINTER.white; ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 2.5;
  roundRect(ctx, -33, -66, 66, 81, 13); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -85, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = WINTER.ink; ctx.fillRect(-11, -90, 5, 6); ctx.fillRect(6, -90, 5, 6);
  ctx.fillStyle = '#ff3b00'; ctx.fillRect(-23, -61, 46, 10); ctx.fillRect(12, -54, 8, 24);
  ctx.translate(24, -22); ctx.rotate(arm); ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(41, 0); ctx.stroke();
  const ball = sprite('snowball.png');
  if (ball) ctx.drawImage(ball, 35, -11, 24, 24);
  else { ctx.fillStyle = WINTER.red; ctx.fillRect(38,-6,20,12); }
  ctx.restore();
}

export function drawTarget(ctx: Ctx, x: number, y: number, r: number, flashT = 0): void {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 2;
  for (const [scale,color] of [[1, flashT > 0 ? WINTER.red : WINTER.white], [.65,WINTER.ice], [.29, WINTER.red]] as const) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, r * scale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function drawFlag(ctx: Ctx, x: number, y: number, label: string): void {
  ctx.save(); ctx.strokeStyle = WINTER.ink; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 30); ctx.stroke();
  ctx.fillStyle = WINTER.red; ctx.fillRect(x, y - 30, 27, 14);
  hudText(ctx, label, x + 5, y - 20, { size: 10, color: WINTER.white });
  ctx.restore();
}

export function hudText(
  ctx: Ctx, text: string, x: number, y: number,
  opts: { size?: number; color?: string; align?: CanvasTextAlign; weight?: string } = {},
): void {
  const { size = 13, color = WINTER.ink, align = 'left', weight = '600' } = opts;
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y);
}
