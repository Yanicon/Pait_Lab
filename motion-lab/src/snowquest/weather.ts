import * as THREE from 'three';

export interface WeatherPlayer {
  x:number; y:number; z:number; radius:number; speed:number; altitude:number;
  surface:string; moving:boolean; reduced:boolean; hit?:boolean;
  /** Signed lateral wind, normalized severity, and a smoothed visual speed ramp. */
  wind?:number; storm?:number; speedFx?:number;
}
const CALM_SNOW=456, SNOW=2720, TRAIL=176;
const FALL_TINT=new THREE.Color(0xf4f8ff), SPRAY_TINT=new THREE.Color(0xdef0ff);
const VERTEX=`
  attribute float aSize;
  attribute float aOpacity;
  uniform float stretch;
  uniform vec3 driftVector;
  varying float opacity;
  varying float distanceToCamera;
  varying vec2 direction;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    distanceToCamera=-p.z;
    opacity=aOpacity;
    vec3 drift=((viewMatrix*vec4(driftVector,0.)).xyz);
    vec2 screenDrift=drift.xy-drift.z*p.xy/min(-.5,p.z);
    direction=normalize(vec2(screenDrift.x,-screenDrift.y)+vec2(.0001,.0001));
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(aSize*projectionMatrix[1][1]/max(.5,distanceToCamera)*(1.+stretch),1.,24.);
  }`;
const FLAKE_VERTEX=`
  attribute float aSize;
  attribute float aOpacity;
  attribute vec3 aMeta;
  uniform float stretch,count,storm,clock;
  uniform vec3 driftVector,flow,anchor;
  varying float opacity;
  varying float distanceToCamera;
  varying vec2 direction;
  void main(){
    float layer=aMeta.z;
    vec3 volume=layer>.5?vec3(39.,19.,42.):vec3(58.,27.,56.);
    if(layer>1.5)volume=vec3(24.,12.,31.);
    vec3 advect=flow*vec3(.62+.37*aMeta.x,aMeta.x,.56+.52*aMeta.x);
    advect.x+=sin(clock*1.85+position.y*12.23)*(.55+storm*1.25);
    advect.z+=cos(clock*1.21+position.x*16.19)*(.26+storm*.33);
    vec3 pos=anchor+mod(position*volume+advect-anchor+volume*.5,volume)-volume*.5;
    vec4 p=modelViewMatrix*vec4(pos,1.);
    distanceToCamera=-p.z;
    opacity=aOpacity*(1.+storm*.17)*(layer<.5?1.:smoothstep(0.,126.,count-aMeta.y));
    vec3 drift=(viewMatrix*vec4(driftVector,0.)).xyz;
    vec2 screenDrift=drift.xy-drift.z*p.xy/min(-.5,p.z);
    direction=normalize(vec2(screenDrift.x,-screenDrift.y)+vec2(.0001,.0001));
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(aSize*projectionMatrix[1][1]/max(.5,distanceToCamera)*(1.+stretch),1.,30.);
  }`;
const FRAGMENT=`
  uniform sampler2D sprite;
  uniform vec3 tint;
  uniform float stretch;
  uniform float sparkle;
  varying float opacity;
  varying float distanceToCamera;
  varying vec2 direction;
  void main(){
    float fade=smoothstep(.55,2.4,distanceToCamera)*(1.-smoothstep(27.,55.,distanceToCamera));
    vec2 offset=gl_PointCoord-.5;
    vec2 axes=vec2(dot(offset,direction),dot(offset,vec2(-direction.y,direction.x)));
    vec2 spriteUv=.5+axes*vec2(1.,1.+stretch*1.65);
    float a=texture2D(sprite,spriteUv).a*opacity*fade;
    if(a<.018)discard;
    gl_FragColor=vec4(tint*sparkle,a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
function spriteTexture(){
  const size=32, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1;
    const r=Math.hypot(u,v), a=Math.max(0,Math.min(1,(1-r)/.55));
    const i=4*(y*size+x);
    data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*a*a*(3-2*a));
  }
  const texture=new THREE.DataTexture(data,size,size);
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}
function makeBatch(scene:THREE.Scene,count:number,texture:THREE.Texture,tint:THREE.Color,name:string){
  const pos=new Float32Array(count*3),size=new Float32Array(count),fade=new Float32Array(count);
  const position=new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage);
  const opacity=new THREE.BufferAttribute(fade,1).setUsage(THREE.DynamicDrawUsage);
  const sizeAttr=new THREE.BufferAttribute(size,1).setUsage(THREE.DynamicDrawUsage);
  const geo=new THREE.BufferGeometry().setAttribute('position',position).setAttribute('aSize',sizeAttr).setAttribute('aOpacity',opacity);
  const mat=new THREE.ShaderMaterial({uniforms:{sprite:{value:texture},tint:{value:tint},
      stretch:{value:0},sparkle:{value:1},driftVector:{value:new THREE.Vector3(0,-1,0)}},vertexShader:VERTEX,
    fragmentShader:FRAGMENT,transparent:true,depthWrite:false,depthTest:true,toneMapped:false});
  const points=new THREE.Points(geo,mat);
  points.name=name;points.frustumCulled=false;points.renderOrder=10;scene.add(points);
  return {points,pos,size,fade,position,opacity,sizeAttr,geo,mat,dispose(){points.removeFromParent();geo.dispose();mat.dispose();}};
}

function makeSnow(scene:THREE.Scene,texture:THREE.Texture){
  const pos=new Float32Array(SNOW*3),meta=new Float32Array(SNOW*3);
  const size=new Float32Array(SNOW),fade=new Float32Array(SNOW);
  let seed=271332781;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<SNOW;i++){
    const n=i*3, layer=i<CALM_SNOW?0:i%3===0?2:1, big=i%5===0;
    pos[n]=rand()-.5;pos[n+1]=rand()-.5;pos[n+2]=rand()-.5;
    meta[n]=.77+rand()*1.97;meta[n+1]=i;meta[n+2]=layer;
    size[i]=layer===0?(big?19+rand()*28:7+rand()*22):big?14+rand()*19:6+rand()*17;
    fade[i]=layer===0?(big?.69+rand()*.23:.40+rand()*.34):big?.48+rand()*.30:.27+rand()*.36;
  }
  const geo=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(pos,3))
    .setAttribute('aSize',new THREE.BufferAttribute(size,1)).setAttribute('aOpacity',new THREE.BufferAttribute(fade,1))
    .setAttribute('aMeta',new THREE.BufferAttribute(meta,3));
  const mat=new THREE.ShaderMaterial({
    uniforms:{sprite:{value:texture},tint:{value:FALL_TINT},stretch:{value:0},sparkle:{value:1},storm:{value:0},
      count:{value:0},clock:{value:0},anchor:{value:new THREE.Vector3()},flow:{value:new THREE.Vector3()},
      driftVector:{value:new THREE.Vector3(0,-1,0)}},
    vertexShader:FLAKE_VERTEX,fragmentShader:FRAGMENT,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
  });
  const points=new THREE.Points(geo,mat);
  points.name='Snowfall · depth sprites';points.frustumCulled=false;points.renderOrder=10;scene.add(points);
  return {points,geo,mat,dispose(){points.removeFromParent();geo.dispose();mat.dispose();}};
}

/** World position is literal Three coordinates: input z is negative course progress, y is track ground. */
export function createWeather(scene:THREE.Scene):{
  update(dt:number,camera:THREE.Camera,player:WeatherPlayer):void;
  snowCount():number;
  dispose():void;
}{
  const texture=spriteTexture(),fall=makeSnow(scene,texture);
  const spray=makeBatch(scene,TRAIL,texture,SPRAY_TINT,'Rolling snow · contact spray');
  spray.points.renderOrder=11;
  const age=new Float32Array(TRAIL),lifetime=new Float32Array(TRAIL), velocity=new Float32Array(TRAIL*3);
  const floor=new Float32Array(TRAIL),slope=new Float32Array(TRAIL),originZ=new Float32Array(TRAIL);
  const eye=new THREE.Vector3(),forward=new THREE.Vector3();
  let rotated=0,emitCredit=0,time=0,seed=155169177,cameraReady=false,wasHit=false,disposed=false,countSnow=0;
  let previousEyeX=0,previousEyeY=0,previousEyeZ=0,lastX=0,lastY=0,lastZ=0,hasPlayer=false,live=0;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function clearTrail(){
    lifetime.fill(0);spray.fade.fill(0);
    spray.opacity.needsUpdate=true;spray.points.visible=false;
    emitCredit=0;live=0;
  }
  function emit(p:WeatherPlayer,lat:number,gradient:number,intensity:number,burst:boolean,n:number){
    const speed=Math.max(0,Math.min(40,p.speed));
    for(let j=0;j<n;j++){
      const i=rotated++%TRAIL,s=i*3;
      const splay=(rand()-.5)*2;
      spray.pos[s]=p.x+splay*p.radius*.60;
      spray.pos[s+1]=p.y+.06+rand()*.10;
      spray.pos[s+2]=p.z+p.radius*(.23+rand()*.47);
      originZ[i]=spray.pos[s+2];floor[i]=p.y;slope[i]=gradient;
      velocity[s]=splay*(.57+intensity*1.25)-lat*.11;
      velocity[s+1]=.9+rand()*(intensity*2.35)+(burst?.75:0);
      // Negative Z is downhill: every particle starts on the rear arc with positive Z velocity.
      velocity[s+2]=.44+speed*(.08+rand()*.10)+rand()*.65;
      age[i]=0;lifetime[i]=.22+rand()*.38+intensity*.15;
      spray.size[i]=10+rand()*(11+intensity*10);
      spray.fade[i]=.53+rand()*.35;
    }
    spray.sizeAttr.needsUpdate=true;
  }
  function update(seconds:number,camera:THREE.Camera,p:WeatherPlayer){
    if(disposed)return;
    const dt=Number.isFinite(seconds)?Math.max(0,Math.min(.075,seconds)):0;
    if(p.reduced){
      if(cameraReady){cameraReady=false;fall.points.visible=false;clearTrail();}
      hasPlayer=false;wasHit=false;countSnow=0;return;
    }
    time+=dt;
    camera.getWorldPosition(eye);camera.getWorldDirection(forward);
    // Keep an extra band in front but leave real depths immediately beside the lens.
    forward.y=0;forward.normalize();
    const teleport=cameraReady&&Math.hypot(eye.x-previousEyeX,eye.y-previousEyeY,eye.z-previousEyeZ)>18;
    if(!cameraReady||teleport){clearTrail();cameraReady=true;}
    previousEyeX=eye.x;previousEyeY=eye.y;previousEyeZ=eye.z;
    const storm=THREE.MathUtils.clamp(p.storm??0,0,1),wind=THREE.MathUtils.clamp(p.wind??0,-1,1);
    const speedFx=THREE.MathUtils.clamp(p.speedFx??0,0,1);
    const windMps=.67+wind*(39+2.80*Math.sin(time*1.75));
    const fallMps=1.09+storm*2.85, advanceMps=speedFx*7.9;
    const uniforms=fall.mat.uniforms;
    uniforms.stretch.value=storm*1.05+speedFx*.47;
    uniforms.sparkle.value=1+storm*.49;
    uniforms.storm.value=storm;uniforms.clock.value=time;
    uniforms.anchor.value.set(eye.x+forward.x*11,eye.y-.10,eye.z+forward.z*11);
    uniforms.driftVector.value.set(windMps,-fallMps,advanceMps+speedFx*7.4);
    // The positions are static. Only these uniforms cross to the GPU each
    // frame; two dense, real 3D flake layers are advected in the vertex shader.
    uniforms.flow.value.x+=dt*windMps;
    uniforms.flow.value.y-=dt*fallMps;
    uniforms.flow.value.z+=dt*advanceMps;
    countSnow=Math.ceil(CALM_SNOW+(SNOW-CALM_SNOW)*storm**.72);
    uniforms.count.value=countSnow;
    fall.geo.setDrawRange(0,countSnow);
    fall.points.visible=true;
    const dz=hasPlayer?p.z-lastZ:0,dx=hasPlayer?p.x-lastX:0;
    if(teleport||Math.abs(dz)>12||Math.abs(dx)>9)clearTrail();
    const lateral=dt>0&&Math.abs(dx)<7?THREE.MathUtils.clamp(dx/dt,-7,7):0;
    const gradient=hasPlayer&&Math.abs(dz)>.04&&Math.abs(dz)<8?THREE.MathUtils.clamp((p.y-lastY)/dz,-.32,.32):0;
    const surface=p.surface.toLowerCase(),intensity=/ice|л[её]д/.test(surface)?.26:/drift|сугроб/.test(surface)?1.64:/powder|пух/.test(surface)?1.26:/stone|кам/.test(surface)?.46:.88;
    const impact=!!p.hit&&!wasHit;
    if(p.moving&&p.altitude<.07&&(p.speed>.9||impact)){
      emitCredit+=dt*(8+Math.max(0,p.speed)*1.95)*intensity;
      const count=Math.floor(emitCredit);
      emitCredit-=count;
      if(count||impact)emit(p,lateral,gradient,intensity,impact,Math.min(15,count+(impact?Math.ceil(7*intensity):0)));
    } else emitCredit=0;
    wasHit=!!p.hit;lastX=p.x;lastY=p.y;lastZ=p.z;hasPlayer=true;
    live=0;
    for(let i=0;i<TRAIL;i++){
      const total=lifetime[i];
      if(!total)continue;
      const t=age[i]+=dt,n=i*3;
      if(t>=total){lifetime[i]=0;spray.fade[i]=0;continue;}
      velocity[n+1]-=10.6*dt;
      spray.pos[n]+=velocity[n]*dt;spray.pos[n+1]+=velocity[n+1]*dt;spray.pos[n+2]+=velocity[n+2]*dt;
      const bottom=floor[i]+(spray.pos[n+2]-originZ[i])*slope[i]+.031;
      if(spray.pos[n+1]<=bottom&&velocity[n+1]<0){lifetime[i]=0;spray.fade[i]=0;continue;}
      spray.fade[i]=Math.min(.84,1-t/total)*.88;
      live++;
    }
    spray.points.visible=live>0;
    spray.position.needsUpdate=true;spray.opacity.needsUpdate=true;
  }
  fall.points.visible=false;spray.points.visible=false;
  return {update,snowCount:()=>countSnow,dispose(){
    if(disposed)return;
    disposed=true;fall.dispose();spray.dispose();texture.dispose();
  }};
}
