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
  vec3 paper=vec3(.99,.966,.891),ink=vec3(.21,.252,.275),metal=vec3(.45,.58,.57);
  vec3 col=vMaterial<.5?paper:vMaterial<1.5?uSkin:vMaterial<2.5?ink:vMaterial<3.5?vec3(.667,.784,.813):metal;
  vec3 n=normalize(vNormal);
  float luminance=.63+max(dot(n,normalize(vec3(-.57,.79,1.))),0.)*.40;
  gl_FragColor=vec4(col*luminance+vec3(.04,.035,.02)*max(n.z,0.),1.);
}`;
const SKINS=[[.89,.34,.235],[.379,.627,.438],[.365,.60,.774],[.71,.314,.322],[.845,.634,.32]]
  .map(rgb=>new Float32Array(rgb));
const geometry:number[]=[];
const pts=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const faces=[[[4,5,6,7],[0,0,1]],[[1,0,3,2],[0,0,-1]],[[5,1,2,6],[1,0,0]],[[0,4,7,3],[-1,0,0]],[[7,6,2,3],[0,1,0]],[[0,1,5,4],[0,-1,0]]];
function box(x:number,y:number,z:number,w:number,h:number,d:number,id:number,frame=false){
  for(const [ids,normal] of faces)for(const j of [0,1,2,0,2,3]){
    const p=pts[ids[j]];
    geometry.push(x+p[0]*w/2,y+p[1]*h/2,z+p[2]*d/2,...normal,frame&&normal[2]===0?4:id);
  }
}
box(0,0,0,1,.72,.15,0,true);
box(0,.224,.081,.9,.16,.026,1);
box(-.269,-.06,.085,.272,.256,.023,3);
box(.155,.035,.087,.48,.039,.023,2);
box(.105,-.045,.086,.36,.027,.023,4);
box(.136,-.153,.086,.413,.085,.022,1);
for(const x of [-.358,-.284,-.212])box(x,.226,.101,.027,.025,.02,0);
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
