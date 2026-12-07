"""Re-render the exact v015 independent model kits at 288px output,
retaining their world size and camera foot anchor. No raster enlargement."""
import bpy,sys,math,json,hashlib
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
from pathlib import Path
from math import sin,cos,pi,sqrt,asin
src,raw=map(Path,sys.argv[sys.argv.index("--")+1:])
raw.mkdir(parents=True,exist_ok=True)
m=json.loads((src/"manifest.json").read_text())
assert hashlib.sha256((src/"coastal-props-v015.blend").read_bytes()).hexdigest()==m["files"]["coastal-props-v015.blend"]
scene=bpy.context.scene;cam=scene.camera;P=42*sqrt(2);elev=asin(23/42)
assert cam.data.type=="ORTHO" and abs(cam.data.ortho_scale-144/P)<1e-5
kits={name:bpy.data.collections[name] for name in m["prop_models"]["assets"]}
# Existing geometry (faceted deposits, armor, box rails and fractured boulder)
# receives real high-resolution material/shadow sampling.
for name in ("Weathered steel grey","Worn nickel edges","Olive cargo armor","Rough coastal concrete"):
    mat=bpy.data.materials.get(name)
    if not mat or not mat.use_nodes:continue
    for node in mat.node_tree.nodes:
        if node.type=="BUMP":node.inputs["Strength"].default_value=.36;node.inputs["Distance"].default_value=.017
scene.render.resolution_x=288;scene.render.resolution_y=288;scene.render.resolution_percentage=100
scene.render.film_transparent=True;scene.render.use_border=False
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
scene.cycles.samples=36;scene.cycles.use_denoising=True;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.025
for name,c in kits.items():
    for other in kits.values():other.hide_render=(other!=c)
    for i in range(8):
        az=pi/4+i*pi/4;direction=Vector((cos(elev)*cos(az),cos(elev)*sin(az),sin(elev)))
        cam.rotation_euler=(-direction).to_track_quat("-Z","Y").to_euler()
        up=cam.rotation_euler.to_matrix()@Vector((0,1,0));cam.location=direction*8+up*(28/P)
        bpy.context.view_layer.update()
        p=world_to_camera_view(scene,cam,Vector((0,0,0)))
        assert abs(p.x*288-144)<.002 and abs((1-p.y)*288-200)<.002
        scene.render.filepath=str(raw/f"{name}-{i:02d}.png");bpy.ops.render.render(write_still=True)
    print("HD PROPS",name,flush=True)
