"""Reusable static mesh texture atlas & map baker.
For rigged assets, keep the authored rig/UVs and bake in the authoring scene; do not join or decimate blindly.
"""
import bpy, math
from pathlib import Path
def active(objects,obj):
    if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=obj
def triangles(obj):
    obj.data.calc_loop_triangles();return len(obj.data.loop_triangles)
def normalize_static(obj,height):
    if obj.type!='MESH' or obj.find_armature() or obj.data.shape_keys:raise ValueError('static mesh only')
    active([obj],obj);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    coords=[v.co for v in obj.data.vertices]
    lo=[min(v[i] for v in coords) for i in range(3)];hi=[max(v[i] for v in coords) for i in range(3)]
    if hi[2]-lo[2]<1e-8:raise ValueError('zero height')
    s=height/(hi[2]-lo[2]);center=((hi[0]+lo[0])/2,(hi[1]+lo[1])/2,lo[2])
    for v in obj.data.vertices:
        for i in range(3):v.co[i]=(v.co[i]-center[i])*s
    obj.data.update()
def unwrap_atlas(obj):
    active([obj],obj);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.025)
    bpy.ops.object.mode_set(mode='OBJECT')
def bake_maps(obj,out,size=1024,high=()):
    """Generate actual base-color, tangent normal, AO maps. High meshes optional for projection.
    Caller must create correct cage/UVs and inspect seam/occlusion quality."""
    out=Path(out);out.mkdir(parents=True,exist_ok=True)
    if not obj.data.uv_layers:raise ValueError('UV atlas required')
    if not obj.data.materials:raise ValueError('source material required')
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=16
    result={}
    for key,btype in [('baseColor','DIFFUSE'),('normal','NORMAL'),('ao','AO')]:
        im=bpy.data.images.new('CORIUM '+key,width=size,height=size,alpha=False)
        if key!='baseColor':im.colorspace_settings.name='Non-Color'
        nodes=[]
        for m in obj.data.materials:
            m.use_nodes=True;n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;m.node_tree.nodes.active=n;nodes.append((m,n))
        active([*high,obj],obj)
        kw={'type':btype,'margin':12,'use_selected_to_active':bool(high)}
        if high:kw['cage_extrusion']=.015
        if btype=='DIFFUSE':kw['pass_filter']={'COLOR'}
        if btype=='NORMAL':kw['normal_space']='TANGENT'
        try:
            bpy.ops.object.bake(**kw)
            im.filepath_raw=str(out/(key+'.png'));im.file_format='PNG';im.save();im.pack();result[key]=im
        finally:
            for m,n in nodes:m.node_tree.nodes.remove(n)
    return result
def apply_atlas(obj,maps):
    m=bpy.data.materials.new('CORIUM baked single material');m.use_nodes=True
    n=m.node_tree.nodes;p=n.get('Principled BSDF');p.inputs['Roughness'].default_value=.75
    t=n.new('ShaderNodeTexImage');t.image=maps['baseColor'];t.interpolation='Closest';m.node_tree.links.new(t.outputs['Color'],p.inputs['Base Color'])
    t=n.new('ShaderNodeTexImage');t.image=maps['normal'];t.interpolation='Closest';nm=n.new('ShaderNodeNormalMap');m.node_tree.links.new(t.outputs['Color'],nm.inputs['Color']);m.node_tree.links.new(nm.outputs['Normal'],p.inputs['Normal'])
    # AO output is kept separately; do not silently bake AO twice or change the approved pixel look.
    obj.data.materials.clear();obj.data.materials.append(m)
    for f in obj.data.polygons:f.material_index=0
def optimize_static(obj,ratio):
    if obj.find_armature() or obj.data.shape_keys:raise ValueError('no blind rigged decimation')
    if not 0<ratio<=1:raise ValueError('ratio')
    active([obj],obj);mod=obj.modifiers.new('Review candidate reduction','DECIMATE');mod.ratio=ratio
    bpy.ops.object.modifier_apply(modifier=mod.name)
