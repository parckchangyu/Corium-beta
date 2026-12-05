"""Apply actual original raster maps to the preserved v007 Blender scene."""
import bpy,sys,json,hashlib,struct
from pathlib import Path
from mathutils import Vector
from math import sin,cos,asin,radians
args=sys.argv[sys.argv.index("--")+1:]
maps,raw,out=map(Path,args)
raw.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assert bpy.app.version_string.startswith("4.5.16")
grid=bpy.data.collections["04 | Review-only tactical lines"]
sea=bpy.data.collections["05 | Review-only sea"]
camera=scene.camera
assert camera.data.type=="ORTHO"
assert abs(camera.data.ortho_scale-1120/(42*2**.5))<1e-4
assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
def geometry_digest():
    h=hashlib.sha256()
    for ob in sorted((o for o in scene.objects if o.type=="MESH"),key=lambda o:o.name):
        h.update(ob.name.encode())
        h.update(struct.pack("<16d",*(x for row in ob.matrix_world for x in row)))
        h.update(struct.pack("<II",len(ob.data.vertices),len(ob.data.polygons)))
        for v in ob.data.vertices:h.update(struct.pack("<3d",*v.co))
        for p in ob.data.polygons:
            h.update(struct.pack("<I",len(p.vertices)))
            h.update(struct.pack("<"+"I"*len(p.vertices),*p.vertices))
    return h.hexdigest()
before=geometry_digest()
assert sum(o.name.startswith("Tile_") for o in scene.objects)==64
assert sum(o.name.startswith("Massif_") for o in scene.objects)==28
assert sum(o.name.startswith("Footstone_") for o in scene.objects)==48
images={}
for name in ("rock","sand","grass","cover","wet"):
    im=bpy.data.images.load(str(maps/("art-"+name+".png")),check_existing=False)
    im.name="CORIUM painted "+name
    if name=="cover":im.colorspace_settings.name="Non-Color"
    im.pack();images[name]=im

def math_node(n,l,op,a,b=0):
    v=n.new("ShaderNodeMath");v.operation=op
    for val,socket in zip((a,b),v.inputs):
        if isinstance(val,(int,float)):socket.default_value=val
        else:l.new(val,socket)
    return v.outputs[0]
def coords(n,l,position,scale):
    v=n.new("ShaderNodeVectorMath");v.operation="MULTIPLY"
    v.inputs[1].default_value=scale;l.new(position,v.inputs[0])
    return v.outputs[0]
def texture(n,l,position,name,scale,box=False):
    t=n.new("ShaderNodeTexImage");t.image=images[name]
    t.label="Original CORIUM raster | "+name
    t.interpolation="Linear";t.extension="REPEAT"
    t.projection="BOX" if box else "FLAT"
    if box:t.projection_blend=.23
    l.new(coords(n,l,position,scale),t.inputs["Vector"])
    return t.outputs["Color"]
def mix(n,l,f,a,b):
    v=n.new("ShaderNodeMixRGB");v.blend_type="MIX"
    for item,socket in zip((f,a,b),v.inputs):
        if isinstance(item,(int,float)):socket.default_value=item
        elif isinstance(item,tuple):socket.default_value=item
        else:l.new(item,socket)
    return v.outputs[0]
def previous(bs):
    s=bs.inputs["Base Color"]
    return s.links[0].from_socket if s.is_linked else tuple(s.default_value)

mapped=[]
for mat in bpy.data.materials:
    if not mat.use_nodes:continue
    nt=mat.node_tree;n=nt.nodes;l=nt.links
    bs=n.get("Principled BSDF")
    if bs is None:continue
    name=mat.name
    if not (name.startswith(("Coastal meadow","Sandstone","Wet intertidal","Dry ochre","Weathered sand","Pale coastal","Olive turf","Sunlit dry turf"))):continue
    g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
    old=previous(bs)
    if name.startswith("Coastal meadow"):
        sand=texture(n,l,p,"sand",(.44,.44,.44))
        grass=texture(n,l,p,"grass",(.51,.51,.51))
        cover=texture(n,l,p,"cover",(.21,.21,.21))
        # The authored grass shapes are the main surface color. Retain a
        # little old world-space shader to give coherent high/low variation.
        art=mix(n,l,cover,sand,grass)
        col=mix(n,l,.80,old,art)
    elif name.startswith("Wet intertidal"):
        art=texture(n,l,p,"wet",(.37,.37,.48),True)
        col=mix(n,l,.88,old,art)
    elif name.startswith("Sandstone"):
        art=texture(n,l,p,"rock",(.37,.37,.50),True)
        # Keep the existing per-face stone palette; distinct cliff materials
        # should not collapse into one identical painted surface.
        tint=n.new("ShaderNodeMixRGB");tint.blend_type="MULTIPLY"
        tint.inputs[0].default_value=.24
        l.new(art,tint.inputs[1])
        v=tuple(mat.diffuse_color)
        tint.inputs[2].default_value=tuple(min(1,max(.36,c*2.65)) for c in v[:3])+(1,)
        xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
        z=xyz.outputs["Z"]
        wet=texture(n,l,p,"wet",(.37,.37,.48),True)
        fade=math_node(n,l,"MULTIPLY",math_node(n,l,"ADD",z,1.04),2.0)
        fade=math_node(n,l,"MINIMUM",math_node(n,l,"MAXIMUM",fade,0),1)
        painted=mix(n,l,fade,wet,tint.outputs[0])
        col=mix(n,l,.76,old,painted)
    elif name.startswith(("Olive turf","Sunlit dry turf")):
        art=texture(n,l,p,"grass",(.51,.51,.51),True);col=mix(n,l,.85,old,art)
    else:
        art=texture(n,l,p,"sand",(.44,.44,.44),True);col=mix(n,l,.73,old,art)
    l.new(col,bs.inputs["Base Color"])
    mapped.append(name)
assert len(mapped)>=9,mapped
assert geometry_digest()==before
elev=asin(23/42);target=Vector((0,0,0))
def view(i):
    az=radians(45+90*i);d=30
    camera.location=target+Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
view(0)
grid.hide_render=False;sea.hide_render=True;scene.render.film_transparent=True
scene.render.filepath="//clean-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-master-v009.blend"))
scene.render.image_settings.file_format="PNG"
scene.render.image_settings.color_mode="RGBA"
scene.render.image_settings.color_depth="8"
for i in range(4):
    view(i)
    grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
    scene.render.filepath=str(raw/("clean-%02d.png"%i));bpy.ops.render.render(write_still=True)
    grid.hide_render=False;sea.hide_render=False;scene.render.film_transparent=False
    scene.render.filepath=str(raw/("painted-%02d.png"%i));bpy.ops.render.render(write_still=True)
assert geometry_digest()==before
(out/"art-application.json").write_text(json.dumps({"geometry_sha256_before":before,"geometry_sha256_after":geometry_digest(),"mapped_materials":sorted(mapped),"source":"v007 native .blend","texture_images":sorted("art-"+k+".png" for k in images),"packed_in_blend":True,"projection":"world-space repeating planar/box image maps","render_views":8},indent=2)+"\n")
print("Original artwork image maps applied; unchanged mesh digest",before,flush=True)
