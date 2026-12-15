"""PAIT Lab flyby / exact town camera. Blender -b SOURCE.blend -t 3 -P this.py -- output"""
import bpy,sys
from pathlib import Path
from math import atan,cos,sin,tau
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1]).resolve();out.mkdir(parents=True,exist_ok=True)
base=bpy.context.scene
base.frame_set(49);bpy.context.view_layer.update()
scene=bpy.data.scenes.new('PAIT Lab / Santa flight')
scene.world=base.world
for prop in ('view_transform','look','exposure','gamma'):setattr(scene.view_settings,prop,getattr(base.view_settings,prop))
scene.render.engine='CYCLES';scene.cycles.samples=24
scene.cycles.use_denoising=True;scene.cycles.denoiser='OPENIMAGEDENOISE';scene.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
scene.cycles.max_bounces=6;scene.render.use_persistent_data=True
scene.render.threads_mode='FIXED';scene.render.threads=3
scene.render.film_transparent=True;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
camera=base.camera.copy();camera.data=camera.data.copy();camera.animation_data_clear();camera.constraints.clear()
scene.collection.objects.link(camera);scene.camera=camera
axis=camera.rotation_euler.to_matrix()@Vector((0,0,1))
heading=atan(.48)
aim=(2.26*cos(heading),2.26*sin(heading),1.04)
for name in ['Moonlight across the firs','Cold light across the ridge','Warm storefront bounce','Cool moonlit snow bounce']:
    l=bpy.data.objects[name].copy();l.data=l.data.copy();l.animation_data_clear();scene.collection.objects.link(l)
# Transparent sprites lack the base terrain: restore its reflected snow and ambient warm lane light.
for name,pos,clr,power,size in [('Diffuse snow bounce',(5.6,-4.8,1.3),(.72,.82,1),66,6.8),('Amber lane bounce',(.9,-3.6,3.8),(1,.76,.53),27,4.7)]:
    data=bpy.data.lights.new(name,'AREA');data.color=clr;data.energy=power;data.shape='DISK';data.size=size
    l=bpy.data.objects.new(name,data);scene.collection.objects.link(l);l.location=pos
    l.rotation_euler=(Vector((2.3,.65,.82))-l.location).to_track_quat('-Z','Y').to_euler()
bpy.context.window.scene=scene
def put(o,root,mat=None):
    if root:o.parent=root
    if mat:o.data.materials.append(mat)
    return o
def empty(name,root=None,loc=None):
    o=bpy.data.objects.new(name,None);scene.collection.objects.link(o)
    if loc is not None:o.location=loc
    return put(o,root)
def clone(c,root,m):
    o=c.copy();o.animation_data_clear();o.constraints.clear();scene.collection.objects.link(o);o.parent=root;o.matrix_parent_inverse.identity();o.matrix_basis=m
    o.hide_render=False;o.hide_set(False);return o
def box(name,p,d,mat,root,r=.04):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.name=name;o.dimensions=d
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('Round eased edges','BEVEL');b.width=r;b.segments=4;o.modifiers.new('Soft normals','WEIGHTED_NORMAL')
    return put(o,root,mat)
def ell(name,p,s,mat,root):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,location=p);o=bpy.context.object;o.name=name;o.scale=s
    for f in o.data.polygons:f.use_smooth=True
    return put(o,root,mat)
def tube(name,pts,r,mat,root,radii=None):
    d=bpy.data.curves.new(name,'CURVE');d.dimensions='3D';d.resolution_u=12;d.bevel_depth=r;d.bevel_resolution=3
    sp=d.splines.new('BEZIER');sp.bezier_points.add(len(pts)-1)
    for i,(b,co) in enumerate(zip(sp.bezier_points,pts)):
        b.co=co;b.handle_left_type=b.handle_right_type='AUTO'
        if radii:b.radius=radii[i]
    o=bpy.data.objects.new(name,d);scene.collection.objects.link(o)
    return put(o,root,mat)
m=bpy.data.materials
wool=m['Resident wool B72937'];fur=m['Resident wool F8E8CF'];skin=m['Resident skin E8AD86'];blush=m['Resident wool E5BBB1']
leather=m['Resident wool 423338'];black=m['Boiler iron'];brass=m['Resident metal CAB181'];gold=m['Resident metal E7AE42']
teal=m['Gift wrapping linen 0'];red=m['Gift wrapping linen 1'];amber=m['Progress / warm-gold fairy pinlight']
wood=m['Resident paint B47C4E'];enamel=m['Train — carmine enamel'];green=m['Train — forest green enamel'];hide=m['Resident paint AE6D43'];hoof=m['Resident paint 493232'];beige=m['Resident wool F2D8AD']
train=empty('Jointed team, local +X in flight');train.rotation_euler.z=heading
car=empty('Original courtyard sleigh and carved coachwork',train)
sleigh=bpy.data.objects['Santa courtyard • gift loading sleigh'];inv=sleigh.matrix_world.inverted()
cart=empty('Original oak bed and brass runners',car);cart.scale=(1.68,1.58,1.52)
for o in sleigh.children_recursive:
    if not o.name.startswith(('Coiled','Deep red cargo sides','Carriage brass trim','Tall rear backboard')) and o.type in ('MESH','CURVE'):
        clone(o,cart,inv@o.matrix_world)
profile=[(-1.24,.71),(-1.20,.96),(-1.10,1.04),(-.97,1.01),(-.81,.94),(-.65,.85),(-.41,.77),(-.12,.732),(.20,.747),(.46,.79),(.69,.86),(.86,.949),(1.02,1.026),(1.09,.973),(.98,.776),(.83,.58),(.53,.49),(-.83,.48),(-1.09,.55)]
for y in (-.46,.46):
    g=bpy.data.meshes.new('Round sided timber coach shell');n=len(profile)
    g.from_pydata([(x,y+v,z) for v in (-.031,.031) for x,z in profile],[],[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)])
    g.update();o=bpy.data.objects.new('Carmine lacquer on curved oak',g);scene.collection.objects.link(o);put(o,car,enamel)
    b=o.modifiers.new('Hand eased coach edges','BEVEL');b.width=.026;b.segments=4;o.modifiers.new('Soft chrome reflections','WEIGHTED_NORMAL')
    tube('Curved brass cap rail',[(x,y,z) for x,z in profile[:14]],.023,brass,car)
    tube('Livery pinstriping',[(-1.14,y,.61),(-.93,y,.56),(-.61,y,.57),(.14,y,.57),(.62,y,.61),(.89,y,.73)],.012,gold,car)
    for i in range(8):
        a=i*tau/8
        ell('Brass star inset',(-.34+.074*cos(a),y*1.065,.711+.074*sin(a)),(.021,.012,.021),brass,car)
    ell('Brass flower centre',(-.34,y*1.071,.711),(.041,.016,.041),brass,car)
    st=empty('Amber coach lantern',car,(.69,y,.73))
    box('Mantle',(0,0,.146),(.11,.09,.16),amber,st,.018);box('Lantern dome',(0,0,.235),(.15,.13,.048),brass,st,.02)
    box('Lantern base',(0,0,.055),(.14,.12,.04),black,st,.012)
    for dx in (-.062,.062):
        for dy in (-.057,.057):box('Metal cage',(dx,dy,.145),(.016,.016,.18),brass,st,.004)
    l=bpy.data.lights.new('Local warm coach lantern','POINT');l.energy=.48;l.color=(1,.65,.29);l.shadow_soft_size=.11
    o=bpy.data.objects.new('Gaslight under cap',l);scene.collection.objects.link(o);o.parent=st;o.location=(0,y*.11,.125)
box('Seat cushion',(.15,0,.69),(.63,.76,.14),leather,car,.06)
box('Seat back',(-.17,0,.91),(.13,.74,.46),enamel,car,.06)
box('Foot board',(.73,0,.58),(.44,.67,.085),wood,car,.026)
s=empty('Santa seated, holding the reins',car)
ell('Belly / red wool',(.17,0,1.05),(.39,.335,.37),wool,s)
ell('White coat trim',(.43,0,1.08),(.092,.077,.29),fur,s)
ell('Waist belt',(.171,0,.951),(.396,.341,.072),leather,s)
ell('Tall belt buckle',(.476,0,.941),(.055,.078,.059),gold,s)
ell('Buckle inset',(.518,0,.941),(.02,.039,.037),leather,s)
for y in (-.19,.19):
    ell('Seated thigh',(.43,y,.76),(.31,.123,.14),wool,s).rotation_euler.y=-.12
    ell('Leather sole and heel',(.77,y,.636),(.15,.094,.084),black,s)
    ell('Leather boot cuff',(.685,y,.72),(.10,.09,.145),black,s)
    ell('Coat shoulder',(.23,y*1.50,1.218),(.16,.114,.159),wool,s)
    tube('Reaching fur sleeve',[(.255,y*1.52,1.242),(.38,y*1.42,1.19),(.57,y*1.25,1.151)],.103,wool,s,(1,.98,.85))
    ell('Fleece at cuff',(.559,y*1.25,1.155),(.053,.102,.100),fur,s)
    ell('Mitten grip',(.63,y*1.25,1.159),(.084,.073,.064),leather,s)
ell('Santa skin',(.233,0,1.56),(.258,.244,.269),skin,s)
for y in (-.227,.227):
    ell('Warm ear',(.224,y,1.57),(.094,.069,.082),skin,s)
    ell('Cheek',(.434,y*.68,1.537),(.066,.072,.054),blush,s)
    ell('Coal-black eye',(.458,y*.52,1.621),(.024,.023,.027),black,s)
    ell('Eye point',(.476,y*.52-.009,1.634),(.006,.006,.007),fur,s)
    tube('Soft raised brow',[(.454,.78*y,1.657),(.466,.53*y,1.677),(.436,.37*y,1.665)],.022,fur,s)
ell('Round nose',(.483,0,1.566),(.074,.070,.056),skin,s)
ell('Full white beard',(.366,0,1.423),(.178,.237,.223),fur,s)
for j in range(6):
    y=-.177+j*.071
    ell('Sculpted beard lock',(.412-.022*abs(y)*5,y,1.323+.08*abs(y)*5),(.104,.062,.141),fur,s).rotation_euler.y=.22
for side in (-1,1):
    tube('Curled moustache',[(.515,0,1.513),(.528,.082*side,1.509),(.51,.139*side,1.523),(.475,.184*side,1.554)],.042,fur,s)
ell('Snow white felt brim',(.222,0,1.748),(.278,.257,.069),fur,s)
tube('Curved pointed Santa hat',[(.222,0,1.775),(.17,.05,1.875),(.03,.13,1.941),(-.11,.171,1.881)],.148,wool,s,(1.54,1,.62,.20))
ell('Pompom',(-.14,.175,1.867),(.091,.081,.099),fur,s)
def gift(name,xyz,size,paper,bow,root):
    p=empty(name,root,xyz);w,d,h=size
    box('Folded paper parcel',(0,0,h/2),(w,d,h),paper,p,.021)
    box('Lid seam',(0,0,h*.895),(w*1.02,d*1.026,h*.18),paper,p,.016)
    box('Ribbon in X',(0,0,h*.517),(w*1.04,d*.20,h*1.042),bow,p,.007)
    box('Ribbon in Y',(0,0,h*.519),(w*.194,d*1.04,h*1.042),bow,p,.007)
    for side in (-1,1):
        for sign in (-1,1):
            tube('Bow loop',[(0,0,h+.016),(side*w*.11,sign*d*.26,h+.05),(side*w*.36,sign*d*.35,h+.10),(side*w*.27,sign*d*.14,h+.105),(0,0,h+.044)],.012,bow,p)
    return p
for i,(x,y,z,sz,paper,bow) in enumerate(((-.74,.13,.51,.44,teal,gold),(-.79,-.26,.51,.36,red,brass),(-.42,.20,.53,.27,green,gold),(-.65,.008,.91,.25,m['Gift wrapping linen 3'],red))):
    gift('Secured toy parcel '+str(i),(x,y,z),(sz,sz*.84,sz*.87),paper,bow,car).rotation_euler.z=(i-1)*.19
ell('Tied linen gift sack',(-.92,.17,.76),(.31,.25,.35),beige,car)
ell('Gathered opening',(-.96,.14,1.045),(.10,.11,.14),beige,car)
tube('Drawstring around the gathered neck',[(-1.032,.15,1.015),(-.971,.05,1.015),(-.858,.14,1.015),(-.959,.234,1.015),(-1.032,.15,1.015)],.014,red,car)
source=bpy.data.objects['Signature deer • beside the hoof wordmark'];inv=source.matrix_world.inverted()
teams=[]
for i,(x,y,k) in enumerate(((2.28,-.48,1.20),(2.57,.47,1.16),(4.36,-.48,1.21),(4.64,.47,1.18))):
    root=empty('Town reindeer in collar / '+str(i+1),train);root.scale=(k,)*3
    neck=empty('Animated neck',root,(.233,0,.70))
    for o in source.children_recursive:
        if o.type not in ('MESH','CURVE','CURVES') or any(part in o.name for part in ('Upper reindeer leg','Shin','Split dark hoof')):continue
        rel=inv@o.matrix_world;head=any(w in o.name for w in ('ear.','neck.','nose.','muzzle.','face.','eye.'))
        clone(o,neck if head else root,(neck.matrix_basis.inverted() if head else root.matrix_parent_inverse)@rel)
    if i==2:
        for obj in neck.children:
            if 'nose.' in obj.name:
                obj.data=obj.data.copy();obj.data.materials[0]=m['Resident paint 96323D']
    for side in (-1,1):
        paths=[[(.405,side*.084,1.134),(.309,side*.183,1.264),(.238,side*.237,1.414),(.247,side*.257,1.55)],
         [(.299,side*.181,1.285),(.421,side*.212,1.357),(.477,side*.239,1.462)],
         [(.261,side*.225,1.35),(.149,side*.304,1.413),(.096,side*.34,1.513)]]
        for j,path in enumerate(paths):tube('Branching antler',[(px-.233,py,pz-.70) for px,py,pz in path],(.029,.025,.018)[j],wood,neck,(1.24,1,.64,.20) if j==0 else (1,.74,.19))
    legs=[]
    for fore in (-1,1):
        for side in (-1,1):
            h=(.233 if fore>0 else -.296,side*.132,.57)
            ell('Soft upper haunch',h,(.10,.09,.117),hide,root)
            upper=ell('Upper segment',h,(.058,.057,.16),hide,root)
            lower=ell('Lower segment',h,(.038,.036,.13),hide,root)
            knee=ell('Soft hock',h,(.052,.049,.055),hide,root)
            foot=box('Cloven deer hoof',h,(.11,.083,.086),hoof,root,.024)
            for u in (-1,1):ell('Cloven hoof lobe',(u*.022,0,-.013),(.033,.037,.026),hoof,foot)
            legs.append((fore,side,h,upper,lower,knee,foot))
    teams.append((root,neck,legs,x,y,k))
reins=[(side,group,group*2+int(side>0),tube('Brown leather trace',[(0,0,0),(1,0,0),(2,0,0)],.017,wood,train)) for side in (-1,1) for group in range(2)]
def poses(n):
    phase=n/24*tau;train.rotation_euler.y=.019*sin(phase);train.rotation_euler.x=.012*cos(phase)
    car.location.z=.027*sin(phase-.61);car.rotation_euler.y=.014*sin(phase-.57)
    for i,(root,neck,legs,x,y,k) in enumerate(teams):
        p=phase+i*.69;root.location=(x+.043*sin(p),y+.015*cos(p),.16+.085*cos(p-.26));root.rotation_euler.y=.062*sin(p+.30);neck.rotation_euler.y=.045*sin(p+.48)
        for fore,side,h,upper,lower,knee,foot in legs:
            a=p+(0 if fore>0 else 1.09)+(side+1)*.27;h=Vector(h)
            end=h+Vector((.22*sin(a)+(.055 if fore>0 else -.07),.016*side,.06-.49+.245*(1+cos(a))*.5))
            joint=h.lerp(end,.53)+Vector(((.093 if fore>0 else -.101)*(.65+.35*cos(a)),0,.005))
            for o,a1,b1 in ((upper,h,joint),(lower,joint,end)):
                o.location=(a1+b1)/2;o.rotation_euler=(b1-a1).to_track_quat('Z','Y').to_euler();o.scale.z=(b1-a1).length*.65
            knee.location=joint;foot.location=end;foot.rotation_euler.y=.30*sin(a)+.21
    for side,group,j,rig in reins:
        root,neck,legs,x,y,k=teams[j];front=Vector(root.location)+Vector((.114,side*.061,.785*k))
        if group==0:
            rear=Vector((.632,side*.24,1.163+car.location.z));front.z+=.14
        else:rear=Vector(teams[j-2][0].location)+Vector((-.38,side*.11,.68*k))
        mid=rear.lerp(front,.52);mid.z-=.105
        for p,v in zip(rig.data.splines[0].bezier_points,(rear,mid,front)):p.co=v
def render(name,w,h,width,point):
    camera.location=Vector(point)+axis*24;camera.data.ortho_scale=width
    scene.render.resolution_x=w;scene.render.resolution_y=h;scene.render.filepath=str(out/(name+'.png'))
    bpy.context.view_layer.update();bpy.ops.render.render(write_still=True)
for n in range(24):
    poses(n);render('team-%02d'%n,512,206,9.5,aim)
for c in train.children_recursive:c.hide_render=True
for i,paper in enumerate((red,teal,green)):
    root=gift('Flying parcel '+str(i),(0,0,-.22),(.44,.34,.43),paper,gold,None)
    for j in range(8):
        root.rotation_euler.z=heading+j*tau/8;root.rotation_euler.y=.13*sin(j*tau/8)
        render('box-%d-%02d'%(i,j),112,112,1.14,(0,0,0))
    for c in root.children_recursive:c.hide_render=True
