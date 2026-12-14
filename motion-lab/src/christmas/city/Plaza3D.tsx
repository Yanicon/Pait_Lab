import { useEffect, useRef } from 'react';
import { AmbientLight, CircleGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, Scene, Shape, ShapeGeometry, SphereGeometry, WebGLRenderer, type BufferGeometry, type Material } from 'three';
import type { Metric } from './model';

type Props = { metric: Metric; stage: number; animate: boolean; onReady: (ready: boolean)=>void };
const LAMPS = ['#e9b264','#b84d46','#8ec5ce','#e8d294','#d47e6f'];
export default function Plaza3D({metric:m,stage,animate,onReady}:Props){
  const width=Math.max(70,20.3*m.sx*11.3), height=Math.max(92,24.5*m.sz*7.75 + 10.33*m.sy*3.1);
  const node=useRef<HTMLCanvasElement>(null), live=useRef(animate), invalidate=useRef<()=>void>(()=>{}), resize=useRef<()=>void>(()=>{});
  const dims=useRef({width,height});
  dims.current={width,height};live.current=animate;
  useEffect(()=>{invalidate.current()},[animate]);
  useEffect(()=>{resize.current()},[width,height]);
  useEffect(()=>{
    const canvas=node.current;
    if(!canvas)return;
    let renderer:WebGLRenderer;
    try{renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});}
    catch{onReady(false);return;}
    renderer.setClearColor(0,0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.65));
    renderer.setSize(dims.current.width,dims.current.height,false);
    const root=new Scene();
    // Camera looks along the same diagonal as the Canvas map. Only central plaza objects render here.
    const camera=new OrthographicCamera(-4.65,4.65,4.0,-4.0,.1,80);
    camera.position.set(13,10.43,13);camera.lookAt(0,1.93,0);
    root.add(new AmbientLight(0xfff2df,1.1));
    const key=new DirectionalLight(0xfff5dc,2.1);key.position.set(-5,8,7);root.add(key);
    const rim=new DirectionalLight(0xaccfe8,.95);rim.position.set(5,5,-4);root.add(rim);
    const tree=new Group();root.add(tree);
    const bark=new MeshStandardMaterial({color:'#785448',roughness:1});
    const spruce=[new MeshStandardMaterial({color:'#285945',roughness:.92}),new MeshStandardMaterial({color:'#366d55',roughness:.92})];
    const snow=new MeshStandardMaterial({color:'#dbe9e6',roughness:.98});
    const trunk=new Mesh(new CylinderGeometry(.24,.32,1.22,10),bark);trunk.position.y=.61;tree.add(trunk);
    const platform=new Mesh(new CircleGeometry(2.42,72),new MeshBasicMaterial({color:'#55797d',transparent:true,opacity:.18,depthWrite:false}));
    platform.rotation.x=-Math.PI/2;platform.scale.set(1,.82,1);platform.position.set(.13,.025,.15);root.add(platform);
    const plinth=new Mesh(new CylinderGeometry(1.3,1.42,.15,36),new MeshStandardMaterial({color:'#d9e8e4',roughness:.98}));
    plinth.position.y=.085;tree.add(plinth);
    const count=Math.floor(stage*5.5), lightGeometry=new SphereGeometry(.093,10,8);
    const lights:MeshStandardMaterial[]=LAMPS.map(color=>new MeshStandardMaterial({color,emissive:color,emissiveIntensity:.23,roughness:.55}));
    for(let i=0;i<5;i++){
      const radius=1.69-i*.265, rise=1.75-i*.17, start=.46+i*.79;
      const cone=new Mesh(new ConeGeometry(radius,rise,12),spruce[i%2]);
      cone.position.y=start+rise*.5;cone.rotation.y=i*.31;tree.add(cone);
      const cap=new Mesh(new ConeGeometry(radius*.672,rise*.655,12),snow);
      cap.position.y=start+rise*.703;cap.rotation.y=i*.31;tree.add(cap);
      for(let j=0;j<count;j++){
        if(j%5!==i)continue;
        const a=j*2.399963, r=radius*.835;
        const bulb=new Mesh(lightGeometry,lights[j%lights.length]);
        bulb.position.set(Math.cos(a)*r,start+rise*.16,Math.sin(a)*r);tree.add(bulb);
      }
    }
    if(stage>=6){
      const shape=new Shape();
      for(let i=0;i<10;i++){
        const a=Math.PI/2+Math.PI*i/5,r=i%2?.18:.40;
        if(!i)shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);else shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      shape.closePath();
      const star=new Mesh(new ShapeGeometry(shape),new MeshBasicMaterial({color:'#f9ce75'}));
      star.position.y=5.03;star.quaternion.copy(camera.quaternion);tree.add(star);
    }
    let frame=0, lost=false, ready=false, last=0;
    const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;};
    function draw(t:number){
      frame=0;
      if(lost||document.hidden)return;
      if(t-last>31||!live.current||!ready){
        last=t;
        if(stage)lights.forEach((lamp,i)=>{lamp.emissiveIntensity=live.current ? .34+Math.sin(t*.0024+i*1.7)*.15:.24;});
        try{renderer.render(root,camera);if(!ready){ready=true;onReady(true);}}
        catch{lost=true;onReady(false);return;}
      }
      if(stage&&live.current)frame=requestAnimationFrame(draw);
    }
    const resume=()=>{stop();if(!document.hidden&&!lost)frame=requestAnimationFrame(draw);};
    invalidate.current=resume;
    resize.current=()=>{renderer.setSize(dims.current.width,dims.current.height,false);resume();};
    const onLost=(e:Event)=>{e.preventDefault();lost=true;ready=false;stop();onReady(false);};
    const restore=()=>{lost=false;resume();};
    document.addEventListener('visibilitychange',resume);
    canvas.addEventListener('webglcontextlost',onLost);
    canvas.addEventListener('webglcontextrestored',restore);
    resume();
    return ()=>{
      stop();invalidate.current=()=>{};resize.current=()=>{};
      document.removeEventListener('visibilitychange',resume);
      canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',restore);
      const geometries=new Set<BufferGeometry>(), materials=new Set<Material>();
      root.traverse(obj=>{if(obj instanceof Mesh){geometries.add(obj.geometry);for(const mat of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(mat);}});
      geometries.add(lightGeometry); lights.forEach(material=>materials.add(material)); spruce.forEach(material=>materials.add(material));
      geometries.forEach(obj=>obj.dispose());materials.forEach(obj=>obj.dispose());renderer.dispose();
    };
  },[stage,onReady]);
  return <canvas className="town-plaza3d" ref={node} aria-hidden="true"
    style={{width,height,left:m.ox-width/2,top:m.oy-height*.735}}/>;
}
