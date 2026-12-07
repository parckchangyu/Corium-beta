"""Re-render the v021 native Blender master with the connected painted
floor. 16 real headings; fixed 4 HD, intermediate 12 native 1680x1200.
No new collisions, no geometry displacement, no warped screenshot."""
from pathlib import Path
import bpy,sys,json,hashlib,struct,math
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
import numpy as np
src,art,raw=map(Path,sys.argv[sys.argv.index("--")+1:][:3]);quarter=int(sys.argv[-1])
assert quarter in range(4);raw.mkdir(parents=True,exist_ok=True)
m=json.loads((src/"heading.json").read_text())
assert m["heading"]==0 and m["resolution"]==[2240,1600]
for name,sha in m["files"].items():assert hashlib.sha256((src/name).read_bytes()).hexdigest()==sha,name
scene=bpy.context.scene;cam=scene.camera;assert bpy.app.version_string.startswith("4.5.16") and cam.data.type=="ORTHO"
assert abs(cam.data.ortho_scale-1120/(42*math.sqrt(2)))<1e-4
grid=bpy.data.collections["15 | Review-only conformal tactical grid"];grid.hide_render=True
sea=bpy.data.collections["05 | Review-only sea"]
field=bpy.data.objects["V013 shared sloped 8x8 render surface"];shell=bpy.data.objects["Single eroded island shell"]
originals=sorted((o for o in scene.objects if o.type=="MESH"),key=lambda o:o.name)
def digest():
    h=hashlib.sha256()
    for o in originals:
        h.update(o.name.encode());h.update(struct.pack("<16d",*(x for row in o.matrix_world for x in row)))
        for v in o.data.vertices:h.update(struct.pack("<3d",*v.co))
        for p in o.data.polygons:h.update(struct.pack("<I",len(p.vertices)));h.update(struct.pack("<"+"I"*len(p.vertices),*p.vertices))
    return h.hexdigest()
before=digest();assert len(field.data.vertices)==9409 and sum(o.name.startswith("Tile_") for o in originals)==64
plan=json.loads((art/"floor-plan.json").read_text());assert len(plan["cells"])==64
# Retain physical v021 illumination, real scanned material normals and
# the actual v017 edge context; painted color blends into the shell.
mat=field.data.materials[0];assert mat.name.startswith("V021 HD field")
n,l=mat.node_tree.nodes,mat.node_tree.links;b=n.get("Principled BSDF")
old=b.inputs["Base Color"].links[0].from_socket
g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
v=n.new("ShaderNodeVectorMath");v.operation="ADD";v.inputs[1].default_value=(4,4,0);l.new(p,v.inputs[0])
uv=n.new("ShaderNodeVectorMath");uv.operation="SCALE";uv.inputs["Scale"].default_value=.125;l.new(v.outputs[0],uv.inputs[0])
def tex(name,noncolor=False):
    im=bpy.data.images.load(str(art/name),check_existing=False)
    if noncolor:im.colorspace_settings.name="Non-Color"
    im.pack();t=n.new("ShaderNodeTexImage");t.image=im;t.interpolation="Linear";t.extension="EXTEND";l.new(uv.outputs[0],t.inputs["Vector"]);return t.outputs["Color"]
def mathn(op,a,c):
    q=n.new("ShaderNodeMath");q.operation=op
    for x,y in ((a,q.inputs[0]),(c,q.inputs[1])):
        if isinstance(x,(int,float)):y.default_value=x
        else:l.new(x,y)
    return q.outputs[0]
split=n.new("ShaderNodeSeparateXYZ");l.new(p,split.inputs[0])
d=mathn("SUBTRACT",4,mathn("MAXIMUM",mathn("ABSOLUTE",split.outputs["X"],0),mathn("ABSOLUTE",split.outputs["Y"],0)))
# At the outermost edge the original continuous sand/rock transition
# wins; inside .22 world units the painted illustration carries color.
edge=n.new("ShaderNodeMapRange");edge.clamp=True;edge.interpolation_type="SMOOTHSTEP";l.new(d,edge.inputs["Value"]);edge.inputs["From Min"].default_value=.025;edge.inputs["From Max"].default_value=.30;edge.inputs["To Min"].default_value=0;edge.inputs["To Max"].default_value=.82
paint=tex("floor-v022.png")
mix=n.new("ShaderNodeMixRGB");l.new(edge.outputs["Result"],mix.inputs[0]);l.new(old,mix.inputs[1]);l.new(paint,mix.inputs[2]);l.new(mix.outputs[0],b.inputs["Base Color"])
relief=tex("floor-v022-relief.png",True)
bump=n.new("ShaderNodeBump");bump.inputs["Strength"].default_value=.17;bump.inputs["Distance"].default_value=.013;l.new(relief,bump.inputs["Height"])
if b.inputs["Normal"].is_linked:l.new(b.inputs["Normal"].links[0].from_socket,bump.inputs["Normal"])
l.new(bump.outputs["Normal"],b.inputs["Normal"])
scene.frame_set(1);scene.render.use_border=False;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
scene.render.engine="CYCLES";scene.cycles.device="CPU";scene.cycles.samples=20;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.045;scene.cycles.use_denoising=True
WATER=-1.03;elev=math.asin(23/42)
for o in sea.all_objects:
    if any(s in o.name.lower() for s in ("surf rim","surf ripples")):o.hide_render=True
# Actual camera-only depth cut; identical waterline to v021.
me=bpy.data.meshes.new("V022 camera waterline clip");me.from_pydata([(-80,-80,WATER),(80,-80,WATER),(80,80,WATER),(-80,80,WATER)],[],[(0,1,2,3)]);me.update()
clip=bpy.data.objects.new("V022 camera waterline holdout",me);scene.collection.objects.link(clip)
hm=bpy.data.materials.new("V022 water plane camera holdout");hm.use_nodes=True;nn=hm.node_tree.nodes;nn.clear();h=nn.new("ShaderNodeHoldout");o=nn.new("ShaderNodeOutputMaterial");hm.node_tree.links.new(h.outputs[0],o.inputs["Surface"]);me.materials.append(hm)
for name in ("visible_shadow","visible_diffuse","visible_glossy","visible_transmission","visible_volume_scatter"):setattr(clip,name,False)
def view(index):
    a=math.pi/4+index*math.tau/16;d=30
    cam.location=Vector((d*math.cos(elev)*math.cos(a),d*math.cos(elev)*math.sin(a),d*math.sin(elev)))
    cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler();bpy.context.view_layer.update()
for index in range(quarter*4,quarter*4+4):
    folder=raw/f"view-{index:02d}";folder.mkdir(exist_ok=True)
    W,H=(2240,1600) if index%4==0 else (1680,1200)
    scene.render.resolution_x=W;scene.render.resolution_y=H;view(index)
    if index%4:
        # The sea base is genuinely rendered at the transit camera, not
        # reused from a different orientation. Smaller texture for water.
        sea.hide_render=False;clip.hide_render=True;scene.render.film_transparent=False
        scene.render.resolution_x=840;scene.render.resolution_y=600;scene.cycles.samples=14
        scene.render.filepath=str(folder/"sea.png");bpy.ops.render.render(write_still=True)
        scene.render.resolution_x=W;scene.render.resolution_y=H;scene.cycles.samples=20
    sea.hide_render=True;clip.hide_render=False;scene.render.film_transparent=True
    scene.render.filepath=str(folder/"land.png");bpy.ops.render.render(write_still=True)
    # The exact projected field triangles are used to update only the
    # painted board in the four fixed HD images. Their outer pixels and
    # existing twelve-phase wind patches stay byte-identical in appearance.
    points=[]
    for vtx in field.data.vertices:
        q=world_to_camera_view(scene,cam,field.matrix_world@vtx.co);points.append(((1-q.x)*W,(1-q.y)*H))
    field.data.calc_loop_triangles()
    np.savez_compressed(folder/"field.npz",points=np.array(points,np.float32),triangles=np.array([list(t.vertices) for t in field.data.loop_triangles],np.int32))
    print("V022 REAL VIEW",index,W,H,flush=True)
assert digest()==before
if quarter==0:
    clip.hide_render=True;sea.hide_render=False;scene.render.film_transparent=False;view(0)
    scene.render.resolution_x=2240;scene.render.resolution_y=1600
    bpy.ops.wm.save_as_mainfile(filepath=str(raw/"coastal-tiles-v022.blend"))
(raw/"render-report.json").write_text(json.dumps({"quarter":quarter,"views":list(range(quarter*4,quarter*4+4)),"geometry_before":before,"geometry_after":digest(),"grid":[8,8],"field_vertices":len(field.data.vertices),"source_hd_manifest_sha256":hashlib.sha256((src/"heading.json").read_bytes()).hexdigest(),"floor_sha256":hashlib.sha256((art/"floor-v022.png").read_bytes()).hexdigest()},indent=2)+"\n")
