/** The collision body is still physics.ts; this native WebGL model observes its interpolated transform. */
const vertex = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute float aMaterial;
uniform vec2 uCentre;
uniform vec2 uScale;
uniform vec3 uAngles;
varying vec3 vNormal;
varying float vMaterial;
mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void main(){
  mat3 t=rz(uAngles.z)*rx(uAngles.x)*ry(uAngles.y);
  vec3 p=t*aPos;
  // Short focal length keeps bevel depth visible even on narrow screens.
  gl_Position=vec4(uCentre+p.xy*uScale*(1.+p.z*.38),-p.z*.9,1.);
  vNormal=t*aNormal;vMaterial=aMaterial;
}`;
const fragment = `
precision mediump float;
uniform vec3 uSkin;
varying vec3 vNormal;
varying float vMaterial;
void main(){
  vec3 ceramic=vec3(.72,.79,.86), ink=vec3(.18,.22,.33), steel=vec3(.38,.47,.61);
  vec3 col=vMaterial<.5?ceramic:vMaterial<1.5?uSkin:vMaterial<2.5?ink:vMaterial<3.5?vec3(.39,.57,.67):steel;
  vec3 n=normalize(vNormal);
  float lunar=max(dot(n,normalize(vec3(-.69,.55,.88))),0.);
  float porch=max(dot(n,normalize(vec3(.71,-.40,1.))),0.);
  float brass=max(dot(n,normalize(vec3(.82,.51,1.))),0.);
  vec3 lit=col*(vec3(.35,.44,.60)+lunar*vec3(.36,.43,.63)+porch*vec3(.35,.202,.095));
  float spec=pow(brass,10.)*.14;
  gl_FragColor=vec4(clamp(lit+vec3(1.,.68,.37)*spec,0.,1.),1.);
}`;
const SKINS=[[.68,.32,.24],[.31,.45,.37],[.41,.57,.73],[.60,.31,.36],[.74,.56,.29]]
  .map(rgb=>new Float32Array(rgb));
const geometry:number[]=[];
type V=[number,number,number];
const put=(p:V,n:V,id:number)=>geometry.push(...p,...n,id);
const unit=(x:number,y:number,z:number):V=>{const m=Math.hypot(x,y,z)||1;return [x/m,y/m,z/m];};
function roundedTile(x:number,y:number,z:number,w:number,h:number,d:number,r:number,id:number,frame=false){
  const bevel=Math.min(d*.31,r*.50);
  // Four tangential corner arcs plus beveled front/rear faces, not a shaded flat box.
  const contour=Array.from({length:4},(_,j)=>Array.from({length:5},(_,k)=>{
    const a=j*Math.PI/2+k*Math.PI/8,ex=Math.cos(a),ey=Math.sin(a);
    const sx=j===0||j===3?1:-1,sy=j===0||j===1?1:-1;
    return {cx:x+sx*(w/2-r),cy:y+sy*(h/2-r),ex,ey};
  })).flat();
  const rings=[
    {z:z-d/2,r:r-bevel,nz:-1,nxy:.8},
    {z:z-d/2+bevel,r,nz:0,nxy:1},
    {z:z+d/2-bevel,r,nz:0,nxy:1},
    {z:z+d/2,r:r-bevel,nz:1,nxy:.8},
  ];
  const pt=(j:number,k:number):V=>{const v=contour[k],q=rings[j];return [v.cx+v.ex*q.r,v.cy+v.ey*q.r,q.z];};
  const normal=(j:number,k:number)=>unit(contour[k].ex*rings[j].nxy,contour[k].ey*rings[j].nxy,rings[j].nz);
  for(let k=0;k<contour.length;k++){
    const l=(k+1)%contour.length;
    for(let j=0;j<3;j++)for(const [a,b] of [[j,k],[j,l],[j+1,l],[j,k],[j+1,l],[j+1,k]])put(pt(a,b),normal(a,b),frame?4:id);
    for(const [j,n] of [[0,-1],[3,1]]) {
      const f:V=[0,0,n];
      put([x,y,rings[j].z],f,id);put(pt(j,n>0?k:l),f,id);put(pt(j,n>0?l:k),f,id);
    }
  }
}
roundedTile(0,0,0,1.03,.73,.19,.085,0,true);
roundedTile(0,.224,.103,.90,.145,.030,.037,1);
roundedTile(-.263,-.072,.106,.284,.255,.027,.049,3);
roundedTile(.155,.027,.107,.46,.041,.020,.013,2);
roundedTile(.108,-.052,.107,.37,.036,.020,.012,4);
roundedTile(.137,-.151,.110,.409,.083,.026,.025,1);
for(const x of [-.358,-.284,-.212])roundedTile(x,.226,.125,.027,.025,.018,.009,0);
export type ModelFrame={width:number;height:number; x:number;y:number;size:number; pitch:number;yaw:number;roll:number;skin:number;visible:boolean};
export function createVolume(canvas:HTMLCanvasElement) {
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,powerPreference:'low-power'});
  if(!gl)return null;
  let program:WebGLProgram|null=null, buffer:WebGLBuffer|null=null;
  let loc:Record<string,WebGLUniformLocation|null>={};
  let usable=false;
  const shader=(type:number,source:string)=>{
    const s=gl.createShader(type);
    if(!s)return null;
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}
    return s;
  };
  function initialize(){
    if(!gl)return;
    const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
    if(!vs||!fs){if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);return;}
    program=gl.createProgram();
    if(!program){gl.deleteShader(vs);gl.deleteShader(fs);return;}
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);program=null;return;}
    buffer=gl.createBuffer();if(!buffer){gl.deleteProgram(program);program=null;return;}
    gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(geometry),gl.STATIC_DRAW);
    const attributes:[string,number,number][]=[['aPos',3,0],['aNormal',3,3],['aMaterial',1,6]];
    for(const [name,size,offset] of attributes){const l=gl.getAttribLocation(program,name);if(l<0)continue;gl.vertexAttribPointer(l,size,gl.FLOAT,false,28,offset*4);gl.enableVertexAttribArray(l);}
    loc=Object.fromEntries(['uCentre','uScale','uAngles','uSkin'].map(x=>[x,gl.getUniformLocation(program!,x)]));
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);
    usable=true;
  }
  initialize();
  const lose=(e:Event)=>{e.preventDefault();usable=false;};
  const restore=()=>initialize();
  canvas.addEventListener('webglcontextlost',lose);canvas.addEventListener('webglcontextrestored',restore);
  return {
    render(f:ModelFrame){
      if(!usable||gl.isContextLost())return false;
      gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      if(!f.visible)return true;
      gl.uniform2f(loc.uCentre,2*f.x/f.width-1,1-2*f.y/f.height);
      gl.uniform2f(loc.uScale,2*f.size/f.width,2*f.size/f.height);
      gl.uniform3f(loc.uAngles,f.pitch,f.yaw,f.roll);
      gl.uniform3fv(loc.uSkin,SKINS[f.skin]??SKINS[0]);gl.drawArrays(gl.TRIANGLES,0,geometry.length/7);
      return true;
    },
    destroy(){
      canvas.removeEventListener('webglcontextlost',lose);canvas.removeEventListener('webglcontextrestored',restore);
      if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);
    },
  };
}
