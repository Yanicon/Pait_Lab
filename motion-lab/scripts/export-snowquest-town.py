"""Pack exact low-cost 3D prototypes from the released PAIT Lab map source.
blender -b PAIT-Lab-Progress-1-36-Blender-5.3.1.blend -t 2 -P scripts/export-snowquest-town.py -- public/winter/snowquest/town-v1.glb
"""
import bpy
import hashlib
import json
import struct
import sys
from pathlib import Path
from array import array
from collections import defaultdict
from mathutils import Vector

out = Path(sys.argv[sys.argv.index('--') + 1])
objects = list(bpy.data.objects)
deps = bpy.context.evaluated_depsgraph_get()
scene = {"asset":{"version":"2.0","generator":"PAIT Lab Blender map geometry export","extras":{"sourceSha256":hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()}}, "scene":0, "scenes":[{"nodes":[]}], "nodes":[], "meshes":[], "accessors":[], "bufferViews":[], "materials":[], "extensionsUsed":["KHR_materials_emissive_strength"]}
data = bytearray()
palette = {}

def accessor(values, f, shape, code, target, limits=False):
    a = len(scene["accessors"])
    v = len(scene["bufferViews"])
    size = {"SCALAR":1,"VEC2":2,"VEC3":3}[shape]
    blob = array(f, values).tobytes()
    scene["bufferViews"].append({"buffer":0, "byteOffset":len(data), "byteLength":len(blob), "target":target})
    record = {"bufferView":v, "componentType":code, "count":len(values)//size,"type":shape}
    if limits:
        record["min"] = [min(values[i::size]) for i in range(size)]
        record["max"] = [max(values[i::size]) for i in range(size)]
    scene["accessors"].append(record)
    data.extend(blob)
    data.extend(b'\0' * (-len(data) % 4))
    return a

def material(m):
    key = m.name if m else "Neutral"
    if key in palette:
        return palette[key]
    p = next((p for p in m.node_tree.nodes if p.type=="BSDF_PRINCIPLED"),None) if m and m.node_tree else None
    get = lambda k,v: p.inputs[k].default_value if p and p.inputs.get(k) else v
    color = list(get('Base Color',m.diffuse_color if m else [.4,.4,.4,1]))
    em = list(get('Emission Color',[0,0,0,1]))[:3]
    strength = float(get('Emission Strength',0))
    name = key.lower()
    use = 'snow' if any(k in name for k in ('powder','snow')) else 'oak' if any(k in name for k in ('cedar','oak','end grain','bark')) else ''
    result = {"name":key,"pbrMetallicRoughness":{"baseColorFactor":color, "roughnessFactor":get('Roughness',.8),"metallicFactor":get('Metallic',0)},"doubleSided":True,"extras":{"textureFamily":use}}
    if name.startswith('colormap') and m and m.node_tree:
        image=next((node.image for node in m.node_tree.nodes if node.type=='TEX_IMAGE' and node.image and node.image.packed_file),None)
        if image:
            blob=image.packed_file.data
            view=len(scene['bufferViews'])
            scene['bufferViews'].append({'buffer':0,'byteOffset':len(data),'byteLength':len(blob)})
            data.extend(blob);data.extend(b'\0' * (-len(data) % 4))
            scene['images']=[{'bufferView':view,'mimeType':'image/png'}]
            scene['samplers']=[{'magFilter':9728,'minFilter':9984}]
            scene['textures']=[{'source':0,'sampler':0}]
            result['pbrMetallicRoughness'].update(baseColorFactor=[1,1,1,1],baseColorTexture={'index':0})
    if max(em)>0 and strength>0:
        result.update(emissiveFactor=em,extensions={"KHR_materials_emissive_strength":{"emissiveStrength":min(2.4,strength)}})
    idx = len(scene["materials"]); scene["materials"].append(result); palette[key] = idx
    return idx

def export(name, group, root=None, suffixes=False):
    pool = defaultdict(list)
    inv = root.matrix_world.inverted() if root else None
    for o in group:
        if o.type not in ('MESH','CURVE') or o.hide_render:
            continue
        ev=o.evaluated_get(deps)
        mesh=ev.to_mesh()
        if not mesh:continue
        mesh.calc_loop_triangles()
        matrix=inv @ ev.matrix_world if inv is not None else ev.matrix_world
        normal=matrix.to_3x3().inverted_safe().transposed()
        baked=[matrix @ vertex.co for vertex in mesh.vertices]
        for tri in mesh.loop_triangles:
            face=mesh.polygons[tri.polygon_index]
            idx=min(face.material_index,len(mesh.materials)-1)
            mat=material(mesh.materials[idx] if idx>=0 else None)
            for loop,i in zip(tri.loops,tri.vertices):
                p=baked[i]
                n=(normal @ mesh.corner_normals[loop].vector).normalized()
                source_uv=mesh.uv_layers.active.data[loop].uv if name=='Gift' and mesh.uv_layers.active else None
                uv_from_source=(source_uv.x,1-source_uv.y) if source_uv is not None else None
                pool[mat].append((p.copy(),n,uv_from_source))

        ev.to_mesh_clear()
    assert pool, name
    all_p=[p for arr in pool.values() for p,n,uv in arr]
    lo=Vector(tuple(min(p[i] for p in all_p) for i in range(3)))
    hi=Vector(tuple(max(p[i] for p in all_p) for i in range(3)))
    origin=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
    prims=[]
    for mat, corners in pool.items():
        mat_name=scene['materials'][mat]['name']
        if name in ('Spruce','Evergreen') and mat_name.startswith(('Spruce dark tips','Powder')):
            # Restack two very small copies of the original crown tips. The
            # original layered bough geometry is unchanged and reused here.
            cap=[]
            for start in range(0,len(corners),3):
                tri=corners[start:start+3]
                if all(2.85<=p.z-lo.z<=3.31 for p,_,_ in tri):
                    for spread,base in ((.57,3.98),(.32,4.30)):
                        for p,n,uv in tri:
                            q=p-origin
                            cap.append((origin+Vector((q.x*spread,q.y*spread,base+(q.z-2.85)*spread)),n,uv))
            corners=corners+cap
        P=[];N=[];UV=[];I=[]; dedupe={}
        for p,n,source_uv in corners:
            p=p-origin
            if name in ('Evergreen','Spruce') and scene['materials'][mat]['name']=='Spruce bark':
                # The orthographic map camera hid the very top of the original
                # trunk. Shape only the quest-projected tip so this lower shot
                # shows fir foliage rather than a broad square silhouette.
                if p.z>2.65:
                    fade=min(1.,(p.z-2.65)/1.67)
                    p.x*=1-.85*fade
                    p.y*=1-.85*fade
                    p.z=min(4.41,p.z-.14*fade)
            if name=='Evergreen' and scene['materials'][mat]['name']=='Solstice star':
                p.z-=.66

            # Keep source proportions and axes. The map houses face Blender −Y.
            xyz=(p.x,p.z,-p.y); nn=(n.x,n.z,-n.y)
            plane=max(range(3),key=lambda j:abs(n[j]))
            uv=source_uv if source_uv is not None else (p.y,p.z) if plane==0 else (p.x,p.z) if plane==1 else (p.x,p.y)
            key=tuple(round(x,4) for x in (*xyz,*nn,*uv))
            index=dedupe.get(key)
            if index is None:
                index=len(dedupe);dedupe[key]=index
                P.extend(key[:3]);N.extend(key[3:6]);UV.extend(key[6:])
            I.append(index)
        use32=len(dedupe)>65535
        prims.append({"attributes":{"POSITION":accessor(P,'f','VEC3',5126,34962,True),"NORMAL":accessor(N,'f','VEC3',5126,34962),"TEXCOORD_0":accessor(UV,'f','VEC2',5126,34962)},"indices":accessor(I,'I' if use32 else 'H','SCALAR',5125 if use32 else 5123,34963),"material":mat})
    print('EXPORT',name,sum(len(p)//3 for p in pool.values()),len(prims),tuple(hi-lo),flush=True)
    mid=len(scene["meshes"]);scene["meshes"].append({"name":name+"Geometry","primitives":prims})
    n=len(scene["nodes"]);scene["nodes"].append({"name":name,"mesh":mid});scene["scenes"][0]["nodes"].append(n)

groups=[]
for model,obj in [('Lodge','Chalet • lodge #973c41'),('Chalet','Chalet • chalet #6c4534'),('Gift','Gift at the foot of the tree')]:
    root=bpy.data.objects[obj]
    descendants=root.children_recursive
    if model=='Lodge':
        # The map's destination marker floats above the real roof. It is not
        # part of the actual chalet architecture in the playable finish.
        marker=next((x for x in descendants if x.name=='Roof emblem · gift'),None)
        if marker:
            omit={marker,*marker.children_recursive}
            descendants=[x for x in descendants if x not in omit]
    groups.append((model,[root,*descendants],root))

fir=bpy.data.objects['Night spruce / same family']
groups.append(('Spruce',[fir],fir))
hero=('The town evergreen','Copper wire fairy lights','Tree • warm pixel bulb','Mouth-blown bauble','Brass bauble cap','Gold Christmas star')
groups.append(('Evergreen',[o for o in objects if o.name.startswith(hero)],None))
glass=bpy.data.objects['Lamp glass panes']
lampnames=('Lamppost footing','Blackened lamp upright','Lamp glass panes','Lamp top cap','Snow cap on lamp')
groups.append(('PathLamp',[o for o in objects if o.name.startswith(lampnames) and (o.matrix_world.translation-glass.matrix_world.translation).xy.length<.23],None))

# Deliberate fixed route LOD: keep snow shape, roofline and lamp silhouettes, not minute bevel segments.
for name, group, _ in groups:
    for o in group:
        if o.type!='MESH' or name in ('Gift','PathLamp'):continue
        parent_heavy=name in ('Lodge','Chalet')
        high=len(o.data.polygons)>16
        if not (high or parent_heavy and o.modifiers):continue
        mod=o.modifiers.new('Snow Quest reversible browser LOD','DECIMATE')
        mod.ratio=.14 if name=='Spruce' else .23 if name=='Evergreen' else .30
        mod.use_collapse_triangulate=True
bpy.context.view_layer.update()
for name,group,root in groups:
    export(name,group,root)
scene["buffers"]=[{"byteLength":len(data)}]
js=json.dumps(scene,separators=(',',':'),ensure_ascii=False).encode()
js+=b' ' *(-len(js)%4)
out.write_bytes(struct.pack('<III',0x46546c67,2,28+len(js)+len(data))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(data),0x004e4942)+data)
print('BYTES',out.stat().st_size)
