"""Re-bake flight scenery from the approved PAIT Lab night-village Blender scene.

Usage: blender -t 2 -b PAIT-Lab-Nochnaya-Derevnya-Santy.blend --python bake-airlines-night.py -- output-dir
Convert the RGBA PNGs to lossless-alpha WebP at quality 90 for the web pack.
"""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
out = Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
objects=bpy.data.objects
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=True
scene.cycles.denoiser='OPENIMAGEDENOISE'
scene.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
scene.cycles.denoising_prefilter='ACCURATE'
scene.cycles.denoising_use_gpu=False
scene.render.threads_mode='FIXED';scene.render.threads=int(__import__('os').environ.get('PAIT_BAKE_THREADS',4))
scene.render.film_transparent=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.render.resolution_x=384;scene.render.resolution_y=320;scene.render.resolution_percentage=100
# All surfaces retain the original approved scene's physically based materials.
# Only this miniature photography rig changes between plates.
r=bpy.data.collections.new('Airlines flight cutout rig');scene.collection.children.link(r)
def make(data,name):
 o=objects.new(name,data);r.objects.link(o);return o
cd=bpy.data.cameras.new('Flights orthographic camera');cd.type='ORTHO';c=make(cd,'Flights orthographic camera');scene.camera=c
rig=[]
for name,power,color,size in [('Moonbox',90,(.42,.61,1),4.6),('Village windows',19,(1,.47,.16),1.25),('Ice edge',44,(.30,.53,1),2.65)]:
 light=bpy.data.lights.new(name,'AREA');light.energy=power;light.color=color;light.shape='DISK';light.size=size
 rig.append(make(light,name))
world=bpy.data.worlds.new('Flight photography twilight');scene.world=world;world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(.24,.39,.69,1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.31
scene.view_settings.exposure=-.25
source={
 'depot':['Chalet • workshop #335e70'],
 'terminal':['Chalet • lodge #a26545'],
 'chalet':['Chalet • chalet #834143'],
 'service':['Chalet • workshop #31635b'],
 'spruce':['Night spruce / same family'],
 'lantern':['Path lamppost • feet off walkway'],
 'designer':['Elf / pack'],
 'developer':['Adult / wave'],
 'christmas-tree':['The town evergreen • '],
}
keep=[o for o in scene.objects if o not in [c,*rig]]
def match(spec):return [o for o in keep if o.name==spec or (spec.endswith(' • ') and o.name.startswith(spec))]
for item,names in source.items():
  roots=[o for n in names for o in match(n)]
  if item=='spruce':roots=roots[:1]
  assert roots,item
  bpy.context.view_layer.update()
  members=set(o for root in roots for o in [root,*root.children_recursive])
  for o in keep:o.hide_render=o not in members or o.type not in {'MESH','CURVE','SURFACE','FONT','LIGHT'}
  bounds=[o.matrix_world@Vector(p) for o in members if o.type in {'MESH','CURVE','SURFACE','FONT'} for p in o.bound_box]
  if not bounds: raise ValueError(item+' has no geometry')
  middle=sum(bounds,Vector())/len(bounds)
  look=Vector((0,-1,0))
  c.rotation_euler=(-look).to_track_quat('-Z','Y').to_euler()
  rot=c.rotation_euler.to_matrix();right=rot@Vector((1,0,0));up=rot@Vector((0,1,0))
  rx=[(p-middle).dot(right) for p in bounds];uy=[(p-middle).dot(up) for p in bounds]
  center=middle+(min(rx)+max(rx))/2*right+(min(uy)+max(uy))/2*up
  span=max(max(rx)-min(rx),(max(uy)-min(uy))*scene.render.resolution_x/scene.render.resolution_y)
  cd.ortho_scale=span*1.13
  c.location=center+look*max(10,span*4)
  size=span/2.5
  for light,d,power in zip(rig,[(-.9,-1,2.1),(1.2,-1.7,.4),(.7,1.1,1.55)],[42,9,24]):
    light.location=center+Vector(d)*size;light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
    light.data.energy=power*size*size;light.data.size=max(.12,size*1.3)
  scene.render.filepath=str(out/(item+'.png'))
  print('AIRLINES asset',item, len(members),flush=True)
  bpy.ops.render.render(write_still=True)
