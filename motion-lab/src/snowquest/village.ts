import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {trackCenter,trackHeight,type Level} from './physics';
import {discardMapModels,makeMapModels} from './mapModels';
const materials=new Map<string,T.MeshStandardMaterial>();
function mat(color:number,roughness=.85){
  const key=color+':'+roughness;let m=materials.get(key);
  if(!m){m=new T.MeshStandardMaterial({color,roughness});materials.set(key,m);}
  return m;
}
const lamp=(color:number)=>new T.MeshBasicMaterial({color});
const snow=mat(0xe4f0ff), cream=mat(0xffdfaa), timber=mat(0x513124), dark=mat(0x2d2330), bark=mat(0x67452b), charcoal=mat(0x202331), gold=mat(0xefb447,.44), carrot=mat(0xe8792e), red=mat(0x982e43), green=mat(0x1e6357);
const amber=lamp(0xffcd79), coral=lamp(0xff9a73), mint=lamp(0xb8e6ab), blue=lamp(0x9addff);
const bulbs=[amber,coral,mint,blue] as const;
const boxGeo=new T.BoxGeometry(1,1,1), ballGeo=new T.SphereGeometry(1,14,9), tinyGeo=new T.SphereGeometry(1,8,5), pillarGeo=new T.CylinderGeometry(1,1,1,10), coneGeo=new T.ConeGeometry(1,1,10);
function box(g:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){
  const o=new T.Mesh(boxGeo,m);o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o);return o;
}
function blob(g:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,m:T.Material){
  const o=new T.Mesh(Math.max(w,h,d)<.10?tinyGeo:ballGeo,m);o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o);return o;
}
function post(g:T.Group,x:number,y:number,z:number,r:number,h:number,m:T.Material,cone=false){
  const o=new T.Mesh(cone?coneGeo:pillarGeo,m);o.position.set(x,y,z);o.scale.set(r,h,r);g.add(o);return o;
}
function stick(g:T.Group,a:T.Vector3,b:T.Vector3,r:number,m:T.Material){
  const o=post(g,0,0,0,r,a.distanceTo(b),m);o.position.copy(a).lerp(b,.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());return o;
}
function at(g:T.Group,x:number,y:number,z:number){const o=new T.Group();o.position.set(x,y,z);g.add(o);return o;}
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
function garland(g:T.Group,a:T.Vector3,b:T.Vector3,sag:number,n:number){
  const curve=new T.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(v(0,-2*sag,0)),b);
  g.add(new T.Mesh(new T.TubeGeometry(curve,n*2,.021,5,false),dark));
  for(let i=1;i<=n;i++){
    const p=curve.getPoint(i/(n+1));
    blob(g,p.x,p.y-.08,p.z,.052,.079,.052,bulbs[i%4]);
  }
}
// Bake the fixed houses and street furniture in material batches, not hundreds of draws.
function bakeStreet(group:T.Group){
  group.updateMatrixWorld(true);
  const inverse=group.matrixWorld.clone().invert();
  const buckets=new Map<T.Material,T.BufferGeometry[]>();
  const originals:T.Mesh[]=[];
  group.traverse(o=>{
    if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;
    const source=o.geometry as T.BufferGeometry;
    const g=(source.index?source.toNonIndexed():source.clone()).applyMatrix4(inverse.clone().multiply(o.matrixWorld));
    const list=buckets.get(o.material)??[];list.push(g);buckets.set(o.material,list);originals.push(o);
  });
  for(const [material,geos] of buckets){
    const baked=mergeGeometries(geos);geos.forEach(g=>g.dispose());
    if(baked)group.add(new T.Mesh(baked,material));
  }
  for(const o of originals)o.removeFromParent();
}
function cabin(s:T.Group,x:number,z:number,w:number,d:number,h:number,color:number,roofColor:number,turn=0){
  const g=at(s,x,0,z);g.rotation.y=turn;
  const wall=mat(color), roofMat=mat(roofColor);
  box(g,0,h*.5,0,w,h,d,wall);
  const front=d*.5;
  for(let i=0;i<6;i++)box(g,0,.2+i*(h-.28)/6,front+.015,w,.027,.039,timber);
  for(const a of [-1,1]){
    box(g,a*(w*.5-.07),h*.5,front+.045,.12,h,.12,timber);
    box(g,a*(w*.5-.07),h*.5,-front,.12,h,.12,timber);
  }
  const ridge=h+1.12, half=w*.5+.26, slant=Math.hypot(half,ridge-h), tilt=Math.atan2(ridge-h,half);
  for(const a of [-1,1]){
    const r=box(g,a*half*.5,(ridge+h)*.5,0,slant+.15,.18,d+.61,roofMat);r.rotation.z=-a*tilt;
    const cap=box(g,a*half*.49,(ridge+h)*.5+.125,0,slant+.18,.15,d+.7,snow);cap.rotation.z=-a*tilt;
    const drip=blob(g,a*(half-.04),h+.04,0,.18,.11,(d+.79)*.5,snow);drip.rotation.z=-a*tilt;
  }
  const gable=new T.Shape();gable.moveTo(-w/2,h);gable.lineTo(0,ridge-.07);gable.lineTo(w/2,h);gable.closePath();
  const triangle=new T.Mesh(new T.ExtrudeGeometry(gable,{depth:d,bevelEnabled:false}),wall);triangle.position.z=-d/2;g.add(triangle);
  box(g,w*.29,ridge-.25,-.23,.33,.79,.38,mat(0x824740));
  box(g,w*.29,ridge+.16,-.23,.43,.09,.47,snow);
  box(g,0,.64,front+.06,.57,1.28,.13,timber);
  box(g,0,.65,front+.135,.4,1.1,.035,mat(0x794635));
  blob(g,.135,.63,front+.174,.04,.04,.034,gold);
  box(g,0,.06,front+.35,.77,.13,.44,cream);
  for(const a of [-1,1]){
    const xx=w*a*.31;
    box(g,xx,h*.59,front+.065,.65,.77,.12,timber);
    box(g,xx,h*.59,front+.135,.49,.59,.045,amber);
    box(g,xx,h*.59,front+.17,.043,.6,.035,timber);
    box(g,xx,h*.59,front+.17,.51,.043,.035,timber);
    box(g,xx,h*.59-.35,front+.21,.68,.07,.29,snow);
  }
  blob(g,0,h+.43,front+.04,.25,.24,.05,green);
  blob(g,0,h+.43,front+.086,.125,.12,.026,wall);
  blob(g,0,h+.29,front+.1,.098,.047,.03,red);
  garland(g,v(-w*.5,h+.032,front+.3),v(w*.5,h+.032,front+.3),.23,8);
  return g;
}
const poolMat=new T.MeshBasicMaterial({color:0xffae59,transparent:true,opacity:.09,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
function lantern(g:T.Group,x:number,z:number,h=2.7){
  post(g,x,.11,z,.17,.22,timber);
  post(g,x,h*.5,z,.063,h,timber);
  box(g,x,h-.025,z,.29,.085,.29,dark);
  box(g,x,h+.19,z,.215,.37,.215,amber);
  for(const a of [-1,1])for(const b of [-1,1])box(g,x+a*.116,h+.19,z+b*.116,.026,.39,.026,dark);
  post(g,x,h+.45,z,.23,.17,dark,true);blob(g,x,h+.52,z,.17,.065,.17,snow);
  const pool=new T.Mesh(new T.CircleGeometry(.96,24),poolMat);
  pool.rotation.x=-Math.PI/2;pool.position.set(x,.033,z);g.add(pool);
}
const firFoliage=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
function fir(g:T.Group,x:number,z:number,h:number,festive=false){
  const tree=at(g,x,0,z);
  post(tree,0,h*.38,0,h*.037,h*.76,bark);
  const xyz:number[]=[], colors:number[]=[];
  const palette=[0x254942,0x32594e,0x284b42,0x3d6355].map(c=>new T.Color(c));
  const white=[0xe6eef7,0xf5f8ff,0xd4e1f1].map(c=>new T.Color(c));
  const noise=(a:number,b:number)=>{const n=Math.sin(a*74.11+b*37.27+x*13.39)*19691.7;return n-Math.floor(n);};
  function tri(a:T.Vector3,b:T.Vector3,c:T.Vector3,t:T.Color){
    for(const p of [a,b,c]){xyz.push(p.x,p.y,p.z);colors.push(t.r,t.g,t.b);}
  }
  for(let layer=0;layer<8;layer++){
    const count=layer<3?9:layer<6?7:5, y=h*(.20+layer*.101);
    const span=h*(.31*Math.pow(1-layer/8,1.14)+.018);
    for(let i=0;i<count;i++){
      const n=noise(layer,i),a=i/count*Math.PI*2+layer*.73+(n-.5)*.24;
      const len=span*(.83+n*.29),yy=y+(n-.5)*h*.037,arch=len*(.12+n*.066);
      const at=(d:number,s:number,w:number)=>v((Math.cos(a)*d+Math.sin(a)*w)*len,yy+s*len,(Math.sin(a)*d-Math.cos(a)*w)*len);
      const leaf=[at(.11,-.03,-.05),at(.38,-.045,-.2),at(.68,-.105,-.18),at(1.07,-.23,0),at(.77,-.12,.13),at(.48,-.07,.23),at(.16,-.03,.10)];
      const root=at(.08,-.095,0), top=at(.43,.17,0);
      const greenTint=palette[(i+layer)%4], shade=greenTint.clone().multiplyScalar(.69);
      leaf.forEach((p,j)=>{const q=leaf[(j+1)%leaf.length];tri(top,p,q,greenTint);tri(root,q,p,shade);});
      if(n>.17){
        const crown=at(.42,.17+arch/len*.49,0), dust=[at(.17,.015,-.04),at(.41,.026,-.18),at(.69,-.061,-.125),at(.97,-.151,0),at(.74,-.061,.12),at(.46,.018,.16),at(.20,.031,.073)];
        dust.forEach((p,j)=>{const q=dust[(j+1)%dust.length];tri(crown,p,q,white[j%3]);tri(p,p.clone().add(v(0,-.038,0)),q,white[2]);});
      }
      if(festive&&(i+layer)%2===0&&layer<7){
        const p=at(.91,-.14,0);
        blob(tree,p.x,p.y,p.z,.047,.067,.047,bulbs[(i+layer)%4]);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  tree.add(new T.Mesh(geo,firFoliage));
  if(festive){
    const star=new T.Shape();
    for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,r=i%2?.13:.31; const x=Math.cos(a)*r,y=Math.sin(a)*r;i?star.lineTo(x,y):star.moveTo(x,y);}
    star.closePath();
    const m=new T.Mesh(new T.ExtrudeGeometry(star,{steps:1,depth:.065,bevelEnabled:false}),amber);
    m.position.y=h*.98; tree.add(m);
    post(tree,0,h*.947,0,.026,h*.18,gold);
  }
}
function elf(g:T.Group,x:number,z:number,coat:T.Material,tone:number){
  const e=at(g,x,0,z), skin=mat(tone);
  for(const a of [-1,1]){
    box(e,a*.135,.36,0,.16,.51,.17,dark);
    blob(e,a*.14,.12,.08,.113,.10,.197,timber);
  }
  blob(e,0,.77,0,.33,.38,.20,coat);
  box(e,0,.58,.008,.53,.105,.36,dark);
  box(e,0,.586,.182,.13,.083,.045,gold);
  blob(e,0,1.105,0,.208,.218,.193,cream);
  blob(e,0,1.31,0,.203,.212,.176,skin);
  for(const a of [-1,1]){
    blob(e,a*.19,1.33,0,.079,.063,.056,skin);
    blob(e,a*.065,1.344,.166,.019,.024,.022,charcoal);
  }
  blob(e,0,1.28,.175,.038,.024,.032,mat(0xce846d));
  const cap=post(e,0,1.62,0,.217,.41,coat,true);cap.rotation.z=.24;
  blob(e,-.061,1.82,0,.059,.063,.058,cream);
  blob(e,0,1.457,0,.234,.067,.196,cream);
  const arms=[-1,1].map(a=>{
    const hand=at(e,a*.245,.97,0);
    blob(hand,a*.14,-.12,0,.205,.099,.098,coat).rotation.z=a*.52;
    blob(hand,a*.271,-.188,.009,.087,.085,.083,cream);
    return hand;
  });
  return {e,arms};
}
function terrier(g:T.Group){
  const t=at(g,0,0,0), brown=mat(0xae6639), biscuit=mat(0xf1ba75);
  blob(t,0,.32,0,.38,.175,.183,brown);
  blob(t,.32,.45,.012,.178,.20,.153,biscuit);
  blob(t,.478,.406,.01,.139,.085,.103,biscuit);
  blob(t,.571,.429,.016,.045,.045,.061,charcoal);
  for(const side of [-1,1]){
    blob(t,.31,.525,side*.138,.073,.131,.057,brown).rotation.z=.34;
    blob(t,.375,.492,side*.113,.025,.023,.02,charcoal);
  }
  const paws=[[-.235,-.104],[-.235,.104],[.23,-.104],[.23,.104]].map(([x,z])=>{
    const p=at(t,x,.245,z);blob(p,0,-.106,0,.052,.117,.058,biscuit);return p;
  });
  const tail=at(t,-.31,.38,0);blob(tail,-.115,.11,0,.165,.062,.047,biscuit).rotation.z=-.66;
  t.visible=false;return {t,paws,tail};
}
export function createVillage(level:Level):{group:T.Group;prepare():void;dispose():void;update(parts:number,celebrate:number):void} {
  const group=new T.Group(), finish=level.length, cx=trackCenter(level,finish), y=trackHeight(level,finish);
  const set=at(group,cx,y,-finish);
  // Packed communal snow square leaving the finish corridor clear.
  blob(set,0,-.22,-9.6,12.5,.23,10.6,snow);
  const streetFallback=at(set,0,0,0);
  cabin(streetFallback,-7.2,-4.8,3.8,3.15,2.4,0x854a3d,0x4c343d,-.20);
  cabin(streetFallback,9.20,-5.8,4.2,3.4,2.55,0x8b632f,0x543d35,.28);
  cabin(streetFallback,-7.7,-13.1,4.3,3.25,2.8,0x45675a,0x3f5362,-.08);
  cabin(streetFallback,7.8,-14.25,4.4,3.75,2.9,0x823c40,0x523147,.08);
  cabin(streetFallback,-2.8,-17.2,4.1,3.6,2.82,0x795b43,0x4c4754,-.14);
  for(const [x,z,h] of [[-10,-9,4.5],[10.4,-12,4.2],[-7,-18,4.3],[6.8,-20,4.4],[2.5,-17.1,4.5],[-5.7,-7.1,2.55],[7.1,-8.7,2.55]] as const)fir(streetFallback,x,z,h,x===2.5);
  for(const [x,z] of [[-3.1,-1.7],[5.8,-11.9],[-4.5,-10.7],[4.8,-11.3],[-1.2,-14.7],[2.1,-14.7]])lantern(streetFallback,x,z);
  garland(set,v(-4.5,2.84,-10.7),v(4.8,2.84,-11.3),.42,15);
  garland(set,v(-1.2,2.84,-14.7),v(2.1,2.84,-14.7),.24,7);
  for(const d of [5,10,16]){
    const z=finish-d, tx=trackCenter(level,z), ty=trackHeight(level,z);
    const entry=at(group,tx,ty,-z);
    for(const side of [-1,1]) lantern(entry,side*(3.25+d*.085),0,1.62+d*.027);
  }
  // Main map furniture is authored from source geometry, with the old village as
  // a graceful fallback until the network returns or if a browser cannot load it.
  bakeStreet(streetFallback);
  let requestedMapModels=false, disposed=false;

  const hero=at(set,3.9,.024,-7);
  blob(hero,0,-.01,0,2.08,.085,1.52,snow);
  const balls=[blob(hero,0,.96,0,1.11,.985,1.1,snow),blob(hero,0,2.34,0,.79,.77,.78,snow),blob(hero,0,3.46,0,.55,.57,.55,snow)];
  const baseHeights=[.96,2.34,3.46];
  const finishDress=at(hero,0,0,0);
  for(const a of [-1,1]){
    blob(finishDress,a*.165,3.57,.51,.061,.075,.037,charcoal);
    const tip=v(a*1.49,2.82,.095), elbow=v(a*1.04,2.48,.06);
    stick(finishDress,v(a*.55,2.39,.06),elbow,.048,bark);stick(finishDress,elbow,tip,.042,bark);
    stick(finishDress,tip,v(a*1.64,3.01,.07),.029,bark);stick(finishDress,tip,v(a*1.7,2.79,.11),.027,bark);
  }
  const nose=post(finishDress,0,3.43,.67,.102,.41,carrot,true);nose.rotation.x=Math.PI/2;
  for(let i=-2;i<=2;i++)blob(finishDress,i*.057,3.285+Math.abs(i)*.02,.512,.034,.033,.026,charcoal);
  post(finishDress,.02,3.93,0,.66,.095,charcoal);
  post(finishDress,.03,4.16,0,.415,.46,charcoal);
  post(finishDress,.03,4.02,0,.432,.115,red);
  blob(finishDress,0,2.99,0,.635,.143,.67,red);
  const end=box(finishDress,.37,2.75,.565,.17,.46,.085,red);end.rotation.z=.38;
  for(let i=0;i<3;i++)blob(finishDress,0,2.17+i*.26,.72+(i===1?.06:0),.064,.067,.053,charcoal);
  const crowd=[elf(set,1.57,-7.2,red,0xd99570),elf(set,6.1,-7.3,green,0x996149),elf(set,6,-9.27,mat(0x44597e),0xf0b78e)];
  crowd[0].e.rotation.y=.27;crowd[1].e.rotation.y=-.31;crowd[2].e.rotation.y=-.47;
  const dog=terrier(set);
  const sparkle=new T.Group();hero.add(sparkle);
  const sparkleGeo=new T.OctahedronGeometry(1,0);
  const star=Array.from({length:31},(_,i)=>{const s=new T.Mesh(sparkleGeo,bulbs[i%4]);sparkle.add(s);return s;});
  function update(parts:number,celebrate:number){
    const count=Math.max(0,Math.min(3,Math.floor(parts)));
    const t=Math.max(0,celebrate), run=t>0;
    for(let i=0;i<3;i++){
      const b=balls[i];b.visible=i<count;
      b.position.set(0,baseHeights[i],0);b.rotation.set(0,0,0);
      if(run&&i===count-1&&t<1.53){
        const p=Math.min(1,t/1.53), curve=1-p;
        b.position.x=-1.52*curve;b.position.z=.83*curve;
        b.position.y=baseHeights[i]+2.7*curve*curve+.28*Math.sin(Math.PI*2*p)*curve;
        b.rotation.z=1.5*curve;
      }
    }
    finishDress.visible=count===3&&(!run||t>=1.53);
    for(let i=0;i<crowd.length;i++){
      const {e,arms}=crowd[i], beat=Math.sin(t*9+i*.65);
      e.position.y=run?.09*Math.max(0,Math.sin(t*7+i*.74)):0;
      for(let j=0;j<2;j++) {
        const a=j===0?-1:1;
        arms[j].rotation.z=run?a*(t<1.53?.66+beat*.2:1.04+beat*(i===0?.34:.24)):0;
        arms[j].rotation.y=run?a*beat*.22:0;
      }
    }
    dog.t.visible=count===3;
    if(dog.t.visible){
      const theta=run?t*2.35:.98;dog.t.position.set(3.9+Math.cos(theta)*1.95,.05+(run?Math.abs(Math.sin(t*13))*.12:0),-7+Math.sin(theta)*1.36);
      dog.t.rotation.y=-Math.atan2(Math.cos(theta)*1.36,-Math.sin(theta)*1.95);
      dog.paws.forEach((p,i)=>{p.rotation.z=run?Math.sin(t*16+(i===0||i===3?0:Math.PI))*.56:0;});
      dog.tail.rotation.y=run?Math.sin(t*22)*.72:0;
    }
    sparkle.visible=count===3&&run&&t>=1.48;
    if(sparkle.visible)star.forEach((s,i)=>{
      const a=i*2.399963, p=((t-1.48)*.62+i*.073)%1, r=.37+p*(1.9+(i%6)*.14);
      s.position.set(Math.cos(a)*r,3.28+Math.sin(p*Math.PI)*1.76-p*1.94+(i%4)*.24,Math.sin(a)*r);
      s.scale.setScalar(Math.sin(p*Math.PI)*(.032+(i%5)*.016));s.rotation.set(p*4,i,p*2.5);
    });
  }
  function prepare(){
    if(requestedMapModels||disposed)return;
    requestedMapModels=true;
    void makeMapModels().then(next=>{
      if(disposed){discardMapModels(next);return;}
      streetFallback.visible=false;
      set.add(next);
      set.userData.mapMeshReady=true;
    }).catch(()=>{});
  }
  update(0,0);
  return {group,prepare,dispose(){disposed=true;},update(parts,celebrate){
    prepare();update(parts,celebrate);
  }};
}
