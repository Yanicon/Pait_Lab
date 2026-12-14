import { BIOMES, OBSTACLES, biomeAt, chunk, ground, isObstacle, surfaceAt, type Biome, type Item, type Run, type Track } from './physics';
import { flightRoll } from './projection';
export type ScenePhase='aim'|'power'|'launch'|'airborne'|'bounce'|'slide'|'pause'|'finished';
const TAU=Math.PI*2;
const amber='#ffd098', kiln='#e7a36a', moon='#d4e4ff';
const PAPER=['#a45741','#4e7265','#6a8eab','#98585e','#c69b58'];
const NIGHT=[
  ['#172741','#526b91','#3e5478','#283c58','#728bad','#354c72'],
  ['#101f37','#415e80','#304769','#1c3547','#677e9e','#293f5d'],
  ['#142940','#526c84','#3d5a78','#243e56','#718ba8','#314d66'],
  ['#122338','#4a678b','#355677','#263e56','#7c9ab7','#364d71'],
  ['#18243f','#565f83','#424c73','#27334e','#7785ab','#364267'],
  ['#1d243d','#645e80','#4f5276','#343a56','#818bad','#414465'],
  ['#132641','#586d96','#3c5a80','#283e5f','#86a0c0','#3d557a'],
] as const;
const baked=new Set(['depot','terminal','chalet','service','spruce','lantern','designer','developer','christmas-tree']);
const cache=new Map<string,HTMLImageElement>();
const art=(name:string)=>{let i=cache.get(name);if(!i){i=new Image();i.src=import.meta.env.BASE_URL+'christmas/night-airlines/profile/'+name+'.webp';cache.set(name,i);}return i;};
const el=(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,fill:string|CanvasGradient)=>{c.fillStyle=fill;c.beginPath();c.ellipse(x,y,Math.max(0,w),Math.max(0,h),0,0,TAU);c.fill();};
const round=(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient)=>{c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};
const poly=(c:CanvasRenderingContext2D,fill:string|CanvasGradient,points:number[])=>{c.fillStyle=fill;c.beginPath();c.moveTo(points[0],points[1]);for(let a=2;a<points.length;a+=2)c.lineTo(points[a],points[a+1]);c.closePath();c.fill();};
const line=(c:CanvasRenderingContext2D,fill:string,w:number,points:number[])=>{c.strokeStyle=fill;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(points[0],points[1]);for(let a=2;a<points.length;a+=2)c.lineTo(points[a],points[a+1]);c.stroke();};
function grad(c:CanvasRenderingContext2D,x:number,y:number,xx:number,yy:number,...colors:string[]){const g=c.createLinearGradient(x,y,xx,yy);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;}
function mod(n:number,d:number){return ((n%d)+d)%d;}
const seed=(n:number)=>mod(Math.sin(n*138.7137+129.127)*91753.826,1);
const lightStamps=new Map<string,HTMLCanvasElement>();
function pool(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,color:string){
  if(rx<1||ry<1)return;
  // Reuse a premultiplied stamp; rebuilding dozens of radial ramps per frame
  // is especially expensive under software WebGL or on low-power displays.
  let stamp=lightStamps.get(color);
  if(!stamp){
    stamp=document.createElement('canvas');stamp.width=96;stamp.height=96;
    const g=stamp.getContext('2d');if(!g)return;
    const a=g.createRadialGradient(48,48,0,48,48,48);
    a.addColorStop(0,color);a.addColorStop(1,'#00000000');
    g.fillStyle=a;g.fillRect(0,0,96,96);lightStamps.set(color,stamp);
  }
  c.drawImage(stamp,x-rx,y-ry,rx*2,ry*2);
}
function contact(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){pool(c,x,y,w,h,'#101c35c9');}
function lamp(c:CanvasRenderingContext2D,x:number,y:number,size:number){
  pool(c,x,y,size*6,size*6,'#ffb56652');
  el(c,x,y,size*1.1,size*1.1,'#f3a955');el(c,x,y,size*.58,size*.58,'#fff0c7');
}
function sprite(c:CanvasRenderingContext2D,name:string,x:number,foot:number,w:number,h:number){
  if(!baked.has(name))return false;
  const img=art(name);if(!img.complete||!img.naturalWidth)return false;
  const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const dw=img.naturalWidth*scale, dh=img.naturalHeight*scale;
  c.drawImage(img,x-dw/2,foot-dh,dw,dh);return true;
}
function fir(c:CanvasRenderingContext2D,x:number,y:number,s:number,lit=false){
  contact(c,x+s*.16,y,s*.49,s*.11);
  if(sprite(c,lit?'christmas-tree':'spruce',x,y,s*.86,s))return;
  round(c,x-s*.043,y-s*.18,s*.086,s*.18,s*.017,'#493f39');
  for(let i=0;i<5;i++){
    const by=y-s*(.087+i*.15),run=s*(.40-.050*i),peak=s*.29;
    const g=grad(c,x-run,by-peak,x+run,by,'#426671','#153a41','#0b252d');
    c.beginPath();c.moveTo(x-run,by);
    c.quadraticCurveTo(x-run*.46,by-peak*.25,x-2,by-peak);
    c.quadraticCurveTo(x+run*.48,by-peak*.37,x+run,by);
    c.quadraticCurveTo(x,by+s*.11,x-run,by);c.fillStyle=g;c.fill();
    c.beginPath();c.moveTo(x-run*.54,by-peak*.37);
    c.quadraticCurveTo(x-run*.17,by-peak*.74,x,by-peak);
    c.quadraticCurveTo(x+run*.42,by-peak*.59,x+run*.45,by-peak*.34);
    c.quadraticCurveTo(x,by-peak*.24,x-run*.54,by-peak*.37);c.fillStyle='#849ab6';c.fill();
    if(lit)lamp(c,x+run*(i%2?.27:-.40),by-peak*.17,Math.max(1,s*.026));
  }
}
function house(c:CanvasRenderingContext2D,x:number,y:number,s:number,name:string){
  contact(c,x+s*.10,y+2,s*.64,s*.165);pool(c,x-s*.08,y-s*.045,s*.55,s*.18,'#efa85543');
  if(sprite(c,name,x,y+1,s*1.45,s))return;
  // Front elevation for the fallback, as for the Blender cutouts.
  const ww=s*.43,hh=s*.44,face=grad(c,x-ww,y-hh,x+ww,y,'#815f50','#624539','#302d37');
  round(c,x-ww,y-hh,ww*2,hh,Math.max(2,s*.03),face);
  const roof=grad(c,x-ww,y-hh*1.78,x+ww,y-hh,'#a8b9d1','#7e94b4','#4b6288');
  poly(c,roof,[x-ww*1.12,y-hh*.91,x,y-hh*1.97,x+ww*1.12,y-hh*.91]);
  round(c,x-s*.064,y-s*.235,s*.128,s*.235,2,'#432f2d');
  for(const off of [-ww*.58,ww*.58]){
    const wx=x+off,wy=y-hh*.49;
    round(c,wx-3,wy-4,9,10,2,'#483737');pool(c,wx,wy,12,10,'#ffc98081');
    round(c,wx-2,wy-3,7,8,1,amber);line(c,'#8a5e48',.7,[wx+1,wy-3,wx+1,wy+4]);
  }
}
function lantern(c:CanvasRenderingContext2D,x:number,y:number,h:number){
  contact(c,x+2,y,h*.21,h*.068);pool(c,x,y,h*.58,h*.17,'#ffbd6872');
  if(!sprite(c,'lantern',x,y,h*.46,h)) {
    line(c,'#202d3c',Math.max(1,h*.052),[x,y,x,y-h*.78]);round(c,x-h*.102,y-h*.97,h*.21,h*.24,1,'#263142');
    round(c,x-h*.074,y-h*.94,h*.15,h*.177,1,amber);
  }
  lamp(c,x,y-h*.84,Math.max(.7,h*.051));
}
function rollingHills(c:CanvasRenderingContext2D,w:number,h:number,y:number,drift:number,amplitude:number,isFar:boolean,pigment:string,base:string){
  const g=grad(c,0,y-amplitude,0,y,pigment,base);
  c.beginPath();c.moveTo(0,h);
  for(let x=0;x<=w+14;x+=12){
    const t=x+drift,crest=(Math.sin(t*.0041)+1)*.28+(Math.sin(t*.0089+1.6)+1)*.19+(Math.sin(t*.0207)+1)*(isFar?.04:.09);
    c.lineTo(x,y-crest*amplitude);
  }
  c.lineTo(w+14,h);c.closePath();c.fillStyle=g;c.fill();
}
function railway(c:CanvasRenderingContext2D,w:number,base:number,camera:number,t:number,reduced:boolean,low:boolean){
  const margin=44,p=camera*.55;
  const bend=(x:number)=>base+10*Math.sin(x*.0065)+3.5*Math.sin(x*.013);
  const rail:number[]=[];
  for(let sp=-10;sp<=w+12;sp+=9)rail.push(sp,bend(sp+p));
  // Staff and ballast are viewed from the side: one running line,
  // with sleepers under it rather than two rails seen from above.
  const lower=(dy:number)=>rail.map((v,i)=>i%2?v+dy:v);
  line(c,'#293b57',7.0,lower(4));
  line(c,'#54687f',4.4,lower(4));
  if(!low)for(let i=Math.floor((p-margin)/9);i*9<p+w+margin;i++){
    const x=i*9-p,y=bend(x+p);
    round(c,x-1.6,y+.5,3.2,3.0,.6,'#735949');
  }
  line(c,'#18273b',2.3,rail);
  line(c,'#a0b4d2',.9,lower(-.65));
  const size=Math.max(50,Math.min(83,w*.094)),scale=size/3.75,spacing=1.91*scale,len=spacing*4;
  const lane=w+len*1.6;
  const head=mod((reduced?lane*.61:lane*.57+t*26)-p*.24,lane)-len*.58;
  const atlas=art('train-profile'),ready=atlas.complete&&atlas.naturalWidth===128&&atlas.naturalHeight===384;
  const wheelY=128*(.5+(.45-.118)/3.75);
  for(let i=3;i>=0;i--){
    const x=head-i*spacing,y=bend(x+p);
    if(x<-size||x>w+size)continue;
    c.save();c.translate(x,y);
    c.rotate(Math.atan2(bend(x+p+5)-bend(x+p-5),10));
    contact(c,0,1,size*.29,2.1);
    if(i===0)pool(c,scale*1.22,-1.7,scale*1.29,5.5,'#ffb472aa');
    if(ready){
      const row=i===0?0:1+((i-1)%2);
      c.drawImage(atlas,0,row*128,128,128,-size*.5,-size*wheelY/128,size,size);
    }else{
      const ww=1.77*scale;
      round(c,-ww/2,-.77*scale,ww,.49*scale,2.0,i===0?'#793a36':'#425d4e');
      if(i===0)round(c,-.81*scale,-1.20*scale,.61*scale,.83*scale,1.8,'#632f30');
      for(const wx of [-.57,.57])el(c,wx*scale,-.159*scale,.159*scale,.159*scale,'#20293e');
    }
    if(i===0){
      lamp(c,scale*.98,-scale*.75,Math.max(1,scale*.074));
      if(!reduced&&!low)for(let k=0;k<5;k++){
        const d=mod(t*.55+k*.19,1);el(c,scale*.54-d*26,-scale*1.4-d*20,2+d*5,1+d*4,'#bac9e32c');
      }
    }
    c.restore();
  }
}
function skyline(c:CanvasRenderingContext2D,w:number,h:number,floor:number,view:number,b:Biome,t:number,reduced:boolean,low:boolean){
  const idx=Math.max(0,BIOMES.indexOf(b)),p=NIGHT[idx];
  c.fillStyle=grad(c,0,0,0,floor,p[0],p[2],p[1]);c.fillRect(0,0,w,h);
  const mx=w*.72-view*.026%Math.max(1,w*.20),my=h*.205,mr=Math.min(w,h)*.044;
  pool(c,mx,my,mr*5,mr*5,'#c7daff5c');el(c,mx,my,mr,mr,grad(c,mx-mr,my-mr,mx+mr,my+mr,'#eef5ff','#b8cce8'));
  for(let i=0;i<(low?22:47);i++){
    const x=mod(seed(i+988)*w-view*.018,w),y=seed(i+8)*floor*.50;
    if(Math.hypot(x-mx,y-my)>mr*1.2)el(c,x,y,i%6===0?1.15:.65,i%6===0?1.15:.65,'#d7e4fba5');
  }
  // Blue-bounced snow and staggered silhouettes follow the same side-view flight camera.
  rollingHills(c,w,h,floor+9,view*.09,h*.46,true,'#687fa1',p[2]);
  rollingHills(c,w,h,floor+11,view*.19,h*(idx===4?.40:.29),false,p[4],p[3]);
  const fog=grad(c,0,floor-100,0,floor+20,'#7291c400','#7892b747','#526c9778');
  c.fillStyle=fog;c.fillRect(0,floor-100,w,h-floor+100);
  for(const pass of [0,1]){
    const distance=view*(pass?.50:.31),gap=pass?91:58,start=Math.floor((distance-120)/gap);
    c.save(); if(!pass)c.globalAlpha*=.53;
    for(let i=start;i*gap<distance+w+150;i++){
      const n=seed(i+idx*121),x=i*gap-distance+seed(i*13+1)*gap*.46;
      const foot=floor-(pass?34:66)+Math.sin(i*.65)*12;
      if(pass&&(i%4===0||i%11===5)){
        const sz=(54+seed(i*2+9)*29)*(idx===5?1.16:1);
        house(c,x,foot,sz,idx===3||idx===4?'service':'chalet');
        if(!low) lantern(c,x+sz*.62,foot+3,17);
      }else if(!pass||n>.19)fir(c,x,foot,(pass?36:24)+n*(pass?34:19));
    }
    c.restore();
  }
  railway(c,w,floor-13,view,t,reduced,low);
  if(!low)for(let i=0;i<Math.ceil(w/100)+2;i++){
    const offset=view*.59+32,k=Math.floor(offset/112)+i;
    const x=k*112-offset;
    if(k%2===0)lantern(c,x,floor-2+Math.sin(k*1.02)*4,21);
  }
  const rim=grad(c,0,floor-9,0,floor+14,'#5e7ba400','#506a9180','#58729900');
  c.fillStyle=rim;c.fillRect(0,floor-9,w,23);
}
function bevel(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,light:string,deep:string,top='#afc4db'){
  round(c,x+2,y+3,w,h,r,'#172339b0');
  round(c,x,y,w,h,r,grad(c,x,y,x+w,y+h,light,deep));
  line(c,top,Math.min(1.45,h*.17),[x+r,y+1,x+w-r,y+1]);
}
function mockup(c:CanvasRenderingContext2D,x:number,y:number,size:number,rotation:number,skin:number){
  c.save();c.translate(x,y);c.rotate(rotation);
  const k=size/35;contact(c,0,8*k,18*k,7*k);
  round(c,-18*k,-12.5*k,36*k,25*k,4.0*k,'#536683');
  bevel(c,-17*k,-11.5*k,34*k,23*k,3.5*k,'#dce4ec','#92a9c5','#f0f3ff');
  bevel(c,-14*k,-12*k,27*k,5*k,1.4*k,PAPER[skin]??PAPER[0],'#533c43','#ffdbb5');
  bevel(c,-14*k,-3*k,8*k,10*k,1.3*k,'#8db4c4','#496984');
  round(c,-3*k,-3*k,12*k,2*k,k,'#344861');round(c,-3*k,1*k,10*k,2*k,k,'#47617c');
  bevel(c,-3*k,5*k,12*k,3*k,k,PAPER[skin]??PAPER[0],'#603b3b','#ffe3bd');c.restore();
}
export const batSkin=(rank:number)=>rank>=10?5:rank>=9?4:rank>=7?3:rank>=5?2:rank>=3?1:0;
function bat(c:CanvasRenderingContext2D,x:number,y:number,s:number,angle:number,skin:number){
  c.save();c.translate(x,y);c.rotate(angle);
  const wood=['#ad794e','#b58963','#7c9ab2','#ad8a4e','#4c697e','#c9a369'][skin];
  round(c,0,-s*.058,s*.44,s*.116,s*.054,grad(c,0,-s*.058,0,s*.062,'#9b8176','#372c39'));
  round(c,s*.30,-s*.126,s*.69,s*.25,s*.119,grad(c,0,-s*.126,0,s*.126,'#d9b795',wood,'#362f3e'));
  line(c,'#f4c593',Math.max(.65,s*.018),[s*.414,-s*.081,s*.88,-s*.071]);
  for(let i=0;i<4;i++)line(c,'#dfba8755',1,[s*(.45+i*.1),s*.041,s*(.42+i*.1),-s*.050]);
  c.restore();
}
function pilot(c:CanvasRenderingContext2D,x:number,y:number,s:number,rot:number,t:number,skin:number,reduced:boolean){
  contact(c,x,y+s*.42,s*.48,s*.13);
  pool(c,x-3,y+s*.22,s*.58,s*.54,'#ec9e606c');
  const idle=reduced?0:Math.sin(t*2)*s*.018;
  if(!sprite(c,'designer',x,y+s*.45+idle,s*1.28,s*1.26)){
    bevel(c,x-s*.18,y+s*.02,s*.35,s*.36,s*.07,'#75564e','#38333f');
    el(c,x,y-s*.15,s*.20,s*.24,'#c19786');poly(c,'#783c3e',[x-s*.22,y-s*.24,x+s*.05,y-s*.58,x+s*.25,y-s*.22]);
    lamp(c,x+s*.05,y-s*.56,2);line(c,'#f7d2b3',3,[x-s*.21,y-s*.20,x+s*.22,y-s*.20]);
  }
  bat(c,x+s*.26,y+s*.06,s*1.16,rot,skin);
}
function star(c:CanvasRenderingContext2D,s:number){
  const pts:number[]=[];
  for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=s*(i%2?.44:.82);pts.push(Math.cos(a)*r,Math.sin(a)*r);}
  poly(c,grad(c,-s,-s,s,s,'#fff0c6','#e2a35d','#76462e'),pts);
}
function hazard(c:CanvasRenderingContext2D,k:Item['kind'],w:number,h:number){
  const idx=Math.max(0,OBSTACLES.indexOf(k as typeof OBSTACLES[number]));
  const wood=['#9c6657','#875451','#6386a0','#73635d','#647360','#a34a44','#856555','#6c93b1','#505d6e'][idx]??'#775247';
  const low=Math.max(3,Math.min(w,h)*.18),h2=h/2,w2=w/2;
  if(k==='bug'){
    for(let j=0;j<3;j++)line(c,'#1e2b43',2,[-w*.53,-h*.23+j*h*.23,w*.53,-h*.23+j*h*.23]);
    el(c,0,0,w*.35,h*.45,grad(c,-w2,-h2,w2,h2,'#ca8072','#844e54','#4b3b50'));
    line(c,'#362d45',1.2,[0,-h2*.76,0,h2*.82]);
    el(c,0,-h*.36,w*.18,h*.16,'#3f3a4d');
    for(const a of [-1,1])el(c,a*w*.098,-h*.38,1.8,1.25,amber);
  }else if(k==='analyst'||k==='product'||k==='grinch'){
    const snow=k==='analyst';
    el(c,0,h*.22,w*.47,h*.28,grad(c,-w2,-h2,w2,h2,snow?'#c3d6e9':wood,'#49647c','#24314a'));
    el(c,0,-h*.16,w*.31,h*.29,grad(c,-w2,-h2,w2,h2,snow?'#e4edf4':(k==='grinch'?'#9dad78':'#c6a188'),'#738fac','#485468'));
    line(c,snow?'#944f49':'#443544',Math.max(1,h*.082),[-w*.24,-h*.03,w*.26,-h*.03]);
    for(const a of [-1,1])el(c,a*w*.095,-h*.20,1.25,1.5,'#1e2c43');
  }else{
    bevel(c,-w2,-h2,w,h,low,wood,'#2d374e','#b6c4d9');
    for(let j=0;j<3;j++)round(c,-w*.37,-h*.26+j*h*.20,w*.74,h*.091,1,idx===7?'#bbd6e9':idx===8?'#dca571':'#b1987a');
    if(k==='legacy'||k==='wall'||k==='drift'){
      round(c,-w*.48,-h*.48,w*.91,h*.14,low*.58,grad(c,0,-h2,0,-h*.32,'#d3dfed','#7e9abf'));
    }
  }
  const sy=-h2-6;
  poly(c,'#472e39',[0,sy-7,7,sy+5,-7,sy+5]);
  line(c,'#ffc7a6',1.0,[-7,sy+5,0,sy-7,7,sy+5,-7,sy+5]);line(c,'#ffdfb5',1.5,[0,sy-3,0,sy]);el(c,0,sy+2,1,1,'#ffdfb5');
}
function pickup(c:CanvasRenderingContext2D,item:Item,x:number,y:number,t:number,pp:number,reduce:boolean){
  const k=item.kind,coin=k==='coin'||k==='largeCoin'||k==='gold',bad=isObstacle(k);
  const s=Math.max(9,pp*(bad?3.35:k==='gold'?2.9:k==='largeCoin'?2.1:1.55));
  const spin=reduce?0:t*4+item.x;
  c.save();c.translate(x,y+(!bad&&!reduce?Math.sin(spin*.55)*Math.min(3,pp*.25):0));
  const w=Math.max(19,item.half*pp*2.35), h=Math.max(15,item.height*pp*2.25);
  if(bad){hazard(c,k,w,h);}
  else if(coin){
    pool(c,0,0,s*1.55,s*1.55,k==='gold'?'#ffbd6862':'#ffb86a4d');
    if(k==='gold')star(c,s);
    else{
      const ww=s*(.67+.27*Math.abs(Math.cos(spin)));
      el(c,0,2,ww*.79,s*.82,'#63402d');
      el(c,0,0,ww*.75,s*.82,grad(c,-ww,-s,ww,s,'#ffe9b0','#e3ad65','#805135'));
      c.lineWidth=Math.max(1,s*.085);c.strokeStyle='#ffdc90';c.stroke();
      el(c,0,-1,ww*.37,s*.48,grad(c,-ww,-s,ww,s,'#e1a15e','#af6e39','#f8ca7c'));
    }
  }else if(k==='coffee'){
    pool(c,0,0,s*1.27,s*1.27,'#f6a26344');
    poly(c,grad(c,-s,0,s,0,'#dd9e75','#a36754','#5e3d4d'),[-s*.64,-s*.52,s*.64,-s*.52,s*.42,s*.67,-s*.42,s*.67]);
    el(c,0,-s*.56,s*.72,s*.15,'#e2cbaf');el(c,0,-s*.57,s*.51,s*.08,'#684d46');
    round(c,-s*.43,-s*.22,s*.86,s*.45,2,'#d0a578');line(c,'#dce9ec9e',1.35,[0,-s*.8,s*.14,-s*1.04,0,-s*1.24]);
  }else if(k==='deer'){
    el(c,0,0,s*.73,s*.41,grad(c,-s,-s,s,s,'#c89572','#96674e','#513945'));
    el(c,s*.47,-s*.37,s*.44,s*.37,'#a9775e');lamp(c,s*.78,-s*.19,Math.max(1.2,s*.12));
    line(c,'#d0a887',Math.max(1,s*.10),[s*.29,-s*.57,s*.10,-s*1.03,s*.37,-s*.76,s*.62,-s*1.02]);
  }else if(k==='spring'){
    bevel(c,-s,s*.49,s*2,s*.37,2,'#66859b','#263952');
    line(c,'#d29272',3,[-s*.56,s*.48,s*.55,s*.23,-s*.56,0,s*.55,-s*.20,-s*.56,-s*.43]);
    bevel(c,-s*.91,-s*.59,s*1.82,s*.25,2,'#d4b28a','#755c55','#ffe0aa');
  }else if(k==='shield'){
    pool(c,0,0,s*1.53,s*1.53,'#ffbd6861');el(c,0,0,s*.92,s*.89,'#dbad625e');c.strokeStyle=amber;c.lineWidth=1.5;c.stroke();
    bevel(c,-s*.46,-s*.30,s*.91,s*.68,2,'#8e5e58','#3f414f','#ffd4a7');line(c,amber,1.4,[0,-s*.29,0,s*.37]);
  }else{
    pool(c,0,0,s*1.3,s*1.3,k==='approved'?'#8fbd8b54':'#93bdde66');
    bevel(c,-s*.76,-s*.69,s*1.52,s*1.44,4,k==='approved'?'#709382':'#7497b8','#27435c');
    if(k==='approved')line(c,'#ffeabb',2.2,[-s*.39,0,-s*.12,s*.30,s*.43,-s*.32]);
    else for(let j=0;j<3;j++)round(c,-s*.46,-s*.41+j*s*.34,s*(.6+j*.11),s*.16,1,'#d2e8f4');
  }
  c.restore();
}
export type Frame={volumetric?:boolean;ctx:CanvasRenderingContext2D;w:number;h:number;camera:number;viewY:number;pp:number;t:number;phase:ScenePhase;age:number;angle:number;quality:number;run:Run|null;track:Track;upgrades:{power:number};skin:number;reduced:boolean;low:boolean;blend?:number;prior?:Biome;x:number;y:number;vx:number;vy:number;sliding:boolean};
function snowfield(f:Frame,x0:(m:number)=>number,y0:(m:number)=>number,b:Biome,floor:number){
  const {ctx:c,w,h,camera,pp,low}=f,p=NIGHT[Math.max(0,BIOMES.indexOf(b))];
  const vertices=[0,h+2,0,y0(ground(camera))];
  for(let px=0;px<=w+9;px+=5) vertices.push(px,y0(ground(camera+px/pp)));
  vertices.push(w+9,h+2);
  poly(c,grad(c,0,floor-16,0,Math.max(floor+22,h+12),p[4],'#50688f',p[5]),vertices);
  const start=Math.floor(camera/8)-1;
  for(let i=start;i<=start+w/(8*pp)+3;i++){
    const a=8*i,b=a+8,s=surfaceAt(a),x=x0(a),yy=y0(ground(a)),end=y0(ground(b));
    const col=s==='ice'?'#88aac982':s==='wetSnow'?'#334b6895':s==='legacy'?'#4c465a93':'#9bb2d352';
    poly(c,col,[x,yy,x0(b),end,x0(b),end+pp*.77,x,yy+pp*.77]);
    if(s==='ice')line(c,'#b4d2ec80',1,[x+pp*.8,yy+pp*.42,x0(b)-pp*.8,end+pp*.28]);
    if(!low||i%2===1){
      const zz=seed(i+719),y=yy+pp*(2.5+zz*5);
      el(c,x+pp*4,y,pp*(.6+zz*2.8),.9,'#c4d4ed48');
      if(i%4===0)el(c,x+pp*3,y+pp*3,pp*2,1.4,'#263e615b');
    }
  }
}
export function draw(f:Frame){
  const {ctx:c,w,h,camera,viewY,pp,t,reduced,low}=f;
  const level=biomeAt(f.x),floor=h*.73+viewY*pp;
  skyline(c,w,h,h*.73,camera*pp,level,t,reduced,low);
  if(!reduced&&!low&&f.prior&&f.blend!==undefined&&f.blend<1){c.save();c.globalAlpha=1-f.blend;skyline(c,w,h,h*.73,camera*pp,f.prior,t,reduced,low);c.restore();}
  const xx=(m:number)=>(m-camera)*pp,yy=(m:number)=>floor-m*pp;
  snowfield(f,xx,yy,level,floor);
  if(f.x<38){
    const gy=yy(ground(-6)),prop=w<500?109:154;
    house(c,xx(-14),gy+3,prop,'depot');
    // Tailored icy run-out apron, with milled snow lips and real amber edge lights.
    const apronLeft=xx(-20),apronRight=xx(13);
    round(c,apronLeft,gy-5,apronRight-apronLeft,11,2,grad(c,0,gy-5,0,gy+6,'#627899','#314968'));
    line(c,'#b2c2de9f',1.0,[apronLeft,gy-5,apronRight,gy-5]);
    for(let i=-16;i<10;i+=8)line(c,'#cbd6dbad',1.5,[xx(i),gy,xx(i+4),gy]);
    for(const i of [-19,-13,-7,0,7,11]){pool(c,xx(i),gy+7,pp*2.7,5,'#ffb56a84');lamp(c,xx(i),gy+5,Math.min(2.2,pp*.27));}
    lantern(c,xx(8),gy-2,Math.max(25,pp*5.2));
    const a=f.quality>=.95&&f.age>.22?.22+Math.max(0,f.age-.30):f.age;
    const move=f.phase==='launch'?Math.min(1,a/.35):0;
    pilot(c,xx(-3),gy-25,39,f.phase==='launch'?-2.2+move*2.35:-2.0+(reduced?0:Math.sin(t*.8)*.04),t,batSkin(f.upgrades.power),reduced);
  }
  const cutoff=camera+w/pp;
  for(let i=Math.floor(camera/100)-1;i<=Math.floor(cutoff/100)+1;i++)for(const item of chunk(f.track,i)){
    if(item.x<camera-8||item.x>cutoff+8||f.run?.hit.has(item.id))continue;
    pickup(c,item,xx(item.x),yy(ground(item.x)+item.y),t,pp,reduced);
  }
  if(cutoff>4970&&f.x<5030){
    const groundY=yy(ground(5006));
    house(c,xx(5006),groundY+3,w<500?124:168,'terminal');
    fir(c,xx(5015),groundY+2,57,true);lantern(c,xx(4998),groundY+2,35);
    line(c,'#e6b278',2,[xx(5000),yy(ground(5000)),xx(5000),yy(ground(5000)+14)]);
    c.fillStyle='#ffdab3';c.font='bold 11px monospace';c.textAlign='center';c.fillText('PRODUCTION',xx(5006),yy(ground(5000)+17));
  }
  if(!reduced) for(let i=0;i<(low?16:47);i++){
    const x=mod(i*117.827+seed(i*9)*18+t*(i%3+1)*9-camera*pp*.22,w),y=mod(i*79.761+t*(8+(i%5)*2),h);
    el(c,x,y,.75+(i%3)*.65,.75+(i%3)*.65,i%3===0?'#d9ebff9c':'#b9d1eb54');
  }
  const mx=xx(f.x),my=yy(f.y);
  if(f.run&&f.run.release&&f.phase==='finished'&&!f.run.track.endless){
    const a=reduced?1:Math.min(1,f.age/1.5);
    if(!f.volumetric)mockup(c,xx(5000+6*a),yy(ground(5006)+3.8+Math.sin(a*Math.PI)*4),27*(1-a*.45),a*.12,f.skin);
    if(a>.51){
      const py=yy(ground(5006)+10);sprite(c,'developer',xx(5006)-36,py+38,38,44);
      pool(c,xx(5006),py-22,80,40,'#ffb96a66');
      bevel(c,xx(5006)-53,py-36,106,28,5,'#724f50','#46354b','#f2c08c');
      c.fillStyle='#ffedcd';c.textAlign='center';c.font='bold 14px monospace';c.fillText('DEPLOY ✓',xx(5006),py-17);
      if(!reduced)for(let n=0;n<34;n++){
        const d=mod(f.age+n*.073,1.4);el(c,xx(5006)+Math.cos(n*4.4)*d*78,py+Math.sin(n*4.4)*d*66+d*d*16,2.0,2.0,n%3?amber:moon);}
    }
    return;
  }
  const fly=f.phase==='airborne'||f.phase==='bounce'||f.phase==='slide';
  if(f.run?.shield){pool(c,mx,my,32,32,'#ffbc6973');el(c,mx,my,21,21,'#ffd8994d');c.strokeStyle=amber;c.lineWidth=1.3;c.stroke();}
  if(f.run&&!reduced&&!low)for(const e of f.run.events){
    const d=f.run.elapsed-e.time,bad=isObstacle(e.kind as Item['kind']),span=bad?.15:.30;
    if(d>span||e.kind==='biome'||e.kind==='jump')continue;
    const z=d/span,ex=xx(e.x),ey=yy(e.y);c.save();c.globalAlpha*=1-z;
    for(let i=0;i<5;i++){
      const a=i/5*TAU+d*2,x=ex+Math.cos(a)*z*23,y=ey+Math.sin(a)*z*19;
      if(bad)poly(c,'#de917b',[x,y-4,x+2,y,x,y+4,x-2,y]);else el(c,x,y,2,2,amber);
    }
    c.restore();
  }
  if(fly&&f.vx>38&&!reduced)for(let i=0;i<(low?3:8);i++)el(c,mx-i*(f.vx*.14)-14,my+Math.sin(t*19+i)*i*.67,1.3+i*.37,1.1+i*.24,'#ffd7a18f');
  if(f.sliding&&!reduced)for(let i=0;i<6;i++)el(c,mx-i*6,my+7+Math.sin(i+t*13)*2,1.5+i*.32,1+i*.13,'#c4dcf0aa');
  if(f.phase==='launch'&&f.age>.18&&f.age<.35&&!reduced){
    const r=(f.age-.13)*190;for(let i=0;i<8;i++){const a=i/8*TAU;line(c,f.quality>=.95?amber:moon,2,[mx+Math.cos(a)*r*.45,my+Math.sin(a)*r*.45,mx+Math.cos(a)*r,my+Math.sin(a)*r]);}
  }
  if(!f.volumetric){
    const rotation=-flightRoll(fly&&!f.sliding,f.vx,f.vy);
    mockup(c,mx,my,Math.max(23,pp*4.5)*(f.phase==='launch'&&f.age>.16&&f.age<.29?.83:1),rotation,f.skin);
  }
  if(f.phase==='aim'||f.phase==='power'){
    const a=f.angle*Math.PI/180,r=56,ex=mx+Math.cos(a)*r,ey=my-Math.sin(a)*r;
    line(c,'#493d42',5,[mx,my,ex,ey]);line(c,amber,2.7,[mx,my,ex,ey]);
    poly(c,amber,[ex,ey,ex-Math.cos(a-.43)*11,ey+Math.sin(a-.43)*11,ex-Math.cos(a+.43)*11,ey+Math.sin(a+.43)*11]);
  }
}
export const preloadNightArt=()=>Promise.all([...baked,'train-profile'].map(name=>{const img=art(name);return typeof img.decode==='function'?img.decode().catch(()=>undefined):Promise.resolve();}));
/** Paint the actual same camera/materials in the hangar, so previews never switch to day art. */
export function paintNightPreview(c:CanvasRenderingContext2D,w:number,h:number,index:number){
  const b=BIOMES[Math.max(0,Math.min(BIOMES.length-1,index))];
  skyline(c,w,h,h*.73,90+index*124,b,8,true,false);
  const p=NIGHT[index]??NIGHT[0];
  c.fillStyle=grad(c,0,h*.71,0,h,p[4],p[5]);c.fillRect(0,h*.73,w,h*.27);
}
/** Same prop painting as the main flight. Kept separate from game progression. */
export function paintHangarProp(c:CanvasRenderingContext2D,w:number,h:number,part:string,rank:number){
  c.fillStyle=grad(c,0,0,w,h,'#213551','#5c7697'); c.fillRect(0,0,w,h);
  pool(c,w*.55,h*.78,w*.45,h*.20,'#d68d5354');
  if(part==='power')bat(c,w*.26,h*.69,w*.58,-.50,batSkin(rank));
  else if(part==='speed')pickup(c,{kind:'layout',x:0,y:4,half:2,height:2,id:'preview'},w*.54,h*.48,1,Math.min(17,h*.21),true);
  else{
    for(const step of [0,8]){
      const x=w*.15,y=h*.58+step;
      line(c,'#203452',7,[x,y,x+w*.52,y-5,x+w*.64,y-18]);
      line(c,'#c0d3eb',2.8,[x,y-2,x+w*.52,y-7,x+w*.64,y-20]);}
  }
}
