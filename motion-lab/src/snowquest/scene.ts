import * as T from 'three';
import { bearBody, boostRemaining, courseDistance, courseFeatures, featurePose, finishSnowStart, hazardHalfDepth, hazardPose, isBridge, springTopHeight, surfaceAt, trackCenter, trackHeight, trackWidth, treeTrunkScale, type CourseFeature, type Hazard, type Level, type Run } from './physics';
import { createVillage } from './village';
import { createWeather } from './weather';
import { createSpeedLens } from './speedLens';

const TAU = Math.PI * 2;
const CHUNK = 54, AHEAD = 132, BEHIND = 30;
// At maximum radius 1.82 and the physics edge at width−.22r,
// the outer edge of the ball can reach width+1.42.
const EDGE_CLEARANCE = 1.85;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const limit = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, x: number) => {const t=limit((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function rng(seed: number) {
  let state=seed>>>0;
  return () => {state+=0x6d2b79f5;let m=Math.imul(state^(state>>>15),1|state);
    m^=m+Math.imul(m^(m>>>7),61|m);return ((m^(m>>>14))>>>0)/4294967296;};
}
const color = (value: string) => new T.Color(value);
const sin = Math.sin, cos = Math.cos;
const terrainSnow = color('#e4edf5'), crust = color('#bdcfe0'), hard = color('#c7ddea');
const ice = color('#4e8caa'), iceFrost = color('#9bcede'), powder = color('#f4f9ff'), drift = color('#d6e5f0'), stone = color('#7e99aa');
const cliff = color('#66778a'), shadowBlue = color('#54728f'), bulkSnow = color('#c5d6e7');
const shape = (x: number,z: number) => sin(x*.14+z*.071)*sin(z*.033+x*.03)+.38*cos(x*.331-z*.17);
const sampledZ = (l:Level,z:number) => limit(z,0,l.length);
const center = (l:Level,z:number) => trackCenter(l,sampledZ(l,z));
const height = (l:Level,z:number) => trackHeight(l,sampledZ(l,z));
const halfWidth = (l:Level,z:number) => trackWidth(l,sampledZ(l,z));
const ridgePhase = (l:Level,z:number) => smooth(courseDistance(l,280),courseDistance(l,420),z)
  *(1-smooth(courseDistance(l,730),courseDistance(l,835),z));
function surfaceY(l:Level,x:number,z:number){
  const y=height(l,z), d=Math.abs(x-center(l,z)), half=halfWidth(l,z);
  const outside=smooth(half*.78,half+2,d);
  const hills=(3.1+3*sin(z*.039))*shape(x,z)+3.7*sin(x*.05+z*.02);
  const close=l.id===3?ridgePhase(l,z)*8*smooth(half+1,half+11,d):0;
  const canyon=l.id===3?ridgePhase(l,z)*11*smooth(half+8,half+26,d):0;
  const bridge=(l.id===2||l.id===3)&&isBridge(l,sampledZ(l,z));
  const bank=bridge?smooth(half-.5,half+2,d)*(1-smooth(half+19,half+34,d))*-3.1:0;
  const quiet=z>l.length-15?mix(1,.2,smooth(l.length-15,l.length+5,z)):1;
  return y + outside*((hills+close+canyon)*quiet*.83) + bank +
    (1-outside)*shape(x,z)*.026;
}

class Triangles {
  private readonly p:number[]=[];
  private readonly c:number[]=[];
  add(a:T.Vector3,b:T.Vector3,c:T.Vector3,tint:T.Color,alts?:readonly [T.Color,T.Color,T.Color]){
    this.p.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    for (const t of alts??[tint,tint,tint]) this.c.push(t.r,t.g,t.b);
  }
  quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,tint:T.Color){
    this.add(a,b,c,tint);this.add(a,c,d,tint);
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
}
const v = (x: number,y: number,z: number)=>new T.Vector3(x,y,z);
function firGeometry(seed:number,reachable=false) {
  const rand=rng(seed), out=new Triangles(), trunk=color('#514a43'), bark=color('#6b6159');
  for(let n=0;!reachable&&n<6;n++){
    const a=TAU*n/6,b=TAU*(n+1)/6;
    out.quad(v(cos(a)*.12,0,sin(a)*.12),v(cos(b)*.12,0,sin(b)*.12),v(cos(b)*.035,4.52,sin(b)*.035),
      v(cos(a)*.035,4.52,sin(a)*.035),n%3===0?bark:trunk);
  }
  for(let layer=0;layer<7;layer++){
    const y=reachable?1.98+layer*.363:.86+layer*.53;
    const span=(1.53*Math.pow(1-layer/7,1.08)+.095)*(reachable?.64:1);
    const count=layer<3?9:layer<5?7:5, angle=rand()*.45+layer*.68;
    for(let n=0;n<count;n++){
      const a=TAU*n/count+angle+(rand()-.5)*.24, size=span*(.82+rand()*.28), arch=.17+rand()*.11;
      const s=(d:number,h:number,w:number)=>v(cos(a)*size*d+sin(a)*size*w,y+h,sin(a)*size*d-cos(a)*size*w);
      const green=color(['#344f53','#2a494d','#3a565a','#2e4c4e'][Math.floor(rand()*4)]);
      const tips=green.clone().multiplyScalar(1.13), shade=green.clone().multiplyScalar(.69);
      const root=s(.035,.035,0), crown=s(.41,arch,0);
      const edge=[
        s(.34,-.065,-.25),s(.62,-.13,-.251),s(.70,-.16,-.16),s(.85,-.16,-.13),
        s(1.035,-.26*(1-layer/12),0),s(.85,-.17,.145),s(.66,-.13,.185),s(.62,-.12,.25),s(.30,-.045,.22),
      ];
      for(let j=0;j<edge.length;j++){
        const k=(j+1)%edge.length;
        out.add(crown,edge[j],edge[k], j%2===0?tips:green);
        out.add(root,edge[k],edge[j],shade);
      }
      if(rand()<.94){
        const snowTop=s(.37,arch+.074,0);
        const snowCap=[
          s(.16,.103,-.012),s(.31,.10,-.164),s(.53,.047,-.21),s(.68,.02,-.147),s(.82,-.008,-.09),
          s(.95,-.10*size,0),s(.80,-.015,.082),s(.63,.03,.18),s(.44,.082,.164),s(.24,.09,.116),
        ];
        const white=color(layer>3?'#eff4fa':'#e0eaf4').multiplyScalar(.91+rand()*.14);
        const lip=white.clone().lerp(shadowBlue,.24);
        for(let j=0;j<snowCap.length;j++){
          const a0=snowCap[j],b=snowCap[(j+1)%snowCap.length];
          out.add(snowTop,a0,b,white,[white,j%3?white:lip,white]);
          const a1=a0.clone().add(v(0,-.045*size,0)),b1=b.clone().add(v(0,-.044*size,0));
          out.quad(a0,a1,b1,b,lip);
        }
      }
    }
  }
  const a=v(0,4.83,0),b=v(-.16,4.1,-.17),c=v(.16,4.1,-.17),d=v(.13,4.1,.18),e=v(-.13,4.1,.18);
  const white=color('#e4eef7');
  out.add(a,b,c,white);out.add(a,c,d,white);out.add(a,d,e,white);out.add(a,e,b,white);
  return out.geometry();
}

function grainTexture() {
  const side=128, bytes=new Uint8Array(side*side*4), rand=rng(413);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const at=(j*side+i)*4, n=limit(235+rand()*19+4*sin(i*.46)*sin(j*.33),0,255);
    bytes[at]=bytes[at+1]=bytes[at+2]=n;bytes[at+3]=255;
  }
  const map=new T.DataTexture(bytes,side,side);map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}
function haloTexture() {
  const size=48, data=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const r=Math.hypot((i+.5-size/2)/(size/2),(j+.5-size/2)/(size/2)), k=(j*size+i)*4;
    data[k]=data[k+1]=data[k+2]=255;data[k+3]=Math.round(255*Math.pow(Math.max(0,1-r*r),2.7));
  }
  const map=new T.DataTexture(data,size,size);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;return map;
}

const columns=[-23,-17,-12,-8.5,-6,-4.5,-3.3,-2.5,-1.85,-1.38,-1.12,-.94,-.76,-.55,-.33,0,.33,.55,.76,.94,1.12,1.38,1.85,2.5,3.3,4.5,6,8.5,12,17,23];
function landscape(level:Level,start:number,end:number) {
  const stepCount=Math.ceil((end-start)/1.8);
  const p:number[]=[],c:number[]=[],uv:number[]=[],idx:number[]=[];
  const tint=new T.Color(), off=new T.Color(), packed=new T.Color(), finalSnow=finishSnowStart(level);
  for(let i=0;i<=stepCount;i++){
    const z=mix(start,end,i/stepCount), mid=center(level,z), half=halfWidth(level,z);
    const onBridge=(level.id===2||level.id===3)&&isBridge(level,sampledZ(level,z));
    for(let j=0;j<columns.length;j++){
      const f=columns[j], x=mid+f*half, y=surfaceY(level,x,z);
      const sf=z>=0&&z<=level.length?surfaceAt(level,z,x):'packed';
      const texture=shape(x,z), shoulder=smooth(.82,1.35,Math.abs(f));
      off.copy(terrainSnow).lerp(bulkSnow,limit(texture*.21+.21,0,.5));
      if(level.id===3)off.lerp(cliff,ridgePhase(level,z)*smooth(1.2,2.3,Math.abs(f))*(.23+.6*smooth(-.2,.95,texture)));
      packed.copy(sf==='ice'?ice:sf==='powder'?powder:sf==='drift'?drift:sf==='stone'?stone:hard);
      if(sf==='ice')packed.lerp(iceFrost,.15+.17*sin(z*.58+x*.42)+.085*cos(x*2.7+z*.37));
      if(z>=finalSnow&&z<=level.length)packed.lerp(powder,.58+.18*sin(z*.32+x*.76));
      if(onBridge)packed.lerp(color('#a68d79'),smooth(1.1,.78,Math.abs(f))*.35);
      tint.copy(packed).lerp(off,shoulder);
      const groove=(cos(x*4.8-z*.03)+sin(z*.47+x*1.72))*.017;
      tint.multiplyScalar(.94+texture*.068+groove*(1-shoulder));
      if(Math.abs(f)>.83&&Math.abs(f)<1.17)tint.lerp(crust,.32);
      p.push(x,y,-z);c.push(tint.r,tint.g,tint.b);uv.push(x*.26,z*.26);
      if(i<stepCount&&j<columns.length-1){
        const a=i*columns.length+j,b=a+1,d=a+columns.length,e=d+1;idx.push(a,b,d,b,e,d);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

// Tight, segmented fracture marks live only where the physics actually reads ice.
// No overlay sits on a powder shortcut or on the bridge deck.
function iceDetails(l:Level,start:number,end:number,ground:T.BufferGeometry,material:T.Material){
  if(!l.sectors.some(s=>s.surface==='ice'&&s.end>=start&&s.start<=end))return null;
  const chips=new Triangles(),random=rng(l.seed+Math.round(start)*17+73),dark=color('#36738e');
  const pale=color('#c3e3ed'), cold=color('#689aae'); let count=0;
  const meshPoints=ground.getAttribute('position'),rowWidth=columns.length,rows=meshPoints.count/rowWidth-1;
  function meshHeight(x:number,z:number){
    const row=limit((z-start)/(end-start)*rows,0,rows), i=Math.min(Math.floor(row),rows-1),t=row-i;
    for(let j=1;j<rowWidth;j++){
      const b=i*rowWidth+j,e=b+rowWidth;
      const rightX=mix(meshPoints.getX(b),meshPoints.getX(e),t);
      if(x>rightX&&j<rowWidth-1)continue;
      const a=b-1,d=e-1;
      const seamX=mix(meshPoints.getX(b),meshPoints.getX(d),t);
      const seamY=mix(meshPoints.getY(b),meshPoints.getY(d),t);
      if(x<=seamX){
        const leftX=mix(meshPoints.getX(a),meshPoints.getX(d),t);
        const leftY=mix(meshPoints.getY(a),meshPoints.getY(d),t);
        return mix(leftY,seamY,limit((x-leftX)/Math.max(.00001,seamX-leftX),0,1));
      }
      const rightY=mix(meshPoints.getY(b),meshPoints.getY(e),t);
      return mix(seamY,rightY,limit((x-seamX)/Math.max(.00001,rightX-seamX),0,1));
    }
    return surfaceY(l,x,z);
  }
  const inside=(x:number,z:number)=>z>=0&&z<=l.length&&
    Math.abs(x-center(l,z))<halfWidth(l,z)*.98&&surfaceAt(l,z,x)==='ice';
  const line=(x:number,z:number,xx:number,zz:number,w:number,tint:T.Color)=>{
    const length=Math.hypot(xx-x,zz-z);
    if(length<.012)return;
    const nx=(zz-z)/length*w,nz=(x-xx)/length*w;
    if(!inside(x,z)||!inside(xx,zz)||!inside((x+xx)*.5,(z+zz)*.5))return;
    const point=(t:number,s:number)=>{
      const a=mix(x,xx,t)+nx*s*(1-t*.32),b=mix(z,zz,t)+nz*s*(1-t*.32);
      return v(a,meshHeight(a,b)+.025,-b);
    };
    const steps=Math.ceil(length/.24);
    for(let i=0;i<steps;i++){
      const a=i/steps,b=(i+1)/steps;
      chips.quad(point(a,1),point(a,-1),point(b,-1),point(b,1),tint);
    }
    count++;
  };
  for(let z=Math.max(0,start)+2;z<Math.min(end-1,l.length);z+=2.9+random()*1.7){
    for(let i=0;i<3;i++){
      const wz=z+random()*1.7,mid=center(l,wz),half=halfWidth(l,wz);
      let x=mid+((i+random())/3-.5)*half*1.82,zz=wz;
      if(!inside(x,zz))continue;
      const side=random()>.5?1:-1;
      for(let j=0;j<3;j++){
        const xx=x+side*(.42+.4*random()),z2=zz+(random()-.45)*.84;
        const width=.028+random()*.053;
        line(x,zz,xx,z2,width,j%2?cold:dark);
        line(x+.024,zz-.034,xx+.024,z2-.034,.013,pale);
        if(j===1)line(x,zz,x-side*.32,zz+1.23,.023,cold);
        x=xx;zz=z2;
      }
    }
  }
  if(!count)return null;
  const mesh=new T.Mesh(chips.geometry(),material);mesh.name='Black ice · fracture ribbons';return mesh;
}

function rockGeometry(seed:number, detail:number, snowy=true){
  const geom=new T.IcosahedronGeometry(1,detail), p=geom.getAttribute('position'), tints:number[]=[];
  const rand=rng(seed), a=rand()*7,b=rand()*7,c=rand()*7;
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const n=1+(detail>=3?.033:.14)*sin(x*8+y*4+a)*cos(z*7-b)+(detail>=3?.015:.057)*cos(x*9-z*5+c);
    p.setXYZ(i,x*n,y*n,z*n);
    const tint=snowy?cliff.clone().lerp(terrainSnow,smooth(.05,.46,y+sin(x*19+z*13)*.1)):powder.clone();
    tint.multiplyScalar(.91+.09*sin(x*6+z*19+y*7));
    tints.push(tint.r,tint.g,tint.b);
  }
  geom.setAttribute('color',new T.Float32BufferAttribute(tints,3));geom.computeVertexNormals();
  if(detail>=3){
    const normals=geom.getAttribute('normal'), averages=new Map<string,T.Vector3>();
    const key=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(t=>Math.round(t*100000)).join(',');
    for(let i=0;i<normals.count;i++){
      const k=key(i),n=v(normals.getX(i),normals.getY(i),normals.getZ(i));
      const prior=averages.get(k);if(prior)prior.add(n);else averages.set(k,n);
    }
    for(const n of averages.values())n.normalize();
    for(let i=0;i<normals.count;i++){
      const n=averages.get(key(i))!;normals.setXYZ(i,n.x,n.y,n.z);
    }
  }
  geom.computeBoundingSphere();
  return geom;
}
type Stamp={x:number;y:number;z:number;sx:number;sy:number;sz:number;spin:number};
function batch(geom:T.BufferGeometry, mat:T.Material, list:readonly Stamp[]){
  const mesh=new T.InstancedMesh(geom,mat,list.length), m=new T.Object3D();
  for(const [i,t] of list.entries()){
    m.position.set(t.x,t.y,-t.z);m.rotation.set(0,t.spin,0);m.scale.set(t.sx,t.sy,t.sz);m.updateMatrix();mesh.setMatrixAt(i,m.matrix);
  }
  mesh.computeBoundingSphere();return mesh;
}

function ridgeMesh(seed:number, layer:number, sign:number, l:Level){
  const rand=rng(seed), geo=new Triangles(), blue=color(layer===0?'#687d9b':'#9db3d0');
  const foothill=blue.clone().lerp(color('#879db4'),.42), peak=blue.clone().lerp(color('#dfedf7'),.55);
  for(let z=-145;z<l.length+220;z+=71){
    const x=sign*(layer===0?84:132)+sign*(rand()*28);
    const w=31+rand()*43,h=(layer===0?27:40)+rand()*27,bottom=height(l,z)-13;
    const apex=v(x+sign*(rand()*13-5),bottom+h,-z-17);
    const face=[
      [x-sign*w*.88,bottom,-z+34],[x-sign*w*.53,bottom+h*.33,-z+1],
      [x-sign*w*.62,bottom+h*.55,-z-10],[x-sign*w*.29,bottom+h*.68,-z-24],
      [x-sign*w*.4,bottom+h*.45,-z-47],[x-sign*w*.57,bottom,-z-67],
      [x+sign*w*.38,bottom,-z-95],[x+sign*w*.63,bottom,-z+48],
    ].map(p=>v(p[0],p[1],p[2]));
    for(let i=0;i<face.length;i++){
      const a=face[i],b=face[(i+1)%face.length], dark=blue.clone().multiplyScalar(.91+i%3*.065);
      const m=a.clone().lerp(apex,.62+.09*sin(i*1.6)),n=b.clone().lerp(apex,.66+.08*sin((i+1)*1.6));
      const light=peak.clone().lerp(blue,i%3*.115);
      geo.add(apex,m,n,light);geo.add(a,b,m,dark,[foothill,dark,blue]);geo.add(b,n,m,dark,[dark,blue,blue]);
    }
  }
  return new T.Mesh(geo.geometry(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
}
const up=new T.Vector3(0,1,0);
function positionedBeam(a:T.Vector3,b:T.Vector3,thickness:number){
  const span=b.clone().sub(a);
  const q=new T.Object3D();q.position.copy(a).lerp(b,.5);q.quaternion.setFromUnitVectors(up,span.clone().normalize());
  q.scale.set(thickness,span.length(),thickness);q.updateMatrix();return q.matrix;
}
function beamBatch(g:T.BufferGeometry,mat:T.Material,beams:readonly T.Matrix4[]){
  const mesh=new T.InstancedMesh(g,mat,beams.length);
  for(const [i,m] of beams.entries())mesh.setMatrixAt(i,m);
  mesh.computeBoundingSphere();return mesh;
}
function bridgePieces(l:Level,start:number,end:number,wood:T.Material,snow:T.Material,iceMat:T.Material){
  const deck:T.Matrix4[]=[],rail:T.Matrix4[]=[],bars:T.Matrix4[]=[];
  const frozen=new Triangles();
  for(let z=Math.max(0,start);z<Math.min(end,l.length);z+=1.35){
    if(!isBridge(l,z))continue;
    const x=center(l,z),y=height(l,z),w=halfWidth(l,z);
    deck.push(positionedBeam(v(x-w-EDGE_CLEARANCE-.18,y-.11,-z),v(x+w+EDGE_CLEARANCE+.18,y-.11,-z),.76));
    if(Math.round(z/1.35)%2===0){
      for(const s of [-1,1]){
        const px=x+s*(w+EDGE_CLEARANCE), edgeZ=z+2.7;
        const ex=center(l,edgeZ)+s*(halfWidth(l,edgeZ)+EDGE_CLEARANCE),ey=height(l,edgeZ);
        rail.push(positionedBeam(v(px,y-.28,-z),v(px,y+1.06,-z),.17));
        if(isBridge(l,edgeZ)){
          rail.push(positionedBeam(v(px,y+.93,-z),v(ex,ey+.93,-edgeZ),.135));
          bars.push(positionedBeam(v(px,y+1.015,-z),v(ex,ey+1.015,-edgeZ),.11));
        }
      }
    }
    const near=height(l,z)-2.36, far=height(l,z+1.35)-2.36;
    const col=ice.clone().lerp(color('#c9e8ef'),Math.abs(sin(z*2.7))*.28);
    frozen.quad(v(x-25,near,-z),v(x+25,near,-z),v(x+25.8,far,-z-1.37),v(x-26,far,-z-1.37),col);
  }
  if(!deck.length)return null;
  const group=new T.Group(), box=new T.BoxGeometry(1,1,1);
  const deckMesh=beamBatch(box,wood,deck);
  const d=new T.Object3D(),a=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
  // Flatten the deck along world Y but keep the boards' depth.
  for(const [i,m] of deck.entries()){
    m.decompose(a,q,s);d.position.copy(a);d.quaternion.copy(q);d.scale.copy(s).setZ(1.28);d.scale.x=.115;d.updateMatrix();
    deckMesh.setMatrixAt(i,d.matrix);
    // The local X axis of a vertical-to-road rotation points along world Y.
  }
  deckMesh.computeBoundingSphere();
  group.add(deckMesh,beamBatch(box,wood,rail),beamBatch(box,snow,bars),new T.Mesh(frozen.geometry(),iceMat));
  return group;
}

function sky() {
  const material=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{
      farColor:{value:color('#768eac')}, duskColor:{value:color('#536c96')}, skyColor:{value:color('#18294e')},
      horizonGlow:{value:color('#cf9c9b')}, moonColor:{value:color('#f0ebdc')},
      whiteout:{value:0}, whiteoutTint:{value:color('#cadbe8')},
    },
    vertexShader:`
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 farColor,duskColor,skyColor,horizonGlow,moonColor;
      uniform vec3 whiteoutTint;
      uniform float whiteout;
      void main() {
        vec3 d=normalize(ray);
        vec3 c=mix(farColor,duskColor,smoothstep(-.12,.13,d.y));
        c=mix(c,skyColor,smoothstep(-.018,.36,d.y));
        float horizon=exp(-abs(d.y-.095)*12.0);
        c=mix(c,horizonGlow,horizon*.58*pow(max(0.0,dot(d,normalize(vec3(-.72,.05,-.8)))),2.0));
        float wisp=sin(d.y*71.0+sin(d.x*3.0)*2.5)*sin(d.x*8.0+d.y*21.0)+.38*sin(d.y*143.0+d.x*11.0);
        c=mix(c,horizonGlow,max(0.0,wisp-.27)*.11*exp(-abs(d.y-.14)*12.0));
        float moon=max(0.0,dot(d,normalize(vec3(.39,.246,-.9))));
        c=mix(c,moonColor,pow(moon,208.0)*.224+smoothstep(.99968,.99975,moon)*.72);
        c=mix(c,whiteoutTint*(1.0-.17*smoothstep(-.07,.42,d.y)),whiteout);
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const dome=new T.Mesh(new T.SphereGeometry(307,28,16),material);
  dome.frustumCulled=false;dome.renderOrder=-10;return dome;
}

function hazardMesh(kind:Hazard['kind'],r:number,h:number, assets:{rock:T.BufferGeometry;ball:T.BufferGeometry;colored:T.Material;bark:T.Material;end:T.Material;snow:T.Material}){
  const q=new T.Group();
  if(kind==='rock'){
    q.name='Rock · solid obstacle';
    const stone=new T.Mesh(assets.rock,assets.colored);stone.position.y=h*.43;stone.scale.set(r*1.03,h*.65,r*.80);stone.rotation.y=.72;
    q.add(stone);
  }else if(kind==='roller'){
    const ball=new T.Mesh(assets.ball,assets.colored);ball.position.y=h*.46;ball.scale.setScalar(Math.max(r*.83,h*.5));q.add(ball);
  }else{
    const thick=kind==='log'?h*.42:h*.24, width=(kind==='log'?2:1.75)*r;
    const log=new T.Mesh(new T.CylinderGeometry(thick*.83,thick,width,8),[assets.bark,assets.end,assets.end]);
    log.rotation.z=Math.PI/2;log.rotation.y=kind==='branch'?.37:.11;log.position.y=thick*.88;
    const snow=new T.Mesh(assets.ball,assets.snow);
    snow.position.copy(log.position).add(v(0,thick*.88,0));snow.scale.set(width*.43,thick*.42,thick*.78);
    q.add(log,snow);
    if(kind==='branch'){
      const twig=new T.Mesh(new T.CylinderGeometry(thick*.19,thick*.32,r*.95,6),assets.bark);
      twig.position.set(r*.32,thick*1.24,thick*.65);twig.rotation.set(.98,0,-.55);q.add(twig);
    }
  }
  return q;
}

// Bake static pieces together. A sign, beam, or deer body costs one draw even
// though its individual parts have distinct materials / safety markings.
const stampBox=new T.BoxGeometry(1,1,1);
const stampBall=new T.IcosahedronGeometry(1,1);
const stampTube=new T.CylinderGeometry(.70,1,1,6);
const spruceSteel=color('#363d50'), steelTrim=color('#8a98a5'), paintedRed=color('#a03735');
const safetyGold=color('#ebad59'), whiteMark=color('#fce9d0'), antlerWood=color('#9c683d');
class Pieces {
  private readonly out=new Triangles();
  private readonly a=new T.Vector3();
  private readonly b=new T.Vector3();
  private readonly c=new T.Vector3();
  private readonly pose=new T.Object3D();
  private add(geo:T.BufferGeometry,m:T.Matrix4,tint:T.Color){
    const p=geo.getAttribute('position'),index=geo.index,n=index?.count??p.count;
    for(let i=0;i<n;i+=3){
      this.a.fromBufferAttribute(p,index?.getX(i)??i).applyMatrix4(m);
      this.b.fromBufferAttribute(p,index?.getX(i+1)??i+1).applyMatrix4(m);
      this.c.fromBufferAttribute(p,index?.getX(i+2)??i+2).applyMatrix4(m);
      this.out.add(this.a,this.b,this.c,tint);
    }
    return this;
  }
  private place(g:T.BufferGeometry,tint:T.Color,x:number,y:number,z:number,sx:number,sy:number,sz:number,rz=0){
    this.pose.position.set(x,y,z);this.pose.scale.set(sx,sy,sz);this.pose.rotation.set(0,0,rz);this.pose.updateMatrix();
    return this.add(g,this.pose.matrix,tint);
  }
  box(tint:T.Color,x:number,y:number,z:number,sx:number,sy:number,sz:number,rz=0){
    return this.place(stampBox,tint,x,y,z,sx,sy,sz,rz);
  }
  ball(tint:T.Color,x:number,y:number,z:number,sx:number,sy:number,sz:number,rz=0){
    return this.place(stampBall,tint,x,y,z,sx,sy,sz,rz);
  }
  rod(tint:T.Color,from:T.Vector3,to:T.Vector3,thickness:number){
    return this.add(stampTube,positionedBeam(from,to,thickness),tint);
  }
  geometry(){return this.out.geometry();}
  mesh(material:T.Material){return new T.Mesh(this.geometry(),material);}
}

function warning(level:Level,h:Hazard,material:T.Material){
  const approach=Math.max(2,h.z-(h.kind==='deer'?12:10)), side=Math.floor(h.z/7)%2?-1:1;
  const x=center(level,approach)+side*(halfWidth(level,approach)+EDGE_CLEARANCE+.15);
  const mark=new Pieces()
    .box(spruceSteel,0,.49,0,.11,1.26,.11)
    .box(safetyGold,0,1.08,0,.78,.78,.085,Math.PI/4)
    .box(spruceSteel,0,1.08,.047,.60,.60,.017,Math.PI/4);
  if(h.kind==='deer'){
    mark.box(whiteMark,0,1.06,.062,.28,.14,.025);
    for(const dir of [-1,1]){
      mark.box(whiteMark,.105*dir,.97,.061,.041,.14,.024,.28*dir);
      mark.box(whiteMark,.155*dir,1.185,.06,.034,.15,.025,-.30*dir);
    }
  }else if(h.kind==='rotator'){
    mark.box(whiteMark,0,1.09,.063,.45,.074,.024,Math.PI*.20);
    mark.ball(safetyGold,0,1.09,.071,.061,.061,.022);
  }else {
    mark.box(whiteMark,0,1.09,.065,.37,.11,.022);
    mark.box(whiteMark,-.13,1.09,.066,.070,.35,.023);
  }
  const mesh=mark.mesh(material);mesh.position.set(x,surfaceY(level,x,approach),-approach);return mesh;
}

function rotor(hazard:Hazard,material:T.Material){
  const {radius:r,height:h}=hazard, depth=2*hazardHalfDepth.rotator;
  const arm=new Pieces().box(paintedRed,0,.68*h,0,r*2,.64*h,depth);
  for(const s of [-1,1]){
    arm.box(whiteMark,s*r*.84,.681*h,0,r*.17,.641*h,depth+.001);
    arm.box(safetyGold,s*r*.59,.681*h,0,r*.12,.641*h,depth+.001);
    arm.box(spruceSteel,s*(r-.032),.68*h,0,.06,.60*h,depth-.01);
  }
  const axis=new Pieces()
    .rod(spruceSteel,v(0,0,0),v(0,h+.075,0),.125)
    .rod(steelTrim,v(0,h-.065,0),v(0,h+.06,0),.154)
    .rod(spruceSteel,v(0,.01,0),v(0,.10,0),.26);
  return {moving:arm.mesh(material),axis:axis.mesh(material)};
}

function barrier(level:Level,h:Hazard,material:T.Material) {
  const fixed=new Pieces(), origin=center(level,h.z), ground=height(level,h.z);
  const offset=halfWidth(level,h.z)+EDGE_CLEARANCE, depth=hazardHalfDepth.gate;
  for(const side of [-1,1]){
    const xx=side*offset, foot=surfaceY(level,origin+xx,h.z)-ground;
    fixed.box(spruceSteel,xx,foot+.62*h.height,0,.25,1.24*h.height,.52)
      .box(safetyGold,xx,foot+1.27*h.height,0,.28,.15,.56)
      .box(steelTrim,xx,foot+.41*h.height,.016,.28,.082,.55);
    // Thin embedded rails follow the actual terrain under the moving leaf.
    // They indicate its direction without creating a second obstacle.
    const localZ=side*(depth+.032), worldZ=h.z-localZ;
    const footPoint=(x:number)=>v(x,surfaceY(level,origin+x,worldZ)-ground+.038,localZ);
    for(let i=0;i<32;i++)
      fixed.rod(spruceSteel,footPoint(mix(-offset,offset,i/32)),footPoint(mix(-offset,offset,(i+1)/32)),.023);
  }
  const slider=new Pieces().box(spruceSteel,0,h.height*.53,0,h.radius*2,.92*h.height,depth*2);
  slider.box(safetyGold,0,h.height*.88,0,h.radius*1.98,.20*h.height,depth*2+.003);
  for(const side of [-1,1]){
    // Both sides remain recognizable when viewed while approaching or leaving.
    for(let i=-2;i<=2;i++)slider.box(whiteMark,i*h.radius*.34,h.height*.53,side*(depth+.002),h.radius*.22,h.height*.48,.014,Math.PI*.17);
  }
  const base=fixed.mesh(material);base.position.set(origin,ground,-h.z);
  return {moving:slider.mesh(material),base};
}

function deerGeometry(){
  const fur=color('#8b573b'), back=color('#684432'), shade=color('#563e36');
  const tawny=color('#c08a57'), bib=color('#dfc29b'), nose=color('#211d20');
  const body=new Pieces()
    .ball(fur,-.10,.55,0,.435,.194,.228)
    .ball(back,-.22,.605,0,.293,.165,.195)
    .ball(tawny,-.02,.504,0,.345,.129,.185)
    .ball(fur,.252,.625,0,.150,.241,.145,-.63)
    .ball(bib,.315,.639,.018,.100,.176,.129,-.65)
    .ball(fur,.423,.777,0,.153,.127,.103,-.24)
    .ball(tawny,.511,.750,0,.117,.074,.079,-.26)
    .ball(nose,.607,.749,.003,.035,.038,.057)
    .ball(bib,-.457,.626,0,.120,.052,.071,-.29);
  for(const s of [-1,1]){
    body.ball(nose,.461,.796,s*.089,.022,.021,.015)
      .ball(back,.335,.847,s*.105,.086,.041,.059,-.42)
      .ball(bib,.351,.853,s*.130,.046,.026,.034,-.47);
    const root=v(.382,.858,s*.065), bend=v(.333,.925,s*.143), tip=v(.265,.986,s*.224);
    body.rod(antlerWood,root,bend,.020).rod(antlerWood,bend,tip,.017)
      .rod(antlerWood,bend,v(.413,.992,s*.196),.017)
      .rod(antlerWood,bend.clone().lerp(tip,.60),v(.307,.999,s*.256),.015);
  }
  const leg=new Pieces().rod(fur,v(0,.032,0),v(-.025,-.210,0),.045)
    .rod(shade,v(-.025,-.210,0),v(.002,-.383,0),.034)
    .box(nose,.021,-.384,0,.106,.064,.083);
  return {body:body.geometry(),leg:leg.geometry()};
}
function deer(h:Hazard,material:T.Material,mold:ReturnType<typeof deerGeometry>){
  const root=new T.Group(), body=new T.Mesh(mold.body,material);
  root.add(body);root.scale.set(h.radius/.646,h.height,1);
  const feet:T.Mesh[]=[];
  for(const s of [-1,1])for(const x of [-.32,.23]){
    const p=new T.Mesh(mold.leg,material);p.position.set(x,.423,s*.151);root.add(p);feet.push(p);
  }
  return {root,body,feet};
}

const boostSlate=color('#3b6973'), boostEdge=color('#73bdae'), boostMint=color('#b9ffe1'), pineBoard=color('#765d52');
function courseSign(l:Level,f:CourseFeature,material:T.Material) {
  const approach=Math.max(2,f.start-(f.kind==='bear'?12:10)), side=f.kind==='spring'?Math.sign(f.x)||1:f.direction;
  const x=center(l,approach)+side*(halfWidth(l,approach)+EDGE_CLEARANCE+.15);
  const tone=f.kind==='boost'?boostMint:f.kind==='wind'?iceFrost:safetyGold;
  const mark=new Pieces()
    .box(pineBoard,0,.61,0,.135,1.39,.15)
    .box(tone,0,1.28,0,.88,.88,.105,Math.PI/4)
    .box(spruceSteel,0,1.28,.059,.72,.72,.026,Math.PI/4);
  if(f.kind==='bear'){
    mark.ball(tone,0,1.19,.083,.167,.112,.025);
    for(let i=0;i<4;i++)mark.ball(tone,(i-1.5)*.11,1.30+sin(i*Math.PI/3)*.10,.084,.043,.074,.025,.27-i*.18);
  }else if(f.kind==='wind'){
    for(let i=0;i<3;i++){
      const y=1.15+i*.13,length=.18+.035*i;
      mark.rod(tone,v(-length*f.direction,y,.085),v(length*f.direction,y,.085),.036)
        .rod(tone,v(length*f.direction,y,.085),v((length-.08)*f.direction,y+.067,.085),.033);
    }
  }else if(f.kind==='boost'){
    for(let i=0;i<2;i++){
      const y=1.09+i*.18;
      mark.rod(tone,v(-.20,y,.084),v(0,y+.15,.084),.052)
        .rod(tone,v(0,y+.15,.084),v(.20,y,.084),.052);
    }
  }else{
    const tip=f.direction*.22;
    mark.rod(tone,v(-tip,1.26,.085),v(tip,1.26,.085),.059)
      .rod(tone,v(tip,1.26,.085),v(tip*.38,1.38,.085),.046)
      .rod(tone,v(tip,1.26,.085),v(tip*.38,1.14,.085),.046);
  }
  const sign=mark.mesh(material);sign.name='Course warning · '+f.kind;
  sign.position.set(x,surfaceY(l,x,approach),-approach);return sign;
}

function springPlatform(l:Level,f:CourseFeature,material:T.Material){
  const width=f.width,length=f.end-f.start;
  const platform=new Pieces()
    .box(spruceSteel,0,.070,0,width,.19,length)
    .box(safetyGold,0,springTopHeight-.041,0,width*.96,.082,length*.95)
    .box(paintedRed,0,springTopHeight,0,width*.78,.013,length*.80);
  for(const s of [-1,1]){
    platform.box(steelTrim,s*width*.45,.129,0,.07,.155,length*.76);
    for(const z of [-1,1])platform.ball(whiteMark,s*width*.416,.226,z*length*.417,.068,.018,.068);
  }
  for(let i=-1;i<=1;i++){
    const head=f.direction*.24*width, tail=-f.direction*.23*width, localZ=i*length*.23;
    platform.rod(whiteMark,v(tail,.238,localZ),v(head,.238,localZ),.102)
      .rod(whiteMark,v(head,.238,localZ),v(head-f.direction*.15*width,.238,localZ-.25),.095)
      .rod(whiteMark,v(head,.238,localZ),v(head-f.direction*.15*width,.238,localZ+.25),.095);
  }
  const mesh=platform.mesh(material), z=(f.start+f.end)/2;
  mesh.name='Spring platform';
  mesh.position.set(center(l,z)+f.x,height(l,z),-z);
  mesh.rotation.x=Math.atan2(height(l,f.end)-height(l,f.start),length);
  return mesh;
}

function speedStrip(l:Level,f:CourseFeature,material:T.Material) {
  // Flat painted inlays, not raised boards: every row follows the ground.
  // This is the exact z interval where the simulation can grant the boost.
  const paint=new Triangles();
  const rows=new Map<number,{x:number[];y:number[]}>();
  const terrainStep=CHUNK/Math.ceil(CHUNK/1.8);
  const getRow=(i:number)=>{
    const old=rows.get(i);if(old)return old;
    const z=-18+i*terrainStep,mid=center(l,z),hw=halfWidth(l,z);
    const x=columns.map(p=>mid+p*hw),y=x.map(at=>surfaceY(l,at,z));
    const row={x,y};rows.set(i,row);return row;
  };
  function renderedGround(x:number,z:number){
    const p=(z+18)/terrainStep,i=Math.floor(p),t=p-i;
    const near=getRow(i),far=getRow(i+1);
    for(let b=1;b<columns.length;b++){
      const a=b-1, right=mix(near.x[b],far.x[b],t);
      if(x>right)continue;
      const seam=mix(near.x[b],far.x[a],t), ys=mix(near.y[b],far.y[a],t);
      if(x<=seam){
        const left=mix(near.x[a],far.x[a],t),yl=mix(near.y[a],far.y[a],t);
        return mix(yl,ys,limit((x-left)/Math.max(.00001,seam-left),0,1));
      }
      const yr=mix(near.y[b],far.y[b],t);
      return mix(ys,yr,limit((x-seam)/Math.max(.00001,right-seam),0,1));
    }
    return surfaceY(l,x,z);
  }
  const at=(u:number,z:number,y:number)=>{
    const w=Math.min(f.width*.5,halfWidth(l,z)*.98),x=center(l,z)+f.x+u*w;
    return v(x,renderedGround(x,z)+y,-z);
  };
  const stripe=(left:number,right:number,z:number,end:number,y:number,tint:T.Color)=>{
    paint.quad(at(left,z,y),at(right,z,y),at(right,end,y),at(left,end,y),tint);
  };
  const steps=Math.ceil((f.end-f.start)/.375);
  for(let i=0;i<steps;i++){
    const z=mix(f.start,f.end,i/steps),end=mix(f.start,f.end,(i+1)/steps);
    // Narrow tiles follow the terrain cross slope without hiding the track edge.
    for(let j=0;j<20;j++){
      const a=mix(-.92,.92,j/20),b=mix(-.92,.92,(j+1)/20);
      stripe(a,b,z,end,.046,boostSlate.clone().multiplyScalar(.92+(j%5)*.023));
    }
    if(i%5<=2){
      stripe(-.89,-.82,z+.013,end-.012,.079,boostEdge);
      stripe(.82,.89,z+.013,end-.012,.079,boostEdge);
    }
  }
  for(let z=f.start+.44;z+1.6<f.end;z+=2.63){
    // Subdividing the chevrons locks the wide mark to the varying ground.
    for(const side of [-1,1])for(let n=0;n<11;n++){
      const a=side*.716*n/11,b=side*.716*(n+1)/11;
      const za=z+1.17*(1-Math.abs(a)/.716),zb=z+1.17*(1-Math.abs(b)/.716);
      const a0=at(a,za,.087),a1=at(a,za+.39,.087),b0=at(b,zb,.087),b1=at(b,zb+.39,.087);
      if(side>0)paint.quad(a0,b0,b1,a1,boostMint);
      else paint.quad(b0,a0,a1,b1,boostMint);
    }
  }
  const track=new T.Mesh(paint.geometry(),material);track.name='Speed boost strip';return track;
}

function bearGeometry(){
  const fur=color('#77503e'), coat=color('#573e35'), shade=color('#412e2b'), sock=color('#382a2a');
  const tan=color('#ab8065'), face=color('#98735b'), black=color('#211e24'), snowTip=color('#c3a78a');
  const body=new Pieces()
    .ball(fur,-.28,1.00,0,.96,.53,.58)
    .ball(coat,-.56,.94,0,.60,.49,.56,-.11)
    .ball(fur,.32,1.06,0,.57,.60,.54,-.22)
    .ball(coat,.24,1.33,0,.53,.35,.47,-.27)
    .ball(face,.71,1.18,0,.42,.33,.365,.13)
    .ball(tan,1.018,1.13,0,.302,.179,.235,.04)
    .ball(shade,1.021,1.019,0,.19,.075,.19)
    .ball(black,1.253,1.176,0,.095,.089,.129)
    .ball(coat,-1.126,1.05,0,.17,.138,.161);
  for(const s of [-1,1]){
    body.ball(coat,.61,1.49,s*.252,.164,.186,.121,.11)
      .ball(tan,.705,1.52,s*.267,.079,.123,.074,.15)
      .ball(black,.847,1.273,s*.291,.043,.044,.024)
      .ball(snowTip,.865,1.290,s*.308,.014,.013,.012);
  }
  const leg=new Pieces().ball(fur,0,-.16,0,.329,.375,.235)
    .ball(shade,.021,-.45,0,.175,.273,.167,-.11)
    .ball(sock,.096,-.657,0,.239,.116,.195)
    .ball(tan,.25,-.693,.079,.062,.025,.030)
    .ball(tan,.263,-.695,-.009,.061,.022,.028)
    .ball(tan,.227,-.693,-.092,.058,.022,.024);
  return {body:body.geometry(),leg:leg.geometry()};
}
function bear(material:T.Material,mold:ReturnType<typeof bearGeometry>,shadowGeo:T.BufferGeometry,shadowMaterial:T.Material){
  const root=new T.Group(),body=new T.Mesh(mold.body,material),feet:T.Mesh[]=[];
  root.name='Bear · chase';
  root.scale.set(bearBody.halfLength/1.35,bearBody.height/1.75,bearBody.halfWidth/.69);
  root.add(body);
  for(const side of [-1,1])for(const x of [-.70,.44]){
    const foot=new T.Mesh(mold.leg,material);foot.position.set(x,.775,side*.346);root.add(foot);feet.push(foot);
  }
  const shadow=new T.Mesh(shadowGeo,shadowMaterial);
  shadow.scale.set(3.83,1,2.73);shadow.visible=false;root.visible=false;
  return {root,body,feet,shadow};
}

export function createScene(canvas:HTMLCanvasElement, level:Level) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const speedLens=createSpeedLens(renderer);
  renderer.info.autoReset=false;
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  renderer.setClearColor('#91a9c1',1);
  const scene=new T.Scene();
  const calmFog=color(level.id===3?'#8497b2':'#91a5bd'), stormFog=color('#c3d7e8');
  const calmDensity=level.id===3?.0085:.0068;
  const fog=new T.FogExp2(calmFog,calmDensity);scene.fog=fog;
  const camera=new T.PerspectiveCamera(54,1,.1,345);
  const dome=sky();scene.add(dome);
  scene.add(new T.HemisphereLight('#d6e8ff','#6f89ab',1.48));
  const moon=new T.DirectionalLight('#fff0df',1.98);moon.position.set(-23,32,-24);scene.add(moon);
  const fill=new T.DirectionalLight('#95bfff',.62);fill.position.set(17,9,24);scene.add(fill);
  for(let n=0;n<2;n++)for(const s of [-1,1])scene.add(ridgeMesh(level.seed+n*17+s,n,s,level));

  const grain=grainTexture(), halo=haloTexture();
  const terrainMat=new T.MeshStandardMaterial({vertexColors:true,map:grain,roughness:.98});
  const firMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide});
  const stoneMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.90,flatShading:true});
  const iceMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.31,metalness:.08,side:T.DoubleSide});
  const markedIce=new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.06,side:T.DoubleSide});
  const roughSnow=new T.MeshStandardMaterial({color:'#e4edf5',roughness:.93});
  const bark=new T.MeshStandardMaterial({color:'#654c44',roughness:.97});
  const cutWood=new T.MeshStandardMaterial({color:'#af9279',roughness:.92});
  const bridgeDeck=new T.MeshStandardMaterial({color:'#98816f',roughness:.91,map:grain});
  const firs=[firGeometry(71),firGeometry(242),firGeometry(513)], boulder=rockGeometry(33,1), bank=rockGeometry(81,1,false);
  const treeCrown=level.hazards.some(h=>h.kind==='tree')?firGeometry(111,true):null;
  const treeStem=treeCrown?new T.CylinderGeometry(1,1,1,12):null;
  const treeLeader=treeCrown?new T.CylinderGeometry(.055,1,1,10):null;
  const ballGeo=rockGeometry(607,4,false);
  const chunks:{min:number;max:number;group:T.Group}[]=[];
  const rand=rng(level.seed+713), shadowGeo=new T.PlaneGeometry(1,1);
  shadowGeo.rotateX(-Math.PI/2);
  const staticShadow=new T.MeshBasicMaterial({color:'#557592',map:halo,transparent:true,opacity:.37,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const fogHalo=new T.MeshBasicMaterial({color:'#b8e4f2',map:halo,transparent:true,opacity:.27,depthWrite:false});
  const features=courseFeatures(level);
  const bearWoods=features.filter(f=>f.kind==='bear');
  for(let start=-18;start<level.length+71;start+=CHUNK){
    const end=start+CHUNK, group=new T.Group();
    const ground=landscape(level,start,end);
    group.add(new T.Mesh(ground,terrainMat));
    const cracks=iceDetails(level,start,end,ground,markedIce);if(cracks)group.add(cracks);
    const trees:Stamp[][]=[[],[],[]], snowbanks:Stamp[]=[], stones:Stamp[]=[], shadows:Stamp[]=[];
    const addTree=(z:number,side:number)=>{
      const w=halfWidth(level,z), near=level.id===2?2.5:level.id===3?3.9:3.7;
      const thick=level.id===2?18:level.id===3?19:29;
      const spread=(rand()**1.45)*thick+near,wild=rand(),size=.52+wild*1.12;
      const d=Math.max(spread,EDGE_CLEARANCE+size*1.86),x=center(level,z)+side*(w+d);
      if(Math.abs(z-level.length)<32 && d<15)return;
      if(isBridge(level,sampledZ(level,z))&&d<14)return;
      if(d<8.9&&bearWoods.some(f=>f.direction===side&&z>=f.start-2&&z<=f.end+16))return;
      trees[Math.floor(rand()*3)].push({x,y:surfaceY(level,x,z)-.06,z,sx:size,sy:size*(.88+rand()*.31),sz:size,spin:rand()*TAU});
      if(d<15)shadows.push({x:x-.40*size,y:surfaceY(level,x,z)+.034,z:z+.25,sx:4*size,sy:1,sz:3.2*size,spin:rand()*TAU});
    };
    for(let i=0;i<(level.id===2?46:32);i++)addTree(start+rand()*CHUNK,i%2===0?-1:1);
    for(let i=0;i<27;i++){
      const z=start+rand()*CHUNK,s=i%2===0?-1:1,w=halfWidth(level,z);
      if(isBridge(level,sampledZ(level,z))||Math.abs(z-level.length)<6)continue;
      const spread=rand()*7.2,size=.32+rand()*.96;
      // Stone decoration cannot be touched beyond the playable shoulder;
      // everything solid within reach has a matching physics hazard.
      const x=center(level,z)+s*(i%3===0?w+EDGE_CLEARANCE+size*1.23+spread:w*.96+.43+spread), y=surfaceY(level,x,z);
      if(i%3===0)stones.push({x,y:y-.06,z,sx:size,sy:size*.51,sz:size*.74,spin:rand()*TAU});
      else snowbanks.push({x,y:y-.14,z,sx:size*1.51,sy:size*.45,sz:size*.65,spin:rand()*TAU});
    }
    if(level.id===3&&ridgePhase(level,start+CHUNK*.5)>.15){
      for(let i=0;i<15;i++){
        const z=start+rand()*CHUNK,s=i%2?1:-1,spread=7+rand()*11;
        const size=2.1+rand()*4.4;
        const x=center(level,z)+s*(halfWidth(level,z)+Math.max(spread,EDGE_CLEARANCE+size*1.23));
        stones.push({x,y:surfaceY(level,x,z)-size*.3,z,sx:size,sy:size*1.29,sz:size*.78,spin:rand()*TAU});
      }
    }
    for(let i=0;i<3;i++)if(trees[i].length)group.add(batch(firs[i],firMat,trees[i]));
    if(stones.length)group.add(batch(boulder,stoneMat,stones));
    if(snowbanks.length)group.add(batch(bank,firMat,snowbanks));
    if(shadows.length)group.add(batch(shadowGeo,staticShadow,shadows));
    const bridge=bridgePieces(level,start,end,bridgeDeck,roughSnow,iceMat);if(bridge)group.add(bridge);
    chunks.push({min:start,max:end,group});scene.add(group);
  }

  const village=createVillage(level);scene.add(village.group);
  const weather=createWeather(scene);
  const markedMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
  const bearMold=features.some(f=>f.kind==='bear')?bearGeometry():null;
  const featureObjects=features.map(f=>{
    const sign=courseSign(level,f,markedMaterial);
    const fixed=f.kind==='spring'?springPlatform(level,f,markedMaterial):f.kind==='boost'?speedStrip(level,f,markedMaterial):null;
    const animal=f.kind==='bear'&&bearMold?bear(markedMaterial,bearMold,shadowGeo,staticShadow):null;
    scene.add(sign);if(fixed)scene.add(fixed);if(animal)scene.add(animal.root,animal.shadow);
    return {f,sign,fixed,animal};
  });
  const deerMold=level.hazards.some(h=>h.kind==='deer')?deerGeometry():undefined;
  const hazardParts={rock:boulder,ball:bank,colored:stoneMat,bark,end:cutWood,snow:roughSnow};
  const hazards=level.hazards.map(h=>{
    let object:T.Object3D, anchor:T.Object3D|undefined, feet:T.Mesh[]|undefined, chest:T.Mesh|undefined;
    if(h.kind==='rotator'){
      const {moving,axis}=rotor(h,markedMaterial);
      const {x}=hazardPose(level,h,0);
      axis.position.set(x,height(level,h.z),-h.z);
      object=moving;anchor=axis;
    }else if(h.kind==='gate'){
      const gate=barrier(level,h,markedMaterial);object=gate.moving;anchor=gate.base;
    }else if(h.kind==='deer'){
      const animal=deer(h,markedMaterial,deerMold!);object=animal.root;feet=animal.feet;chest=animal.body;
    }else if(h.kind==='tree'&&treeCrown&&treeStem&&treeLeader){
      object=new T.Group();object.name='Tree · obstacle';
      const crown=new T.Mesh(treeCrown,firMat), trunk=new T.Mesh(treeStem,bark), leader=new T.Mesh(treeLeader,bark);
      crown.name='Tree · yielding snow branches';crown.rotation.y=(h.phase??h.z*.17)%TAU;
      crown.scale.y=h.height/4.83;
      // Trunk footprint matches the solid cylinder. The lower part is buried,
      // avoiding a seam on a sloping shoulder. A slender leader in the yielding
      // crown continues to the top without the look of a flat-cut post.
      trunk.name='Tree · solid trunk';
      const solid=h.height*treeTrunkScale, tip=h.height*.95+.02;
      trunk.position.y=(solid-.26)*.5;
      trunk.scale.set(h.radius,solid+.26,h.radius);
      leader.position.y=(tip+solid)*.5-.013;
      leader.scale.set(h.radius,tip-solid+.026,h.radius);
      object.add(trunk,leader,crown);
    }else object=hazardMesh(h.kind,h.radius,h.height,hazardParts);
    const marked=h.kind==='rotator'||h.kind==='gate'||h.kind==='deer';
    const sign=marked?warning(level,h,markedMaterial):undefined;
    const shadow=new T.Mesh(shadowGeo,staticShadow);
    if(h.kind==='tree')shadow.scale.set(3.14,1,2.52);
    else shadow.scale.set(h.radius*(marked?2.45:2.9),1,h.kind==='rotator'?.72:h.kind==='gate'?1.18:h.kind==='deer'?.81:h.radius*2.5);
    scene.add(object,shadow);
    if(anchor)scene.add(anchor);
    if(sign)scene.add(sign);
    return {h,object,shadow,anchor,sign,feet,chest};
  });

  const ballMat=new T.MeshStandardMaterial({vertexColors:true,color:'#fff3e8',roughness:.85,bumpMap:grain,bumpScale:.105});
  const player=new T.Mesh(ballGeo,ballMat);
  const playerShadow=new T.Mesh(shadowGeo,new T.MeshBasicMaterial({color:'#415d81',map:halo,transparent:true,
    opacity:.64,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  scene.add(player,playerShadow);
  const q=new T.Quaternion(),axis=new T.Vector3();

  const traceGeometry=new T.BufferGeometry(),tracePosition=new Float32Array(98*6*3);
  traceGeometry.setAttribute('position',new T.BufferAttribute(tracePosition,3).setUsage(T.DynamicDrawUsage));
  const trace=new T.Mesh(traceGeometry,new T.MeshBasicMaterial({color:'#8caec5',transparent:true,opacity:.34,
    depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  trace.frustumCulled=false;traceGeometry.setDrawRange(0,0);scene.add(trace);
  const trail:{x:number;z:number;w:number}[]=[];
  let lastTrail=-Infinity;
  const avalanche=level.id===3?new T.InstancedMesh(bank,fogHalo,24):null;
  if(avalanche){avalanche.frustumCulled=false;scene.add(avalanche);}
  const mist=new T.Object3D();
  const mistFall=Array.from({length:24},()=>[rand(),rand(),rand()] as const);

  let w=0,h=0,lastDpr=0,frames=0;
  const at=new T.Vector3(),look=new T.Vector3(),camAim=new T.Vector3();
  let lastZ=0,lastX=0,lastHits=0,lastTime=0,first=true;
  let speedFx=0,stormFx=0,signedWind=0;
  function resize(){
    const width=Math.max(1,canvas.clientWidth),height0=Math.max(1,canvas.clientHeight);
    const ratio=Math.min(devicePixelRatio||1,width<700?1.32:1.55,Math.sqrt(2350000/(width*height0)));
    if(w===width&&h===height0&&lastDpr===ratio)return;
    w=width;h=height0;lastDpr=ratio;
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=camera.aspect<.82?62:53;
    camera.updateProjectionMatrix();canvas.dataset.snowDpr=ratio.toFixed(2);
  }
  function traceUpdate(x:number,z:number,r:number){
    trail.push({x,z,w:r*.34});if(trail.length>97)trail.shift();
    let k=0;
    const point=(p:{x:number;z:number;w:number},s:number)=>{
      const a=p.x+s*p.w;tracePosition[k++]=a;tracePosition[k++]=surfaceY(level,a,p.z)+.037;tracePosition[k++]=-p.z;
    };
    for(let n=1;n<trail.length;n++){
      const a=trail[n-1],b=trail[n];
      if(b.z-a.z>3.1)continue;
      point(a,-1);point(a,1);point(b,1);point(a,-1);point(b,1);point(b,-1);
    }
    traceGeometry.getAttribute('position').needsUpdate=true;traceGeometry.setDrawRange(0,k/3);
  }
  function render(run:Run,dt:number,parts:number,celebrate:number,reducedOverride=false){
    resize();
    const reduced=reducedOverride||motion.matches;
    const delta=limit(Number.isFinite(dt)?dt:0,0,.065), z=run.z,x=run.x,r=run.radius;
    // A real impact can move the ball backward. Only reset presentation for a
    // restarted simulation or a diagnostic/route-scale jump, never for a bounce.
    const newRun=first||run.time<lastTime-.01||Math.abs(z-lastZ)>38;
    if(newRun){lastX=x;lastZ=z;lastHits=run.hits;trail.length=0;lastTrail=-Infinity;player.quaternion.identity();}
    for(const chunk of chunks)chunk.group.visible=chunk.max>=z-BEHIND&&chunk.min<=z+AHEAD;
    const ground=height(level,z);
    const delivery=celebrate>0;
    const transferSeconds=reduced?0:.36;
    const traveling=delivery&&celebrate<transferSeconds;
    const transfer=traveling?smooth(0,transferSeconds,celebrate):delivery?1:0;
    const part=Math.max(0,Math.min(2,parts-1));
    const finishX=center(level,level.length)+3.9,finishY=height(level,level.length)+2;
    player.visible=playerShadow.visible=!delivery||traveling;
    player.position.set(x,ground+r+run.altitude,-z);player.scale.setScalar(r);
    if(traveling){
      // Land on the authored start of the village's assembly arc, then hand the
      // mesh off. There is only one delivery ball on screen, even during the pan.
      player.position.set(mix(x,finishX-1.52,transfer),
        mix(ground+r+run.altitude,finishY+.724+[.96,2.34,3.46][part],transfer),
        mix(-z,-level.length-6.17,transfer));
      player.scale.setScalar(mix(r,[1.10,.79,.55][part],transfer));
    }
    const dx=x-lastX,dz=z-lastZ,roll=Math.hypot(dx,dz);
    if(roll>1e-4&&!newRun){axis.set(-dz,0,-dx).normalize();q.setFromAxisAngle(axis,roll/Math.max(.18,r));player.quaternion.premultiply(q);}
    playerShadow.position.set(x,surfaceY(level,x,z)+.053,-z);
    playerShadow.scale.set(r*(2.45+run.altitude*.48),1,r*(1.97+run.altitude*.31));
    playerShadow.material.opacity=.77*(1-transfer)/(1+run.altitude*.74);
    if(z-lastTrail>.33&&run.altitude<.07&&!celebrate){traceUpdate(x,z,r);lastTrail=z;}
    let stormTarget=0,windTarget=0,chaseFraming=0;
    for(const {f,sign,fixed,animal} of featureObjects){
      sign.visible=f.start>=z-17&&f.start<=z+108;
      if(fixed)fixed.visible=f.end>=z-20&&f.start<=z+112;
      if(f.kind==='wind'||animal){
        const pose=featurePose(level,f,run);
        if(f.kind==='wind'&&pose.active&&pose.strength>stormTarget){
          stormTarget=pose.strength;windTarget=pose.strength*f.direction;
        }
        if(animal){
          // Start and restore framing over a few metres: no cut or shake.
          // Keep the chaser in frame rather than below the ordinary follow camera.
          chaseFraming=Math.max(chaseFraming,(pose.bearPhase==='retreat'?.78:1)*
            smooth(f.start-8,f.start+2,z)*(pose.active?1:1-smooth(f.end-2,f.end+8,z)));
          const visible=pose.active&&pose.z>=z-16&&pose.z<=z+94;
          animal.root.visible=animal.shadow.visible=visible;
          if(!visible)continue;
          const groundY=surfaceY(level,pose.x,pose.z);
          animal.root.position.set(pose.x,groundY,-pose.z);
          animal.root.rotation.y=pose.angle;
          animal.shadow.position.set(pose.x,groundY+.055,-pose.z);
          animal.shadow.rotation.y=pose.angle;
          const stride=run.time*(10.3+3.4*pose.strength+(pose.bearPhase==='retreat'?2.8:0));
          const windup=pose.attack===undefined?0:smooth(0,.29,pose.attack)*(1-smooth(.29,.50,pose.attack));
          const slash=pose.attack===undefined?0:smooth(.27,.45,pose.attack)*(1-smooth(.45,.86,pose.attack));
          for(let i=0;i<animal.feet.length;i++){
            const offset=i===0||i===3?0:Math.PI, gait=stride+offset, paw=i===(f.direction>0?1:3);
            animal.feet[i].rotation.z=(reduced?0:sin(gait)*.58)*(1-slash)
              +(paw?(1.19*slash-1.10*windup)*(reduced?.65:1):0);
            animal.feet[i].position.y=.775+(reduced?0:Math.max(0,cos(gait))*.21)*(1-slash)
              +(paw?.40*windup+.19*slash:0);
            if(paw)animal.feet[i].position.x=.44+.34*slash-.14*windup;
          }
          animal.body.position.y=(reduced?0:.039*Math.abs(sin(stride)))+.16*windup+.13*slash;
          animal.body.rotation.z=(reduced?0:sin(stride)*.028)+.16*windup-.23*slash;
        }
      }
    }
    const stripPower=boostRemaining(run)>0?smooth(8.9,13.2,run.speed)*.91:0;
    const drive=smooth(11.45,17.1,Math.abs(run.speed));
    const speedTarget=reduced||delivery||run.status!=='running'?0:Math.max(stripPower,drive);
    speedFx=newRun||reduced?speedTarget:mix(speedFx,speedTarget,1-Math.exp(-3.35*delta));
    const weatherBlend=newRun?1:1-Math.exp(-3.2*delta);
    stormFx=mix(stormFx,stormTarget,weatherBlend);
    signedWind=mix(signedWind,windTarget,weatherBlend);
    fog.color.copy(calmFog).lerp(stormFog,stormFx*(reduced?.55:.88));
    fog.density=calmDensity+stormFx*(reduced?.022:.039);
    dome.material.uniforms.whiteout.value=stormFx*(reduced?.44:.81);
    for(const {h:hazard,object,shadow,anchor,sign,feet,chest} of hazards){
      const enabled=hazard.z>=z-19&&hazard.z<=z+113;
      if(anchor)anchor.visible=enabled;
      if(sign)sign.visible=enabled;
      object.visible=shadow.visible=false;
      if(!enabled)continue;
      const {x:xx,angle,active}=hazardPose(level,hazard,run.time);
      if(!active&&hazard.kind==='deer')continue;
      object.visible=shadow.visible=true;
      const terrain=surfaceY(level,xx,hazard.z);
      object.position.set(xx,hazard.kind==='deer'?terrain:height(level,hazard.z),-hazard.z);
      shadow.position.set(xx,terrain+.045,-hazard.z);
      if(hazard.kind==='roller')object.children[0].rotation.set(run.time*.7,0,-run.time*3.2);
      else if(hazard.kind==='rotator'){object.rotation.y=angle;shadow.rotation.y=angle;}
      else if(feet&&chest){
        object.rotation.y=angle;
        const gait=run.time*13, amplitude=reduced?.21:.50;
        const step=sin(gait);
        for(let i=0;i<feet.length;i++){
          const sign=i===0||i===3?1:-1;
          feet[i].rotation.z=step*amplitude*sign;
          feet[i].position.y=.423+Math.max(0,cos(gait)*sign)*.079;
        }
        chest.position.y=.018*Math.abs(step);
      }
    }
    if(avalanche){
      avalanche.visible=z>courseDistance(level,322)&&z<courseDistance(level,755);
      if(avalanche.visible){
        const lead=limit(Math.floor((z+34)/47)*47,courseDistance(level,366),courseDistance(level,715));
        for(let i=0;i<mistFall.length;i++){
          const [a,b,c]=mistFall[i], t=reduced?a:(run.time*.29+a)%1, zz=lead+(b-.5)*24+22*t;
          const lateral=halfWidth(level,zz)+7.1+14*(1-t), xx=center(level,zz)-lateral;
          const y=surfaceY(level,xx,zz)+1.4+3.8*sin(t*Math.PI)+c*2;
          const size=(.69+2.3*c)*sin(t*Math.PI)+.035;
          mist.position.set(xx,y,-zz);mist.scale.set(size*1.32,size*.66,size);mist.rotation.y=4*a;mist.updateMatrix();
          avalanche.setMatrixAt(i,mist.matrix);
        }
        avalanche.instanceMatrix.needsUpdate=true;
      }
    }

    if(z>=level.length-245||celebrate>0)village.prepare();
    village.group.visible=z>=level.length-126||celebrate>0;
    if(village.group.visible)village.update(traveling?parts-1:parts,traveling||!delivery?0:reduced?6:Math.max(.0001,celebrate-transferSeconds));
    const portrait=camera.aspect<.82;
    const fov=(portrait?62:53)+speedFx*(portrait?5.0:7.45);
    if(Math.abs(camera.fov-fov)>.015){camera.fov=fov;camera.updateProjectionMatrix();}
    const away=(portrait?7.8:8.55)+r*.28+chaseFraming*(portrait?4.05:3.34);
    const tracking=delivery?(reduced?1:smooth(0,.84,celebrate)):0;
    const posZ=Math.min(z-away,level.length-1.55);
    const ahead=limit(z+(portrait?14:19)+speedFx*2.7,0,level.length+6);
    at.set(mix(x*.76+center(level,z)*.24,finishX-3.1,tracking),
      mix(Math.max(ground, height(level,posZ))+(portrait?3.55:3.22)+r*.43+run.altitude*.13-chaseFraming*.21,finishY+2.15,tracking),
      mix(-posZ,-level.length+3.75,tracking));
    look.set(mix(center(level,ahead)*.69+x*.31,finishX,tracking),
      mix((ground*.53+height(level,ahead)*.47)+.40+run.altitude*.12,finishY,tracking),
      mix(-ahead,-level.length-7,tracking));
    if(newRun||(delivery&&reduced)){camera.position.copy(at);camAim.copy(look);}
    else {camera.position.lerp(at,1-Math.exp(-7.3*delta));camAim.lerp(look,1-Math.exp(-5.4*delta));}
    camera.lookAt(camAim);dome.position.copy(camera.position);
    weather.update(delta,camera,{x,y:ground,z:-z,radius:r,speed:Math.abs(run.speed),altitude:run.altitude,
      surface:surfaceAt(level,z,x),moving:roll>.005&&!celebrate,reduced,hit:run.hits>lastHits,
      wind:signedWind,storm:stormFx,speedFx});
    renderer.info.reset();
    const lensOn=speedLens.render(scene,camera,speedFx,run.time,stormFx);
    if(frames++%12===0){
      canvas.dataset.snowDrawCalls=String(renderer.info.render.calls);
      canvas.dataset.snowTriangles=String(renderer.info.render.triangles);
      canvas.dataset.snowWind=stormFx.toFixed(2);
      canvas.dataset.snowSpeedFx=speedFx.toFixed(2);
      canvas.dataset.snowLens=(lensOn?speedFx:0).toFixed(2);
      canvas.dataset.snowFov=camera.fov.toFixed(2);
      canvas.dataset.snowFlakes=String(weather.snowCount());
      canvas.dataset.snowChase=chaseFraming.toFixed(2);
    }
    lastX=x;lastZ=z;lastHits=run.hits;lastTime=run.time;first=false;
  }
  function dispose() {
    village.dispose();
    weather.dispose();speedLens.dispose();
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();
    scene.traverse(o=>{
      if(o instanceof T.InstancedMesh)o.dispose();
      if(o instanceof T.Mesh||o instanceof T.Points){
        geometries.add(o.geometry);
        for(const m of Array.isArray(o.material)?o.material:[o.material]){
          materials.add(m);
          for(const value of Object.values(m))if(value instanceof T.Texture)textures.add(value);
        }
      }
    });
    for(const g of geometries)g.dispose();
    for(const m of materials)m.dispose();
    for(const t of textures)t.dispose();
    // The next course reuses this very same canvas. Dispose GPU resources,
    // not its context; explicitly losing it prevents the next renderer.
    renderer.renderLists.dispose();renderer.dispose();
  }
  return {render,dispose};
}
