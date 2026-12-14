import { cross, geometry, tint, unit, viewOf, type Mesh, type Model } from './geometry';
type V = [number,number,number];
const minus=(a:V,b:V)=>a.map((v,i)=>v-b[i]) as V;
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function combined(aspect:number,eye:V,target:V) {
  const z=unit(minus(eye,target)), x=unit(cross([0,1,0],z)), y=cross(z,x);
  const v=[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  const f=1/Math.tan(.90/2), far=110, near=.16;
  const p=[f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0];
  const out=new Float32Array(16);
  for(let col=0;col<4;col++)for(let row=0;row<4;row++)for(let k=0;k<4;k++)out[col*4+row]+=p[k*4+row]*v[col*4+k];
  return out;
}
const vr=`
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aLit;
uniform mat4 uCamera;
uniform vec3 uMove;
uniform vec3 uEye;
varying vec3 vNormal;
varying vec3 vColor;
varying float vLit;
varying float vDepth;
varying vec3 vWorld;
void main(){
  vec3 p=aPos+uMove;
  vNormal=aNormal; vColor=aColor; vLit=aLit; vDepth=distance(uEye,p); vWorld=p;
  gl_Position=uCamera*vec4(p,1.0);
}`;
const fr=`
precision mediump float;
uniform vec3 uHaze;
#ifdef SANTA_CABIN
uniform sampler2D uOak;
uniform bool uOakReady;
#endif
varying vec3 vNormal;
varying vec3 vColor;
varying float vLit;
varying float vDepth;
varying vec3 vWorld;
void main(){
  vec3 n=normalize(vNormal);
  float daylight=max(0.0,dot(n,normalize(vec3(-.43,.88,.40))));
  float cool=max(0.0,dot(n,normalize(vec3(.64,.36,-.37))));
  vec3 exposure=vec3(.572,.628,.69)+vec3(.54,.44,.34)*daylight+vec3(.069,.10,.123)*cool;
  vec3 pigment=vColor;
  float emissive=vLit;
#ifdef SANTA_CABIN
  if(vLit>1.5){
    emissive=0.0;
    if(uOakReady){
      // Grain runs along the boards on the floor, along each log on the wall.
      vec2 uv=abs(n.y)>.62?vWorld.xz*vec2(.18,.19):vWorld.yx*vec2(.35,.15);
      vec3 oak=texture2D(uOak,uv).rgb;
      pigment*=mix(vec3(1),clamp(oak/vec3(.635,.460,.328),.60,1.45),.92);
    }
  }
#endif
  vec3 lit=pigment*exposure + pigment * emissive * .25;
  float floorBounce=smoothstep(-.2,.95,vWorld.y)*.048;
  lit+=floorBounce;
#ifdef SANTA_CABIN
  float copper=max(0.0,dot(n,normalize(vec3(.58,.47,.74))));
  float sheen=pow(max(0.0,dot(n,normalize(vec3(.46,.79,.69)))),19.0);
  lit+=pigment*vec3(.21,.09,.028)*copper+vec3(.13,.077,.034)*sheen;
  lit+=max(emissive,0.0)*vec3(.17,.10,.045);
  float fog=smoothstep(20.0,62.0,vDepth)*.46;
#else
  float fog=smoothstep(12.0,56.0,vDepth)*.94;
#endif
  if(vLit < 0.0){gl_FragColor=vec4(mix(vColor,uHaze,fog), -vLit*(1.0-fog));return;}
  gl_FragColor=vec4(clamp(mix(lit,uHaze,fog),0.0,1.0),1.0);
}`;
const pv=`
attribute vec4 aSeed;
uniform mat4 uCamera;
uniform float uTime;
uniform float uDpr;
varying float vAlpha;
void main(){
  float y=mod(aSeed.y-uTime*(.43+.75*aSeed.w)+144.0,8.0);
  vec3 pos=vec3(aSeed.x+sin(aSeed.z+uTime*.61)*.29,y,aSeed.z);
  gl_Position=uCamera*vec4(pos,1.0);
  gl_PointSize=clamp(20.0/max(.32,gl_Position.w),1.15,3.8)*uDpr*(.50+aSeed.w*.65);
  vAlpha=.25+.6*aSeed.w;
}`;
const pf=`
precision mediump float;
varying float vAlpha;
void main(){
  float d=distance(gl_PointCoord,vec2(.5));
  gl_FragColor=vec4(.97,.98,.99,(1.0-smoothstep(.22,.50,d))*vAlpha);
}`;
function program(gl:WebGLRenderingContext,v:string,f:string):WebGLProgram{
  const shader=(type:number,code:string)=>{
    const sh=gl.createShader(type);
    if(!sh)throw Error('Shader allocation');
    gl.shaderSource(sh,code);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
      const message=gl.getShaderInfoLog(sh)||'Shader compilation';gl.deleteShader(sh);throw Error(message);
    }
    return sh;
  };
  const vertex=shader(gl.VERTEX_SHADER,v);
  let fragment:WebGLShader|undefined, prog:WebGLProgram|null=null;
  try {
    fragment=shader(gl.FRAGMENT_SHADER,f);prog=gl.createProgram();
    if(!prog)throw Error('Program allocation');
    gl.attachShader(prog,vertex);gl.attachShader(prog,fragment);gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog)||'Program link');
    return prog;
  }catch(e){if(prog)gl.deleteProgram(prog);throw e;}
  finally{gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);}
}
const make=(gl:WebGLRenderingContext,list:Float32Array)=>{
  const b=gl.createBuffer();if(!b)throw Error('Buffer allocation');
  gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,list,gl.STATIC_DRAW);return b;
};
type Uploaded = { buffer:WebGLBuffer; count:number; move:Mesh['move'] };
export type FrameRenderer={paint:(age:number,aspect:number,x:number,y:number,dpr:number,motion:boolean)=>boolean;loadOak:(image:HTMLImageElement)=>boolean;release:()=>void};
export function createRenderer(gl:WebGLRenderingContext,kind:Model,low:boolean):FrameRenderer {
  const bg=tint(viewOf(kind).bg),{viewer,target}=viewOf(kind);
  const buffers:WebGLBuffer[]=[],progs:WebGLProgram[]=[];
  let oak:WebGLTexture|null=null, oakReady=false;
  const release=()=>{ for(const b of buffers)gl.deleteBuffer(b);for(const p of progs)gl.deleteProgram(p);if(oak)gl.deleteTexture(oak); };
  function loadOak(image: HTMLImageElement){
    if(kind!=='santa'||gl.isContextLost()||!image.naturalWidth)return false;
    oak??=gl.createTexture();
    if(!oak)return false;
    try{
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,oak);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      oakReady=gl.getError()===gl.NO_ERROR;
    } catch {oakReady=false;}
    return oakReady;
  }
  try {
    const p=program(gl,vr,kind==='santa'?'#define SANTA_CABIN\n'+fr:fr);progs.push(p);
    if(kind==='santa'){
      oak=gl.createTexture();
      if(oak){
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,oak);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      }
    }
    const placements=['aPos','aNormal','aColor','aLit'].map(k=>gl.getAttribLocation(p,k));
    const read=(x:string)=>gl.getUniformLocation(p,x);
    const u={camera:read('uCamera'),haze:read('uHaze'),move:read('uMove'),eye:read('uEye'),oak:read('uOak'),oakReady:read('uOakReady')};
    const meshes:Uploaded[]=geometry(kind,low).map(m=>{
      const buffer=make(gl,m.data);buffers.push(buffer);return {buffer,count:m.data.length/10,move:m.move};
    });
    let snow:null|{p:WebGLProgram;b:WebGLBuffer;count:number;seed:number;time:WebGLUniformLocation|null;camera:WebGLUniformLocation|null;dpr:WebGLUniformLocation|null}=null;
    if(kind==='map'||kind==='ux'||kind==='airlines'){
      const sp=program(gl,pv,pf);progs.push(sp);
      let rndSeed=81086;
      const rnd=()=>{rndSeed=(Math.imul(rndSeed,1103515245)+12345)|0;return(rndSeed>>>0)/4294967296;};
      const count=low?55:150,data=new Float32Array(count*4);
      for(let j=0;j<count;j++)data.set([rnd()*39-19.5,rnd()*8,rnd()*27-19,rnd()],j*4);
      const b=make(gl,data);buffers.push(b);
      snow={p:sp,b,count,seed:gl.getAttribLocation(sp,'aSeed'),time:gl.getUniformLocation(sp,'uTime'),camera:gl.getUniformLocation(sp,'uCamera'),dpr:gl.getUniformLocation(sp,'uDpr')};
    }
    gl.clearColor(bg[0],bg[1],bg[2],1);gl.enable(gl.DEPTH_TEST);
    return {
      release,loadOak,
      paint(age,aspect,x,y,dpr,motion){
        if(gl.isContextLost())return false;
        const t=motion?age:0, roam=Math.sin(t*.27)*.44;
        const eye:V=[viewer[0]+roam+x*.62,viewer[1]+y*.29,viewer[2]+Math.sin(t*.21)*.22];
        const focused:V=[target[0]+x*.47,target[1]+y*.13,target[2]];
        if(aspect<.82)eye[2]+=2.8;
        const camera=combined(aspect,eye,focused);
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(p);
        if(u.oakReady)gl.uniform1i(u.oakReady,oakReady?1:0);
        if(oak&&u.oak){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,oak);gl.uniform1i(u.oak,0);}
        gl.uniformMatrix4fv(u.camera,false,camera);gl.uniform3fv(u.haze,bg);gl.uniform3fv(u.eye,eye);
        for(const m of meshes){
          gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
          for(let i=0;i<4;i++){const a=placements[i];if(a<0)continue;gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,i===3?1:3,gl.FLOAT,false,40,i*12);}
          gl.uniform3fv(u.move,m.move?.(t)||[0,0,0]);gl.drawArrays(gl.TRIANGLES,0,m.count);
        }
        for(const a of placements)if(a>=0)gl.disableVertexAttribArray(a);
        if(snow&&motion){
          gl.depthMask(false);
          gl.useProgram(snow.p);gl.uniformMatrix4fv(snow.camera,false,camera);gl.uniform1f(snow.time,t);gl.uniform1f(snow.dpr,dpr);
          gl.bindBuffer(gl.ARRAY_BUFFER,snow.b);gl.enableVertexAttribArray(snow.seed);gl.vertexAttribPointer(snow.seed,4,gl.FLOAT,false,0,0);
          gl.drawArrays(gl.POINTS,0,snow.count);
          gl.disableVertexAttribArray(snow.seed);gl.depthMask(true);
        }
        gl.disable(gl.BLEND);return true;
      }
    };
  }catch(e){release();throw e;}
}
