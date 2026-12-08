"""Studio functional probes. Real add-on enablement and operation status, not visual approval."""
import bpy, addon_utils, sys, json, traceback, importlib, tomllib, hashlib
from pathlib import Path
out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(Path(__file__).parent));from bake import active,normalize_static,unwrap_atlas,bake_maps,apply_atlas,triangles,optimize_static
report={'blender':bpy.app.version_string,'addons':{},'features':{},'deployment':False}
def save():(out/'blender-probe.json').write_text(json.dumps(report,indent=2,default=str))
def clear():
    if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def test(name,fn):
    try:report['features'][name]={'status':'passed','result':fn()}
    except Exception as e:report['features'][name]={'status':'failed','error':str(e),'trace':traceback.format_exc()[-3000:]}
    save()
wanted={'MPFB2':['mpfb'],'Rigify':['rigify'],'Extra Mesh Objects':['add_mesh_extra_objects'],'Bool Tool':['bool_tool'],'A.N.T. Landscape':['ant_landscape'],'Sapling Tree Gen':['add_curve_sapling','sapling_tree_gen'],'Node Wrangler':['node_wrangler'],'Game Asset Optimizer':['asset_optimizer'],'TexTools':['textools'],'Material Combiner':['material_combiner']}
mods={m.__name__:m for m in addon_utils.modules(refresh=True)}
enabled={}
for name,ids in wanted.items():
    candidates=[m for m in mods if m.split('.')[-1] in ids]
    entry={'available':candidates,'enabled':False}
    for m in candidates:
        try:
            addon_utils.enable(m,default_set=False,persistent=False)
            entry['enabled']=bool(addon_utils.check(m)[1])
            if entry['enabled']:
                enabled[name]=m;entry['module']=m
                source=Path(mods[m].__file__).parent/'blender_manifest.toml'
                if source.exists():
                    raw=source.read_bytes();d=tomllib.loads(raw.decode());entry['version']=d.get('version');entry['manifest_sha256']=hashlib.sha256(raw).hexdigest()
                else:entry['version']=str(getattr(mods[m],'bl_info',{}).get('version','unknown'))
                break
        except Exception as e:entry['error']=str(e)
    report['addons'][name]=entry;save()
def mpfb():
    clear();mod=enabled['MPFB2'];service=importlib.import_module(mod+'.services')
    hs=service.HumanService;ts=service.TargetService
    d=ts.get_default_macro_info_dict();d.update({'gender':1.,'age':.65,'muscle':.78,'weight':.62})
    body=hs.create_human(mask_helpers=True,detailed_helpers=True,extra_vertex_groups=True,feet_on_ground=True,scale=.1,macro_detail_dict=d)
    assert len(body.data.vertices)>10000
    rig=hs.add_builtin_rig(body,'game_engine',import_weights=True)
    assert rig and rig.type=='ARMATURE' and len(rig.data.bones)>15 and any(m.type=='ARMATURE' for m in body.modifiers)
    return {'vertices':len(body.data.vertices),'bones':len(rig.data.bones),'deform_bones':sum(b.use_deform for b in rig.data.bones),'vertex_groups':len(body.vertex_groups),'method':'MPFB service / built-in game_engine rig; not final character'}
def rigify():
    clear()
    if 'Rigify' not in enabled:raise RuntimeError('Rigify unavailable in current approved extension catalog')
    result=bpy.ops.object.armature_human_metarig_add()
    o=bpy.context.object;assert 'FINISHED' in result and o.type=='ARMATURE'
    return {'metarig_bones':len(o.data.bones)}
def geom_op(addon,ops):
    clear()
    if addon not in enabled:raise RuntimeError(addon+' not enabled')
    errors=[]
    for a,b in ops:
        try:
            op=getattr(getattr(bpy.ops,a),b)
            r=op()
            if 'FINISHED' in r and len(bpy.context.scene.objects):return {'operator':a+'.'+b,'objects':len(bpy.context.scene.objects)}
        except Exception as e:errors.append(str(e))
    raise RuntimeError('; '.join(errors) or 'No successful operator')
def hard_surface():
    clear();bpy.ops.mesh.primitive_cube_add(size=2);o=bpy.context.object
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=.36,depth=3);cut=bpy.context.object
    active([o],o);m=o.modifiers.new('Port cut','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=cut;bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(cut,do_unlink=True)
    m=o.modifiers.new('Armor bevel','BEVEL');m.width=.08;m.segments=3;bpy.ops.object.modifier_apply(modifier=m.name)
    normalize_static(o,1.05);return {'triangles':triangles(o),'backend':'native Boolean/Bevel (headless equivalent of Bool Tool)'}
def atlas():
    clear();parts=[]
    for x,c in [(-.48,(.12,.24,.50,1)),(.48,(.42,.24,.10,1))]:
        bpy.ops.mesh.primitive_cube_add(size=.8,location=(x,0,.4));o=bpy.context.object
        m=bpy.data.materials.new('Plate '+str(x));m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=c;o.data.materials.append(m)
        active([o],o);b=o.modifiers.new('Rounded edge','BEVEL');b.width=.065;b.segments=4;bpy.ops.object.modifier_apply(modifier=b.name);parts.append(o)
    active(parts,parts[0]);bpy.ops.object.join();o=bpy.context.object
    normalize_static(o,1.05);unwrap_atlas(o);before=triangles(o);maps=bake_maps(o,out/'baked-atlas',256);apply_atlas(o,maps)
    active([o],o);bpy.ops.export_scene.gltf(filepath=str(out/'atlas-probe.glb'),export_format='GLB',use_selection=True,export_yup=True)
    return {'triangles':before,'materials':len(o.data.materials),'maps':list(maps),'uv_layers':len(o.data.uv_layers),'backend':'Cycles bake + native atlas; no source game asset altered'}
def decimate():
    clear();bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5);o=bpy.context.object;before=triangles(o);optimize_static(o,.4);after=triangles(o);assert 0<after<before
    return {'before':before,'after':after,'backend':'native static Decimate; rigged assets rejected'}
test('MPFB anatomical mesh and weighted game rig',mpfb)
test('Rigify metarig',rigify)
test('Extra Mesh gear',lambda:geom_op('Extra Mesh Objects',[('mesh','primitive_gear'),('mesh','primitive_gear_add')]))
test('A.N.T. landscape',lambda:geom_op('A.N.T. Landscape',[('mesh','landscape_add'),('mesh','ant_landscape_add')]))
test('Sapling tree',lambda:geom_op('Sapling Tree Gen',[('curve','tree_add')]))
test('Native hard-surface boolean and bevel',hard_surface)
test('Actual UV atlas and texture baking',atlas)
test('Static mesh optimization',decimate)
save()
if any(report['features'][n]['status']!='passed' for n in ['Native hard-surface boolean and bevel','Actual UV atlas and texture baking','Static mesh optimization']):raise RuntimeError('Core Blender smoke test failed')
