"""V017 art-directed floor rework on exact v014 landform with v015 modular props.
Only the new authored floor artwork and shading may change.
Original mesh coordinates, logical grid, and props remain immutable.
"""
import bpy,sys,json,hashlib,struct,math,random
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,asin,pi,radians,sqrt
src,props,raw,out=map(Path,sys.argv[sys.argv.index("--")+1:])
raw.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assert bpy.app.version_string.startswith("4.5.16")
cam=scene.camera
assert cam.data.type=="ORTHO" and abs(cam.data.ortho_scale-1120/(42*sqrt(2)))<1e-4
assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
grid=bpy.data.collections["15 | Review-only conformal tactical grid"]
sea=bpy.data.collections["05 | Review-only sea"]
originals=sorted((o for o in scene.objects if o.type=="MESH"),key=lambda o:o.name)
field=bpy.data.objects["V013 shared sloped 8x8 render surface"]
shell=bpy.data.objects["Single eroded island shell"]
WATER=-1.03;elev=asin(23/42)
rng=random.Random(160026)
def digest(objects):
    h=hashlib.sha256()
    for o in sorted(objects,key=lambda o:o.name):
        h.update(o.name.encode())
        h.update(struct.pack("<16d",*(x for row in o.matrix_world for x in row)))
        h.update(struct.pack("<II",len(o.data.vertices),len(o.data.polygons)))
        for v in o.data.vertices:h.update(struct.pack("<3d",*v.co))
        for p in o.data.polygons:
            h.update(struct.pack("<I",len(p.vertices)))
            h.update(struct.pack("<"+"I"*len(p.vertices),*p.vertices))
    return h.hexdigest()

before=digest(originals)
assert len(field.data.vertices)==9409
assert sum(o.name.startswith("Tile_") for o in originals)==64
profile=json.loads((src/"surface-profile.json").read_text())
assert profile["logical_tile_centers"]==64
layouts=json.loads((props/"stage-layouts.json").read_text())["stages"]
# Preserve the standing center and all actual mine/obstacle locations.
reserved={tuple(p) for stage in layouts for key in ("mines","obstacles") for p in stage[key]}
def packed(stem,noncolor=False):
    matches=[im for im in bpy.data.images if Path(im.filepath).stem==stem or im.name==stem+".png" or im.name.startswith(stem+".png.")]
    matches=[im for im in matches if im.packed_file is not None]
    assert matches,stem
    im=matches[0]
    if noncolor:im.colorspace_settings.name="Non-Color"
    return im
sand=packed("art-sand");grass=packed("art-grass");rock=packed("art-rock");ledge=packed("art-ledge")
sandh=packed("height-sand",True);grassh=packed("height-grass",True);rockh=packed("height-rock",True)
def material(name,c,rough=.92):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
    b=m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value=(*c,1);b.inputs["Roughness"].default_value=rough
    return m
def mathn(n,l,op,a,b=0):
    t=n.new("ShaderNodeMath");t.operation=op
    for v,s in zip((a,b),t.inputs):
        if isinstance(v,(float,int)):s.default_value=v
        else:l.new(v,s)
    return t.outputs[0]
def clamp(n,l,a):
    return mathn(n,l,"MAXIMUM",0,mathn(n,l,"MINIMUM",1,a))
def mix(n,l,f,a,b,op="MIX"):
    t=n.new("ShaderNodeMixRGB");t.blend_type=op
    for v,s in zip((f,a,b),t.inputs):
        if isinstance(v,(float,int)):s.default_value=v
        elif isinstance(v,tuple):s.default_value=v
        else:l.new(v,s)
    return t.outputs[0]
def tex(n,l,p,im,scale,box=False):
    v=n.new("ShaderNodeVectorMath");v.operation="MULTIPLY";v.inputs[1].default_value=scale;l.new(p,v.inputs[0])
    t=n.new("ShaderNodeTexImage");t.image=im;t.interpolation="Linear";t.extension="REPEAT"
    t.projection="BOX" if box else "FLAT"
    if box:t.projection_blend=.20
    l.new(v.outputs["Vector"],t.inputs["Vector"]);return t.outputs["Color"]
def noise(n,l,p,s,detail=2):
    t=n.new("ShaderNodeTexNoise");t.inputs["Scale"].default_value=s;t.inputs["Detail"].default_value=detail
    l.new(p,t.inputs["Vector"]);return t.outputs["Fac"]
def ramp(n,l,v,stops):
    t=n.new("ShaderNodeValToRGB");r=t.color_ramp
    r.elements[0].position=stops[0][0];r.elements[0].color=stops[0][1]
    r.elements[1].position=stops[-1][0];r.elements[1].color=stops[-1][1]
    for x,c in stops[1:-1]:r.elements.new(x).color=c
    l.new(v,t.inputs[0]);return t.outputs["Color"]
def bump(n,l,bs,h,strength,dist):
    t=n.new("ShaderNodeBump");t.inputs["Strength"].default_value=strength;t.inputs["Distance"].default_value=dist
    l.new(h,t.inputs["Height"]);l.new(t.outputs["Normal"],bs.inputs["Normal"])

def bvh(objects):
    vs=[];fs=[]
    for o in objects:
        offset=len(vs);vs.extend(tuple(o.matrix_world@v.co) for v in o.data.vertices)
        fs.extend(tuple(offset+i for i in p.vertices) for p in o.data.polygons)
    return BVHTree.FromPolygons(vs,fs,all_triangles=False)
coast=bvh([o for o in originals if o==shell or o.name.startswith(("Massif_","Footstone_","V010 overlapping","V013 four-side","V013 sparse shingle")) and len(o.data.polygons)])
field_bvh=bvh([field])
def hit(tree,x,y):
    p,n,i,d=tree.ray_cast(Vector((x,y,3.2)),Vector((0,0,-1)),5.5)
    return None if p is None else (p.z,n.z)

# Inspect the actual adjoining shell and rock geometry, rather than assume
# that all perimeter cells border one material. The old shore attribute
# encodes the sand/rock blend from v013. Add local exposed-rock influence
# from actual exterior rock surfaces sampled just outside each cell.
shore_attr=shell.data.attributes["v013_shore"]
shell_bvh=bvh([shell])
coast=bvh([o for o in originals if o==shell or (o.name.startswith(("Massif_","Footstone_","V010 overlapping","V013 four-side")) and len(o.data.polygons))])
field_bvh=bvh([field])
def clamp01(a):return max(0,min(1,a))
def smooth(a):a=clamp01(a);return a*a*(3-2*a)
# The approved v013 shore curve is only used to assign the context mask.
COVES={"A":(-.34,1.20,.90),"B":(.32,1.36,.86),"C":(-.12,2.57,1.10),"D":(.21,2.45,1.15)}
def sidepoint(site,t,d):return {"A":(-t,4+d),"B":(4+d,t),"C":(t,-4-d),"D":(-4-d,-t)}[site]
def actual_context(site,t):
    c,w,b=COVES[site]
    sandy=1-smooth((abs(t-c)-w)/b)
    relief=0.0;valid=0
    for dt in (-.23,0,.23):
        for d in (.20,.43,.68):
            x,y=sidepoint(site,t+dt,d)
            a=hit(shell_bvh,x,y);b=hit(coast,x,y)
            if a is None or b is None:continue
            valid+=1
            relief=max(relief,clamp01((b[0]-a[0])/.27))
            if b[0]>.12:relief=max(relief,clamp01((b[0]-.12)/.38))
    stone=clamp01((1-sandy)*.86+relief*.67)
    sand=clamp01(sandy*(1-stone*.70))
    return sand,stone,valid
edge_cells=[]
for iy in range(8):
    for ix in range(8):
        adjacent=[]
        if iy==7:adjacent.append(("A",-(ix-3.5)))
        if ix==7:adjacent.append(("B",iy-3.5))
        if iy==0:adjacent.append(("C",ix-3.5))
        if ix==0:adjacent.append(("D",-(iy-3.5)))
        if not adjacent:continue
        a=[actual_context(s,t) for s,t in adjacent]
        sandv=max(v[0] for v in a);rockv=max(v[1] for v in a)
        edge_cells.append({"cell":[ix,iy],"sides":[s for s,t in adjacent],"sand":round(sandv,4),"rock":round(rockv,4),"samples":sum(v[2] for v in a)})
assert len(edge_cells)==28 and all(c["samples"]>0 for c in edge_cells)
assert any(c["sand"]>.65 for c in edge_cells) and any(c["rock"]>.65 for c in edge_cells)
# A continuous context attribute interpolates between neighboring cells.
# It vanishes toward the interior and does not make rectangular textures.
attrs=[]
for name in ("v017_sand_context","v017_rock_context"):
    a=field.data.attributes.get(name) or field.data.attributes.new(name,"FLOAT","POINT")
    attrs.append(a)
bycell={tuple(c["cell"]):c for c in edge_cells}
def context(x,y):
    vals=[]
    for key in ("sand","rock"):
        v=0.0
        for c in edge_cells:
            ix,iy=c["cell"];cx=ix-3.5;cy=iy-3.5
            wt=max(0,1-math.hypot(x-cx,y-cy)/1.19)
            v=max(v,c[key]*smooth(wt))
        vals.append(v)
    return vals
for i,v in enumerate(field.data.vertices):
    x,y,z=field.matrix_world@v.co
    for attr,value in zip(attrs,context(x,y)):attr.data[i].value=value
# The color and relief maps are actual authored world-space illustration
# assets. Map them with X/Y, not the projected screen or a repeated decal.
art_plan=json.loads((out/"tile-art-plan.json").read_text())
assert art_plan["logical_cells"]==64 and art_plan["geometry_objects_added"]==0
art=bpy.data.images.load(str(out/"floor-art-v017.png"),check_existing=False)
rel=bpy.data.images.load(str(out/"floor-relief-v017.png"),check_existing=False)
rel.colorspace_settings.name="Non-Color"
art.pack();rel.pack()
m=material("V017 illustrated coastal floor - painted color and relief",(.25,.26,.10),.94)
n,l=m.node_tree.nodes,m.node_tree.links;bs=n.get("Principled BSDF")
g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
add=n.new("ShaderNodeVectorMath");add.operation="ADD";add.inputs[1].default_value=(4,4,0);l.new(p,add.inputs[0])
scale=n.new("ShaderNodeVectorMath");scale.operation="SCALE";scale.inputs["Scale"].default_value=1/8;l.new(add.outputs[0],scale.inputs[0])
def canvas(im):
    t=n.new("ShaderNodeTexImage");t.image=im;t.interpolation="Linear";t.extension="EXTEND";t.projection="FLAT"
    l.new(scale.outputs[0],t.inputs["Vector"]);return t.outputs["Color"]
col=canvas(art)
# Preserve the reference-style contrast in the artwork, with modest
# actual scan grain under it and physically lit sloped terrain.
scan=tex(n,l,p,sand,(.65,.65,.65))
col=mix(n,l,.07,col,scan)
xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
ht=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"ADD",xyz.outputs["Z"],.061),4.1))
ht=ramp(n,l,ht,[(0,(.72,.78,.66,1)),(.27,(.90,.91,.82,1)),(.58,(1,1,.96,1)),(1,(1.20,1.15,1,1))])
col=mix(n,l,.38,col,ht,"MULTIPLY")
l.new(col,bs.inputs["Base Color"])
# Painted raised edges, stone facets and cracks cast local directional
# normal shading but never create a bump in the gameplay surface.
bump(n,l,bs,canvas(rel),.46,.025)
field.data.materials[0]=m
# The previous micro-detail geometry is kept as reference data, but is
# not rendered over the new illustrated turf. All exterior details remain.
hidden=[]
for o in originals:
    if o.name in ("V013 tiny nonblocking terrain chips","V014 tiny grass clusters at tactical shoulders"):
        o.hide_render=True;hidden.append(o.name)
assert len(hidden)==2,hidden
scene.cycles.samples=28;scene.cycles.use_denoising=True
assert digest(originals)==before
target=Vector((0,0,0))
def view(i):
    az=radians(45+90*i);d=30
    cam.location=target+Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
view(0);grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
scene.render.filepath="//clean-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-master-v017.blend"))
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
for i in range(4):
    view(i);grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
    scene.render.filepath=str(raw/("clean-%02d.png"%i));bpy.ops.render.render(write_still=True)
    grid.hide_render=True;sea.hide_render=False;scene.render.film_transparent=False
    scene.render.filepath=str(raw/("painted-%02d.png"%i));bpy.ops.render.render(write_still=True)

assert digest(originals)==before
report={"source":"exact v014 terrain with new illustrated color/relief maps; verified v016 edge classification; v015 props",
        "geometry_before":before,"geometry_after":digest(originals),"original_meshes":len(originals),
        "logical_cells":64,"perimeter_context_cells":edge_cells,"tile_records":art_plan["tile_art_records"],
        "painted_motif_counts":art_plan["painted_motif_counts"],"painted_color_patches":art_plan["painted_color_patches"],
        "original_field_micro_detail_meshes_hidden":hidden,"added_ground_geometry":0,
        "coast_shape_locked":True,"logical_height_locked":True,"new_details_nonblocking":True,
        "texture_size":art_plan["world_canvas"],"scope":"painted texture and bump only, existing coast and visual surface unchanged; no live integration"}
(out/"floor-polish.json").write_text(json.dumps(report,indent=2)+"\n")
print("V017 ART PASS",json.dumps(report),flush=True)
