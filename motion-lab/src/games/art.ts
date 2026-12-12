/* ============================================================
   PAIT Lab — Зимние игры. Арти-примитивы: плоские геометрические
   персонажи и сцены в фирменном стиле (чернила, бумага, один
   красный акцент) поверх зимней палитры: лёд, снег.
   Всё рисуется на canvas, без градиентов и теней.
   ============================================================ */

/* Палитра зимних игр — согласована с токенами сайта */
export const WINTER = {
  sky: '#dceaff',       // ледяное небо
  skyDark: '#b9ccff',   // небо у горизонта
  snow: '#fffdfa',      // снег
  ice: '#a8e7e1',       // далёкие холмы
  iceShadow: '#80b7e5', // ледяные тени
  ink: '#22234f',       // чернила — контуры и персонажи
  inkSoft: '#45416d',
  red: '#bd164f',       // фирменный акцент (клюв, мишень, HUD)
  white: '#fffdfa',
  grey: '#626080',
} as const;

export type Ctx = CanvasRenderingContext2D;

export function drawWinterSky(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#b7c8ff'); sky.addColorStop(.58, '#e9ddff'); sky.addColorStop(1, '#f9f6ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(w * .77, h * .19, Math.min(42,w*.08), 0, Math.PI*2); ctx.fill();
  for (let i=0;i<13;i++) {
    const x = ((i*137+29)%997)/997*w, y = ((i*53+17)%233)/233*h*.55;
    ctx.fillStyle = i%3===0 ? '#ffffff' : '#f7f3ff';
    ctx.fillRect(x-1,y-5,2,10); ctx.fillRect(x-5,y-1,10,2);
  }
  ctx.restore();
}


/** Скруглённый прямоугольник (для снеговиков и шапок) */
export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Падающий снег: вечный генератор хлопьев */
export interface Flake {
  x: number;
  y: number;
  r: number;
  speed: number;
  sway: number;
  phase: number;
}

export function makeSnow(count: number, w: number, h: number): Flake[] {
  const flakes: Flake[] = [];
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.6,
      speed: 14 + Math.random() * 30,
      sway: 10 + Math.random() * 26,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return flakes;
}

export function drawSnow(ctx: Ctx, flakes: Flake[], dt: number, w: number, h: number): void {
  for (const f of flakes) {
    f.y += f.speed * dt;
    f.x += Math.cos(f.phase + f.y * 0.01) * f.sway * dt;
    if (f.y > h + 6) {
      f.y = -6;
      f.x = Math.random() * w;
    }
    if (f.x > w + 6) f.x = -6;
    if (f.x < -6) f.x = w + 6;
    ctx.globalAlpha = 0.25 + (f.r / 3.8) * 0.5;
    ctx.fillStyle = WINTER.white;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Пингвин: чернильное тело, белое брюшко, красный клюв */
export function drawPenguin(ctx: Ctx, x: number, y: number, r: number, angle = 0): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // тело
  ctx.fillStyle = WINTER.ink;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 1.18, 0, 0, Math.PI * 2);
  ctx.fill();
  // брюшко
  ctx.fillStyle = WINTER.white;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.22, r * 0.62, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  // глаза
  ctx.fillStyle = WINTER.white;
  ctx.beginPath();
  ctx.arc(-r * 0.26, -r * 0.5, r * 0.14, 0, Math.PI * 2);
  ctx.arc(r * 0.26, -r * 0.5, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = WINTER.ink;
  ctx.beginPath();
  ctx.arc(-r * 0.22, -r * 0.5, r * 0.06, 0, Math.PI * 2);
  ctx.arc(r * 0.3, -r * 0.5, r * 0.06, 0, Math.PI * 2);
  ctx.fill();
  // клюв — фирменный красный
  ctx.fillStyle = WINTER.red;
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, -r * 0.2);
  ctx.lineTo(r * 0.55, r * 0.02);
  ctx.lineTo(-r * 0.18, r * 0.18);
  ctx.closePath();
  ctx.fill();
  // Festive mint scarf and raspberry beanie.
  ctx.fillStyle = '#39c9b3';
  roundRect(ctx,-r*.73,r*.15,r*1.46,r*.28,r*.12);ctx.fill();
  roundRect(ctx,r*.27,r*.28,r*.33,r*.65,r*.11);ctx.fill();
  ctx.fillStyle = '#df397b';ctx.beginPath();ctx.ellipse(0,-r*.87,r*.69,r*.43,0,Math.PI,Math.PI*2);ctx.fill();
  roundRect(ctx,-r*.72,-r*.96,r*1.44,r*.20,r*.09);ctx.fill();
  ctx.fillStyle='#ffe29a';ctx.beginPath();ctx.arc(0,-r*1.29,r*.17,0,Math.PI*2);ctx.fill();
  // лапки
  ctx.strokeStyle = WINTER.red;
  ctx.lineWidth = r * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.3, r * 1.1);
  ctx.lineTo(-r * 0.42, r * 1.24);
  ctx.moveTo(r * 0.3, r * 1.1);
  ctx.lineTo(r * 0.42, r * 1.24);
  ctx.stroke();
  ctx.restore();
}

/** Йети: белая гора с чернильным контуром; arm — угол дубинки (радианы) */
export function drawYeti(ctx: Ctx, x: number, y: number, s: number, arm: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // туловище
  ctx.fillStyle = WINTER.white;
  ctx.strokeStyle = WINTER.ink;
  ctx.lineWidth = 2.5;
  roundRect(ctx, -34, -66, 68, 84, 26);
  ctx.fill();
  ctx.stroke();
  // голова
  ctx.beginPath();
  ctx.arc(0, -86, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // глаза
  ctx.fillStyle = WINTER.ink;
  ctx.beginPath();
  ctx.arc(-10, -90, 3.4, 0, Math.PI * 2);
  ctx.arc(10, -90, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // улыбка
  ctx.strokeStyle = WINTER.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -78, 9, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.fillStyle='#7565d8';roundRect(ctx,-26,-62,52,13,6);ctx.fill();
  roundRect(ctx,9,-55,13,35,5);ctx.fill();
  ctx.fillStyle='#f9a4c4';ctx.beginPath();ctx.arc(-17,-79,5,0,Math.PI*2);ctx.arc(17,-79,5,0,Math.PI*2);ctx.fill();
  // лапа с дубинкой
  ctx.save();
  ctx.translate(26, -22);
  ctx.rotate(arm);
  ctx.strokeStyle = WINTER.ink;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(46, 0);
  ctx.stroke();
  // бита — красная капля
  ctx.fillStyle = WINTER.red;
  ctx.beginPath();
  ctx.ellipse(58, 0, 14, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/** Тюлень: голова над кромкой льдины */
export function drawSealHead(ctx: Ctx, x: number, y: number, r: number, flip = false): void {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.fillStyle = '#7665c9';
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  // морда светлее
  ctx.fillStyle = '#d2c8ff';
  ctx.beginPath();
  ctx.ellipse(r * 0.34, -r * 0.1, r * 0.52, r * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = WINTER.ink;
  ctx.beginPath();
  ctx.arc(r * 0.2, -r * 0.32, r * 0.09, 0, Math.PI * 2);
  ctx.fill();
  // нос
  ctx.beginPath();
  ctx.arc(r * 0.78, -r * 0.06, r * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Касатка: чернильное тело с белым пятном; rise — насколько высунулась (0..1) */
export function drawOrca(ctx: Ctx, x: number, y: number, s: number, rise: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const bodyH = 78 * rise;
  ctx.fillStyle = WINTER.ink;
  ctx.beginPath();
  ctx.moveTo(-46, bodyH);
  ctx.quadraticCurveTo(-52, -bodyH * 0.7, 0, -bodyH);
  ctx.quadraticCurveTo(52, -bodyH * 0.7, 46, bodyH);
  ctx.closePath();
  ctx.fill();
  // спинной плавник
  ctx.beginPath();
  ctx.moveTo(-4, -bodyH * 0.86);
  ctx.quadraticCurveTo(-2, -bodyH * 0.86 - 26, -16, -bodyH * 0.86 - 30);
  ctx.quadraticCurveTo(-6, -bodyH * 0.86 - 10, -8, -bodyH * 0.8);
  ctx.closePath();
  ctx.fill();
  // белое пятно
  ctx.fillStyle = WINTER.white;
  ctx.beginPath();
  ctx.ellipse(18, -bodyH * 0.3, 13, 9, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // глаз
  ctx.fillStyle = WINTER.white;
  ctx.beginPath();
  ctx.arc(-22, -bodyH * 0.52, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Мишень-медведь: концентрические кольца на льдине */
export function drawTarget(ctx: Ctx, x: number, y: number, r: number, flashT = 0): void {
  ctx.save();
  ctx.translate(x, y);
  const flash = flashT > 0 ? 1 : 0;
  // льдина-подложка
  ctx.fillStyle = WINTER.iceShadow;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.72, r * 1.75, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // кольца: 25 / 50 / 100
  const rings: Array<[number, string]> = [
    [1, flash ? WINTER.red : WINTER.white],
    [0.66, flash ? WINTER.white : WINTER.ice],
    [0.33, WINTER.red],
  ];
  for (const [k, color] of rings) {
    ctx.fillStyle = color;
    ctx.strokeStyle = WINTER.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // «морда медведя»: ушки — чтобы мишень читалась персонажем
  if (r > 26) {
    ctx.strokeStyle = WINTER.ink;
    ctx.lineWidth = 2;
    for (const sx of [-0.42, 0.42]) {
      ctx.fillStyle = WINTER.white;
      ctx.beginPath();
      ctx.arc(r * sx, -r * 0.82, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Флажок-маркер дистанции */
export function drawFlag(ctx: Ctx, x: number, y: number, label: string): void {
  ctx.save();
  ctx.strokeStyle = WINTER.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 30);
  ctx.stroke();
  ctx.fillStyle = WINTER.red;
  ctx.fillRect(x, y - 30, 26, 13);
  ctx.fillStyle = WINTER.white;
  ctx.font = '9px "IBM Plex Mono", monospace';
  ctx.fillText(label, x + 4, y - 20);
  ctx.restore();
}

/** Подпись в стиле HUD (моно) */
export function hudText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  opts: { size?: number; color?: string; align?: CanvasTextAlign; weight?: string } = {},
): void {
  const { size = 13, color = WINTER.ink, align = 'left', weight = '500' } = opts;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}
