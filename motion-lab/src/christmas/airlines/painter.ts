import { bulb, contact, ellipse, glow, spruce } from '../winterMaterials';
import { BIOMES, OBSTACLES, biomeAt, chunk, ground, isObstacle, surfaceAt, type Biome, type Item, type Run, type Track } from './physics';
export type ScenePhase='aim'|'power'|'launch'|'airborne'|'bounce'|'slide'|'pause'|'finished';
const TAU=Math.PI*2;
const CL='#263b47';
const PALETTE = ['#e75e40','#6b996a','#6695b6','#ac5555','#d5b46c'];
const SILVER='#eee9e1';
const cache=new Map<string,HTMLImageElement>();
const art=(name:string)=>{let i=cache.get(name);if(!i){i=new Image();i.src=import.meta.env.BASE_URL+'christmas/art/'+name+'.webp';cache.set(name,i);}return i;};
const el=(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,fill:string)=>{c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill();};
const round=(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string)=>{c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};
const poly=(c:CanvasRenderingContext2D,fill:string,points:number[])=>{c.fillStyle=fill;c.beginPath();c.moveTo(points[0],points[1]);for(let a=2;a<points.length;a+=2)c.lineTo(points[a],points[a+1]);c.closePath();c.fill();};
const line=(c:CanvasRenderingContext2D,fill:string,w:number,points:number[])=>{c.strokeStyle=fill;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(points[0],points[1]);for(let a=2;a<points.length;a+=2)c.lineTo(points[a],points[a+1]);c.stroke();};
function sprite(c:CanvasRenderingContext2D,name:string,x:number,y:number,w:number,h:number) {
  const img=art(name);if(!img.complete||!img.naturalWidth)return false;
  const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const dw=img.naturalWidth*scale, dh=img.naturalHeight*scale;
  c.drawImage(img,x-dw/2,y-dh/2,dw,dh);return true;
}
function fir(c:CanvasRenderingContext2D,x:number,y:number,size:number,color:string,lights=false,time=0) {
  el(c,x+size*.1,y,size*.28,size*.08,'#253d4a25');round(c,x-size*.06,y-size*.19,size*.12,size*.18,2,'#766858');
  for(let n=0;n<3;n++) {
    const y0=y-size*(.13+n*.25),r=size*(.35-n*.062),h=size*.54;
    poly(c,color,[x-r,y0,x,y0-h,x+r,y0]);poly(c,'#fffaf2db',[x-r*.66,y0-h*.3,x,y0-h,x+r*.66,y0-h*.3,x+r*.18,y0-h*.28,x-r*.28,y0-h*.39]);
  }
  if(lights)for(let k=0;k<8;k++){const level=k%3,dx=(k%2?1:-1)*size*(.07+k%4*.035);el(c,x+dx,y-size*(.20+level*.24),2.2,2.2,(k+Math.floor(time*1.6))%3?'#e4b46a':'#ffe6ae');}
}
function building(c:CanvasRenderingContext2D,x:number,y:number,scale:number,t:number,kind:'office'|'prod'|'legacy') {
  const w=104*scale,h=65*scale;
  el(c,x+10*scale,y+3*scale,w*.67,8*scale,'#263b4740');
  round(c,x-w/2,y-h,w,h,8*scale,kind==='legacy'?'#777c84':kind==='office'?'#9c7d70':'#b38273');
  poly(c,kind==='legacy'?'#555e68':'#76574f',[x+w*.48,y-h,x+w*.68,y-h-15*scale,x+w*.68,y-13*scale,x+w*.48,y]);
  round(c,x-w*.58,y-h-11*scale,w*1.20,13*scale,5*scale,'#fcf8ec');
  poly(c,'#eee8df',[x-w*.58,y-h-9*scale,x-w*.32,y-h-28*scale,x+w*.69,y-h-22*scale,x+w*.62,y-h-7*scale]);
  for(let i=0;i<3;i++){let px=x-w*.39+w*.278*i;round(c,px,y-h*.70,w*.19,h*.31,4*scale,'#665a58');round(c,px+2*scale,y-h*.70+2*scale,w*.19-4*scale,h*.31-4*scale,3*scale,(kind==='legacy'&&i===1)?'#93a6a7':'#f1cb85');
    line(c,'#8a6e60',scale*1.1,[px+w*.09,y-h*.68,px+w*.09,y-h*.41]);}
  round(c,x-w*.1,y-h*.31,w*.2,h*.33,3*scale,'#495657');
  if(kind==='prod'){fir(c,x+w*.66,y,48*scale,'#4e705d',true,t);line(c,'#f9d290',1.8*scale,[x-w*.44,y-h*.35,x-w*.28,y-h*.31,x-w*.17,y-h*.36]);}
}
function mockup(c:CanvasRenderingContext2D,x:number,y:number,size:number,rotation:number,skin:number) {
  c.save();c.translate(x,y);c.rotate(rotation);
  if(sprite(c,'skin-'+skin,0,0,size*1.25,size*1.18)){c.restore();return;}
  const k=size/34;
  poly(c,'#627080',[0,-12*k,4*k,-15*k,18*k,-12*k,20*k,-8*k,20*k,12*k,16*k,15*k,-15*k,15*k,-18*k,12*k]);
  round(c,-18*k,-14*k,34*k,26*k,4*k,'#fbf8eb');
  round(c,-16*k,-12*k,30*k,5*k,2*k,PALETTE[skin%PALETTE.length]);
  round(c,-15*k,-3*k,10*k,11*k,2*k,'#abcad8');round(c,-3*k,-3*k,15*k,2.5*k,1*k,'#455366');
  round(c,-3*k,1*k,10*k,2.5*k,1*k,'#bcc2bb');round(c,-3*k,5*k,12*k,4*k,1*k,PALETTE[skin%PALETTE.length]);
  c.restore();
}
export const batSkin=(rank:number)=>rank>=10?5:rank>=9?4:rank>=7?3:rank>=5?2:rank>=3?1:0;
function bat(c:CanvasRenderingContext2D,x:number,y:number,s:number,angle:number,skin:number) {
  c.save();c.translate(x,y);c.rotate(angle);
  if(sprite(c,'bat-'+skin,s*.54,0,s*1.21,s*.44)){c.restore();return;}
  const body=['#b78d59','#c1ab80','#a4a8ba','#cfa655','#687f93','#dbb85b'][skin],shine=['#dfb47f','#e3cda9','#d1d6e0','#f4ce79','#c4d2da','#ffdc7f'][skin];
  line(c,'#65544e',s*.14,[0,0,s*.80,0]);line(c,body,s*.23,[s*.3,0,s*.93,0]);line(c,shine,s*.070,[s*.31,-s*.058,s*.93,-s*.058]);
  if(skin===1||skin===5)for(let q=1;q<=4;q++)line(c,'#665651',1,[s*(.3+q*.12),-s*.08,s*(.3+q*.12),-s*.026]);
  c.restore();
}
function pilot(c:CanvasRenderingContext2D,x:number,y:number,s:number,rot:number,t:number,skin:number,reduced:boolean) {
  const idle=reduced?0:Math.sin(t*2)*s*.018;
  el(c,x,y+s*.42,s*.50,s*.11,'#25405245');
  if(!sprite(c,'designer',x,y-s*.08+idle,s*1.3,s*1.35)){
    round(c,x-s*.14,y+s*.07,s*.27,s*.31,s*.07,'#4e665f');round(c,x-s*.19,y-s*.14,s*.37,s*.39,s*.08,'#a85b57');
    el(c,x,y-s*.27+idle,s*.22,s*.23,'#efcaab');poly(c,'#ad5551',[x-s*.23,y-s*.35,x+s*.01,y-s*.71,x+s*.25,y-s*.34]);
    el(c,x+s*.02,y-s*.72,3,3,'#fff4e8');line(c,'#fff3df',4,[x-s*.23,y-s*.35,x+s*.25,y-s*.35]);
    el(c,x+s*.075,y-s*.27+idle,1.9,1.9,CL);
  }
  bat(c,x+s*.26,y+s*.06,s*1.16,rot,skin);
}
function pickup(c:CanvasRenderingContext2D,item:Item,x:number,y:number,t:number,pp:number,reduce:boolean){
  const k=item.kind,coin=k==='coin'||k==='largeCoin'||k==='gold';
  const s=Math.max(9,pp*(isObstacle(k)?3.35:k==='gold'?2.9:k==='largeCoin'?2.1:1.55));
  const spin=reduce?0:t*4+item.x;
  c.save();c.translate(x,y+(!isObstacle(k)&&!reduce?Math.sin(spin*.55)*Math.min(3,pp*.25):0));
  const sizeW=isObstacle(k)?Math.max(19,item.half*pp*2.35):s*2.15;
  const sizeH=isObstacle(k)?Math.max(15,item.height*pp*2.25):s*2.2;
  const asset=k==='gold'?'star':coin?'coin':isObstacle(k)?'obstacle-'+OBSTACLES.indexOf(k):k==='deer'?'reindeer':k;
  const loaded=(coin||isObstacle(k)||['deer','coffee','spring','shield'].includes(k))&&sprite(c,asset,0,0,sizeW,sizeH);
  if(loaded&&isObstacle(k)) {
    const sy=-sizeH*.52;poly(c,'#392c37',[0,sy-7,7,sy+5,-7,sy+5]);line(c,'#fae3b0',1.3,[0,sy-3,0,sy+1]);el(c,0,sy+2.9,.8,.8,'#fae3b0');
  }
  if(loaded){c.restore();return;}
  if(coin){
    const sw=s*(.65+.35*Math.abs(Math.cos(spin)));
    el(c,0,0,sw*.82,s*.84,'#bd8a42');
    el(c,0,-1.7,sw*.67,s*.74,k==='gold'?'#ffe08a':'#e6bb60');
    if(k!=='gold')el(c,-.4,-2,sw*.33,s*.50,'#f4cb70');
    else poly(c,'#a97937',[0,-s*.66,s*.17,-s*.20,s*.55,-s*.17,s*.26,s*.14,s*.35,s*.56,0,s*.32,-s*.35,s*.56,-s*.26,s*.14,-s*.55,-s*.17,-s*.17,-s*.20]);
  }else if(k==='coffee'){
    poly(c,'#855a55',[-s*.65,-s*.52,s*.65,-s*.52,s*.44,s*.68,-s*.42,s*.68]);round(c,-s*.76,-s*.66,s*1.52,s*.28,s*.12,SILVER);
    round(c,-s*.43,-s*.24,s*.86,s*.48,2,'#c7ab78');line(c,'#fff6df99',1.8,[0,-s*.78,s*.12,-s*1.01,0,-s*1.24]);
  }else if(k==='deer'){
    if(!sprite(c,'reindeer',0,0,s*3,s*3)) {
      el(c,0,0,s*.75,s*.44,'#917563');el(c,s*.49,-s*.43,s*.45,s*.37,'#a58570');el(c,s*.79,-s*.30,s*.16,s*.13,'#b6554e');
      line(c,'#735949',2,[s*.34,-s*.62,s*.14,-s*1.0,s*.44,-s*.77,s*.66,-s*1.0]);}
  }else if(k==='spring'){
    round(c,-s,s*.52,s*2,s*.40,2,'#546673');
    line(c,'#87524c',3,[-s*.56,s*.48,s*.55,s*.23,-s*.56,0,s*.55,-s*.20,-s*.56,-s*.43]);
    round(c,-s*.94,-s*.63,s*1.88,s*.28,2,'#d9b677');
  }else if(k==='shield'){
    el(c,0,0,s*.92,s*.89,'#e1ac6850');c.strokeStyle='#e3bc76';c.lineWidth=2;c.stroke();sprite(c,'gift',0,0,s*1.75,s*1.75);
  }else if(!isObstacle(k)){
    round(c,-s*.77,-s*.7,s*1.54,s*1.46,3,k==='approved'?'#557d69':'#70a4ad');
    if(k==='approved')line(c,'#fff5d8',2.2,[-s*.42,0,-s*.12,s*.30,s*.45,-s*.34]);
    else for(let j=0;j<3;j++)round(c,-s*.45,-s*.43+j*s*.34,s*(.6+j*.11),s*.17,1,'#dcebec');
  }else{
    const compact = item.y <= 3;
    const h=Math.max(13,item.height*pp*1.9),w=Math.ceil(Math.max(19,item.half*pp*1.9));
    if(k==='legacy'||k==='wall'){
      round(c,-w/2,-h/2,w,h,3,k==='legacy'?'#67767b':'#9e5753');
      for(let j=0;j<3;j++)round(c,-w*.4,-h*.35+j*h*.23,w*.8,h*.12,1,k==='legacy'?'#b8c2bc':'#dbc6a0');
      round(c,-w*.49,-h*.53,w*.98,h*.17,3,'#f3eee1');
    }else if(k==='analyst') {
      if(!sprite(c,'snowman',0,0,w*1.5,h*1.45)){el(c,0,h*.15,w*.4,h*.3,'#e8e4df');el(c,0,-h*.21,w*.28,h*.28,'#faf4e9');line(c,'#ac5555',2,[-w*.23,-h*.04,w*.25,-h*.04]);}
    }else if(k==='bug') {
      el(c,0,0,w*.35,h*.45,'#8c5055');el(c,0,0,w*.13,h*.40,'#523c45');
      for(let j=0;j<3;j++)line(c,'#523c45',2,[-w*.48,-h*.24+j*h*.24,w*.48,-h*.24+j*h*.24]);
      el(c,0,-h*.35,w*.19,h*.19,'#523c45');
    }else{
      el(c,0,h*.25,w*.42,h*.32,k==='grinch'?'#4b6755':'#985751');el(c,0,-h*.15,w*.33,h*.29,k==='grinch'?'#91a66d':'#dbc5a5');
      line(c,'#59464c',1.8,[-w*.17,-h*.22,-w*.07,-h*.18]);line(c,'#59464c',1.8,[w*.08,-h*.18,w*.18,-h*.22]);
      round(c,w*.21,h*.02,w*.26,h*.39,1,SILVER);
    }
    const signY=compact?-h*.7:-h*.8;poly(c,'#392c37',[0,signY-7,7,signY+5,-7,signY+5]);line(c,'#fae3b0',1.3,[0,signY-3,0,signY+1]);el(c,0,signY+2.9,.8,.8,'#fae3b0');
  }
  c.restore();
}
function skyline(c:CanvasRenderingContext2D,w:number,h:number,floor:number,view:number,b:Biome,t:number,reduced:boolean,low:boolean) {
  const departure=b.from===0;
  const g=c.createLinearGradient(0,0,0,floor);
  g.addColorStop(0,departure?'#928ebc':b.sky);g.addColorStop(.9,departure?'#efeaf7':b.horizon);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  const sunX=w*.77-view*.05%Math.max(1,w*.26),sunY=h*.23,r=Math.min(w,h)*.07;
  glow(c,sunX,sunY,r*2.9,.45);
  const sun=c.createLinearGradient(0,sunY-r,0,sunY+r);
  sun.addColorStop(0,'#fffdec');sun.addColorStop(1,'#ffde82');
  ellipse(c,sunX,sunY,r,r,sun);
  for(let j=0;j<(low?3:6);j++){
    const x=((j*w*.23-view*.13-(reduced?0:t*4))%(w+220)+(w+220))%(w+220)-100,y=h*(.16+(j%3)*.06);
    el(c,x,y,39,7,'#fff7e867');el(c,x+14,y-4,24,10,'#fff7e84d');
  }
  // Rounded snow drifts sit behind the whole miniature, not through its roof.
  const gap=Math.min(340,Math.max(150,h*.36)),d=view*.12,first=Math.floor(d/gap);
  for(let i=first-1;i<=first+w/gap+2;i++){
    const x=i*gap-d, size=h*(.22+Math.abs(Math.sin(i*2.2))*.14);
    const hill=c.createLinearGradient(x-gap*.76,0,x+gap*.82,0);
    hill.addColorStop(0,'#fffefe');hill.addColorStop(.28,'#edf2ff');
    hill.addColorStop(.72,departure?'#b9bfdf':b.mount);hill.addColorStop(1,departure?'#989ac4':b.mount);
    c.beginPath();c.moveTo(x-gap,floor);
    c.bezierCurveTo(x-gap*.7,floor-size*.35,x-gap*.33,floor-size,x,floor-size);
    c.bezierCurveTo(x+gap*.31,floor-size,x+gap*.56,floor-size*.51,x+gap,floor);
    c.closePath();c.fillStyle=hill;c.fill();
  }
  const plate=art('biome-'+BIOMES.indexOf(b));
  const alpha=c.globalAlpha;
  if(plate.complete&&plate.naturalWidth){
    const sw=Math.max(280,Math.min(620,h*.82)),sh=sw*plate.naturalHeight/plate.naturalWidth;
    const parallax=view*.22,first=Math.floor(parallax/sw);
    // Mirror alternate tiles at their own edges. Both snow profiles meet
    // exactly, including as the camera crosses the origin at launch.
    for(let i=first;i<=first+Math.ceil(w/sw);i++){
      const left=Math.round(i*sw-parallax),right=Math.round((i+1)*sw-parallax);
      c.save();
      c.translate(i%2?right:left,floor-sh*.94);
      if(i%2)c.scale(-1,1);
      c.drawImage(plate,0,0,right-left,sh);
      c.restore();
    }
  }
  for(const [idx,p] of [.35,.65].entries()) {
    const gap=idx?93:54,d=view*p,c0=Math.floor(d/gap);
    c.globalAlpha=alpha*(idx?.83:.44);
    for(let i=c0-1;i<c0+w/gap+2;i++){
      const x=i*gap-d, size=(idx?47:22)+Math.abs(Math.sin(i*31.7))*26;
      const yy=floor+(idx?-4:-32)+Math.sin(i*16.1)*12;
      if(idx&&(b.from===750||b.from===1500||b.from===3500)&&i%4===0)building(c,x,yy,.44,t,b.from===1500?'legacy':'office');
      else if(idx&&b.from===2500&&i%3===0)poly(c,b.mount,[x-29,yy,x-8,yy-44,x+9,yy-36,x+30,yy]);
      else if(!idx||i%4!==1||!sprite(c,'pine',x,yy-size*.50,size*.92,size*1.14))spruce(c,x,yy,size,!idx?0:i%3===0?2:1);
    }
  }
  c.globalAlpha=alpha;
  // Atmospheric perspective keeps the silhouettes of interactive items clear.
  const frost=c.createLinearGradient(0,floor-105,0,floor+4);
  frost.addColorStop(0,'#edf2ff00');frost.addColorStop(.75,'#eef4ffa6');frost.addColorStop(1,'#eef4ff');
  c.fillStyle=frost;c.fillRect(0,floor-105,w,h-floor+105);
}
export type Frame={volumetric?:boolean;ctx:CanvasRenderingContext2D;w:number;h:number;camera:number;viewY:number;pp:number;t:number;phase:ScenePhase;age:number;angle:number;quality:number;run:Run|null;track:Track;upgrades:{power:number};skin:number;reduced:boolean;low:boolean;blend?:number;prior?:Biome;x:number;y:number;vx:number;vy:number;sliding:boolean};
export function draw(f:Frame) {
  const {ctx:c,w,h,camera,viewY,pp,t,reduced,low}=f;
  const level=biomeAt(f.x), floor=h*.73+viewY*pp;
  skyline(c,w,h,h*.73,camera*pp,level,t,reduced,low);
  if(!reduced&&!low&&f.prior&&f.blend!==undefined&&f.blend<1){c.globalAlpha=1-f.blend;skyline(c,w,h,h*.73,camera*pp,f.prior,t,reduced,low);c.globalAlpha=1;}
  const xx=(m:number)=>(m-camera)*pp, yy=(m:number)=>floor-m*pp;
  const vertices=[0,h+2,0,yy(ground(camera))];
  for(let p=0;p<=w+8;p+=5) vertices.push(p,yy(ground(camera+p/pp)));
  vertices.push(w+8,h+2);poly(c,level.snow,vertices);
  const snow=c.createLinearGradient(0,floor,0,floor+h*.28);
  snow.addColorStop(0,level.from===0?'#fbfdff':level.snow);
  snow.addColorStop(.22,'#eef3ff');snow.addColorStop(1,level.from===0?'#bdc9eb':level.snow);
  c.fillStyle=snow;c.fill();
  const start=Math.floor(camera/12)-1;
  for(let i=start;i<=start+w/(12*pp)+3;i++){
    const a=12*i,b=a+12, y0=yy(ground(a)),y1=yy(ground(b));
    const s=surfaceAt(a), shade=s==='ice'?'#c5dae5':s==='wetSnow'?'#aabfc4':s==='legacy'?'#b0a7a5':level.from===0?'#fbfdff':level.snow;
    poly(c,shade,[xx(a),y0,xx(b),y1,xx(b),y1+pp*.77,xx(a),y0+pp*.77]);
    if(s==='ice')line(c,'#edf5f5',1,[xx(a+2),y0+pp*.45,xx(b-2),y1+pp*.3]);
    else if(i%3===0)el(c,xx(a+5),y0+pp*(.6+i%4),Math.min(18,pp*(1.9+(i%3))),1.4,'#a4bdc743');
  }
  if(f.x<38){
    const gy=yy(ground(-6));
    const prop=w<500?108:154;
    contact(c,xx(-14),gy+3,prop*.7,prop*.14);
    if(!sprite(c,'airfield',xx(-14),gy-prop*.31,prop,prop*.81))building(c,xx(-14),gy-2,.98,t,'office');
    poly(c,'#748991',[xx(-19),gy-4,xx(8),gy-4,xx(11),gy+3,xx(-19),gy+3]);
    line(c,SILVER,2,[xx(-15),gy-2,xx(-4),gy-2]);line(c,SILVER,2,[xx(-2),gy-2,xx(3),gy-2]);
    for(const n of [-18,-11,-6,5,8])bulb(c,xx(n),gy+3,Math.max(1.3,Math.min(2.4,pp*.25)));
    const impactAge=f.quality>=.95&&f.age>.22?.22+Math.max(0,f.age-.30):f.age;
    const ag=f.phase==='launch'?Math.min(1,impactAge/.35):0;
    pilot(c,xx(-3),gy-25,39,f.phase==='launch'?(-2.2+ag*2.35):(-2.01+(reduced?0:Math.sin(t*.8)*.04)),t,batSkin(f.upgrades.power),reduced);
  }
  const cutoff=camera+w/pp;
  for(let i=Math.floor(camera/100)-1;i<=Math.floor(cutoff/100)+1;i++)for(const item of chunk(f.track,i)){
    if(item.x<camera-8||item.x>cutoff+8||f.run?.hit.has(item.id))continue;
    pickup(c,item,xx(item.x),yy(ground(item.x)+item.y),t,pp,reduced);
  }
  if(cutoff>4970&&f.x<5030){
    if(!sprite(c,'production',xx(5006),yy(ground(5006))-66,180,158))building(c,xx(5006),yy(ground(5006)),1.28,t,'prod');
    line(c,'#d5b46c',3,[xx(5000),yy(ground(5000)),xx(5000),yy(ground(5000)+14)]);
    c.fillStyle='#283c43';c.font='bold 11px monospace';c.textAlign='center';c.fillText('PRODUCTION',xx(5006),yy(ground(5000)+17));
  }
  if(!reduced){
    for(let i=0;i<(low?17:52);i++){const x=((i*117.827+Math.sin(i*9.3)*18+t*(i%3+1)*9-camera*pp*.22)%w+w)%w;const y=((i*79.761+t*(8+(i%5)*2))%h+h)%h;el(c,x,y,1+(i%3)*.65,1+(i%3)*.65,i%3===0?'#fbf7f3ab':'#fff9ee70');}
  }
  const mx=xx(f.x),my=yy(f.y);
  if(f.run&&f.run.release&&f.phase==='finished'&&!f.run.track.endless){
    const a=reduced?1:Math.min(1,f.age/1.5);
    if(!f.volumetric)mockup(c,xx(5000+6*a),yy(ground(5006)+3.8+Math.sin(a*Math.PI)*4),27*(1-a*.45),a*.12,f.skin);
    if(a>.51){
      const py=yy(ground(5006)+10);
      sprite(c,'developer',xx(5006)-36,py+20,36,37);
      round(c,xx(5006)-53,py-36,106,28,5,'#fff0c8');
      c.fillStyle=CL;c.textAlign='center';c.font='bold 14px monospace';c.fillText('DEPLOY ✓',xx(5006),py-17);
      if(!reduced)for(let n=0;n<38;n++){const q=(f.age+n*.073)%1.4;el(c,xx(5006)+Math.cos(n*4.4)*q*78,py+Math.sin(n*4.4)*q*66+q*q*16,2.6,2.6,PALETTE[n%5]);}
    }
    return;
  }
  const fly=f.phase==='airborne'||f.phase==='bounce'||f.phase==='slide';
  if(f.run?.shield)el(c,mx,my,22,22,'#ecc58262');
  if(f.run&&!reduced&&!low)for(const e of f.run.events){
    const d=f.run.elapsed-e.time, bad=isObstacle(e.kind as Item['kind']);
    const span=bad?.15:.30;
    if(d>span||e.kind==='biome'||e.kind==='jump')continue;
    const z=d/span, ex=xx(e.x),ey=yy(e.y);
    c.globalAlpha=1-z;
    for(let i=0;i<5;i++){
      const a=i/5*TAU+d*2, x=ex+Math.cos(a)*z*23,y=ey+Math.sin(a)*z*19;
      if(bad)poly(c,'#ad5555',[x,y-4,x+2,y,x,y+4,x-2,y]);
      else el(c,x,y,2,2,'#e2af55');
    }
    c.globalAlpha=1;
  }
  if(fly&&f.vx>38&&!reduced)for(let i=0;i<(low?3:8);i++)el(c,mx-i*(f.vx*.14)-14,my+Math.sin(t*19+i)*i*.67,1.3+i*.37,1.1+i*.24,'#ffe9c3aa');
  if(f.sliding&&!reduced)for(let i=0;i<6;i++)el(c,mx-i*6,my+7+Math.sin(i+t*13)*2,1.5+i*.32,1+i*.13,'#fff8e4b0');
  if(f.phase==='launch'&&f.age>.18&&f.age<.35&&!reduced){
    const rad=(f.age-.13)*190;for(let i=0;i<8;i++){const a=i/8*TAU;line(c,f.quality>=.95?'#ffcd70':'#fef4d4',2,[mx+Math.cos(a)*rad*.45,my+Math.sin(a)*rad*.45,mx+Math.cos(a)*rad,my+Math.sin(a)*rad]);}
  }
  const rotation=fly&&!f.sliding?Math.max(-.55,Math.min(.55,-Math.atan2(f.vy,Math.max(1,f.vx))))+(!reduced&&f.phase==='bounce'?Math.sin(t*18)*.14:0):0;
  if(!f.volumetric)mockup(c,mx,my,Math.max(23,pp*4.5)*(f.phase==='launch'&&f.age>.16&&f.age<.29?.83:1),rotation,f.skin);
  if(f.phase==='aim'||f.phase==='power'){
    const a=f.angle*Math.PI/180,r=56;
    const ex=mx+Math.cos(a)*r,ey=my-Math.sin(a)*r;
    line(c,'#ad5555',3,[mx,my,ex,ey]);poly(c,'#ad5555',[ex,ey,ex-Math.cos(a-.43)*11,ey+Math.sin(a-.43)*11,ex-Math.cos(a+.43)*11,ey+Math.sin(a+.43)*11]);

  }
}
