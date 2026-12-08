"""Offline import of an authorized user-provided Mixamo FBX. No credentials or remote uploads.
Does not auto-retarget to a different rig; inspect bone names/root motion before use."""
import bpy,sys,json
from pathlib import Path
inp,out=map(Path,sys.argv[sys.argv.index('--')+1:])
if inp.suffix.lower()!='.fbx':raise ValueError('expected user-provided FBX')
out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.fbx(filepath=str(inp))
rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];actions=list(bpy.data.actions)
if not rigs or not actions:raise ValueError('no animated rig')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'mixamo-review.blend'))
bpy.ops.export_scene.gltf(filepath=str(out/'mixamo-review.glb'),export_format='GLB',export_yup=True)
(out/'mixamo-review.json').write_text(json.dumps({'rigs':[{ 'name':r.name,'bones':[b.name for b in r.data.bones]} for r in rigs],'actions':[a.name for a in actions],'retargeted':False,'approved':False},indent=2))
