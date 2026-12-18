import * as T from 'three';

/**
 * One optional post pass. The canvas is the 3D world only; the lesson/game
 * HUD stays in the DOM above it, without warp, glare, or pointer effects.
 */
export function createSpeedLens(renderer:T.WebGLRenderer){
  const geometry=new T.PlaneGeometry(2,2);
  const material=new T.ShaderMaterial({
    uniforms:{
      world:{value:null},power:{value:0},clock:{value:0},aspect:{value:1},storm:{value:0},
    },
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      uniform sampler2D world;
      uniform float power,clock,aspect,storm;
      varying vec2 uv0;
      float hash(float x){return fract(sin(x*42.613+9.32)*4375.13);}
      void main(){
        vec2 p=uv0*2.-1.;
        float rad=dot(p,p);
        float k=power*.095;
        // Guard the corners against sampling beyond the image. At speed the
        // center remains sharp while geometry bends increasingly toward edges.
        vec2 bent=.5+.5*p*((1.+k*rad)/(1.+2.*k));
        vec3 base=texture2D(world,bent).rgb;
        vec2 ray=(uv0-vec2(.5,.57))*vec2(aspect,1.);
        float angle=atan(ray.y+.00001,ray.x+.00001);
        float lanes=(angle*.15915494+.5)*142.;
        float lane=floor(lanes);
        float rand0=hash(lane),rand1=hash(lane+17.1);
        float laneX=abs(fract(lanes)-.5-(rand1-.5)*.51);
        float width=.021+rand0*.072;
        float pencil=1.-smoothstep(width,width+.064,laneX);
        float radius=length(ray);
        float cadence=fract(radius*(1.17+.54*rand1)-clock*(.96+.93*rand0)+rand1);
        float dash=smoothstep(.04,.21,cadence)*(1.-smoothstep(.41,.70,cadence));
        float edge=max(abs(p.x),abs(p.y)*.86);
        float safeCenter=smoothstep(.46,.79,edge)*smoothstep(.123,.36,radius);
        float brightness=pencil*dash*safeCenter*power*(.35+.63*rand0);
        float pale=smoothstep(.56,1.,edge)*power*.081;
        base*=1.-pale;
        vec3 tint=mix(vec3(.44,.77,1.08),vec3(.84,.95,1.09),rand1);
        base+=brightness*tint*(.94+.28*storm);
        gl_FragColor=vec4(base,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const quad=new T.Mesh(geometry,material), panel=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const pixels=new T.Vector2();
  quad.frustumCulled=false;panel.add(quad);
  let target:T.WebGLRenderTarget|null=null;
  return {
    render(scene:T.Scene,camera:T.PerspectiveCamera,power:number,clock:number,storm:number){
      if(power<.013){renderer.render(scene,camera);return false;}
      renderer.getDrawingBufferSize(pixels);
      // Reuse the same target each frame, no depth texture or MSAA resolve.
      // The resolution cap follows the original scene quality budget.
      const ratio=Math.min(1,Math.sqrt(1760000/(pixels.x*pixels.y)));
      const width=Math.max(1,Math.round(pixels.x*ratio)),height=Math.max(1,Math.round(pixels.y*ratio));
      if(!target)target=new T.WebGLRenderTarget(width,height,{
        type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
        format:T.RGBAFormat,magFilter:T.LinearFilter,minFilter:T.LinearFilter,
        generateMipmaps:false,depthBuffer:true,stencilBuffer:false,
      });
      else if(target.width!==width||target.height!==height)target.setSize(width,height);
      material.uniforms.world.value=target.texture;
      material.uniforms.power.value=power;material.uniforms.clock.value=clock;
      material.uniforms.aspect.value=Math.max(.48,Math.min(2.2,camera.aspect));
      material.uniforms.storm.value=storm;
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(panel,eye);
      return true;
    },
    dispose(){target?.dispose();geometry.dispose();material.dispose();},
  };
}
