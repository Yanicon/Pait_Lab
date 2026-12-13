"""PAIT Lab Christmas Release. Original procedural cozy ceramic miniatures, Blender 4.3+.
Run: blender -b -t 7 --python tools/christmas-art/render.py -- /tmp/pait-renders world santa-hq …
"""
import bpy
from mathutils import Vector
from math import sin, cos, pi, atan2, radians
import math, os, random, sys
from pathlib import Path
rng = random.Random(23121994)
materials={}
snow='#F5F1E8'; blue='#CBDDE6'; pine='#476B58'; darkpine='#294A46'; red='#AC5555'; gold='#D5B46C'; dark='#263B47'; cream='#FFF9E6'; orange='#FF6D3D'; tan='#A37660'; steel='#8399A6'; cadet='#597686'; pink='#D99688'; cobalt='#608699'

def mat(hexname, rough=.82, glow=0):
    key=(hexname,rough,glow)
    if key in materials: return materials[key]
    m=bpy.data.materials.new(str(key)); m.diffuse_color=(1,1,1,1); m.use_nodes=True
    c=[int(hexname[i:i+2],16)/255 for i in (1,3,5)]
    c=[v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in c]
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough
    p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=glow
    materials[key]=m
    return m

def finish(o,c,b=.0,smooth=False,glow=0):
    if c: o.data.materials.append(mat(c,glow=glow))
    if b:
        m=o.modifiers.new('Soft hand-shaped edges','BEVEL');m.width=b;m.segments=3
        n=o.modifiers.new('Ceramic normals','WEIGHTED_NORMAL');n.keep_sharp=True
    if smooth:
        for p in o.data.polygons:p.use_smooth=True
    return o

def box(p,d,c,b=.06,rot=0,glow=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    o=bpy.context.object;o.scale=d;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler[2]=rot
    return finish(o,c,b,glow=glow)

def ball(p,d,c,glow=0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=p)
    o=bpy.context.object;o.scale=d
    return finish(o,c,smooth=True,glow=glow)

def cyl(p, r, depth, c, r2=None, b=.025, axis=None,verts=20):
    bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r,radius2=r if r2 is None else r2,depth=depth,location=p)
    o=bpy.context.object
    if axis is not None:o.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()
    return finish(o,c,b,True)

def line(a,b,r,c,verts=12):
    mid=(Vector(a)+Vector(b))*.5
    return cyl(mid,r,(Vector(a)-Vector(b)).length,c,b=min(.015,r*.25),axis=Vector(b)-Vector(a),verts=verts)

def mesh(name,v,f,c,b=.05):
    m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    return finish(o,c,b)

def roof(x,y,z,w,d,rise,col,thick=.16):
    return mesh('Gable',[(x+dx,y+dy,z+dz) for dx,dy,dz in [(-w/2,-d/2,0),(w/2,-d/2,0),(0,-d/2,rise),(-w/2,d/2,0),(w/2,d/2,0),(0,d/2,rise),(-w/2,-d/2,-thick),(w/2,-d/2,-thick),(-w/2,d/2,-thick),(w/2,d/2,-thick)]],
      [(0,2,5,3),(1,4,5,2),(0,6,7,1,2),(3,5,4,9,8),(0,3,8,6),(1,7,9,4),(6,8,9,7)],col,.06)

def band(p,w,h,body,face='y'):
    x,y,z=p
    if face=='y':
        box(p,(w+.10,.095,h+.10),body,.045)
        box((x,y-.056,z),(w,.035,h),gold,.025,glow=.62)
        box((x,y-.082,z),(.028,.026,h),body,.010);box((x,y-.084,z),(w,.026,.026),body,.008)
    else:
        box(p,(.095,w+.10,h+.10),body,.045)
        box((x+.056,y,z),(.035,w,h),gold,.025,glow=.62)
        box((x+.082,y,z),(.026,.028,h),body,.010);box((x+.084,y,z),(.026,w,.026),body,.008)

def gift(x=0,y=0,z=0,s=1,col=red,ribbon=gold):
    box((x,y,z+s*.34),(.88*s,.83*s,.67*s),col,.075*s)
    box((x,y,z+s*.67),(.96*s,.91*s,.15*s),col,.045*s)
    box((x,y,z+s*.75),(.98*s,.13*s,.04*s),ribbon,.012*s)
    box((x,y,z+s*.75),(.13*s,.94*s,.04*s),ribbon,.012*s)
    box((x,y-s*.45,z+s*.39),(.13*s,.035*s,.70*s),ribbon,.012*s)
    box((x+s*.45,y,z+s*.39),(.035*s,.13*s,.70*s),ribbon,.012*s)
    for k in (-1,1):
        a=ball((x+k*s*.11,y,z+s*.83),(s*.15,s*.063,s*.056),ribbon); a.rotation_euler[2]=k*.47
    ball((x,y,z+s*.83),(s*.061,s*.063,s*.059),ribbon)

def tree(x=0,y=0,z=0,s=1,stage=0,decor=False):
    cyl((x,y,z+.21*s),.16*s,.42*s,tan,b=.02*s)
    for i,(r,h,c) in enumerate(((.75,.95,darkpine),(.60,.91,pine),(.45,.87,darkpine),(.32,.68,pine))):
        zz=z+s*(.54+i*.38)
        cyl((x,y,zz+h*s*.23),r*s,h*s,c,r2=r*s*.19,b=.11*s)
        cyl((x,y,zz+h*s*.45),r*s*.83,h*s*.63,snow,r2=r*s*.1,b=.12*s)
    if stage or decor:
        for j in range(10+stage*5):
            ang=j*2.39; frac=j/(9+stage*5); rr=s*(.76-.51*frac)
            ball((x+cos(ang)*rr,y+sin(ang)*rr,z+s*(.61+1.63*frac)),(.044*s,)*3,[gold,red,orange,blue][j%4],.07+stage*.08)
    if stage>=3:
        star((x,y,z+2.55*s),.27*s,gold)
    if stage>=1:
        for j in range(1+stage):
            ang=j*2.39; rr=s*.76
            gift(x+cos(ang)*rr,y+sin(ang)*rr,z,.31*s,[red,pine,orange,cobalt][j%4])
    if stage>=4:
        for j in range(12):
            ang=j*2.399
            ball((x+cos(ang)*s*1.07,y+sin(ang)*s*1.07,z+.042*s),(.055*s,)*3, gold,.65)
def star(p,r,c):
    x,y,z=p; vs=[]; n=10
    for yy in (-r*.12,r*.12):
        for i in range(n):
            t=pi/2+i*pi/5; rr=r if i%2==0 else .44*r
            vs.append((x+cos(t)*rr,y+yy,z+sin(t)*rr))
    return mesh('Star',vs,[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],c,r*.08)

def lantern(x=0,y=0,z=0,s=1):
    cyl((x,y,z+.05*s),.15*s,.1*s,dark)
    cyl((x,y,z+.40*s),.044*s,.75*s,dark)
    box((x,y,z+.84*s),(.27*s,.27*s,.30*s),gold,.07*s,glow=.8)
    box((x,y,z+.99*s),(.33*s,.33*s,.075*s),dark,.022*s)
    box((x,y,z+.69*s),(.30*s,.30*s,.075*s),dark,.022*s)
    ball((x,y,z+1.04*s),(.07*s,.07*s,.05*s),snow)

def home(kind,x=0,y=0,z=0,s=1):
    # Source geometry is authored at unit size and uniformly transformed after building.
    before=set(bpy.context.scene.objects); z0=z
    box((0,0,.17),(3.1,2.38,.35),blue,.16)
    box((0,0,.36),(3.06,2.34,.16),snow,.07)
    if kind=='santa-hq':
        box((0,0,1.08),(2.14,1.60,1.49),red,.115)
        roof(0,0,1.78,2.54,1.96,.81,pine)
        roof(0,0,1.87,2.59,2.02,.82,snow,.10)
        box((.74,.35,2.27),(.29,.29,.88),red,.038)
        box((.74,.35,2.73),(.39,.39,.11),snow,.036)
        for xx in (-.68,.68):
            band((xx,-.81,1.35),.39,.53,tan); band((1.08,xx*.72,1.32),.39,.50,tan,'x')
        box((0,-.842,.82),(.37,.13,.81),darkpine,.075)
        box((0,-1.03,.44),(.48,.35,.17),snow,.045)
        wreath(0,-.89,1.64,.20); 
        for j in range(11):
            a=j/10; ball((-1.12+2.24*a,-1.025,1.78+abs(a-.5)*.24),(.045,)*3,[gold,orange,red,cobalt][j%4],.30)
        gift(-1.11,-.96,.44,.47)
        gift(1.13,-.87,.44,.37,cobalt)
    elif kind=='ux-station':
        box((0,.13,.94),(2.70,1.29,1.19),cadet,.11)
        roof(0,.13,1.50,2.92,1.65,.43,dark)
        roof(0,.13,1.55,3.02,1.74,.45,snow,.09)
        for xx in (-.84,-.28,.28,.84):band((xx,-.528,1.16),.32,.42,dark)
        band((1.36,.16,1.12),.51,.49,dark,'x')
        box((-.24,-.64,.51),(.46,.19,.33),dark,.043)
        box((.59,-.76,1.63),(.63,.17,.41),red,.07)
        cyl((.59,-.87,1.63),.14,.069,gold,axis=(0,-1,0))
        line((.59,-.92,1.63),(.66,-.92,1.68),.018,dark)
        line((.59,-.92,1.63),(.59,-.92,1.72),.018,dark)
        for i in range(8):
            box((-1.28+i*.363,-.94,.436),(.11,.41,.068),tan,.01)
        for yy in (-1.10,-.78):box((0,yy,.48),(2.94,.058,.07),steel,.015)
        gift(-1.12,-.66,.47,.29)
    elif kind=='factory':
        box((-.12,.04,.99),(2.42,1.64,1.35),pine,.12)
        for xx in (-.94,-.12,.70):
            roof(xx,.04,1.62,.82,1.90,.43,dark)
            roof(xx,.04,1.67,.88,1.94,.43,snow,.09)
        cyl((.74,.54,1.98),.22,1.78,red)
        cyl((.74,.54,2.89),.29,.12,snow)
        cyl((.39,.53,1.88),.17,1.15,tan)
        cyl((.39,.53,2.47),.23,.12,snow)
        for xx in (-.83,-.35,.13,.61):band((xx,-.80,1.22),.29,.44,tan)
        band((1.10,.04,1.19),.56,.55,tan,'x')
        box((.11,-.85,.70),(.64,.20,.53),dark,.045)
        box((.11,-1.01,.50),(1.72,.47,.24),dark,.06)
        for i in range(9):box((-.65+i*.185,-1.02,.63),(.125,.40,.047),steel,.015)
        gift(.21,-1.04,.67,.40,orange)
    elif kind in ('airfield','production'):
        box((-.12,.14,.95),(2.43,1.61,1.18), '#D5A476' if kind=='production' else '#B48877',.12)
        roof(-.12,.14,1.55,2.58,1.79,.42,dark)
        roof(-.12,.14,1.59,2.64,1.85,.44,snow,.09)
        box((-.14,-.69,.88),(1.67,.15,.86),dark,.17)
        box((-.14,-.79,.80),(1.36,.11,.58),cadet,.045)
        for i in range(4):box((-.14,-.86,.60+i*.135),(1.28,.028,.021),steel,.008)
        band((1.10,.18,1.18),.48,.46,tan,'x')
        for xx in (-.82,-.18,.46): box((xx,-1.0,.48),(.26,.12,.068),snow,.02)
        cyl((1.22,.54,1.59),.041,2.3,dark)
        box((1.5,.54,2.58),(.6,.059,.27),red,.045)
        box((1.5,.49,2.58),(.37,.018,.044),snow,.014)
        if kind=='production': tree(-1.37,-.73,.45,.52,3)
    for obj in bpy.context.scene.objects:
        if obj not in before: obj.location=Vector((x,y,z0))+obj.location*s;obj.scale*=s

def wreath(x,y,z,r):
    for i in range(18):
        t=i/18*2*pi
        ball((x+r*cos(t),y,z+r*sin(t)),(.058,.032,.058),pine if i%3 else darkpine)
    for j in (2,7,11,15):
        t=j/18*2*pi
        ball((x+r*cos(t),y-.029,z+r*sin(t)),(.034,)*3,red)

def cloud(x,y,z,s=1,col=snow):
    for a,b,c in [(-.31,-.02,.25),(0,.14,.34),(.37,.0,.26),(.08,-.13,.25)]:
        ball((x+a*s,y+b*s,z),(.36*s,.24*s,c*s),col)

def rod(cur,c,r):
    data=bpy.data.curves.new('Inlaid trail','CURVE');data.dimensions='3D';data.resolution_u=18;data.bevel_depth=r;data.bevel_resolution=4
    s=data.splines.new('BEZIER');s.bezier_points.add(len(cur)-1)
    for p,v in zip(s.bezier_points,cur):
        p.co=v;p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new('Inlaid trail',data);bpy.context.collection.objects.link(o);o.data.materials.append(mat(c));return o

def setscene():
    global materials
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    s=bpy.context.scene
    s.render.engine='CYCLES';s.cycles.samples=34;s.cycles.use_denoising=False
    s.render.resolution_percentage=100;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.film_transparent=True
    s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=.5
    w=s.world;w.use_nodes=True;w.node_tree.nodes.get('Background').inputs[0].default_value=(.51,.66,.82,1);w.node_tree.nodes.get('Background').inputs[1].default_value=.35
    for name,l,p,size,col in [('Studio key',1650,(-4,-6,8),7,(1,.86,.70)),('Glacier fill',950,(5,2,6),6,(.73,.86,1)),('Back edge',700,(-4,7,6),5,(1,.92,.79))]:
        dat=bpy.data.lights.new(name,'AREA');dat.energy=l;dat.shape='DISK';dat.size=size;dat.color=col
        obj=bpy.data.objects.new(name,dat);bpy.context.collection.objects.link(obj);obj.location=p;obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()
    dat=bpy.data.cameras.new('Miniature camera');dat.type='ORTHO'
    cam=bpy.data.objects.new('Miniature camera',dat);bpy.context.collection.objects.link(cam);s.camera=cam
    return s,cam

def camsetup(cam,target,size,angle=(.70,-1,.87)):
    target=Vector(target);cam.location=target+Vector(angle)*20
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=size;bpy.context.view_layer.update()
    return cam

def world(cam):
    # Anchors exactly match the bottom centre of the loose dioramas at (22%,36%), (76%,36%),
    # (25%,79%), (77%,79%) and the central tree at (50%,62%).
    camsetup(cam,(0,0,.42),20.0,(.59,-1,.92))
    rot=cam.matrix_world.to_quaternion(); right=rot@Vector((1,0,0)); up=rot@Vector((0,1,0)); direct=rot@Vector((0,0,-1))
    def xy(x,y,z=0):
        pos=cam.location+right*((x-.5)*20)+up*((.5-y)*12.5);pt=pos+direct*((z-pos.z)/direct.z);return tuple(pt)
    # Landscape “board” projects with readable edge depth, adapted from the site's paper surfaces.
    # Invisible edges outside frame keep the projection continuous for UI use.
    def raised_board(top, depth, width, height, color, bevel):
        n = 48
        edge=[(0.5+cos(i/n*2*pi)*width,0.50+sin(i/n*2*pi)*height) for i in range(n)]
        # Project a broad oval-rectangle so that no scenic assets float beyond the board.
        edge=[(.5+math.copysign(abs((x-.5)/width)**.39,x-.5)*width,
               .5+math.copysign(abs((y-.5)/height)**.39,y-.5)*height) for x,y in edge]
        points=[xy(x,y,zz) for zz in (top,top-depth) for x,y in edge]
        fac=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
        fac += [((i+1)%n,i,i+n,(i+1)%n+n) for i in range(n)]
        mesh('Terrain slab',points,fac,color,bevel)
    raised_board(-.23,.73,.604,.666,blue,.16)
    raised_board(-.005,.38,.609,.672,snow,.12)
    for t in (0.25,.32,.50,.66,.74):
        q=xy(t,.91,-.028);ball(q,(1.6,.59,.22),snow)
    # Frozen mirrored pond in the northwest corner, not under a control.
    px,py,pz=xy(.115,.47,.011)
    ball((px,py,.008),(1.57,1.19,.065),blue)
    ball((px,py,.060),(1.31,.86,.024),'#AFC9D9')
    for j in range(4):
        rod([(px-.82+j*.22,py-.40,.087),(px-.62+j*.24,py-.09,.090),(px-.83+j*.31,py+.15,.085)],snow,.014)
    center=xy(.5,.615)
    links=[(.22,.36),(.76,.36),(.25,.79),(.77,.79)]
    for i,(xx,yy) in enumerate(links):
        ex=xy(xx,yy); mids=xy(xx+(.50-xx)*.54, yy+(.61-yy)*.40)
        A=(center[0],center[1],.023);M=(mids[0],mids[1],.024);B=(ex[0],ex[1],.025)
        # Lay down a flat ceramic inlay, not a raised tube.
        verts=[]
        for j in range(25):
            t=j/24
            p=Vector(A)*(1-t)**2+Vector(M)*2*t*(1-t)+Vector(B)*t*t
            derivative=Vector(M)-Vector(A) if t==0 else (Vector(M)-Vector(A))*(1-t)+(Vector(B)-Vector(M))*t
            side=Vector((-derivative.y,derivative.x,0)).normalized()*(.224+sin(t*pi)*.046)
            verts.extend([tuple(p+side),tuple(p-side)])
        mesh('Warm winter footpath',verts,[(i,i+1,i+3,i+2) for i in range(0,len(verts)-2,2)],'#DDCDB0',0)
        for j in range(1,7):
            a=j/8; xxx=A[0]*(1-a)+B[0]*a; yy=A[1]*(1-a)+B[1]*a
            ball((xxx,yy,.075),(.051,.072,.020),snow)
    cyl((center[0],center[1],.018),1.49,.18,blue,b=.09,verts=48)
    cyl((center[0],center[1],.096),1.32,.12,'#D6C9AC',b=.057,verts=48)
    cyl((center[0],center[1],.15),1.17,.029,snow,b=.01,verts=48)
    for i in range(28):
        t=i/28*2*pi;ball((center[0]+1.22*cos(t),center[1]+1.22*sin(t),.163),(.037,)*3,gold,.27)
    # Snow groves: at far edge and in pockets between the four buildings.
    forest=[(.06,.13),(.11,.19),(.17,.13),(.22,.12),(.28,.11),(.34,.20),(.40,.16),(.44,.25),(.48,.13),(.56,.20),(.61,.13),(.68,.18),(.74,.11),(.84,.16),(.90,.20),(.94,.24),(.91,.42),(.91,.56),(.87,.64),(.94,.74),(.89,.84),(.60,.86),(.52,.91),(.43,.88),(.08,.69),(.12,.79),(.045,.59),(.042,.49)]
    for j,(xx,yy) in enumerate(forest):
        x,y,z=xy(xx,yy);tree(x,y,z,.39+(j*13%11)*.043,0,decor=j%9==0)
    for i,(xx,yy) in enumerate([(.36,.43),(.63,.43),(.37,.73),(.61,.72),(.47,.52),(.54,.70),(.82,.53),(.17,.58)]):
        x,y,z=xy(xx,yy,.06);lantern(x,y,z,.67);ball((x,y-.17,z),(.27,.20,.071),snow)
    # Wind-born snowbanks, tiny glazed boulders and place markers.
    for j in range(44):
        xx=rng.uniform(.028,.974); yy=rng.uniform(.12,.94)
        if min((xx-a)**2+(yy-b)**2 for a,b in links+[(.5,.605)])<.012:continue
        x,y,z=xy(xx,yy,.02); r=rng.uniform(.045,.19)
        ball((x,y,z),(r*1.9,r,.12+r*.30),snow if j%4 else steel)
    for xx,yy,c in ((.41,.63,red),(.58,.65,pine),(.53,.73,cobalt),(.46,.69,orange)):
        x,y,z=xy(xx,yy,.16);gift(x,y,z,.32,c)
    # Existing station rail reaches the right hand edge as a distinct route.
    pts=[xy(x,y,.10) for x,y in ((.67,.45),(.74,.43),(.82,.43),(.90,.46),(.98,.5),(1.05,.55))]
    for dy in (-.12,.12):rod([(x,y+dy,z) for x,y,z in pts],steel,.026)
    for i in range(len(pts)-1):
        for j in range(6):
            a=j/6; p=Vector(pts[i]).lerp(Vector(pts[i+1]),a)
            box(p,(.068,.43,.045),tan,.012)
    # Foundational details float on the clay board but do not obstruct labels.
    for i in range(8):
        x,y,z=xy(.13+i*.108,.935,.025);ball((x,y,z),(.44,.16,.12),snow)
    return cam

def character(kind):
    skin='#E5AF8E'; cap=red; coat=red; face='#F3BD9E'
    if kind=='snowman':
        ball((0,0,.31),(.35,.34,.31),snow);ball((0,0,.79),(.28,.27,.25),snow); ball((0,0,1.16),(.237,.229,.228),snow)
        cyl((0,0,1.34),.28,.070,dark);cyl((0,0,1.45),.17,.20,dark)
        cyl((0,0,1.39),.179,.053,red)
        cyl((0,-.287,1.14),.054,.20,orange,r2=0,axis=(0,-1,0))
        for x in (-.085,.085):ball((x,-.207,1.223),(.023,)*3,dark)
        for z in (.71,.82,.92):ball((0,-.237,z),(.025,)*3,dark)
        cyl((0,0,.963),.228,.09,cobalt)
        box((.145,-.232,.814),(.110,.057,.301),cobalt,.047)
        for r in (-1,1):line((r*.23,.03,.76),(r*.57,.02,.99),.04,tan);line((r*.52,.02,.95),(r*.61,.02,1.07),.026,tan)
        return
    if kind=='reindeer':
        ball((0,0,.59),(.39,.23,.23),tan)
        for x in (-.24,.24):
            for y in (-.16,.16):
                line((x,y,.54),(x+.012,y,.13),.056,tan);ball((x+.012,y,.095),(.069,.076,.057),dark)
        ball((.30,-.04,.79),(.18,.167,.28),tan);ball((.39,-.07,1.04),(.239,.17,.215),tan)
        ball((.50,-.13,.986),(.207,.135,.116),skin);ball((.641,-.146,1.034),(.064,.062,.058),red)
        ball((.43,-.22,1.102),(.026,)*3,dark)
        for j in (-1,1):
            for a,b in [((.29,j*.10,1.16),(.23,j*.18,1.35)),((.23,j*.18,1.35),(.11,j*.24,1.47)),((.23,j*.18,1.35),(.29,j*.23,1.50))]:line(a,b,.029,dark)
            ball((.21,j*.15,1.159),(.10,.09,.04),skin)
        ball((-.35,.02,.73),(.11,.065,.09),skin)
        box((.30,-.11,.75),(.22,.10,.08),red,.035);ball((.323,-.19,.7),(.054,)*3,gold)
        return
    palette={
      'santa':(red,red,skin),'elf':(pine,pine,skin),'designer':(cobalt,red,skin),'developer':(dark,dark,skin),
      'analyst':(cobalt,cobalt,'#BA7E65'),'stakeholder':(pine,'#708B59','#9DB37E'),
      'support':(cobalt,cobalt,'#E7B8A0'),'courier':(red,pine,'#BC8B75'),
      'test-elf':(orange,orange,'#D29A77'),'conductor':(cadet,cadet,'#C79875')}
    coat,cap,face=palette.get(kind,palette['elf'])
    for k in (-1,1):
        box((k*.115,0,.126),(.17,.19,.22),dark,.062)
        box((k*.115,-.047,.062),(.183,.22,.11),dark,.047)
    ball((0,0,.36),(.27 if kind=='santa' else .225,.18,.27),coat)
    cyl((0,0,.34),.223,.075,dark)
    box((0,-.224,.34),(.096,.03,.075),gold,.016)
    for k in (-1,1):
        line((k*.18,0,.51),(k*.30,-.038,.37),.080,coat);ball((k*.304,-.049,.366),(.076,.070,.078),cream)
    ball((0,-.006,.742),(.22,.184,.22),face)
    for k in (-1,1):
        ball((k*.09,-.167,.785),(.021,)*3,dark)
        ball((k*.14,-.154,.712),(.043,.024,.024),pink)
    ball((0,-.188,.74),(.046,.037,.039),face)
    if kind=='santa':
        for k in range(5):ball((-.139+.070*k,-.142,.666-abs(2-k)*.015),(.09,.069,.10),snow)
    else:
        rod([(-.035,-.171,.696),(0,-.188,.687),(.038,-.172,.695)],red,.010)
    if kind in ('elf','test-elf','courier','stakeholder'):
        for k in (-1,1):ball((k*.214,-.010,.759),(.087,.054,.042),face)
    for k in (-1,1):
        if kind in ('developer','analyst','stakeholder'):
            torus_glasses(k*.088,-.188,.789,.058,dark)
    if kind in ('santa','designer','support'):
        cyl((0,0,.908),.208,.091,snow,b=.036)
        capob=cyl((-.04,.00,1.027),.181,.27,cap,r2=.043,b=.041);capob.rotation_euler[1]=-.28
        ball((-.114,0,1.159),(.066,)*3,snow)
        if kind=='designer':
            board_plate(.24,-.167,.34,.28,cobalt)
    else:
        cyl((0,0,.912),.210,.116,cap,b=.041)
        cyl((0,0,1.032),.173,.187,cap,r2=.06,b=.043)
        box((0,-.174,.897),(.315,.168,.051),cap,.023)
        if kind=='courier':gift(.26,-.197,.27,.26,orange,cream)

def torus_glasses(x,y,z,r,c):
    pts=[(x+r*cos(t*.5236),y,z+r*sin(t*.5236)) for t in range(13)]
    rod(pts,c,.010)

def board_plate(x=0,y=0,z=.48,s=1,c=cobalt):
    box((x,y,z),(1.17*s,.16*s,.79*s),c,.10*s)
    box((x,y-.09*s,z),(1.03*s,.038*s,.64*s),snow,.061*s)
    for i,col in enumerate((orange,pine,gold)):
        box((x+(-.395+i*.111)*s,y-.118*s,z+.218*s),(.055*s,.022*s,.056*s),col,.014*s)
    box((x-.27*s,y-.118*s,z-.053*s),(.34*s,.022*s,.290*s),c,.046*s)
    for i,l in enumerate((.47,.36,.25)):
        box((x+.00*s+l*.46*s,y-.118*s,z+.105*s-i*.104*s),(l*s,.021*s,.039*s),dark if i==0 else cadet,.012*s)
    box((x+.258*s,y-.120*s,z-.207*s),(.315*s,.021*s,.087*s),orange,.028*s)

def loco(kind='train',x=0,y=0,z=0,s=1):
    before=set(bpy.context.scene.objects)
    n=3 if kind=='train' else 2
    box((0,0,.29),(1.94,.74,.19),dark,.071)
    for side in (-1,1):
        for i in range(n):
            xx=-.62+i*(.62 if n==3 else 1.24)
            cyl((xx,side*.388,.216),.198,.115,dark,axis=(0,side,0),b=.025)
            cyl((xx,side*.466,.216),.107,.046,gold,axis=(0,side,0),b=.019)
            for k in range(4):
                t=k*pi/2
                line((xx, side*.493,.216),(xx+.076*cos(t),side*.493,.216+.076*sin(t)),.010,red)
    if kind=='train':
        box((-.44,0,.73),(.63,.67,.73),red,.065)
        box((-.44,0,1.11),(.76,.78,.13),dark,.043)
        box((-.44,0,1.183),(.72,.74,.076),snow,.043)
        band((-.42,-.34,.82),.24,.26,tan)
        cyl((.24,0,.703),.308,1.04,red,axis=(1,0,0),b=.05)
        cyl((.76,0,.704),.284,.096,dark,axis=(1,0,0),b=.036)
        cyl((.83,0,.71),.084,.055,gold,axis=(1,0,0))
        cyl((.45,0,1.015),.095,.24,dark)
        cyl((.45,0,1.151),.130,.069,gold)
        box((.87,0,.296),(.236,.91,.11),red,.044)
    else:
        box((0,0,.510),(1.79,.67,.37),pine,.05)
        for i in range(4):
            box((-.68+i*.46,-.351,.55),(.032,.030,.30),gold,.01)
        gift(-.49,0,.69,.52,red);gift(.17,0,.69,.49,orange);gift(.58,-.045,.69,.40,cobalt)
    for obj in bpy.context.scene.objects:
        if obj not in before: obj.location=Vector((x,y,z))+obj.location*s;obj.scale*=s

def machinery(kind='conveyor',x=0,y=0,z=0,s=1):
    before=set(bpy.context.scene.objects)
    if kind=='conveyor':
        box((0,0,.52),(2.80,.70,.245),dark,.096)
        for xx in (-1.12,1.12):
            for yy in (-.25,.25):box((xx,yy,.25),(.11,.10,.50),cadet,.023)
        for j in range(15):
            box((-1.30+j*.185,0,.667),(.115,.59,.058),steel,.025)
        for xx,col in [(-.92,red),(-.10,cobalt),(.65,orange)]:gift(xx,0,.69,.43,col)
    else:
        box((0,0,.28),(1.16,.84,.42),dark,.090)
        box((0,0,.60),(1.19,.82,.32),pine,.07)
        box((0,.164,1.03),(1.06,.35,.78),cadet,.07)
        box((0,-.064,1.15),(.81,.125,.32),dark,.051)
        for j,col in enumerate((red,gold,pine)):
            ball((-.25+j*.25,-.138,1.14),(.064,)*3,col,.26)
        gift(0,-.217,.76,.58,orange)
    for obj in bpy.context.scene.objects:
        if obj not in before:obj.location=Vector((x,y,z))+obj.location*s;obj.scale*=s

def scene(name,cam):
    # Scenic application plates: nearly horizontal so the performer overlays remain legible.
    box((0,0,-.18),(9.5,6.8,.33),snow,.20)
    if name=='santa-office':
        box((-2.64,1.68,.98),(3.03,.24,2.18),tan,.15)
        box((.36,1.68,1.03),(3.11,.24,2.28),pine,.15)
        for vec in ((-3.52,-.22,1.1),(2.64,1.68,1.1)):
            box(vec,(.22,3.72 if vec[0]<0 else .25,2.3),pine,.13)
        for xx in (-1.19,.24,1.65): band((xx,1.527,1.53),.97,.83,tan)
        box((2.72,.98,.44),(1.43,.93,.91),red,.11)
        box((2.72,.49,.35),(.85,.082,.55),dark,.08)
        for j in range(3):ball((2.45+j*.28,.424,.31),(.16,.075,.22-j*.022),orange,.65)
        box((2.72,.98,.92),(1.56,1.06,.14),tan,.08)
        cyl((2.72,1.09,1.56),.22,1.29,red)
        tree(-2.39,.21,0,.88,3)
        for xx,yy in ((-.85,.26),(.80,.17),(1.78,-.47)):
            desk(xx,yy)
        magic_garland(-1.9,1.48,2.21,3.88)
    elif name=='ux-railway':
        for yy in (-1.16,1.23):
            for i in range(25):box((-4.44+i*.37,yy,.014),(.17,.82,.094),tan,.018)
            for j in (-1,1):box((0,yy+j*.28,.082),(9.20,.087,.085),steel,.021)
        home('ux-station',-1.10,.34,-.063,.68)
        # Moving trains and wagons are separate sprites driven by live simulated user events.
        for xx,yy in [(-3.9,.45),(-3.12,.75),(2.70,1.88),(3.42,1.41),(-3.61,-2.14),(3.8,-1.89)]:tree(xx,yy,0,.58,0)
        lantern(-2.27,-1.89,0,.8);lantern(1.85,-1.89,0,.8)
    else:
        box((-.65,1.64,1.05),(8.20,.23,2.26),red,.14)
        box((-4.66,-.10,.94),(.25,3.67,1.98),darkpine,.145)
        for xx in (-3.65,-2.52,-1.37,-.21,.94,2.09,3.24):
            band((xx,1.49,1.53),.75,.75,tan)
        machinery('conveyor',-1.29,-.47,0,1.12);machinery('packager',2.22,-.24,0,1.14)
        machinery('conveyor',1.50,.60,0,.70)
        for i,(xx,yy) in enumerate([(-3.86,.82),(-3.74,-.32),(-3.54,-1.39),(2.92,-1.64),(3.78,.31)]):gift(xx,yy,0,.61,[red,pine,orange,cobalt][i%4])
        magic_garland(-4.05,1.49,2.06,7.85)
    camsetup(cam,(0,0,.75),9.2,(.49,-1,.74))

def desk(x,y):
    box((x,y,.46),(.77,.51,.068),tan,.053)
    for i in (-1,1):
        for j in (-1,1):box((x+i*.314,y+j*.19,.22),(.074,.074,.44),dark,.022)
    box((x,y+.16,.59),(.24,.17,.08),dark,.035)
    box((x,y+.19,.76),(.51,.084,.31),dark,.046)
    box((x,y+.141,.76),(.458,.026,.25),cobalt,.029,glow=.32)
    for i in range(3):box((x-.088,y+.121,.83-i*.056),(.249-i*.046,.016,.018),snow,.007,glow=.4)

def magic_garland(x,y,z,length):
    pts=[]
    for i in range(27):
        a=i/26; zz=z-.17*abs(sin(a*pi*3))
        pts.append((x+a*length,y,zz))
        if i%2==0:ball((x+a*length,y-.028,zz-.034),(.041,.036,.052),[gold,orange,cobalt,pine][i%4],.61)
    rod(pts,darkpine,.018)

def biome(index,cam):
    # Side-view 3D terrain with seven distinct landmark sets. Browser layers come from this same scene generator.
    ground_cols=[snow,snow,'#B9D2D7',blue,'#D3DFDF','#DDDFD5',snow]
    bg_cols=['#CBDDE6','#ACC7CD','#9FBAC9','#A6C1D0','#93B3CB','#BAC3D1','#CDDDE2']
    box((0,0,-.63),(11,6.8,1.0),ground_cols[index],.25)
    for i,c in enumerate(('#91AAB5','#ACBDC5','#C5D0D3')):
        for j in range(4):
            x=-4.85+3.18*j+(.65 if i%2 else 0);y=2.21-i*.78
            ob=cyl((x,y,.35+i*.09),1.74+((j+i)%2)*.38,1.63+i*.18,bg_cols[index] if i>0 else c,r2=.0,b=.22,verts=7)
            ob.rotation_euler[2]=i*.87+j*.53
    if index in (0,6): home('production' if index==6 else 'santa-hq',2.21,.29,-.10,.87)
    if index in (1,4,6):
        for j in range(11):
            x=-5+j*.848;y=1.65+.19*sin(j)
            tree(x,y,-.14,.36+(j%4)*.105,0)
    if index==2:
        for j in range(5):
            x=-3.9+j*1.91;ball((x,-.39,-.071),(.91,.65,.16), '#87AEBF'); ball((x,.03,.05),(.39,.26,.12),blue)
            if j%2:character_at('snowman',x,.04,.21,.56)
    if index in (3,4,5):
        for j in range(6):
            x=-4.6+j*1.72
            if index==3:
                box((x,.24,.55),(.56,.56,1.46),dark,.069)
                for k in range(5):box((x,-.059,.19+.21*k),(.40,.031,.064),cadet,.013);ball((x+.17,-.095,.19+.21*k),(.033,)*3,gold,.45)
            if index==4:
                for k in range(3):
                    a=ball((x+k*.21,-.10,(k+1)*.14),(.39,.37,.31+k*.15),['#5F7E90',blue,cobalt][k]);a.rotation_euler[1]=.23*k
            if index==5:
                for k in (-1,1):box((x+k*.36,.16,.76),(.10,.16,1.67),red,.036)
                box((x,.16,1.56),(.88,.16,.17),snow,.048)
                magic_garland(x-.39,-.01,1.46,.78)
    if index in (0,5,6):
        for j in range(6):lantern(-4.3+j*1.60,-.57,-.09,.78)
    for i in range(6):
        cloud(-5.3+i*2.4,3.18,2.64+.16*(i%3),.65+(i%3)*.10,blue if i%3 else snow)
    camsetup(cam,(0,0,.93),9.8,(.20,-1,.39))

def character_at(kind,x,y,z,s):
    before=set(bpy.context.scene.objects);character(kind)
    for obj in bpy.context.scene.objects:
        if obj not in before:obj.location=Vector((x,y,z))+obj.location*s;obj.scale*=s

def prop(kind):
    if kind=='gift':gift()
    elif kind=='coin':
        cyl((0,0,.64),.44,.152,gold,axis=(0,-1,0),b=.032)
        cyl((0,-.081,.64),.366,.036,'#EABE73',axis=(0,-1,0),b=.019);star((0,-.124,.64),.21,'#F9DB94')
    elif kind=='plane':
        # The mockup is a flat ceramic screen with UI not a paper airplane.
        board_plate(z=.60,s=1.08,c=cobalt)
    elif kind=='pine':tree(s=.61)
    elif kind=='cloud':cloud(0,0,.38)
    elif kind=='lantern':lantern()
    elif kind=='wreath':wreath(0,0,.67,.43)
    elif kind=='snowbank':ball((0,0,.19),(.64,.47,.22),snow)
    elif kind=='stone':ball((0,0,.19),(.50,.45,.29),cadet)
    elif kind=='garland':magic_garland(-.67,0,.78,1.34)
    elif kind=='star':star((0,0,.65),.46,gold)
    elif kind=='coffee':
        cyl((0,0,.45),.24,.58,cream,r2=.33,b=.045)
        cyl((0,0,.77),.348,.09,dark,b=.033)
        cyl((0,0,.43),.295,.21,tan,r2=.312,b=.02)
        star((0,-.303,.428),.112,gold)
    elif kind=='spring':
        box((0,0,.14),(1.03,.75,.19),dark,.069)
        box((0,0,.63),(1.12,.80,.14),orange,.082)
        for x in (-.22,.22):rod([(x+.14*cos(j*.48),.14*sin(j*.48),.23+j*.0117) for j in range(30)],steel,.038)
    elif kind=='shield':
        box((0,0,.61),(.59,.17,.74),cobalt,.15)
        star((0,-.10,.61),.259,gold)
    elif kind=='sleigh':
        for yy in (-.27,.27):rod([(-.61,yy,.15),(.54,yy,.15),(.75,yy,.35)],gold,.051)
        box((0,0,.35),(1.15,.59,.28),red,.11)
        box((-.39,0,.62),(.16,.60,.44),red,.071)
        gift(.06,.03,.5,.53,pine)
    elif kind=='truck':
        box((0,0,.30),(1.45,.64,.20),dark)
        box((-.25,0,.64),(.82,.65,.62),pine,.07)
        box((.44,0,.49),(.55,.65,.36),red,.095)
        box((.41,0,.75),(.34,.58,.34),red,.082)
        band((.43,-.316,.77),.24,.20,tan)
        for xx in (-.44,.45):
            for yy in (-.36,.36):cyl((xx,yy,.22),.16,.10,dark,axis=(0,1,0),b=.03);cyl((xx,yy*1.19,.22),.064,.035,gold,axis=(0,1,0))
    elif kind.startswith('bat-'):
        i=int(kind[4:]); col=[tan,'#DDAB74',cobalt,gold,pine, orange][i]
        shaft=cyl((.0,0,.60),.082,1.14,col,r2=.184,b=.052);shaft.rotation_euler[1]=-.61
        h=cyl((.27,0,.18),.096,.18,gold if i>=3 else dark,b=.039);h.rotation_euler[1]=-.61
        if i: 
            for j in range(i):ball((-.21+.045*j,-.141,.94-j*.075),(.045,.035,.060),gold if i!=3 else red)
    elif kind.startswith('skin-'):
        board_plate(z=.6,s=1.07,c=[cobalt,pine,red,dark,orange][int(kind[5:])])
    elif kind.startswith('decor-'):
        i=int(kind[6:]); col=[red,pine,orange,cobalt,gold][i%5]; variant=i//5
        if variant==0:gift(col=col,ribbon=gold if i%2==0 else cream)
        if variant==1:ball((0,0,.53),(.37,.33,.40),col);cyl((0,0,.94),.107,.13,gold);rod([(-.092,0,.985),(-.075,0,1.17),(.075,0,1.17),(.092,0,.985)],gold,.026)
        if variant==2:star((0,0,.59),.42,col);ball((0,-.071,.59),(.14,.075,.14),gold)
        if variant==3:
            box((0,0,.58),(.65,.22,.78),col,.14);box((0,-.121,.58),(.55,.04,.68),cream,.10);star((0,-.155,.59),.26,col)
    elif kind.startswith('obstacle-'):
        i=int(kind[9:])
        if i in (0,2,4):character(('stakeholder','snowman','analyst')[i//2])
        elif i==1:
            ball((0,0,.38),(.34,.24,.27),dark);ball((.22,0,.49),(.19,.21,.17),red)
            for k in (-1,1):
                for j in range(3):line((-.22+j*.165,0,.31),(-.27+j*.168,k*.31,.07),.037,dark)
            for yy in (-.098,.098):ball((.343,yy,.527),(.047,.031,.041),gold,.44)
        elif i in (3,6):
            for j in range(3):
                x=-.24+j*.24; a=box((x,0,.22+j*.141),(.51,.42,.49+j*.17),dark if i==3 else blue,.085,rot=j*.4)
                box((x,-.214,.22+j*.15),(.25,.035,.047),orange if i==3 else cadet,.019)
        else:
            for j in range(4):
                box((-.40+j*.26,0,.31),(.22,.33,.50+((j+i)%2)*.37),tan if i==7 else dark,.037)
                box((-.40+j*.26,-.188,.38),(.15,.040,.085),red,.024)
            box((0,0,.13),(1.13,.33,.17),snow,.047)
    elif kind.startswith('station-'):
        i=int(kind[8:]); col=[red,pine,cobalt,tan,cadet][i%5]
        box((0,0,.10),(1.12,.84,.19),blue,.078)
        box((0,0,.41),(.84,.62,.58),col,.091)
        roof(0,0,.68,.99,.73,.24,dark)
        roof(0,0,.72,1.05,.78,.25,snow,.07)
        band((0,-.322,.484),.26,.24,tan)
        var=i//5
        if var==1:
            cyl((.32,.13,.90),.075,.54,col)
            cyl((.32,.13,1.183),.095,.095,snow)
        if var>=2:
            box((-.38,-.24,.42),(.47,.40,.36),col,.05)
            box((-.38,-.24,.63),(.53,.46,.085),snow,.035)
            lantern(.48,-.17,.15,.52)
    elif kind=='trophy':
        cyl((0,0,.106),.31,.212,dark,b=.046);cyl((0,0,.25),.09,.25,gold)
        cyl((0,0,.61),.17,.58,gold,r2=.37,b=.046)
        for k in (-1,1):rod([(k*(.24+.19*sin(j/10*pi)),0,.46+.43*j/10) for j in range(11)],gold,.045)
        star((0,-.29,.632),.153,orange)
    elif kind.startswith('badge-'):
        i=int(kind[6:]); col=[red,pine,cobalt,tan,cadet,orange][i//4]
        cyl((0,0,.58),.448,.167,dark,axis=(0,-1,0),b=.040,verts=8)
        cyl((0,-.105,.58),.382,.052,col,axis=(0,-1,0),b=.022,verts=8)
        j=i%4
        if j==0:star((0,-.156,.60),.235,gold)
        elif j==1:
            box((0,-.168,.600),(.395,.08,.28),snow,.055)
            box((0,-.214,.600),(.068,.025,.289),gold,.011)
            box((0,-.217,.612),(.399,.025,.065),gold,.011)
        elif j==2:
            line((-.15,-.155,.587),(-.054,-.168,.483),.056,snow)
            line((-.054,-.168,.483),(.187,-.168,.747),.056,snow)
        else:
            for k in range(3):box((-.152+k*.152,-.17,.51+k*.09),(.084,.072,.19+k*.15),gold,.029)
    else: raise ValueError(kind)

PEOPLE=['santa','elf','designer','developer','analyst','stakeholder','support','courier','test-elf','conductor','snowman','reindeer']
HOUSES=['santa-hq','ux-station','factory','airfield','production']
SCENES=['santa-office','ux-railway','factory-floor']
MORE=['coin','gift','plane','pine','lantern','cloud','wreath','snowbank','stone','garland','star','coffee','spring','shield','sleigh','truck','trophy']
KINDS=['world']+HOUSES+['tree-'+str(i) for i in range(5)]+PEOPLE+['train','wagon','conveyor','packager']+SCENES+MORE+['biome-'+str(i) for i in range(7)]+['bat-'+str(i) for i in range(6)]+['skin-'+str(i) for i in range(5)]+['decor-'+str(i) for i in range(20)]+['badge-'+str(i) for i in range(24)]+['station-'+str(i) for i in range(15)]+['obstacle-'+str(i) for i in range(9)]

def render(name,out):
    s,cam=setscene()
    if name=='world':
        world(cam); w,h=1440,900;s.cycles.samples=38
    elif name in HOUSES:
        home(name);camsetup(cam,(0,0,1.22),4.25);w,h=512,480
    elif name.startswith('tree-'):
        stage=int(name[-1]);tree(stage=stage);camsetup(cam,(0,0,1.22),3.31);w,h=385,420
    elif name in PEOPLE:
        character(name);camsetup(cam,(0,0,.70),1.71 if name not in ('reindeer','snowman') else 2.01,(.38,-1,.40));w,h=294,322
    elif name in ('train','wagon'):
        loco(name);camsetup(cam,(0,0,.61),2.50,(.48,-1,.52));w,h=420,270
    elif name in ('conveyor','packager'):
        machinery(name);camsetup(cam,(0,0,.52),3.40 if name=='conveyor' else 2.00);w,h=420,250 if name=='conveyor' else 350
    elif name in SCENES:
        scene(name,cam);w,h=920,420;s.cycles.samples=30
    elif name.startswith('biome-'):
        biome(int(name[-1]),cam);w,h=1040,480;s.cycles.samples=30
    else:
        prop(name)
        camsetup(cam,(0,0,.53),1.84,(.43,-1,.39));w,h=240,240
        if name.startswith(('badge-','decor-','station-','bat-','skin-','obstacle-')):w=h=174;s.cycles.samples=23
    s.render.resolution_x=w;s.render.resolution_y=h
    s.render.filepath=str(out/(name+'.png'));bpy.ops.render.render(write_still=True)
    print('PAIT_RENDER',name,w,h,flush=True)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out=Path(args[0] if args else '/tmp/pait-art-renders');out.mkdir(parents=True,exist_ok=True)
for name in args[1:] or KINDS:render(name,out)
