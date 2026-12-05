"""Render approved scene geometry with the review grid hidden, no gameplay edits."""
import bpy,sys,json
from pathlib import Path
from mathutils import Vector
from math import sin,cos,asin,radians
out=Path(sys.argv[sys.argv.index("--")+1]);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assert bpy.app.version_string.startswith("4.5.16")
grid=bpy.data.collections["04 | Review-only tactical lines"]
sea=bpy.data.collections["05 | Review-only sea"]
grid.hide_render=True
sea.hide_render=True
tiles=[o for o in scene.objects if o.name.startswith("Tile_")]
assert len(tiles)==64
camera=scene.camera
assert camera.data.type=="ORTHO"
assert abs(camera.data.ortho_scale-1120/(42*2**.5))<1e-4
assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
scene.render.film_transparent=True
scene.render.image_settings.file_format="PNG"
scene.render.image_settings.color_mode="RGBA"
scene.render.image_settings.color_depth="8"
elev=asin(23/42);target=Vector((0,0,0))
for i in range(4):
    az=radians(45+90*i);d=30
    camera.location=target+Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath=str(out/("clean-%02d.png"%i))
    bpy.ops.render.render(write_still=True)
print("Four clean original terrain views rendered without grid or sea.")
