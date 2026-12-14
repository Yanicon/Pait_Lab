import { useEffect, useRef } from 'react';
import {
  CatmullRomCurve3, CylinderGeometry, DirectionalLight, EquirectangularReflectionMapping, ExtrudeGeometry,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, Shape, SRGBColorSpace, TextureLoader, TorusGeometry, TubeGeometry,
  Vector3, WebGLRenderer, type BufferGeometry, type Material, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import type { Metric } from './model';
import { baubleGeometry, plazaPeppermint, plazaReflection, plazaShadow, plazaWood, spruceTier } from './plazaMaterials';
import { matchPlazaCamera, plazaFrame } from './plazaProjection';
import { winterMaterial } from '../materialAssets';

type Props = { metric: Metric; stage: number; animate: boolean; onReady: (ready: boolean)=>void };
const COLORS = ['#e6263c','#f9b415','#45bde8','#f490c8','#5cc746'];
const FOILS = ['#a9283e','#f2ca76','#bcd9e6','#d696a1','#7fc495'];
export default function Plaza3D({metric:m,stage,animate,onReady}:Props){
  const view=plazaFrame(m);
  const node=useRef<HTMLCanvasElement>(null), live=useRef(animate), invalidate=useRef<()=>void>(()=>{}), resize=useRef<()=>void>(()=>{});
  const dims=useRef(view);
  dims.current=view;live.current=animate;
  useEffect(()=>{invalidate.current()},[animate]);
  useEffect(()=>{resize.current()},[view.width,view.height,view.right,view.upper,view.lower,view.elevation]);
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
    const camera=new OrthographicCamera(-1,1,1,-1,.1,80);
    matchPlazaCamera(camera,dims.current);
    renderer.toneMapping=NeutralToneMapping;
    const reflection=plazaReflection(), wood=plazaWood(), shadow=plazaShadow();
    root.environment=reflection;
    root.environmentIntensity=.78;
    root.add(new HemisphereLight(0xffefd7,0x9395cc,2.1));
    const key=new DirectionalLight(0xffe6bc,2.7);key.position.set(-5,8,7);root.add(key);
    const rim=new DirectionalLight(0xaccdff,1.5);rim.position.set(6,5,-4);root.add(rim);
    const tree=new Group();root.add(tree);
    const bark=new MeshStandardMaterial({map:wood,color:'#a46a37',roughness:.72});
    const oak=new MeshStandardMaterial({map:wood,color:'#e2b387',roughness:.73});
    const spruce=[
      new MeshPhysicalMaterial({color:'#247927',roughness:.49,clearcoat:.37,clearcoatRoughness:.44}),
      new MeshPhysicalMaterial({color:'#388a28',roughness:.47,clearcoat:.32,clearcoatRoughness:.42}),
    ];
    const snow=new MeshPhysicalMaterial({color:'#fff8eb',roughness:.73,sheen:.22,sheenColor:'#bccbff'});
    const gold=new MeshPhysicalMaterial({color:'#f7bf4a',metalness:.8,roughness:.22,clearcoat:.3});
    const darkMetal=new MeshStandardMaterial({color:'#423243',metalness:.73,roughness:.43});
    const ribbons=new MeshPhysicalMaterial({color:'#ffe29b',metalness:.6,roughness:.26,clearcoat:.2});
    const glass=new MeshPhysicalMaterial({color:'#ffe6b1',roughness:.18,metalness:.02,transmission:.36,
      thickness:.16,ior:1.45,clearcoat:.8,transparent:true,opacity:.8});
    const amber=new MeshBasicMaterial({color:'#fff0af'});
    const baubles=COLORS.map(color=>new MeshPhysicalMaterial({color,roughness:.29,clearcoat:1,clearcoatRoughness:.16,metalness:.12}));
    const foils=FOILS.map(color=>new MeshPhysicalMaterial({color,roughness:.25,metalness:.73,clearcoat:.32}));
    const papers=COLORS.map(color=>new MeshStandardMaterial({color,roughness:.53,metalness:.08}));
    function place(geometry:BufferGeometry,material:Material,x:number,y:number,z:number,parent:Group|Scene=root){
      const shape=new Mesh(geometry,material);shape.position.set(x,y,z);parent.add(shape);return shape;
    }
    const contact=place(new PlaneGeometry(5.35,4.6),shadow,.20,.025,.11);
    contact.rotation.x=-Math.PI/2;
    place(new CylinderGeometry(.21,.32,1.02,36),bark,0,.51,0,tree);
    // The snow bank only collars the trunk. Leave separate snow lobes to
    // look like a soft accumulation on the paving, not a miniature pedestal.
    const snowyBed=place(baubleGeometry(1,32,14),snow,0,.07,0,tree);
    snowyBed.scale.set(1.24,.15,1.01);
    const smallDrift=baubleGeometry(1,22,12);
    for(const [x,z,r] of [[-.96,.36,.33],[-.65,.85,.39],[.55,.88,.47],[.94,.52,.33],[.27,-.82,.38]]){
      const drift=place(smallDrift,snow,x,.087,z,tree);
      drift.scale.set(r,.09,r*.66);
    }

    const jewelShape=baubleGeometry(.138), bulbGeometry=baubleGeometry(.061,12,8), capShape=new CylinderGeometry(.049,.052,.054,12);
    const lights=[0,1,2].map(()=>new MeshStandardMaterial({color:'#ffe7a4',emissive:'#ffb53b',emissiveIntensity:.75,roughness:.36}));
    const garland=new MeshStandardMaterial({color:'#ae7130',metalness:.45,roughness:.55});
    const levels=Math.min(5,Math.max(0,stage));
    for(let i=0;i<5;i++){
      const radius=1.69-i*.265, rise=1.75-i*.17, start=.46+i*.79;
      const branch=place(spruceTier(radius,rise),spruce[i%2],0,start,0,tree);
      branch.rotation.y=i*.31;
      if(i%2!==0 || stage<2 || i===4) {
        const cap=place(spruceTier(radius*1.011,rise*1.015,true),snow,0,start+.054,0,tree);
        cap.rotation.y=branch.rotation.y;
      }
      if(i>=levels)continue;
      const point=(a:number)=>{
        const r=radius*(.902+.035*Math.cos(3*a+i));
        return new Vector3(Math.cos(a)*r,start+rise*(.215+.071*Math.sin(a+i*.76)),Math.sin(a)*r);
      };
      const path=Array.from({length:44},(_,n)=>point(n*Math.PI*2/44));
      place(new TubeGeometry(new CatmullRomCurve3(path,true),96,.021,6,true),garland,0,0,0,tree);
      for(let j=0;j<20;j++){
        const a=Math.PI*2*(j+.26*i)/20,p=point(a);
        place(bulbGeometry,lights[(j+i)%3],p.x,p.y,p.z,tree);
      }
      for(let j=0;j<3+(stage>=5?2:0);j++){
        const a=Math.PI*2*j/(stage>=5?5:3)+.21+i*1.45;
        const r=radius*.945, h=start+rise*(.22+.052*Math.sin(a+i*.77)), color=(i+j)%baubles.length;
        place(jewelShape,((i+j)%3===1?foils:baubles)[color],Math.cos(a)*r,h,Math.sin(a)*r,tree);
        place(capShape,gold,Math.cos(a)*r,h+.141,Math.sin(a)*r,tree);
      }
    }

    // A lantern with real transparent walls and a separate golden flame/core.
    const postBody=new CylinderGeometry(.05,.074,1.39,20);
    const lanternGlass=new RoundedBoxGeometry(.31,.38,.31,3,.035);
    const lanternPlate=new RoundedBoxGeometry(.39,.075,.39,3,.026);
    const flame=baubleGeometry(.072,12,8);
    for(const [x,z] of [[-1.94,.99],[1.84,.81]]){
      const ao=place(new PlaneGeometry(.8,.7),shadow,x,.029,z);ao.rotation.x=-Math.PI/2;
      place(postBody,oak,x,.70,z);
      place(new CylinderGeometry(.15,.19,.09,18),darkMetal,x,.055,z);
      place(lanternGlass,glass,x,1.42,z);
      place(flame,amber,x,1.43,z);
      place(lanternPlate,gold,x,1.2,z);place(lanternPlate,darkMetal,x,1.64,z);
      place(new CylinderGeometry(.028,.22,.21,4),gold,x,1.76,z).rotation.y=Math.PI/4;
    }

    // Original striped candy stakes, revealed with later plaza decorations.
    // The enamel highlights pick up the same light cards as the glass baubles.
    const peppermint=stage>=2?plazaPeppermint():null;
    if(peppermint){
      const candyPaint=new MeshPhysicalMaterial({map:peppermint,roughness:.24,clearcoat:.88,clearcoatRoughness:.11});
      const caneCurve=new CatmullRomCurve3([
        new Vector3(0,.04,0),new Vector3(0,.38,0),new Vector3(0,.75,0),
        new Vector3(.016,1.10,0),new Vector3(.12,1.29,0),new Vector3(.32,1.30,0),
        new Vector3(.46,1.15,0),new Vector3(.45,1.01,0),
      ]);
      const caneTube=new TubeGeometry(caneCurve,64,.072,12,false);
      const caneCap=baubleGeometry(.072,12,8);
      for(const [x,z,turn,scale] of [[-1.42,-.75,.48,.96],[1.44,-1.16,-.76,.86]]){
        const candy=new Group();
        candy.position.set(x,0,z);candy.rotation.y=turn;candy.scale.setScalar(scale);root.add(candy);
        place(caneTube,candyPaint,0,0,0,candy);
        place(caneCap,baubles[0],.45,1.01,0,candy);
      }
    }

    const giftGeometry=new RoundedBoxGeometry(.48,.43,.48,3,.04);
    const ribbon1=new RoundedBoxGeometry(.088,.448,.493,2,.014);
    const ribbon2=new RoundedBoxGeometry(.493,.448,.088,2,.014);
    const bowGeometry=new TorusGeometry(.075,.023,7,20);
    for(let j=0;j<Math.min(7,stage+1);j++){
      const a=.1+j*1.15,r=1.18+(j%3)*.35;
      const gift=new Group();gift.position.set(Math.cos(a)*r,.22,Math.sin(a)*r);
      gift.scale.setScalar(.78+(j%3)*.15);gift.rotation.y=j*.63;root.add(gift);
      place(giftGeometry,papers[(j*2)%papers.length],0,0,0,gift);
      place(ribbon1,ribbons,0,0,0,gift);place(ribbon2,ribbons,0,0,0,gift);
      const left=place(bowGeometry,ribbons,-.064,.26,0,gift),right=place(bowGeometry,ribbons,.064,.26,0,gift);
      left.rotation.set(.54,0,-.52);right.rotation.set(-.54,0,.52);
    }

    if(stage>=6){
      const shape=new Shape();
      for(let i=0;i<10;i++){
        const a=Math.PI/2+Math.PI*i/5,r=i%2?.205:.427;
        if(!i)shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);else shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      shape.closePath();
      const adorned=new MeshPhysicalMaterial({color:'#ffc552',metalness:.58,roughness:.23,emissive:'#ed9621',emissiveIntensity:.23,clearcoat:.68});
      const star=place(new ExtrudeGeometry(shape,{depth:.077,bevelEnabled:true,bevelThickness:.03,bevelSize:.038,bevelSegments:3,steps:1}),adorned,0,4.99,0,tree);
      star.rotation.y=Math.PI/4-.18;
    }
    let frame=0, lost=false, ready=false, last=0;
    const stop=()=>{if(frame)cancelAnimationFrame(frame);frame=0;};
    function draw(t:number){
      frame=0;
      if(lost||document.hidden)return;
      if(t-last>31||!live.current||!ready){
        last=t;
        if(stage)lights.forEach((lamp,i)=>{lamp.emissiveIntensity=live.current ? .78+Math.sin(t*.0024+i*1.7)*.21:.7;});
        try{renderer.render(root,camera);if(!ready){ready=true;onReady(true);}}
        catch{lost=true;onReady(false);return;}
      }
      if(stage&&live.current)frame=requestAnimationFrame(draw);
    }
    const resume=()=>{stop();if(!document.hidden&&!lost)frame=requestAnimationFrame(draw);};
    invalidate.current=resume;
    resize.current=()=>{const v=dims.current;renderer.setSize(v.width,v.height,false);matchPlazaCamera(camera,v);resume();};
    const onLost=(e:Event)=>{e.preventDefault();lost=true;ready=false;stop();onReady(false);};
    const restore=()=>{lost=false;resume();};
    document.addEventListener('visibilitychange',resume);
    canvas.addEventListener('webglcontextlost',onLost);
    canvas.addEventListener('webglcontextrestored',restore);
    let ended=false;
    const incoming: Texture[]=[];
    const loader=new TextureLoader();
    function load(url:string,color:boolean,key:'snowTexture'|'woodTexture'|null,apply:(texture:Texture)=>void){
      const texture=loader.load(url,map=>{
        if(ended){map.dispose();return;}
        apply(map);
        if(key)canvas!.dataset[key]='polyhaven';
        resume();
      },undefined,()=>{ /* keep the original material if a texture is unavailable */ });
      if(color)texture.colorSpace=SRGBColorSpace;
      texture.wrapS=texture.wrapT=RepeatWrapping;
      incoming.push(texture);
    }
    load(winterMaterial.snowDiffuse,true,'snowTexture',m=>{snow.map=m;snow.needsUpdate=true;});
    load(winterMaterial.snowNormal,false,null,m=>{snow.normalMap=m;snow.normalScale.set(.27,.27);snow.needsUpdate=true;});
    load(winterMaterial.oakDiffuse,true,'woodTexture',m=>{oak.map=m;oak.color.set('#fff2dd');oak.needsUpdate=true;});
    load(winterMaterial.oakRoughness,false,null,m=>{oak.roughnessMap=m;oak.roughness=1;oak.needsUpdate=true;});
    // A real high-dynamic-range environment gives the lacquer and brass
    // outdoor reflections. It never replaces the illustrated valley backdrop.
    const environment=new HDRLoader().load(winterMaterial.forestLight,map=>{
      if(ended){map.dispose();return;}
      map.mapping=EquirectangularReflectionMapping;
      root.environment=map;
      root.environmentIntensity=.58;
      root.environmentRotation.y=-.63;
      canvas.dataset.environment='snowy-forest-path-02';
      resume();
    },undefined,()=>{ /* keep the original light cards */ });
    incoming.push(environment);
    resume();
    return ()=>{
      ended=true;incoming.forEach(texture=>texture.dispose());
      delete canvas.dataset.snowTexture;delete canvas.dataset.woodTexture;delete canvas.dataset.environment;
      stop();invalidate.current=()=>{};resize.current=()=>{};
      document.removeEventListener('visibilitychange',resume);
      canvas.removeEventListener('webglcontextlost',onLost);canvas.removeEventListener('webglcontextrestored',restore);
      const geometries=new Set<BufferGeometry>(), materials=new Set<Material>();
      root.traverse(obj=>{if(obj instanceof Mesh){geometries.add(obj.geometry);for(const mat of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(mat);}});
      [jewelShape,bulbGeometry,capShape].forEach(geometry=>geometries.add(geometry));
      [reflection,wood,shadow.map,peppermint].forEach(texture=>texture?.dispose());
      [...lights,...spruce,...baubles,...foils,...papers,garland,gold,glass,darkMetal,ribbons].forEach(material=>materials.add(material));
      geometries.forEach(obj=>obj.dispose());materials.forEach(obj=>obj.dispose());renderer.dispose();
    };
  },[stage,onReady]);
  return <canvas className="town-plaza3d" ref={node} aria-hidden="true"
    style={{width:view.width,height:view.height,left:view.left,top:view.top}}/>;
}
