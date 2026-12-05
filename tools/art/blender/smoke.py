"""Original geometry smoke test for CORIUM; not approved game art."""
import bpy
from mathutils import Vector
from math import cos, sin, pi, radians, asin
from pathlib import Path
import hashlib
import json
import random
import sys

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
random.seed(1722)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def material(name, color, roughness=.82):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    return m

rock = [material("Sandstone %s" % i, c) for i,c in enumerate([
    (.33,.23,.15),(.45,.32,.21),(.54,.42,.28),(.24,.18,.13)])]
grass = material("Dry olive turf", (.19,.26,.10))
sand = material("Coastal sand", (.58,.46,.32))
ore = material("Violet mineral", (.24,.085,.50), .26)

def stratum(name, xy, radius, levels, seed, mats, sides=11):
    rng = random.Random(seed)
    angles = [2*pi*i/sides+rng.uniform(-.09,.09) for i in range(sides)]
    rad = [rng.uniform(.84,1.16) for _ in angles]
    verts = []
    for z,scale,shift in levels:
        for i,a in enumerate(angles):
            r = radius*scale*rad[i]
            verts.append((xy[0]+shift[0]+r*cos(a),xy[1]+shift[1]+r*sin(a),z))
    faces = [tuple(reversed(range(sides)))]
    for k in range(len(levels)-1):
        a=k*sides;b=(k+1)*sides
        for i in range(sides):
            j=(i+1)%sides
            faces.append((a+i,a+j,b+j,b+i))
    top=(len(levels)-1)*sides
    faces.append(tuple(top+i for i in range(sides)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    for m in mats:
        obj.data.materials.append(m)
    for p in mesh.polygons:
        p.material_index = rng.randrange(min(4,len(mats)))
    mesh.polygons[-1].material_index = len(mats)-1
    return obj

# Intentionally small sample: three different solid cliff silhouettes, turf
# and mineral pieces. This tests geometry/material/alpha, not the 8x8 layout.
stratum("Main eroded cliff", (0,0), 2.35, [
    (0,1.0,(0,0)),(.45,1.04,(.04,0)),(.9,.87,(-.12,.04)),
    (1.55,.94,(-.18,.02)),(2.12,.73,(-.36,.16)),
    (2.28,.69,(-.36,.16))], 1, rock+[grass])
stratum("Broken shoulder", (1.65,.55), .88, [
    (0,1,(0,0)),(.58,1.12,(0,0)),(1.15,.82,(.05,-.03)),
    (1.48,.54,(.08,.02))], 2, rock+[sand], 7)
stratum("Split outcrop",(-1.48,-1.2),.75,[
    (0,1,(0,0)),(.55,1.08,(0,0)),(1.05,.83,(.08,.03)),
    (1.72,.40,(.1,.05))],3,rock+[grass],8)
for i,(x,y) in enumerate([(-.45,.25),(-.15,.5),(-.75,.48)]):
    stratum("Ore shard %02d"%i,(x,y),.13+i*.02,[
        (2.28,1,(0,0)),(2.49+i*.12,.8,(.025,0)),
        (2.62+i*.12,.07,(.045,.02))],12+i,[ore],6)
for i in range(9):
    a=random.uniform(0,2*pi)
    r=random.uniform(2.05,2.8)
    stratum("Loose stone %02d"%i,(r*cos(a),r*sin(a)),random.uniform(.13,.27),
            [(0,1,(0,0)),(.15,.88,(0,0)),(.3,.32,(.03,0))],40+i,rock,6)

# Export an independently editable model as well as the native scene.
meshes=[obj for obj in scene.objects if obj.type=="MESH"]
for obj in meshes: obj.select_set(True)
bpy.context.view_layer.objects.active=meshes[0]
bpy.ops.export_scene.gltf(filepath=str(out/"terrain-smoke.glb"),
                         export_format="GLB",use_selection=True)
for obj in meshes: obj.select_set(False)

world=bpy.data.worlds.new("Neutral environment")
scene.world=world
world.use_nodes=True
world.node_tree.nodes.get("Background").inputs[0].default_value=(.25,.30,.39,1)
world.node_tree.nodes.get("Background").inputs[1].default_value=.35

def area(name, position, energy, color, size):
    data=bpy.data.lights.new(name, "AREA")
    data.energy=energy
    data.color=color
    data.shape="DISK"
    data.size=size
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=position
    obj.rotation_euler=(Vector((0,0,1))-obj.location).to_track_quat("-Z","Y").to_euler()

area("Warm key",(-4,-5,8),1300,(1,.87,.72),5)
area("Cool fill",(4,1,6),550,(.68,.82,1),5)
area("Rim",(0,5,6),750,(1,.91,.76),4)

data=bpy.data.cameras.new("Orthographic camera")
data.type="ORTHO"
data.ortho_scale=8.4
camera=bpy.data.objects.new("Camera",data)
scene.collection.objects.link(camera)
scene.camera=camera
scene.render.engine="CYCLES"
scene.cycles.device="CPU"
scene.cycles.samples=16
scene.cycles.use_denoising=True
scene.render.resolution_x=640
scene.render.resolution_y=480
scene.render.resolution_percentage=100
scene.render.film_transparent=True
scene.render.image_settings.file_format="PNG"
scene.render.image_settings.color_mode="RGBA"
scene.render.image_settings.color_depth="8"
target=Vector((0,0,1.15))
# Match the current 42:23 orthographic world basis at cardinal headings.
elevation=asin(23/42)
def view(i):
    az=radians(45+90*i)
    d=14
    camera.location=target+Vector((d*cos(elevation)*cos(az),d*cos(elevation)*sin(az),d*sin(elevation)))
    camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()

view(0)
scene.render.filepath="//view-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out/"terrain-smoke.blend"))
for i in range(4):
    view(i)
    file=out/("view-%02d.png"%i)
    scene.render.filepath=str(file)
    bpy.ops.render.render(write_still=True)
    # Read back the produced PNG: both actual object and transparent background
    # must be visible, rather than a blank/opaque render.
    im=bpy.data.images.load(str(file),check_existing=False)
    w,h=im.size
    assert (w,h)==(640,480) and im.channels==4
    alphas=[im.pixels[(y*w+x)*4+3] for y in range(0,h,12) for x in range(0,w,12)]
    assert min(alphas)<.05 and max(alphas)>.95, "Blank or nontransparent render"
    assert sum(a>.5 for a in alphas)>40, "Insufficient rendered silhouette"
    bpy.data.images.remove(im)
manifest={
    "kind":"technical-smoke-test-not-approved-art",
    "blender":bpy.app.version_string,
    "projection":{"type":"orthographic","vertical_ratio":23/42,
                  "azimuth_degrees":[45,135,225,315],"resolution":[640,480]},
    "mesh_count":len(meshes),
    "source":"Original scripted geometry and materials; no external assets",
    "files":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(out.iterdir()) if p.is_file()}
}
(out/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
print("CORIUM BLENDER SMOKE PASS",json.dumps({"version":manifest["blender"],"meshes":len(meshes),"views":4}))
