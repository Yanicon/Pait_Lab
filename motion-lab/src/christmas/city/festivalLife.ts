import { nightProject, worldPixel, type NightFrame } from './nightProjection';

export type Market = { cocoa: boolean; gifts: boolean };
export const stalls = ['cocoa', 'gifts'] as const;
type Pen = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const clamp = (lo: number, x: number, hi: number) => Math.max(lo, Math.min(x, hi));
const smooth = (n: number) => {
  const x = clamp(0, n, 1);
  return x*x*(3-2*x);
};

// The two atlas cells share an opaque silhouette of about 140 × 149
// pixels, centered 34.58 px above the projected ground (192 px cells).
// Keep the tap area anchored to the model, with a 44 px minimum.
export function marketTarget({x,y}: Point, unit: number) {
  return {left:x, top:y-.66*unit, width:Math.max(44,unit*2.7), height:Math.max(44,unit*2.88)};
}

// Offsets are measured in units of vertical world scale from the centre of
// the plaza. On portrait screens the side lots are cropped out, so the fair
// moves to the snowy field on the other side of the tracks.
export function festivalLayout(f: NightFrame) {
  const [x,y] = nightProject(f,0,0,0), u = worldPixel(f);
  const small = f.h < 305;
  const booth = small ? clamp(9,u,(f.h-190)/2.15) : Math.max(15,u);
  const pinHalf = small ? 73 : f.w>680 ? 98 : Math.min(86,f.w*.20);
  const pinEdge = Math.min(small ? f.w*.29 : f.w, Math.min(x,f.w-x)-7.795*u)-pinHalf;
  const margin = Math.max(small ? 42 : 47,marketTarget({x,y},booth).width/2)+3;
  const wide = pinEdge >= 2*margin && Math.min(x,f.w-x)>u*17.27;
  const beyondRail = !wide && y >= u*17.75 + 8;
  const offset = Math.min(f.w/2-57, (beyondRail ? 6.84 : 8.6)*u);
  const minFloor = marketTarget({x,y},booth).height/2+.66*booth+2;
  const topField = Math.max(minFloor, Math.min(y - 8.45*u, y - 4.5*u - 54));
  const row = beyondRail ? y - 15.54*u : small ? Math.max(minFloor, Math.min(topField, f.h-188)) : topField;
  const cocoa = {
    x:wide ? clamp(margin,x-14.2*u,pinEdge-margin) : x-offset,
    y:wide ? Math.max(minFloor, y-3.18*u) : row
  };
  const gifts = {
    x:wide ? clamp(f.w-pinEdge+margin,x+14.2*u,f.w-margin) : x+offset,
    y:wide ? y+1.65*u : row
  };
  const gameY = y + (small ? 1.65 : 1.15)*u;
  const openLawns = wide && Math.min(x,f.w-x)>u*18.1;
  const toss = {x:x-(openLawns ? 15.67 : 5.85)*u, y:gameY};
  const build = {x:x+(openLawns ? 14.3 : 5.76)*u, y:openLawns ? y-1.98*u : gameY};
  const clearing = y+9.16*u < f.h-111 ? y+9.16*u : y-8.86*u;
  const herd = {x, y:beyondRail ? y - 16.25*u : wide ? y+1.04*u : clearing};
  return {x,y,u,wide,beyondRail,booth,cocoa,gifts,toss,build,herd};
}

// The transparent Cycles strip has 8 × 5 cells, 3 m in camera space, with
// each actor's feet at 74% of the cell. Mirroring keeps their gaze on play.
const CELL = 192;
const frameSize = 3/Math.sqrt(2/3);
function art(c: Pen, sheet: HTMLImageElement, index: number, x: number, y: number, u: number, facing = 1, lean = 0) {
  const size = frameSize*u;
  c.save();
  c.translate(x,y);
  c.scale(facing,1);
  if (lean) c.rotate(lean);
  c.drawImage(sheet,(index%8)*CELL,Math.floor(index/8)*CELL,CELL,CELL,-size*.5,-size*.74,size,size);
  c.restore();
}
function halo(c: Pen, x: number, y: number, w: number, h: number, color = '#10234791') {
  c.save();
  c.translate(x,y);
  c.scale(w,h);
  const g = c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);
  c.restore();
}
function dot(c: Pen, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
}
function shoe(c: Pen, x: number, y: number, u: number) {
  halo(c,x-u*.1,y,u*.51,u*.217);
}
function packedSnow(c: Pen, x: number, y: number, r: number, rotation=0) {
  const snow = c.createRadialGradient(x-.26*r,y-.38*r,.02*r,x,y,1.04*r);
  snow.addColorStop(0,'#fffefa');snow.addColorStop(.63,'#e1efff');snow.addColorStop(1,'#93b4de');
  dot(c,x,y,r,snow);
  if (r > 4) for(let i=0;i<5;i++){
    const angle = rotation+i*2.51;
    dot(c,x+.71*r*Math.cos(angle),y+.71*r*Math.sin(angle),r*.096,'#749acc69');
  }
}

// One child scoops, winds up and releases. The other catches the snow
// spray; the roles swap for the return throw.
function snowfight(c: Pen, sheet: HTMLImageElement, {x,y}: Point, u: number, time: number) {
  const beat=2.75, t=time%beat, direction=Math.floor(time/beat)%2 === 0 ? 1 : -1;
  const side=1.46, arc=clamp(0,(t-.82)/.91,1), impact=t-1.73;
  for (const facing of [1,-1]) {
    const throws = facing===direction;
    const pose = throws ? t<.36?1:t<.82?2:t<1.17?3:0 : t>1.45&&t<1.94?6:0;
    const recoil = throws ? .09*Math.sin(Math.PI*smooth((t-.62)/.55)) : -.13*Math.sin(Math.PI*smooth(impact/.42));
    const at = x-facing*(side-recoil)*u;
    shoe(c,at,y,u);
    art(c,sheet,(facing>0?0:8)+pose,at,y,u,facing,recoil);
    for(let i=0;i<3;i++)packedSnow(c,at+facing*(.35+.102*i)*u,y+(.063-(i%2)*.064)*u,.076*u);
  }
  if (t<.82) {
    const lift=smooth((t-.11)/.34);
    packedSnow(c,x-direction*(side-.35+lift*.61)*u,y-(.22+.78*lift)*u,.11*u);
  } else if (impact<0) {
    const at=x+direction*(arc-.5)*2*(side-.32)*u;
    halo(c,at,y,u*.19,u*.087,'#26396155');
    packedSnow(c,at,y-u*(.87-.22*arc+4.25*arc*(1-arc)),.13*u);
  } else if (impact<.47) {
    const p=impact/.47;
    for(let i=0;i<10;i++){
      const a=i*2.4;
      dot(c,x+u*(direction*(side-.3)+Math.cos(a)*p*.48),y-u*(.66+Math.sin(a)*p*.62-.42*p*p),u*(1-p)*.068,'#f1f8ff');
    }
  }
}

function snowman(c: Pen, sheet: HTMLImageElement, {x,y}: Point, u: number, time: number) {
  const t = time%12;
  const roll = smooth(t/4.2), r = .14+.277*roll;
  const position = x+(2.17*roll-1.04)*u;
  const middle = smooth((t-4.25)/1.58), head = smooth((t-6.1)/1.43);
  const finish = smooth((t-7.58)/.44);
  const push = t < 4.2, celebrate = t>7.72&&t<9.5;
  const walkHome = smooth((t-9.83)/2.17);
  const child = position-u*(r+.3+walkHome*1.893);
  const step = push||t>9.83 ? Math.sin(t*10) : 0;
  let pose = 0;
  if (push || t>9.83) pose = step>0 ? 4 : 5;
  else if (celebrate) pose = 7;
  else if (t<7.7) pose = t<4.64 || (t>5.99&&t<6.4) ? 1 : 3;
  const bounce = celebrate ? Math.abs(Math.sin((t-7.72)*Math.PI*2/.89))*.14 : .037*Math.abs(step);
  shoe(c,child,y,u);
  art(c,sheet,16+pose,child,y-u*bounce,u,t>9.83?-1:1,push?.067:0);
  c.save();
  c.globalAlpha *= smooth(t/.18)*(1-smooth((t-10.65)/1.29));
  halo(c,position,y,r*u*1.45,r*u*.6);
  if (finish<1) {
    const alpha=c.globalAlpha;
    c.globalAlpha=alpha*(1-finish);
    packedSnow(c,position,y-r*u,r*u,(roll-1)*Math.PI*2.5);
    if(t>4.25)packedSnow(c,position-u*.45*(1-middle),y-u*(.32+.52*middle+.23*Math.sin(middle*Math.PI)),u*(.12+.18*middle));
    if(t>6.1)packedSnow(c,position-u*.44*(1-head),y-u*(.27+.94*head+.21*Math.sin(head*Math.PI)),u*(.1+.14*head));
    c.globalAlpha=alpha;
  }
  if(finish>0) {
    c.globalAlpha*=finish;
    art(c,sheet,37,position,y,u*1.04);
  }
  c.restore();
}

function animals(c: Pen, sheet: HTMLImageElement, layout: ReturnType<typeof festivalLayout>, time: number, stage: number) {
  const {u,herd:{x,y},wide} = layout;
  // A hare nudges an ornament and chases it around the grazing fawn.
  // Their tracks are separated in depth, including when they turn.
  const path = (phase: number, hare: boolean, extra=false) => {
    const a=phase*(2*Math.PI/12), turn=Math.abs(Math.sin(a));
    const centre=x+(extra ? 5.44 : wide ? -5.71 : 0)*u;
    const spread=wide ? (hare ? 1.06 : .91) : 2.67;
    const at=centre+u*spread*Math.cos(a);
    const ground=y+u*(.14*Math.sin(a)+(hare?.15:-.52));
    const face=Math.sin(a)>0?-1:1;
    const hop=Math.max(0,Math.sin(phase*7))*turn;
    const pose=hare ? hop>.17 ? 32:31 : turn<.26?30:24+Math.floor(phase*8)%6;
    if(hare&&!extra){
      const bx=centre+u*spread*Math.cos(a+.48);
      const by=ground-u*(.09+.18*hop);
      halo(c,bx,ground,u*.16,u*.06);
      dot(c,bx,by,.124*u,'#c22a31');
      dot(c,bx-.025*u,by-.039*u,.051*u,'#ffd978');
    }
    shoe(c,at,ground,u*(hare?.74:1.09));
    art(c,sheet,pose,at,ground-u*(hare?hop*.36:.042*turn*Math.abs(Math.sin(phase*8))),u*(hare?1.06:.91),face);
  };
  path(time,false);
  path(time+1.66,true);
  if(wide)path(time+5.33,true,true);
  if(wide&&stage>=2)path(time+8.64,false,true);
}
function market(c: Pen, sheet: HTMLImageElement, position: Point, u: number, time: number, cocoa: boolean, open: boolean) {
  const {x,y}=position, d=cocoa?1:-1;
  halo(c,x-u*.21,y,u*1.69,u*.66,'#192749aa');
  if (open) halo(c,x,y,u*2.19,u*1.2,'#ffb152cd');
  art(c,sheet,cocoa?33:34,x,y,u,-d);
  halo(c,x+d*u*.25,y-u*.74,u*1.09,u*.53,open?'#ffbf637a':'#ffe09435');
  if(!open)return;
  // Visitors approach the counter empty-handed and leave carrying the item.
  const phase=time%7, served=phase>=3, lift=smooth((phase-2.84)/.52);
  const progress=smooth(phase/2.5)-smooth((phase-4.65)/2.35);
  const at=x+d*u*(1.9-.59*progress), ground=y+u*(.14+.09*progress);
  const face=phase>4.65?d:-d;
  const gait=progress===1 ? 0 : Math.sin(time*10);
  c.save();
  c.globalAlpha *= smooth(phase/.37)*(1-smooth((phase-6.64)/.36));
  shoe(c,at,ground,u);
  const visitor=ground-u*.04*Math.abs(gait);
  art(c,sheet,(cocoa?8:16)+(served?6:gait>0?4:5),at,visitor,u*.92,face);
  const itemX=(x+d*u*.64)*(1-lift)+(at+face*u*.31)*lift;
  const itemY=(y-u*.36)*(1-lift)+(visitor-u*.37)*lift-.29*u*Math.sin(lift*Math.PI);
  art(c,sheet,cocoa?36:35,itemX,itemY,u*1.26);
  if(cocoa)for(let i=0;i<4;i++){
    const p=(time*.77+i/4)%1;
    halo(c,itemX+u*.098*Math.sin(p*8), itemY-u*(.33+p*.67),u*(.12+p*.14),u*.22,'#fff7e393');
  }
  c.restore();
}

export function paintFestival(c: Pen, f: NightFrame, sheet: HTMLImageElement, time: number, shops: Market, stage: number) {
  const layout=festivalLayout(f);
  const {x,y,u,booth}=layout;
  for(const name of stalls)market(c,sheet,layout[name],booth,time+(name==='cocoa'?3.45:4.08),name==='cocoa',shops[name]);
  const playUnit = Math.max(10,u);
  snowfight(c,sheet,layout.toss,playUnit,time+1.22);
  snowman(c,sheet,layout.build,playUnit,time+.59);
  animals(c,sheet,layout,time,stage);
  if(shops.gifts){
    for(let i=0;i<6;i++) {
      const px=x+(i<3?-1:1)*u*(1.15+.286*(i%3));
      const py=y+u*(1.13-.19*(i%3));
      shoe(c,px,py,u);
      art(c,sheet,[35,38,39][i%3],px,py,u*1.18,1,Math.cos(i+.3)*.07);
    }
  }
}
