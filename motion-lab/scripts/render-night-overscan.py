"""Render the existing approved PAIT scene beyond the old sides.

Launch in Blender 5.3 with the approved-look-proof .blend, then this script.
Use PLAN=wide or tall and STARS=36 or 0, in separate processes to
release scene memory between views. The shipping outer crop uses
RES_PERCENT=50 SAMPLES=16 MIN_SAMPLES=6; pack-night-overscan.py
blends it with the original high-detail central plate.
The original reference pixel coordinates remain valid after adding the
overscan offsets: wide (+220,+145), tall (+210,+505).
"""
from pathlib import Path
import bpy
import os
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

scene = bpy.context.scene
out = Path(os.environ["OUTPUT"]).resolve()
out.mkdir(parents=True, exist_ok=True)
plan = os.getenv("PLAN", "wide")
old_w, old_h, old_ortho, w, h, samples = {
    "wide": (1640, 1025, 37, 2080, 1315, 32),
    "tall": (750, 1690, 72, 1170, 2700, 24),
}[plan]
scene.frame_set(49)
scene.render.resolution_percentage = 100
scene.render.use_border = scene.render.use_crop_to_border = False
scene.render.resolution_x, scene.render.resolution_y = old_w, old_h
scene.camera.data.ortho_scale = old_ortho
reference = []
for p in ((0,0,0), (1,0,0), (0,1,0), (0,0,1)):
    uv = world_to_camera_view(scene, scene.camera, Vector(p))
    reference.append((uv.x*old_w,(1-uv.y)*old_h))
scene.render.resolution_x, scene.render.resolution_y = w,h
scene.camera.data.ortho_scale *= max(w,h)/max(old_w,old_h)
for p, old in zip(((0,0,0), (1,0,0), (0,1,0), (0,0,1)), reference):
    uv = world_to_camera_view(scene, scene.camera, Vector(p))
    predicted = (old[0]+(w-old_w)/2, old[1]+(h-old_h)/2)
    assert abs(uv.x*w-predicted[0])<.001 and abs((1-uv.y)*h-predicted[1])<.001
scene.render.resolution_percentage = int(os.getenv("RES_PERCENT","100"))
scene.render.threads_mode = "FIXED"
scene.render.threads = int(os.getenv("THREADS", "3"))
scene.cycles.samples = int(os.getenv("SAMPLES",samples))
scene.cycles.adaptive_min_samples = int(os.getenv("MIN_SAMPLES","8"))
scene.cycles.adaptive_threshold = float(os.getenv("NOISE",".054"))
scene.cycles.use_denoising = True
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.use_motion_blur = False
scene.render.use_persistent_data = False

def exclude(root):
    for c in root.children:
        if c.name.startswith(("03 • residents on their way", "Foreground snowball", "Meadow snowman",
                              "53.2 | Recessed hoof travel", "PAIT relief • walking signature deer")):
            c.exclude = True
        else:
            exclude(c)

terrain = bpy.data.objects["Winter valley / same camera as city"]
terrain.hide_render = False
for rig in [bpy.data.objects[f"Train rig • {i}"] for i in range(4)]:
    rig.hide_render = True
    for o in rig.children_recursive: o.hide_render = True
for obj in scene.objects:
    if obj.name.startswith("Steam from stack"): obj.hide_render = True
for star in map(int, os.getenv("STARS", "36").split(",")):
    layer = scene.view_layers[1 if star==36 else 0]
    bpy.context.window.view_layer = layer
    terrain.hide_set(False)
    for l in scene.view_layers: l.use = l == layer
    exclude(layer.layer_collection)
    if scene.compositing_node_group:
        for node in scene.compositing_node_group.nodes:
            if node.type == "R_LAYERS": node.layer = layer.name
    scene.render.filepath = str(out / f"night-village-53-{'stage3-' if star else ''}{plan}.png")
    print("OVERSCAN", plan, star, w, h, scene.cycles.samples, flush=True)
    bpy.ops.render.render(write_still=True, layer=layer.name)
