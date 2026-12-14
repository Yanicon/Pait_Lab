"""PAIT Lab original motion cover. Run in Blender using --factory-startup.

Set PAIT_LOOP_OUTPUT to a scratch output folder. Encode the 108 numbered PNGs at 24 fps.
Frame 109 matches frame 1 but must not be encoded.
"""
import bpy, math, os
from pathlib import Path
from mathutils import Vector, Quaternion
P=Path(os.environ.get("PAIT_LOOP_OUTPUT","/tmp/pait-course-cover"))
(P/"media").mkdir(parents=True,exist_ok=True)
B=bpy.context
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
tau=math.tau
def color(h):
    ar=[int(h[i:i+2],16)/255 for i in [0,2,4]]
    return tuple(((n+.055)/1.055)**2.4 if n>.04045 else n/12.92 for n in ar)
def finish(name,hex,metal=0,rough=.4,coat=.15):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color(hex),1)
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough;p.inputs['Coat Weight'].default_value=coat
    p.inputs['Coat Roughness'].default_value=.21
    return m
bone=finish('Porcelain rose / soft specular','efc9ae',.19,.28,.31)
rim=finish('Copper with rose oxide','9f5143',.52,.23,.23)
floor=finish('Dark fig / studio cyclorama','321a25',.07,.59,.19)
body=finish('Coral red / glazed kinetic ceramic','c94737',.27,.23,.52)
cap=finish('Citrine tinted band / orb seam','f29163',.31,.27,.39)
def assign(o,m):o.data.materials.append(m);return o
def orbit(a):
    s=math.sin(a);c=math.cos(a)
    return Vector((2.44*s,1.05*math.sin(2*a),.37+.245*(1+c)+.04*math.sin(2*a)))
def track(name,m,r,spread=0,down=0):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=16;c.bevel_depth=r;c.bevel_resolution=5
    k=c.splines.new('POLY');n=300;k.points.add(n-1)
    for i,p in enumerate(k.points):
        a=tau*i/n;x,y,z=orbit(a)
        p.co=(x*(1+spread),y*(1+spread),z+down,1)
    k.use_cyclic_u=True
    o=bpy.data.objects.new(name,c);B.collection.objects.link(o);return assign(o,m)
track('Floating closed porcelain ribbon',bone,.096)
track('Fine inset copper detail',rim,.044,spread=.024,down=-.079)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.045))
assign(B.object,floor)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=.395)
orb=assign(B.object,body);orb.name='Ceramic travelling orb'
for polygon in orb.data.polygons:polygon.use_smooth=True
orb.data.materials.append(cap)
# An offset colored enamel belt makes the rotation legible even at small sizes.
for polygon in orb.data.polygons:
    z=polygon.center.z
    if .16<z<.232:polygon.material_index=1
def light(name,position,target,power,hue,size):
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color(hue)
    data.shape='DISK';data.size=size
    o=bpy.data.objects.new(name,data);B.collection.objects.link(o);o.location=position
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
light('Broad softbox',(1.1,-3.8,6),(0,0,0),565,'fff4e7',5.0)
light('Warm rim',(-3.4,2.1,3.8),(-.8,0,.4),510,'ffad8b',3.3)
light('Cool reflection',(4.2,2.8,3.1),(1,0,.5),290,'cbd4fc',2.4)
light('Front reflected fill',(0,-6,2.2),(0,0,.5),170,'f7c1bc',3.5)
camera_data=bpy.data.cameras.new('Fixed ¾ studio camera');cam=bpy.data.objects.new('Cover camera',camera_data)
B.collection.objects.link(cam);cam.location=(.05,-9.6,6.45);t=Vector((.02,0,.43))
cam.rotation_euler=(t-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO';cam.data.ortho_scale=6.58
scene=B.scene;scene.camera=cam
world=bpy.data.worlds.new('Muted dusk bounce');world.use_nodes=True
world.node_tree.nodes.get('Background').inputs[0].default_value=(*color('9e8d9d'),1)
world.node_tree.nodes.get('Background').inputs[1].default_value=.22
scene.world=world
scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.adaptive_threshold=.09;scene.cycles.adaptive_min_samples=4
scene.cycles.max_bounces=4;scene.cycles.diffuse_bounces=2;scene.cycles.glossy_bounces=2
scene.cycles.sample_clamp_indirect=2
scene.cycles.use_denoising=True;scene.cycles.denoiser='OPENIMAGEDENOISE'
scene.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL';scene.cycles.denoising_prefilter='FAST';scene.cycles.denoising_use_gpu=False
scene.render.use_persistent_data=True;scene.render.threads_mode='FIXED';scene.render.threads=7
scene.render.resolution_x=720;scene.render.resolution_y=416;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=.24
scene.render.fps=18;scene.frame_start=1;scene.frame_end=108
orb.rotation_mode='QUATERNION'
# Position and orientation are periodic; frame 109 repeats frame 1 but isn't encoded.
for i in range(109):
    a=tau*i/108+.56
    pos=orbit(a); pos.z+=.39+.024*math.cos(4*a)
    orb.location=pos
    orb.rotation_quaternion=Quaternion(Vector((.86,.34,.38)).normalized(),4*a)@Quaternion((0,1,0),.66)
    orb.keyframe_insert('location',frame=i+1);orb.keyframe_insert('rotation_quaternion',frame=i+1)
for f in orb.animation_data.action.fcurves:
    for k in f.keyframe_points:k.interpolation='LINEAR'
scene.render.filepath=str(P/'media'/'motion-')
mode=os.environ.get('PAIT_LOOP','full')
if mode=='preview':
    scene.frame_set(1);scene.render.filepath=str(P/'preview.png');bpy.ops.render.render(write_still=True)
else:
    bpy.ops.render.render(animation=True)
