export type Model = 'map'|'santa'|'ux'|'factory'|'airlines';
type V = [number,number,number];
type RGB = [number,number,number];
export type Mesh = { data: Float32Array; move?: (s:number)=>V };
// The renderer's material channel is also used for modest emissive values;
// 2 labels a surface as oak, without making the wood emissive.
const OAK_SURFACE=2;
const pal={
  snow:'#edece6',frost:'#ccdce2',pine:'#4b6c61',spruce:'#375b53',ink:'#263b47',
  red:'#ac5654',wood:'#81695c',gold:'#efbd74',cream:'#fff0c8',blue:'#628696',
  light:'#96b7bf',wall:'#ad8e79',dark:'#334955',steel:'#677b86',ribbon:'#cf7a50'
};
export const tint=(hex:string):RGB=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255) as RGB;
const sub=(a:V,b:V):V=>a.map((x,i)=>x-b[i]) as V;
export const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=(a:V):V=>{let l=Math.hypot(...a)||1;return a.map(x=>x/l) as V;};
const mul=(a:V,b:number):V=>a.map(x=>x*b) as V;

class Solid {
  data:number[]=[];
  shadow(x:number,z:number,rx:number,rz:number,strength=.19,height=.027,color='#354e5c'){
    const c=tint(color);
    const vertex=(t:number,d:number,a:number)=>[x+Math.cos(t)*d*rx,height,z+Math.sin(t)*d*rz,0,1,0,...c,-a];
    for(let i=0;i<16;i++){
      const a=i/16*2*Math.PI,b=(i+1)/16*2*Math.PI;
      this.data.push(...vertex(a,0,strength),...vertex(a,.52,strength*.46),...vertex(b,.52,strength*.46));
      this.data.push(...vertex(a,.52,strength*.46),...vertex(a,1,.002),...vertex(b,1,.002),
        ...vertex(a,.52,strength*.46),...vertex(b,1,.002),...vertex(b,.52,strength*.46));
    }
  }
  tri(a:V,b:V,c:V,color:string,lit=0,normal?:V){
    const n=normal||unit(cross(sub(b,a),sub(c,a)));
    const rgb=tint(color);
    this.data.push(...a,...n,...rgb,lit,...b,...n,...rgb,lit,...c,...n,...rgb,lit);
  }
  quad(a:V,b:V,c:V,d:V,color:string,lit=0){this.tri(a,b,c,color,lit);this.tri(a,c,d,color,lit);}
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:string,lit=0){
    // Beveled chamfers are modelled faces, not a screen-space effect.
    const r=Math.min(w,h,d)*.11,a=x-w/2,b=x+w/2,p=z-d/2,q=z+d/2,l=y-h/2,t=y+h/2;
    const ring=(yy:number,inset=0):V[]=>[
      [a+inset,yy,p+r+inset*.65],[a+inset,yy,q-r-inset*.65],[a+r+inset*.65,yy,q-inset],[b-r-inset*.65,yy,q-inset],
      [b-inset,yy,q-r-inset*.65],[b-inset,yy,p+r+inset*.65],[b-r-inset*.65,yy,p+inset],[a+r+inset*.65,yy,p+inset]
    ];
    const rings=[ring(l,r*.66),ring(l+r),ring(t-r),ring(t,r*.66)];
    for(let k=0;k<3;k++)for(let i=0;i<8;i++){
      const n=(i+1)%8;this.quad(rings[k][i],rings[k][n],rings[k+1][n],rings[k+1][i],color,lit);
    }
    for(let i=1;i<7;i++){this.tri(rings[3][0],rings[3][i],rings[3][i+1],color,lit);this.tri(rings[0][0],rings[0][i+1],rings[0][i],color,lit);}
  }
  cone(x:number,y:number,z:number,rb:number,rt:number,h:number,color:string,n=14,lit=0){
    for(let i=0;i<n;i++){
      const u=i/n*2*Math.PI,v=(i+1)/n*2*Math.PI;
      const a:V=[x+rb*Math.cos(u),y,z+rb*Math.sin(u)], b:V=[x+rb*Math.cos(v),y,z+rb*Math.sin(v)];
      const c:V=[x+rt*Math.cos(v),y+h,z+rt*Math.sin(v)], d:V=[x+rt*Math.cos(u),y+h,z+rt*Math.sin(u)];
      this.quad(a,d,c,b,color,lit);this.tri([x,y+h,z],c,d,color,lit,[0,1,0]);
    }
  }
  roof(x:number,y:number,z:number,w:number,d:number,h:number,color:string){
    const a:V=[x-w/2,y,z-d/2],b:V=[x+w/2,y,z-d/2],c:V=[x,y+h,z-d/2],d0:V=[x-w/2,y,z+d/2],e:V=[x+w/2,y,z+d/2],f:V=[x,y+h,z+d/2];
    this.quad(a,d0,f,c,color);this.quad(b,c,f,e,color);this.tri(a,c,b,color);this.tri(d0,e,f,color);
  }
  beam(a:V,b:V,w:number,color:string){
    const v=unit(sub(b,a)); const u=mul(unit(cross(v,Math.abs(v[1])>.98?[0,0,1]:[0,1,0])),w/2);
    const n=mul(unit(cross(v,u)),w/2);
    const offsets:V[]=[[u[0]+n[0],u[1]+n[1],u[2]+n[2]],[u[0]-n[0],u[1]-n[1],u[2]-n[2]],[-u[0]-n[0],-u[1]-n[1],-u[2]-n[2]],[-u[0]+n[0],-u[1]+n[1],-u[2]+n[2]]];
    const ra=offsets.map(v=>v.map((q,i)=>q+a[i]) as V), rb=offsets.map(v=>v.map((q,i)=>q+b[i]) as V);
    for(let i=0;i<4;i++){let j=(i+1)%4;this.quad(ra[i],ra[j],rb[j],rb[i],color);}
    this.quad(ra[0],ra[3],ra[2],ra[1],color);this.quad(rb[0],rb[1],rb[2],rb[3],color);
  }
  build(move?:Mesh['move']):Mesh {return {data:new Float32Array(this.data),move};}
}

function tree(s:Solid,x:number,z:number,h:number,base=0,decor=false,detail=true){
  if(base<.09&&detail)s.shadow(x+.17*h,z-.055*h,.69*h,.40*h,.24,base+.023);
  s.cone(x,base,z,.13*h,.09*h,.3*h,pal.wood,10);
  for(let i=0;i<4;i++){
    const r=(.35-i*.057)*h,y=base+h*(.12+i*.20),w=(.38-i*.038)*h;
    s.cone(x,y,z,r,.07*h,w,i%2?pal.pine:pal.spruce,detail?14:7);
    s.cone(x,y+w*.39,z,r*.70,.036*h,w*.68,pal.snow,detail?14:7);
    if(decor)for(let k=0;k<4;k++){
      const a=k*Math.PI/2+.24*i;s.cone(x+Math.cos(a)*r*.83,y+(.065+k%2*.022)*h,z+Math.sin(a)*r*.83,.036*h,.025*h,.054*h,k%2?pal.red:pal.gold,9,.4);
    }
  }
}
function gift(s:Solid,x:number,y:number,z:number,d:number,t:string=pal.red){
  if(y<.09)s.shadow(x+.18*d,z-.08*d,.85*d,.58*d,.29,y+.023);
  s.box(x,y+.31*d,z,d,.62*d,d*.92,t);s.box(x,y+.635*d,z,d*1.07,d*.15,d,t);
  s.box(x,y+.69*d,z,d*1.08,d*.04,d*.14,pal.gold);s.box(x,y+.71*d,z,d*.14,d*.04,d*1.00,pal.gold);
  s.box(x,y+.34*d,z+d*.478,d*.139,d*.644,d*.038,pal.gold);
}
function lamp(s:Solid,x:number,z:number,h:number){
  s.shadow(x+.24*h,z-.058*h,.46*h,.25*h,.22);
  s.cone(x,0,z,.13*h,.09*h,.12*h,pal.ink,10);
  s.cone(x,.09*h,z,.031*h,.025*h,.65*h,pal.ink,10);
  s.box(x,h*.79,z,.23*h,.22*h,.23*h,pal.gold,.82);
  s.roof(x,h*.91,z,.29*h,.29*h,.075*h,pal.ink);
}
function window(s:Solid,x:number,y:number,z:number,w:number,h:number){
  s.box(x,y,z,w+.095,h+.09,.08,pal.wood);
  s.box(x,y,z+.055,w,h,.029,pal.gold,.85);
  s.box(x,y,z+.073,.029,h,.025,pal.wood);
  s.box(x,y,z+.073,w,.025,.025,pal.wood);
}
function house(s:Solid,x:number,z:number,d:number,col:string,type='office'){
  const w=d*1.2;
  s.shadow(x+.36*d,z-.1*d,d*.99,d*.71,.26);
  s.box(x,.07,z,w*1.14,.18,d*1.12,pal.frost);
  s.box(x,.49*d,z,w,.93*d,d,col);
  s.roof(x,.96*d,z,w*1.14,d*1.16,.44*d,pal.spruce);
  s.roof(x,1.016*d,z,w*1.18,d*1.18,.44*d,pal.snow);
  if(type==='station') {
    for(let i=-1;i<=1;i++)window(s,x+i*.39*d,.64*d,z+.516*d,.25*d,.33*d);
    s.box(x,.18*d,z+.67*d,w,.11*d,.31*d,pal.wood);
  } else {
    window(s,x-.36*d,.60*d,z+.516*d,.265*d,.36*d);window(s,x+.36*d,.60*d,z+.516*d,.265*d,.36*d);
    s.box(x,.34*d,z+.515*d,.29*d,.63*d,.091*d,pal.spruce);
  }
  if(type!=='station'){
    s.box(x+.32*d,1.14*d,z-.1*d,.24*d,.86*d,.25*d,pal.red);
    s.box(x+.32*d,1.60*d,z-.1*d,.29*d,.085*d,.29*d,pal.snow);
  }
}
function gears(s:Solid,x:number,y:number,z:number,R:number){
  // Lugs on an actual, horizontal-axis factory rotor.
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2;s.box(x+R*Math.cos(a),y+R*Math.sin(a),z,R*.29,R*.29,R*.47,pal.gold);
    s.beam([x,y,z],[x+R*.92*Math.cos(a),y+R*.92*Math.sin(a),z],R*.12,pal.steel);
  }
}
function belt(s:Solid,x:number,z:number,length:number){
  s.shadow(x+.18,z-.06,length*.62,.69,.36,.027);
  s.box(x,.45,z,length,.22,.85,pal.ink);
  for(const d of [-1,1]) {
    s.box(x,.53,z+d*.42,length,.125,.09,pal.steel);
    for(let j=0;j<3;j++)s.box(x+length*(j-1)*.39,.23,z+d*.31,.11,.46,.12,pal.steel);
  }
  for(let i=0;i<25;i++)s.box(x+length*(i/24-.5),.574,z,length/32,.072,.77,i%3===0?pal.steel:pal.dark);
}
function traffic(s:Solid){
  s.shadow(-.79,-.08,2.32,.56,.27,.030);
  s.box(0,.27,0,2.0,.22,.66,pal.ink);
  for(const x of [-.71,0,.68])for(const z of [-.35,.35]){
    // Round, actual 3D wheels along Z, with hub and axle cylinder silhouette.
    for(let i=0;i<18;i++){
      const a=i/18*Math.PI*2,b=(i+1)/18*Math.PI*2,R=.21;
      const p:V=[x+Math.cos(a)*R,.21+Math.sin(a)*R,z];
      const q:V=[x+Math.cos(b)*R,.21+Math.sin(b)*R,z];
      s.tri([x,.21,z],p,q,pal.ink,0,[0,0,Math.sign(z)]);
      const p0:V=[x+(p[0]-x)*.37,.21+(p[1]-.21)*.37,z+Math.sign(z)*.006];
      const q0:V=[x+(q[0]-x)*.37,.21+(q[1]-.21)*.37,z+Math.sign(z)*.006];
      s.tri([x,.21,z+Math.sign(z)*.006],p0,q0,pal.gold,0,[0,0,Math.sign(z)]);
    }
  }
  s.box(-.55,.76,0,.64,.84,.69,pal.red);s.box(-.55,1.21,0,.78,.13,.8,pal.snow);
  window(s,-.56,.86,.37,.31,.32);
  s.box(.34,.60,0,1.03,.55,.61,pal.red);
  s.cone(.40,.86,0,.084,.085,.31,pal.ink,12);
  s.cone(.40,1.14,0,.116,.116,.08,pal.gold,12);
  s.box(.91,.69,0,.072,.19,.23,pal.cream,.78);
  s.beam([-.90,.33,0],[-1.28,.33,0],.083,pal.ink);
  s.box(-2,.28,0,1.48,.21,.64,pal.ink);
  s.box(-2,.53,0,1.53,.39,.66,pal.pine);
  gift(s,-1.92,.72,0,.59,pal.gold);gift(s,-2.36,.71,0,.40,pal.red);
}
function mockup(s:Solid){
  s.box(0,.36,0,.92,.72,.137,pal.light);
  s.box(0,.36,.078,.79,.60,.029,pal.cream);
  s.box(-.19,.33,.10,.27,.25,.017,pal.blue);
  s.box(.127,.44,.10,.31,.050,.014,pal.red);
  s.box(.098,.345,.10,.24,.051,.014,pal.steel);
  s.box(.068,.250,.10,.18,.042,.014,pal.light);
}
const sceneTypes:Record<Model,{bg:string;viewer:V;target:V}>={
  map:{bg:'#b3c9cc',viewer:[0,10.7,17.8],target:[0,.13,-.45]},
  santa:{bg:'#665067',viewer:[6.0,4.0,12.4],target:[0,1.43,0]},
  ux:{bg:'#a8c6ce',viewer:[6.8,5.3,15.2],target:[0,.9,0]},
  factory:{bg:'#92a4a6',viewer:[7.1,4.1,13.2],target:[0,1.00,0]},
  airlines:{bg:'#92b6c7',viewer:[4.0,3.8,15.0],target:[0,.90,0]}
};
export const viewOf=(kind:Model)=>sceneTypes[kind];
export function geometry(kind:Model,low:boolean):Mesh[]{
  const s=new Solid(),moving:Mesh[]=[];
  const snow=kind==='map'||kind==='ux'||kind==='airlines';
  s.box(0,-.17,-3,58,.28,57,snow?pal.snow:'#b8a795');
  if(snow){
    let random=119613;
    const rnd=()=>{random=(Math.imul(random,1664525)+1013904223)|0;return (random>>>0)/4294967296;};
    for(let i=0;i<(low?17:47);i++){
      const x=rnd()*34-17, z=rnd()*-16-5;
      if(Math.abs(x)<4 && z>-11)continue;
      tree(s,x,z,1.2+rnd()*3,0,false,!low);
    }
    for(let i=0;i<14;i++){
      const x=i*3.2-20,z=-24-(i%3)*1.6;
      s.cone(x,-.25,z,3.9,0,2+i%4*1.1,i%2?pal.light:pal.frost,7);
    }
  } else {
    // Rooms are open-front dollhouses: visible side and rear volumes, not an image plane.
    const isCabin=kind==='santa';
    const col=isCabin?'#bf895f':pal.blue;
    s.box(0,isCabin?4.6:2,-4.7,isCabin?22:18,isCabin?9.3:4.1,.38,col);
    s.box(-8.8,isCabin?4.6:2,-1,.37,isCabin?9.3:4.1,isCabin?11.8:7.8,isCabin?'#277164':pal.steel);
    if(isCabin){
      // Carved planks with chamfer catches, butt joints and short wood fibers.
      const boards=['#c88a59','#b77a4a','#c58453','#bf804b','#cc925d','#b0754b'];
      for(let i=0;i<18;i++){
        const x=i-8.5, offset=(i%2)*2.1;
        s.box(x,-.01,.60,.986,.035,17,boards[i%boards.length],OAK_SURFACE);
        for(let j=0;j<5;j++){
          const z=-5.45+j*3.1+offset;
          if(z>8.5)continue;
          s.box(x,.01,z,.964,.006,.014,'#86532e');
          s.box(x-.24,.011,z+.55,.011,.004,1.08,boards[(i+2)%boards.length]);
          if(!low)s.box(x+.15,.011,z+.94,.009,.004,.72,boards[(i+4)%boards.length]);
        }
      }
      for(let i=0;i<21;i++){
        const y=.18+i*.435;
        s.box(0,y,-4.485,21.8,.421,.08,boards[(i+2)%boards.length],OAK_SURFACE);
        if(i%2===0)s.box(-8.58,y,-1,.05,.024,11.4,'#529d88');
        for(const x of [-7.8,-3.25,1.30,5.86]) if(!low){
          s.box(x+(i%3)*.65,y+.09,-4.435,1.38,.012,.013,boards[(i+4)%boards.length]);
          s.box(x+(i%4)*.47,y-.077,-4.435,.73,.01,.013,boards[(i+1)%boards.length]);
        }
      }
      for(const x of [-8.41,8.41])s.box(x,4.58,-4.41,.26,9.25,.17,'#845335',OAK_SURFACE);
      s.box(0,4.14,-4.36,21.3,.24,.21,'#936140');
      s.box(0,6.12,-4.37,21.3,.37,.31,'#925630',OAK_SURFACE);
      s.box(-8.53,4.14,-1,.22,.24,11.4,'#155747');
      for(const x of [-6.4,-3.2,0,3.2,6.4]) {
        const y=4.72,z=-4.235;
        s.box(x,y,z,.49,.5,.13,'#c6862f');
        s.box(x,y,z+.10,.35,.34,.075,'#538783');
        s.box(x-.08,y+.03,z+.146,.021,.17,.018,'#d7f0da',.82);
        s.box(x+.08,y-.04,z+.146,.021,.12,.018,'#ffe07d',.54);
      }
      s.shadow(-3.3,-1.80,4.05,2.1,.29,.031,'#6d3843');
    }else{
      for(let i=0;i<19;i++)s.box(i-9,-.002,-.5,.025,.014,9,pal.wood);
    }
    s.box(0,.32,-4.385,17.6,.20,.14,pal.wood);
    for(let i=0;i<5;i++){
      const x=(i-2)*3.1;window(s,x,2.74,-4.39,1.85,1.25);
      s.box(x,2.04,-4.23,2.04,.074,.45,pal.snow);
      s.shadow(x+.12,-2.36,1.76,1.02,isCabin?.51:.37,.025,'#ffe1a0');
      if(isCabin){
        s.box(x-.43,2.96,-4.30,.036,.34,.009,'#fff5cf',.78);
        s.box(x-.37,2.89,-4.298,.025,.18,.009,'#ffe6b4',.59);
      }
    }
    for(let i=0;i<5;i++){
      const x=-7.55+i*3.77;
      s.beam([x,3.98,-4.50],[x,3.98,-2.12],.12,pal.steel);
      s.cone(x,3.78,-2.09,.025,.025,.24,pal.ink,10);
      s.cone(x,3.61,-2.09,.26,.12,.17,pal.wood,15);
      s.cone(x,3.58,-2.09,.21,.21,.042,pal.cream,15,.71);
    }
    for(let i=0;i<=26;i++){
      const x=-8.5+17*i/26, z=-4.31, y=3.78-.25*Math.abs(Math.sin(i/26*Math.PI*4));
      s.cone(x,y,z,.056,.073,.12,i%3===0?pal.red:pal.gold,9,.6);
      if(i<26){
        const y2=3.78-.25*Math.abs(Math.sin((i+1)/26*Math.PI*4));
        s.beam([x,y+.10,z],[x+17/26,y2+.10,z],.019,pal.spruce);
      }
    }
  }
  if(kind==='map'){
    // Foreground location sprites and centre tree are composed by World.tsx.
    // Backplate includes only the connected festival terrain and route network.
    s.cone(0,.001,0,2.85,2.80,.14,pal.frost,48);
    s.cone(0,.146,0,2.59,2.57,.083,pal.snow,48);
    s.cone(0,.238,0,2.33,2.32,.014,'#dfd2b2',48);
    s.cone(0,.255,0,2.22,2.21,.015,pal.snow,48);
    for(let i=0;i<32;i++){
      const a=i/32*Math.PI*2;
      s.cone(Math.cos(a)*2.43,.245,Math.sin(a)*2.43,.057,.05,.058,pal.gold,9,.44);
    }
    for(let i=0;i<4;i++){
      const back=i<2, side=i%2===0?-1:1, far=back?-9.9:6.5;
      const coords=(t:number):V=>[
        side*(2.18+t*(back?9.0:5.7)+.63*Math.sin(t*Math.PI)),
        .001,
        (back?-1.26:1.04)*(1-t)+far*t
      ];
      for(let j=0;j<20;j++){
        const a=coords(j/20),b=coords((j+1)/20);
        const dx=b[0]-a[0],dz=b[2]-a[2],m=Math.hypot(dx,dz),ew=(.27+.11*Math.sin(j/20*Math.PI));
        const u:V=[-dz/m*ew,0,dx/m*ew];
        const move=(p:V,d:number,y:number):V=>[p[0]+u[0]*d,y,p[2]+u[2]*d];
        s.quad(move(a,1,.038),move(b,1,.038),move(b,-1,.038),move(a,-1,.038),'#d0ddd8');
        s.quad(move(a,.77,.041),move(b,.77,.041),move(b,-.77,.041),move(a,-.77,.041),'#dad1bb');
      }
      for(const [t,h] of [[.28,1.04],[.58,1.18],[.88,1.34]]) {
        const [x,,z]=coords(t);lamp(s,x+side*.54,z-.59,h);
      }
    }
    for(let i=0;i<12;i++){
      const side=i<6?-1:1,dx=side*(8.4+(i%3)*1.44),z=(i%6-3)*2.24;
      tree(s,dx,z,1.38+((i*3)%7)*.23,0,i%5===0,!low);
    }
    for(let i=0;i<21;i++){
      const side=i%2===0?-1:1;
      s.cone(side*(5.2+(i*37%100)*.108),-.03,-2.8+(i*19%100)*.119,.33+i%4*.14,.12,.16+(i%3)*.10,i%3===0?pal.frost:pal.snow,12);
    }
    // Rail enters from the eastern skyline; live 2.5D traffic belongs in the map foreground.
    for(let i=0;i<20;i++)s.box(4.3+i*.72,.038,-1.7,.20,.071,.76,pal.wood);
    s.box(11.15,.095,-1.97,14.4,.067,.067,pal.steel);
    s.box(11.15,.095,-1.43,14.4,.067,.067,pal.steel);
  }
  if(kind==='santa'){
    // A woven runner pulls the letter table into the same room as the tree.
    // Warm brass trim and red wool are separate solids with contact shadows.
    s.shadow(-3.16,4.02,3.18,3.84,.22,.031,'#683940');
    s.box(-3.25,.046,3.7,4.32,.07,6.75,'#9b263b');
    s.box(-3.25,.090,3.7,4.08,.015,6.51,'#e5a84f');
    s.box(-3.25,.104,3.7,3.91,.015,6.35,'#b32e44');
    for(let i=0;i<16;i++){
      const x=-5.15+i*.254;
      for(const z of [.35,7.05])s.box(x,.044,z,.037,.025,.18,'#efd29a');
    }
    for(const z of [1.01,2.1,3.25,4.40,5.55,6.5])for(const x of [-5.0,-1.50]){
      s.beam([x-.14,.117,z],[x+.14,.117,z+.21],.026,'#e09a56');
      s.beam([x-.14,.117,z+.21],[x+.14,.117,z],.026,'#edc278');
    }
    tree(s,-5.97,-1.99,3.59,0,true);
    for(let i=0;i<8;i++)gift(s,-6.9+(i%4)*.69,0,-.75+Math.floor(i/4)*.76,.49+i%3*.13,i%2?pal.red:pal.blue);
    s.box(5.43,.68,-3.85,2.25,1.41,.84,pal.red);s.box(5.43,1.42,-3.84,2.49,.18,1.0,pal.wood,OAK_SURFACE);
    s.box(5.43,.48,-3.388,1.40,.70,.089,pal.ink);
    for(let i=0;i<3;i++){const f=new Solid();f.cone(5.06+i*.36,.18,-3.26,.23,.015,.52-i*.08,pal.ribbon,9,.85);moving.push(f.build(t=>[Math.sin(t*5+i)*.047,Math.sin(t*4.8+i)*.058,0]));}
    for(const x of [-2.7,.2,3.1]){
      s.box(x,.71,-2.31,1.87,.11,.92,pal.wood,OAK_SURFACE);
      for(const d of [-1,1])s.box(x+.82*d,.35,-2.32,.075,.71,.76,pal.ink);
      s.box(x,1.00,-2.58,.72,.48,.11,pal.dark);
      s.box(x,.45,-1.36,.51,.099,.46,pal.red);
      s.box(x,.73,-1.14,.50,.49,.089,pal.wood);
      for(const d of [-1,1])s.box(x+d*.18,.28,-1.37,.073,.48,.38,pal.spruce);
      s.box(x,1.00,-2.514,.614,.401,.015,pal.light,.45);
      for(let j=0;j<3;j++)s.box(x-.04,1.08-j*.068,-2.499,.37-j*.05,.032,.009,pal.cream,.26);
    }
  }
  if(kind==='ux'){
    house(s,-5.6,-2.65,2.2,pal.blue,'station');house(s,6.1,-3.2,2.52,pal.pine,'station');
    for(let i=0;i<2;i++){
      const z=1.6-i*2.7;
      for(let j=0;j<41;j++)s.box(-14+j*.7,.045,z,.17,.1,.79,pal.wood);
      s.box(0,.113,z+.26,28,.085,.052,pal.steel);s.box(0,.113,z-.26,28,.085,.052,pal.steel);
    }
    for(const x of [-7,-2.8,3.9,8.3])lamp(s,x,-2.23,1.44);
    const a=new Solid();traffic(a);moving.push(a.build(t=>[((t*2.28+26)%31)-16,0,1.6]));
    const b=new Solid();traffic(b);moving.push(b.build(t=>[15-((t*1.45+12)%31),0,-1.1]));
  }
  if(kind==='factory'){
    belt(s,-3.1,.70,8.06);belt(s,3.41,-1.84,7.31);
    for(const x of [-6.5,6.4]){
      for(let j=0;j<3;j++){
        s.box(x,.64+j*.62,1.95,1.24,.058,.69,pal.steel);
        gift(s,x+.12,.69+j*.62,1.94,.37+j*.03,j%2?pal.red:pal.pine);
      }
      for(const dx of [-.57,.57])s.box(x+dx,.97,2.17,.071,1.94,.093,pal.dark);
      s.box(x,1.02,-2.50,1.44,2.0,1.5,pal.pine);s.box(x,1.36,-1.71,1.09,.45,.11,pal.ink);
      for(let i=0;i<=2;i++)s.cone(x-.33+i*.32,1.31,-1.63,.085,.082,.14,i%2?pal.red:pal.gold,12,.44);
      gears(s,x,1.133,-1.57,.35);
    }
    for(let i=0;i<8;i++){
      const a=new Solid();gift(a,0,.625,0,.34+(i%4)*.088,[pal.red,pal.pine,pal.blue,pal.ribbon][i%4]);
      moving.push(a.build(t=>[i%2?-6.65+.98*((t*.99+i)%7.65):.14+.92*((t*.72+i)%7.01),0,i%2?.70:-1.84]));
    }
  }
  if(kind==='airlines'){
    s.box(0,.019,.24,24,.073,3.86,pal.frost);
    for(let i=0;i<13;i++)s.box((i-6)*1.63,.075,.26,.80,.028,.107,pal.cream);
    for(const x of [-10.3,-7.2,-4,4,7.2,10.3]){
      for(const z of [-1.77,2.23])s.cone(x,.041,z,.132,.093,.173,pal.gold,10,.75);
    }
    house(s,-5.5,-4.8,2.6,pal.blue,'station');house(s,5.7,-4.9,3.1,pal.red,'station');
    for(let i=0;i<6;i++)gift(s,-5.5+i*.35,.045,2.9,.45,i%2?pal.blue:pal.red);
    const a=new Solid();mockup(a);moving.push(a.build(t=>[((t*.9+9)%25)-12,2.5+Math.sin(t*.7)*.53,-3.3]));
  }
  return [s.build(),...moving];
}
