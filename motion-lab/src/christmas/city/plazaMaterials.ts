import {
  CanvasTexture, EquirectangularReflectionMapping, LatheGeometry, MeshBasicMaterial,
  RepeatWrapping, SphereGeometry, SRGBColorSpace, Vector2,
} from 'three';

function map(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const view = document.createElement('canvas');
  view.width = width; view.height = height;
  const ctx = view.getContext('2d');
  if (ctx) paint(ctx);
  const texture = new CanvasTexture(view);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** A soft warm key and cool fill reflected in the plaza's glass and metal. */
export function plazaReflection() {
  const t = map(192, 96, ctx => {
    const sweep = ctx.createLinearGradient(0, 0, 0, 96);
    sweep.addColorStop(0, '#9ba6d4'); sweep.addColorStop(.52, '#645470'); sweep.addColorStop(1, '#1e2544');
    ctx.fillStyle = sweep; ctx.fillRect(0, 0, 192, 96);
    for (const [x, y, radius, center] of [[48, 30, 43, '#fff0bd'], [144, 45, 37, '#c2ecff'], [16, 66, 28, '#f18367']] as const) {
      const spot = ctx.createRadialGradient(x, y, 0, x, y, radius);
      spot.addColorStop(0, center); spot.addColorStop(1, '#fff0');
      ctx.fillStyle = spot; ctx.fillRect(0, 0, 192, 96);
    }
    ctx.fillStyle = '#fff8e4'; ctx.fillRect(44, 21, 10, 15);
  });
  t.mapping = EquirectangularReflectionMapping;
  return t;
}

/** Long fibers, tight grain and small knots; created once for the tree/lanterns. */
export function plazaWood() {
  const t = map(96, 192, ctx => {
    ctx.fillStyle = '#cf8c50'; ctx.fillRect(0, 0, 96, 192);
    for (let i = 0; i < 50; i++) {
      const x = i * 1.94;
      ctx.strokeStyle = i % 4 === 0 ? '#7940207f' : i % 3 === 0 ? '#f5bc7470' : '#a359354d';
      ctx.lineWidth = i % 7 === 0 ? 1.2 : .6;
      ctx.beginPath();
      for (let y = -2; y <= 194; y += 3) {
        const knot = Math.exp(-Math.pow((y - 78) / 30, 2)) * Math.sin(i * 1.7) * 2.8;
        const u = x + Math.sin(y * .047 + i * .82) * 1.5 + knot;
        if (y < 0) ctx.moveTo(u, y); else ctx.lineTo(u, y);
      }
      ctx.stroke();
    }
  });
  t.wrapS = RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

/** Peppermint glazes wrap continuously around the tube's UV seam. */
export function plazaPeppermint() {
  const t = map(192, 64, ctx => {
    ctx.fillStyle = '#fff7ed';
    ctx.fillRect(0, 0, 192, 64);
    ctx.fillStyle = '#d91825';
    for (let x = -24; x < 216; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0); ctx.lineTo(x + 11, 0);
      ctx.lineTo(x + 35, 64); ctx.lineTo(x + 24, 64);
      ctx.closePath(); ctx.fill();
    }
  });
  t.wrapT = RepeatWrapping;
  return t;
}

/** Blurred geometry contact on a transparent WebGL canvas. */
export function plazaShadow() {
  const t = map(64, 64, ctx => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
    g.addColorStop(0, '#2b214078'); g.addColorStop(.48, '#3e355f49'); g.addColorStop(1, '#32516200');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  });
  return new MeshBasicMaterial({ map:t, transparent: true, depthWrite: false });
}

/** Rounded tier with a subtly scalloped hem; more like molded branches than a polygon cone. */
export function spruceTier(radius: number, rise: number, snow = false) {
  const profile = snow
    ? [[.74,.35],[.82,.38],[.84,.43],[.78,.5],[.64,.58],[.45,.68],[.28,.8],[.13,.91],[.065,.97],[0,1.005]]
    : [[.04,0],[.67,.008],[.94,.054],[1,.11],[.96,.21],[.79,.35],[.62,.49],[.46,.63],[.32,.76],[.19,.88],[.06,.975],[0,1]];
  const mesh = new LatheGeometry(profile.map(([r,y])=>new Vector2(r*radius,y*rise)), 52);
  const p = mesh.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const inHem = Math.max(0, 1 - Math.abs(y / rise - (snow ? .39 : .12)) * 3);
    const wave = (Math.sin(a * 5 + .8) * .68 + Math.sin(a * 8) * .32) * inHem;
    p.setXYZ(i, x * (1 + wave * .033), y + wave * rise * .043, z * (1 + wave * .033));
  }
  mesh.computeVertexNormals();
  return mesh;
}
export const baubleGeometry = (radius: number, width=20, height=14) => new SphereGeometry(radius,width,height);
