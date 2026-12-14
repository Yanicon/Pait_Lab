"""PAIT Lab • Ember. Deterministic Cycles/CPU artwork for the course index.

Run from motion-lab with Blender 5.3.x and ffmpeg on PATH:
  blender -b --factory-startup --python-exit-code 1 -P scripts/render-course-cover.py -- /tmp/pait-ember
Optional second argument: 'hero' (120 frames + poster), 'covers' (six topic covers),
'test' (two hero poses only) or a topic ID such as 'basics'.
The working folder holds intermediate PNGs.
Set PAIT_INTER_BOLD to the path to Inter Bold (OFL), with Cyrillic glyphs.
The two Poly Haven CC0 data maps are shipped under scripts/materials.
Neither the blue base color nor third-party 3D geometry is used.
"""
from math import sin, cos, pi, tau
from pathlib import Path
from shutil import copyfile
import subprocess
import sys
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
work = Path(args[0]).resolve()
mode = args[1] if len(args) > 1 else 'all'
public = Path(__file__).resolve().parents[1] / 'public' / 'editorial'
work.mkdir(exist_ok=True, parents=True)
(public / 'ember').mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 12
sc.cycles.adaptive_threshold = .08
sc.cycles.adaptive_min_samples = 5
sc.cycles.max_bounces = 4
sc.cycles.diffuse_bounces = 2
sc.cycles.glossy_bounces = 3
sc.cycles.sample_clamp_indirect = 3
sc.cycles.use_denoising = True
sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
sc.cycles.denoising_prefilter = 'ACCURATE'
sc.cycles.denoising_use_gpu = False
sc.render.use_persistent_data = True
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGB'
sc.render.image_settings.compression = 12
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = .14
sc.world = bpy.data.worlds.new('Studio • black velvet')
sc.world.color = (.055, .046, .044)
print('PAIT Lab • Ember •', bpy.app.version_string, sc.render.engine, flush=True)


def linear(hexcode):
    return tuple((int(hexcode[i:i+2], 16) / 255) ** 2.2 for i in (0, 2, 4))


def material(name, tint, metallic=0, rough=.35, glow=0, coat=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF').inputs
    p['Base Color'].default_value = (*linear(tint), 1)
    p['Metallic'].default_value = metallic
    p['Roughness'].default_value = rough
    p['Coat Weight'].default_value = coat
    p['Coat Roughness'].default_value = .18
    if glow:
        p['Emission Color'].default_value = (*linear(tint), 1)
        p['Emission Strength'].default_value = glow
    return m


coal = material('Graphite', '242324', .56, .34)
soft = material('Smoked ceramic', '373333', .32, .38, coat=.22)
shadow = material('Vulcanite', '0F0E0E', .15, .46)
steel = material('Titanium', '55504E', .8, .26)
brass = material('Champagne', 'B2977A', .85, .23)
copper = material('Satin copper', 'AD542D', .76, .28, coat=.16)
oxide = material('Oxide', '5C2213', .7, .31)
amber = material('Amber diode', 'FF570D', .15, .29, 4)
cream = material('Porcelain', 'FFE5C8', .2, .26, .85)
shell = material('Vermilion enamel', 'DB5C24', .38, .25, coat=.48)
accent = material('Lit orange', 'FF8C37', .2, .25, 2.8)


def finish(o, mat, parent=None, edge=0):
    o.data.materials.append(mat)
    if parent:
        o.parent = parent
    if o.type == 'MESH' and edge:
        for p in o.data.polygons:
            p.use_smooth = True
        b = o.modifiers.new('Rolled rim', 'BEVEL')
        b.width, b.segments = edge, 5
        b.harden_normals = True
        n = o.modifiers.new('Flat faces', 'WEIGHTED_NORMAL')
        n.keep_sharp = True
    return o


def group(loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new('Assembly', None)
    sc.collection.objects.link(o)
    o.location = loc
    o.parent = parent
    return o


def disc(p, r, h, m, edge=.03, parent=None, vertices=128):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=r, depth=h, location=p)
    return finish(bpy.context.object, m, parent, min(edge, h * .46))


def prism(verts, p, depth, m, edge=.02, parent=None):
    # CCW perimeter with planar caps. XY corners can be much rounder than the bevel.
    n = len(verts)
    if sum(verts[i][0] * verts[(i + 1) % n][1] - verts[i][1] * verts[(i + 1) % n][0]
           for i in range(n)) < 0:
        verts = list(reversed(verts))
    mesh = bpy.data.meshes.new(m.name)
    mesh.from_pydata([(x, y, z) for z in (-depth / 2, depth / 2) for x, y in verts], [],
                     [tuple(reversed(range(n))), tuple(range(n, 2 * n))] +
                     [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)])
    o = bpy.data.objects.new(m.name, mesh)
    sc.collection.objects.link(o)
    o.location = p
    return finish(o, m, parent, min(edge, depth * .46))


def rect(p, w, h, depth, m, radius=.1, edge=.02, parent=None, angle=0):
    r = min(radius, w * .499, h * .499)
    pts = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for j in range(9):
            a = (i + j / 8) * pi / 2
            pts.append((sx * (w / 2 - r) + r * cos(a), sy * (h / 2 - r) + r * sin(a)))
    o = prism(pts, p, depth, m, edge, parent)
    o.rotation_euler.z = angle
    return o


def sphere(p, r, m, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=r, location=p)
    o = bpy.context.object
    for polygon in o.data.polygons:
        polygon.use_smooth = True
    return finish(o, m, parent)


def pipe(points, radius, m, parent=None, loop=False):
    data = bpy.data.curves.new('Light guide', 'CURVE')
    data.dimensions = '3D'
    data.bevel_depth = radius
    data.bevel_resolution = 4
    data.use_fill_caps = True
    spline = data.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for pt, xyz in zip(spline.points, points):
        pt.co = (*xyz, 1)
    spline.use_cyclic_u = loop
    o = bpy.data.objects.new(m.name, data)
    sc.collection.objects.link(o)
    return finish(o, m, parent)


def ring(p, r, thickness, m, parent=None, start=0, sweep=tau):
    n = 140
    return pipe([(p[0] + r * cos(start + i * sweep / n), p[1] + r * sin(start + i * sweep / n), p[2])
                 for i in range(n + int(sweep < tau))], thickness, m, parent, sweep >= tau)


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat('-Z', 'Y').to_euler()


def softbox(p, width, height, power, color, target=(0, 0, .4)):
    bpy.ops.object.light_add(type='AREA', location=p)
    light = bpy.context.object
    light.data.shape = 'RECTANGLE'
    light.data.size, light.data.size_y = width, height
    light.data.energy = power
    light.data.color = color
    aim(light, target)
    return light


def studio(width, height, extent, angle, elevation, focus):
    sc.render.resolution_x, sc.render.resolution_y = width, height
    softbox((-4, -.8, 6), 4, 5, 550, (1, .9, .8))
    softbox((-2, 5, 2.5), 5, .8, 420, (1, .61, .38))
    softbox((5, 1, 3.5), 1, 5, 540, (1, .36, .12))
    softbox((1, -5, 2), 5, 4, 94, (.89, .93, 1))
    bpy.ops.object.camera_add(location=(sin(angle) * 10, -cos(angle) * 10, elevation + focus))
    sc.camera = bpy.context.object
    sc.camera.data.type = 'ORTHO'
    sc.camera.data.ortho_scale = extent
    aim(sc.camera, (0, 0, focus))
    rect((0, 0, -.5), 32, 32, .9, shadow)


def render(name):
    sc.render.filepath = str(work / (name + '.png'))
    bpy.ops.render.render(write_still=True)


def webp(name, path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(work / (name + '.png')),
                    '-c:v', 'libwebp', '-quality', '90', str(path)], check=True)


def play(parent, z, k=1, m=cream):
    a = [(-.38, .54), (-.38, -.54), (.56, 0)]
    poly = []
    for i, (x, y) in enumerate(a):
        e, f = a[i-1], a[(i+1) % 3]
        for j in range(10):
            t = j / 9
            poly.append(tuple(k * (v + .14 * ((1-t)**2 * (e[d] - v) + t*t * (f[d] - v)))
                              for d, v in enumerate((x, y))))
    prism(poly, (0, 0, z + .032), .055, m, .023, parent)


def charcoal_212121():
    # IEC 61966-2-1 sRGB transfer, not a grayscale 0.13 in linear space.
    srgb = 33 / 255
    return ((srgb + .055) / 1.055) ** 2.4


def graphite_material(name, metallic, rough, coat=0):
    m = material(name, '212121', metallic, rough, coat=coat)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (
        charcoal_212121(), charcoal_212121(), charcoal_212121(), 1)
    return m


def gunmetal():
    # The neutral base receives *only* microstructure from Poly Haven, not the
    # blue diffuse texture. Map the unbroken panel between the two welds.
    m = graphite_material('Graphite • satin', .59, .34, coat=.14)
    tree = m.node_tree
    p = tree.nodes['Principled BSDF']
    maps = {}
    for kind in ('rough', 'nor_gl'):
        texture = tree.nodes.new('ShaderNodeTexImage')
        path = Path(__file__).parent / 'materials' / f'blue_metal_plate_{kind}_1k.jpg'
        texture.image = bpy.data.images.load(str(path))
        texture.image.colorspace_settings.name = 'Non-Color'
        maps[kind] = texture.outputs['Color']
    rough = tree.nodes.new('ShaderNodeMapRange')
    for key, v in [('From Min', .10), ('From Max', .44), ('To Min', .29), ('To Max', .44)]:
        rough.inputs[key].default_value = v
    tree.links.new(maps['rough'], rough.inputs['Value'])
    tree.links.new(rough.outputs['Result'], p.inputs['Roughness'])
    normal = tree.nodes.new('ShaderNodeNormalMap')
    normal.inputs['Strength'].default_value = .17
    tree.links.new(maps['nor_gl'], normal.inputs['Color'])
    tree.links.new(normal.outputs['Normal'], p.inputs['Normal'])
    return m


def brushed_plate(parent, graphite):
    plate = rect((0, 0, 0), 4.96, 1.48, .255, graphite, .74, .109, parent)
    mesh = plate.data
    uv = mesh.uv_layers.new(name='Metal')
    for loop in mesh.loops:
        x, y, z = mesh.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (.537 + .082 * x, .48 + .082 * (y + .44 * z))
    return plate


def spot(position, at, power, color, spread, radius):
    bpy.ops.object.light_add(type='SPOT', location=position)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.color = color
    lamp.data.shadow_soft_size = radius
    lamp.data.spot_size = spread
    lamp.data.spot_blend = .94
    aim(lamp, at)
    return lamp


def hero():
    # 12 matching keys on the same upright wheel. At the end of one pitch
    # every key is exactly where its neighbour started, including the lighting.
    import os
    font = bpy.data.fonts.load(os.getenv('PAIT_INTER_BOLD',
        '/usr/share/fonts/truetype/artifacts/inter/Inter_700Bold.ttf'))
    sc.render.resolution_x, sc.render.resolution_y = 720, 416
    sc.cycles.samples = 8
    sc.cycles.denoising_prefilter = 'FAST'
    sc.cycles.adaptive_min_samples = 4
    sc.cycles.max_bounces = 2
    sc.world.color = (charcoal_212121(),) * 3
    bpy.ops.object.camera_add(location=(0, -13.1, 0))
    sc.camera = bpy.context.object
    sc.camera.data.lens = 53
    aim(sc.camera, (0, 0, 0))
    # A quiet backdrop masks the return arc of the reel, not the descending face.
    backdrop = graphite_material('Cyclorama', 0, .64)
    # Give the photographed backdrop a neutral floor without brightening or
    # recoloring the keys. The separate backdrop lamp still shapes the gradient.
    tree = backdrop.node_tree
    surface = tree.nodes['Principled BSDF']
    surface.inputs['Emission Color'].default_value = (charcoal_212121(),) * 3 + (1,)
    camera_floor = tree.nodes.new('ShaderNodeMath')
    camera_floor.operation = 'MULTIPLY'
    camera_floor.inputs[1].default_value = 1.55
    path = tree.nodes.new('ShaderNodeLightPath')
    tree.links.new(path.outputs['Is Camera Ray'], camera_floor.inputs[0])
    tree.links.new(camera_floor.outputs[0], surface.inputs['Emission Strength'])
    wall = rect((0, 4.35, 0), 52, 48, .2, backdrop, .14)
    wall.rotation_euler.x = pi/2
    # The backdrop has its own lamp, aimed away from the keys.
    spot((0, .7, -1.6), (0, 4.35, -1.4), 1840, (1, 1, 1), 2.45, .6)
    spot((-3.9, -2.02, 1.35), (-1.46, 0, -.26), 2090, (1, 1, 1), 1.65, 1.14)
    orange = spot((3.55, -3.1, .45), (2.05, 0, -.45), 1090, (1, .30, .085), .91, .47)
    accent_surfaces = bpy.data.collections.new('Orange spotlight • button surfaces only')
    orange.light_linking.receiver_collection = accent_surfaces
    softbox((0, -4.1, 1.5), 4.9, 2.8, 26, (1, 1, 1), (0, 0, -.12))
    keys = []
    count = 12
    porcelain = material('Etched type', 'B5B5B5', .28, .32)
    charcoal = gunmetal()
    # A single geometry and label language, instanced around the shaft.
    for j in range(count):
        root = group()
        keys.append(root)
        accent_surfaces.objects.link(brushed_plate(root, charcoal))
        glyph = group((-1.44, 0, .147), root)
        play(glyph, 0, .746, porcelain)
        bpy.ops.object.text_add(location=(.53, 0, .15))
        label = bpy.context.object
        label.parent = root
        label.data.body = 'Учиться'
        label.data.font = font
        label.data.align_x = 'CENTER'
        label.data.align_y = 'CENTER'
        label.data.size = 1.0
        label.data.space_character = .99
        label.data.extrude = .029
        label.data.bevel_depth = .007
        label.data.bevel_resolution = 2
        label.data.resolution_u = 6
        label.data.materials.append(porcelain)
        bpy.context.view_layer.update()
        k = 2.68 / label.dimensions.x
        label.scale = (k, k, 1)
    # Render one physical pitch. The front keys have cos(a) > 0;
    # reducing a therefore decreases their world Z and sends them down.
    steps = 30
    for i in ([0, 15] if mode == 'test' else range(steps)):
        for j, root in enumerate(keys):
            a = tau * (j - i / steps) / count
            for child in root.children_recursive:
                child.hide_render = cos(a) < -.24
            root.location = (0, 4.3 * (1 - cos(a)), 3.79 * sin(a))
            root.rotation_euler.x = .93 - .34 * sin(a)
        render(f'frame-{i:03d}')
    if mode == 'test':
        return
    webp('frame-000', public / 'motion-loop.webp')
    # Repeat the exact 30 poses without repeating the endpoint or interpolating glyphs.
    for i in range(steps, steps*4):
        copyfile(work / f'frame-{i%steps:03d}.png', work / f'frame-{i:03d}.png')
    for ext, options in [
        ('mp4', ['-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-movflags', '+faststart']),
        ('webm', ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '23', '-row-mt', '1', '-cpu-used', '2'])
    ]:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '24', '-i',
                        str(work / 'frame-%03d.png'), '-frames:v', str(steps * 4), '-an', '-pix_fmt',
                        'yuv420p', *options, str(public / ('motion-loop.' + ext))], check=True)


if mode in ('all', 'hero', 'test'):
    hero()


# The six topic covers are kept from the original Ember chapter series.
def tile(x, y, z, w, h, m, radius=.14, depth=.22, parent=None):
    rect((x, y, z - depth * .62), w + .04, h + .04, .09, copper, radius, .022, parent)
    return rect((x, y, z), w, h, depth, m, radius, .055, parent)


def icon(kind, x, y, z, k=1, m=cream):
    def stroke(points):
        path = [(x + a*k, y + b*k, z) for a, b in points]
        pipe(path, .084*k, m)
        for p in (path[0], path[-1]):
            sphere(p, .084*k, m)

    if kind == 'heart':
        points = [(.052 * 16 * sin(a)**3, .052 * (13*cos(a) - 5*cos(2*a) -
                   2*cos(3*a) - cos(4*a) + 2.5)) for a in (i*tau/84 for i in range(84))]
    elif kind == 'star':
        points = [(r * cos(a), r * sin(a))
                  for i in range(10) for r, a in [(.92 if i%2 == 0 else .44, pi/2 + i*pi/5)]]
    elif kind == 'bookmark':
        points = [(-.51, .73), (-.51, -.75), (0, -.38), (.51, -.75), (.51, .73)]
    elif kind == 'check':
        stroke([(-.62, .05), (-.16, -.43), (.65, .5)])
        return
    else:
        stroke([(-.65, 0), (.65, 0)])
        stroke([(0, .55), (.65, 0), (0, -.55)])
        return
    prism([(u*k, v*k) for u, v in points], (x, y, z), .23*k, m, .065*k)


def basics():
    for j in range(5):
        x = (j-2)*1.1
        r = (.35, .43, .6, .43, .35)[j]
        y = .55 - .25*(j-2)**2
        disc((x, y, .08), r*1.1, .17, coal)
        ring((x, y, .174), r*.92, .028, amber if j == 2 else brass)
        sphere((x, y, r+.21+.18*(2-abs(j-2))), r, (steel, copper, shell, copper, steel)[j])


def curves():
    tile(0, 0, .12, 5.55, 3.04, coal, .34)
    for j in range(9):
        rect(((j-4)*.54, 0, .232), .015, 2.25, .011, steel, .006, .004)
    for j in range(5):
        rect((0, (j-2)*.55, .232), 4.33, .015, .011, steel, .006, .004)
    def bez(t, p, q):
        return 3*(1-t)**2*t*p + 3*(1-t)*t*t*q + t**3
    def point(t):
        return ((bez(t, .45, .56)-.5)*4.35, (bez(t, 0, 1)-.5)*2.12, .39)
    pipe([point(j/80) for j in range(81)], .076, amber)
    for t in (0, 1):
        sphere(point(t), .163, cream)
    for side in (-1, 1):
        y = side*1.06
        x = side*.24
        pipe([(side*2.18, y, .37), (x, y, .37)], .032, brass)
        disc((x, y, .37), .13, .18, brass)
    sphere(point(.57), .275, shell)


def buttons():
    tile(0, 0, .24, 4.65, 2.12, steel, 1.06, .48)
    rect((0, 0, .5), 4.41, 1.89, .14, shadow, .94)
    rect((0, 0, .58), 4.23, 1.73, .15, oxide, .87)
    x = 1.13
    disc((x, 0, .72), .94, .36, copper, .07)
    ring((x, 0, .86), .85, .038, amber)
    disc((x, 0, .94), .83, .21, shell, .1)
    ring((x, 0, 1.045), .62, .014, brass)
    icon('check', -.93, 0, .75, .83)


def icons():
    k = .72
    for j, name in enumerate(('star', 'heart', 'bookmark')):
        x = (j - 1)*k*2.66
        z = .36 + (.21 if j == 1 else 0)
        tile(x, 0, z, 2.32*k, 2.32*k, soft, .48*k, .36)
        icon(name, x, 0, z+.32, k, shell if name in ('star', 'heart') else cream)


def blocks():
    for j, mat in enumerate((coal, copper, soft)):
        x = (j-1)*.39
        z = .18+j*.43
        tile(x, 0, z, 3.57, 2.1, mat, .27, .23)
    disc((x-.98, .15, z+.26), .42, .28, shell, .09)
    for j in range(2):
        rect((x+.48-j*.2, .28-j*.48, z+.16), 1.65-j*.4, .18, .09, cream if not j else brass)


def transitions():
    for j in range(2):
        x = (j-.5)*3.1
        tile(x, 0, .25, 1.82, 2.8, steel, .21, .4)
        rect((x, 0, .45), 1.61, 2.59, .08, coal, .16)
        if not j:
            for row in range(3):
                rect((x, (1-row)*.73, .56), 1.25, .49, .15, shell if row==1 else brass)
        else:
            disc((x, .31, .62), .55, .26, shell, .08)
            rect((x, -.64, .56), 1.18, .21, .14, cream)
    icon('arrow', 0, 0, .59, .71, accent)


def covers():
    # Also restore the chapter rig when the hero was rendered in the same process.
    sc.world.color = (.055, .046, .044)
    sc.cycles.samples = 12
    sc.cycles.adaptive_min_samples = 5
    sc.cycles.max_bounces = 4
    sc.cycles.denoising_prefilter = 'ACCURATE'
    for chapter in (basics, curves, buttons, icons, blocks, transitions):
        name = chapter.__name__
        if mode not in ('all', 'covers') and name not in mode.split(','):
            continue
        for o in list(sc.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        studio(720, 320, 7.92, -.18 if chapter == curves else .19, 10.1, .38)
        rect((0, 0, -.075), 14, 8, .15, coal, .5, .035)
        for side in (-1, 1):
            for j in range(5):
                x = side * (3.3+j*.24)
                rect((x, 0, .012), .098, 4.4, .03, shadow, .049)
                rect((x+.033, 0, .027), .011, 4.28, .008, steel, .004)
        chapter()
        render(name)
        webp(name, public / 'ember' / (name + '.webp'))


if mode not in ('hero', 'test'):
    covers()
