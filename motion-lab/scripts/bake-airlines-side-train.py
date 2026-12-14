"""Bake the locomotive and wagons in side elevation; use output-dir and 1 as script args."""
import bpy, math, sys
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1]); steps=int(sys.argv[sys.argv.index('--')+2])
base=bpy.context.scene
scene=bpy.data.scenes.new('Train orthographic sprites')
bpy.context.window.scene=scene
scene.render.engine='CYCLES'
scene.cycles.samples=44
scene.cycles.use_denoising=True
scene.cycles.denoiser='OPENIMAGEDENOISE'
scene.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
scene.cycles.denoising_prefilter='ACCURATE'
scene.cycles.denoising_use_gpu=False
scene.cycles.max_bounces=4
scene.render.use_persistent_data=True
scene.render.threads_mode='FIXED'
scene.render.threads=2
scene.render.resolution_x=scene.render.resolution_y=128
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.image_settings.color_mode='RGBA'
scene.render.film_transparent=True
scene.world=base.world
scene.view_settings.view_transform=base.view_settings.view_transform
scene.view_settings.look=base.view_settings.look
scene.view_settings.exposure=base.view_settings.exposure
p=Vector((0,0,.45)); d=Vector((0,-1,0))
camera=bpy.data.objects.new('Same camera basis',bpy.data.cameras.new('Same camera basis'))
scene.collection.objects.link(camera)
camera.location=p+d*20
camera.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
camera.data.type='ORTHO'; camera.data.ortho_scale=3.75; scene.camera=camera
def light(name,position,tint,energy,size,sun=False):
 l=bpy.data.lights.new(name,'SUN' if sun else 'AREA')
 l.energy=energy;l.color=tint
 if not sun:l.shape='DISK';l.size=size
 else:l.angle=.15
 o=bpy.data.objects.new(name,l);scene.collection.objects.link(o)
 o.location=position;o.rotation_euler=(Vector((0,0,.6))-o.location).to_track_quat('-Z','Y').to_euler()
light('Cool moonlight key',(-4,-2,7),(.50,.66,1),.57,.14,True)
light('Warm shop light on lacquer',(2,-3,3),(1,.57,.30),75,3.8)
light('Blue rim and polished brass',(-1,4,4),(.45,.64,1),124,3)
light('Snow bounce',(1,-4,-1),(.72,.80,1),29,3.5)
rigs=[]
for i in range(3):
 src=bpy.data.objects['Train rig • '+str(i)]
 rig=bpy.data.objects.new('Still vehicle '+str(i),None);scene.collection.objects.link(rig)
 rootinv=src.matrix_world.inverted()
 for child in src.children_recursive:
  if child.type not in ('MESH','LIGHT','CURVE'):continue
  new=child.copy();new.animation_data_clear();new.constraints.clear()
  m=rootinv @ child.matrix_world
  scene.collection.objects.link(new)
  new.parent=rig
  new.matrix_parent_inverse.identity()
  new.matrix_basis=m
  new.hide_render=True
  new.hide_set(False)
 rigs.append(rig)
for i,rig in enumerate(rigs):
 for j in rig.children:j.hide_render=False
 for f in range(steps):
  rig.rotation_euler.z=math.tau*f/steps
  scene.render.filepath=str(out/f'train-{i}-{f:02d}.png')
  bpy.context.view_layer.update()
  bpy.ops.render.render(write_still=True)
 for j in rig.children:j.hide_render=True
