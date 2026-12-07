"""Export actual V022 Blender geometry, not pre-rendered camera images.
Binary format: CORIUM3D magic, version, groups, each UTF-8 name, RGB,
painted-floor flag, vertex/triangle counts, packed pos/normal/UV and indices.
Initial material translation: exact painted field texture; other materials
retain representative diffuse colors until procedural textures are baked.
No review tiles, sea, holdout, or gameplay props fabricated into this mesh.
"""
import bpy, sys, math, json, struct, hashlib, shutil
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
source,paint,out=map(Path,sys.argv[sys.argv.index("--")+1:])
out.mkdir(parents=True,exist_ok=True)
report=json.loads((source/"quarter.json").read_text())
assert report["quarter"]==0 and report["geometry_before"]==report["geometry_after"]
blend=source/"coastal-tiles-v022.blend"
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(blend)==report["files"][blend.name]
assert sha(paint/"floor-v022.png")==report["floor_sha256"]=="ece78668d38752c9989f156de6278d679ea7609bd92ecf286fd60aa4b71bc849"
assert Path(bpy.data.filepath).resolve()==blend.resolve()
field=bpy.data.objects["V013 shared sloped 8x8 render surface"]
shell=bpy.data.objects["Single eroded island shell"]
assert len(field.data.vertices)==9409
scene=bpy.context.scene;scene.frame_set(1);bpy.context.view_layer.update()
visible={}
def visit(coll):
    if coll.hide_render or "Review-only" in coll.name or coll.name.startswith("05 |"):return
    for o in coll.objects:
        if o.type=="MESH" and not o.hide_render and not o.name.startswith(("Tile_","V022 camera","V021 camera")):
            visible[o.name]=o
    for child in coll.children:visit(child)
visit(scene.collection)
assert field.name in visible and shell.name in visible, list(visible)
deps=bpy.context.evaluated_depsgraph_get()
groups={};objects=[];total=0
def color(mat):
    if mat is None:return (.4,.4,.4)
    c=mat.diffuse_color[:3]
    if mat.use_nodes:
        bsdf=next((n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED"),None)
        if bsdf and not bsdf.inputs["Base Color"].is_linked:c=bsdf.inputs["Base Color"].default_value[:3]
    return tuple(max(.015,min(1,float(v))) for v in c)
for name,o in sorted(visible.items()):
    eo=o.evaluated_get(deps);mesh=eo.to_mesh(preserve_all_data_layers=True,depsgraph=deps)
    if not mesh or not len(mesh.polygons):
        if mesh:eo.to_mesh_clear()
        continue
    mesh.calc_loop_triangles()
    transform=eo.matrix_world;normal=transform.to_3x3().inverted_safe().transposed()
    # All meshes use the approved Blender world datum. Unity maps
    # Blender (x,y,z) -> Unity (x,z,y), reflecting the handedness.
    # Reverse triangle winding after reflection; transformed normals match.
    chunks=defaultdict(list)
    for tri in mesh.loop_triangles:
        mat=mesh.materials[tri.material_index] if tri.material_index<len(mesh.materials) else None
        k=(name==field.name,mat.name if mat else "default")
        if k not in groups:groups[k]={"color":color(mat),"verts":[],"indices":[]}
        row=groups[k];verts=row["verts"];idx=row["indices"]
        for li in (tri.loops[0],tri.loops[2],tri.loops[1]):
            v=mesh.vertices[mesh.loops[li].vertex_index];p=transform@v.co
            n=(normal@mesh.corner_normals[li].vector).normalized()
            u,w=(float(p.x+4)/8,float(p.y+4)/8) if k[0] else (0.,0.)
            v8=(p.x,p.z,p.y,n.x,n.z,n.y,u,w)
            assert all(math.isfinite(q) for q in v8)
            idx.append(len(verts));verts.append(v8)
        chunks[k].append(1);total+=1
    objects.append({"name":name,"vertices":len(mesh.vertices),"triangles":len(mesh.loop_triangles)})
    eo.to_mesh_clear()
assert total>18000 and total<1500000,total
assert sum(o["name"]==field.name for o in objects)==1
# Material batches split below 60k vertices for broad mobile compatibility.
packed=[]
for (floor,name),g in sorted(groups.items()):
    for at in range(0,len(g["verts"]),60000):
        v=g["verts"][at:at+60000]
        packed.append((floor,name,g["color"],v))
assert 0<len(packed)<2048
with (out/"coastal.bytes").open("wb") as f:
    f.write(b"CORIUM3D");f.write(struct.pack("<ii",1,len(packed)))
    for floor,name,c,verts in packed:
        label=name.encode("utf-8");f.write(struct.pack("<i",len(label)));f.write(label)
        f.write(struct.pack("<3fBii",*c,int(floor),len(verts),len(verts)))
        for v in verts:f.write(struct.pack("<8f",*v))
        for i in range(len(verts)):f.write(struct.pack("<i",i))
shutil.copy2(paint/"floor-v022.png",out/"painted-floor.png")
result={"schema":1,"source_run":47738886298,"source_sha":sha(blend),"floor_sha":sha(out/"painted-floor.png"),"mesh_sha":sha(out/"coastal.bytes"),"triangles":total,"batches":len(packed),"objects":objects,"coordinate_mapping":"Blender(x,y,z) -> Unity(x,z,y)","field_vertices":len(field.data.vertices),"native_geometry":True,"material_limit":"exact floor illustration; nonfloor representative diffuse colors; static vegetation, no runtime Blender material graph or rig export","excluded":"review grid, sea and camera-only clipping objects; separate tactical props and carrier models not yet imported"}
(out/"coastal-export.json").write_text(json.dumps(result,indent=2)+"\n")
print("UNITY REAL SOURCE GEOMETRY",json.dumps({k:v for k,v in result.items() if k!="objects"}),flush=True)
