import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {winterMaterial} from '../christmas/materialAssets';

const path=import.meta.env.BASE_URL+'winter/snowquest/town-v1.glb.gz';
let bytes:Promise<ArrayBuffer>|undefined;
function loadBytes(){
  return bytes??=(async()=>{
    const r=await fetch(path);
    if(!r.ok)throw new Error('Map geometry unavailable');
    const data=await r.arrayBuffer();
    const prefix=new Uint8Array(data,0,2);
    // Also accepts an origin that already served the file with content-encoding:gzip.
    if(prefix[0]!==0x1f||prefix[1]!==0x8b)return data;
    if(typeof DecompressionStream==='undefined')throw new Error('No gzip support');
    return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  })().catch(error=>{bytes=undefined;throw error;});
}

type Place=readonly [x:number,z:number,height:number,turn?:number];
const placements={
  Lodge:[[9.2,-5.8,3.0,.26]],
  Chalet:[[-7.75,-4.8,3.5,-.25],[-7.75,-13.1,3.7,-.08],[7.8,-14.25,4.0,.13],[-2.8,-18,3.5,-.14]],
  Spruce:[[-10.55,-9,4.4,.15],[10.8,-12,4.25,.84],[-7.8,-19.2,4.25,1.3],[6.8,-20.4,4.4,1.9],[-5.65,-7.55,2.50,-.35],[7.15,-9.25,2.4,.68]],
  Evergreen:[[2.5,-16.8,5.25,.22]],
  PathLamp:[[-3.1,-1.7,2.90],[5.8,-11.9,2.90],[-4.5,-10.7,2.90],[4.8,-11.3,2.90],[-1.2,-14.7,2.90],[2.1,-14.7,2.90]],
  Gift:[[1.25,-15.92,.49,.5],[3.3,-15.48,.55,-.4],[2.68,-15.26,.38,.9],[3.86,-16.05,.41,.42]],
} satisfies Record<string,readonly Place[]>;

// Source prototypes are original map meshes, not frame crops or billboards.
// One GPU instance batch per source material keeps repetition cheap.
export async function makeMapModels(){
  const gltf=await new GLTFLoader().parseAsync(await loadBytes(),'');
  const stage=new T.Group();
  stage.name='PAIT map mesh instances';
  const loader=new T.TextureLoader();
  const texture=(url:string,color=false)=>{
    const t=loader.load(url,undefined,undefined,()=>{});
    if(color)t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;
    return t;
  };
  const maps={
    snow:{diffuse:texture(winterMaterial.snowDiffuse,true),normal:texture(winterMaterial.snowNormal)},
    oak:{diffuse:texture(winterMaterial.oakDiffuse,true),roughness:texture(winterMaterial.oakRoughness)},
  };
  const mapped=new Set<T.Material>();
  for(const [name,positions] of Object.entries(placements) as Array<[string,readonly Place[]]>){
    const original=gltf.scene.getObjectByName(name);
    if(!original)throw new Error('Map geometry missing '+name);
    original.updateMatrixWorld(true);
    const bound=new T.Box3().setFromObject(original);
    const height=bound.max.y-bound.min.y;
    if(!Number.isFinite(height)||height<=0)throw new Error('Invalid map mesh '+name);
    const matrix=new T.Matrix4(), pos=new T.Vector3(), q=new T.Quaternion(), scale=new T.Vector3(), yAxis=new T.Vector3(0,1,0);
    original.traverse(obj=>{
      if(!(obj instanceof T.Mesh)||Array.isArray(obj.material))return;
      const mat=obj.material;
      if(mat instanceof T.MeshStandardMaterial&&!mapped.has(mat)){
        mapped.add(mat);
        mat.side=T.FrontSide;
        const family=mat.userData.textureFamily;
        if(family==='snow'){
          mat.map=maps.snow.diffuse;mat.normalMap=maps.snow.normal;
          mat.normalScale.set(.18,.18);
        }else if(family==='oak'){
          mat.map=maps.oak.diffuse;mat.roughnessMap=maps.oak.roughness;
          // Keep the baked chalet's color while allowing the timber texture to read in the colder game lighting.
          mat.color.multiplyScalar(1.65);
        }
      }
      const instances=new T.InstancedMesh(obj.geometry,mat,positions.length);
      positions.forEach(([x,z,h,turn],i)=>{
        pos.set(x,-.018,z);q.setFromAxisAngle(yAxis,turn??0);scale.setScalar(h/height);
        matrix.compose(pos,q,scale).multiply(obj.matrixWorld);instances.setMatrixAt(i,matrix);
      });
      instances.computeBoundingBox();instances.computeBoundingSphere();
      stage.add(instances);
    });
  }
  return stage;
}


// Called for a late result when its game scene has already been torn down.
export function discardMapModels(stage:T.Group){
  const textures=new Set<T.Texture>(), materials=new Set<T.Material>(), geometries=new Set<T.BufferGeometry>();
  stage.traverse(obj=>{
    if(!(obj instanceof T.Mesh)||Array.isArray(obj.material))return;
    if(obj instanceof T.InstancedMesh)obj.dispose();
    materials.add(obj.material);geometries.add(obj.geometry);
    for(const value of Object.values(obj.material))if(value instanceof T.Texture)textures.add(value);
  });
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
