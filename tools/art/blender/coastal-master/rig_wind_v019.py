"""Real rooted wind deformation of existing outer foliage only.
Keep the approved surface and all tactical coordinates untouched."""
import bpy,sys,json,math,hashlib,struct
import numpy as np
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
src,raw,out=map(Path,sys.argv[sys.argv.index("--")+1:])
raw.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene;cam=scene.camera
assert bpy.app.version_string.startswith("4.5.16")
assert cam.data.type=="ORTHO"
assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
originals=sorted([o for o in scene.objects if o.type=="MESH"],key=lambda o:o.name)
def digest(objects):
    h=hashlib.sha256()
    for o in objects:
        h.update(o.name.encode());h.update(struct.pack("<16d",*(x for row in o.matrix_world for x in row)))
        for v in o.data.vertices:h.update(struct.pack("<3d",*v.co))
        for f in o.data.polygons:h.update(struct.pack("<I",len(f.vertices)));h.update(struct.pack("<"+"I"*len(f.vertices),*f.vertices))
    return h.hexdigest()
before=digest(originals)
assert sum(o.name.startswith("Tile_") for o in originals)==64
names=("V010 clustered coastal evergreen trees","V013 coastal grass and straw at outcrop roots","V014 layered coastal leaf clusters")
moving=[bpy.data.objects[n] for n in names if n in bpy.data.objects and len(bpy.data.objects[n].data.vertices)>0]
assert len(moving)>=2
N=12;W=560;H=400;TAU=math.tau;elev=math.asin(23/42);limit=math.tan(elev)*math.sqrt(2)*.91
def components(me):
    adj=[[] for v in me.vertices]
    for e in me.edges:
        a,b=e.vertices;adj[a].append(b);adj[b].append(a)
    seen=set()
    for i in range(len(adj)):
        if i in seen:continue
        group=[];stack=[i];seen.add(i)
        while stack:
            a=stack.pop();group.append(a)
            for b in adj[a]:
                if b not in seen:seen.add(b);stack.append(b)
        yield group
rigs=[];report=[];maximum=0.0
for o in moving:
    assert o.data.shape_keys is None,o.name
    world=o.matrix_world.copy();inv=world.inverted().to_3x3()
    pos=np.array([tuple(world@v.co) for v in o.data.vertices],dtype=np.float64)
    groups=list(components(o.data));tree="evergreen" in o.name
    trunkverts=set()
    if tree:
        for f in o.data.polygons:
            mat=o.data.materials[f.material_index]
            if mat and "bark" in mat.name.lower():trunkverts.update(f.vertices)
    trunks=[]
    for ids in groups:
        if tree and any(i in trunkverts for i in ids):
            p=pos[ids];z=float(p[:,2].min());bottom=p[p[:,2]<=z+.07]
            trunks.append((float(bottom[:,0].mean()),float(bottom[:,1].mean()),z,float(p[:,2].max())))
    basis=o.shape_key_add(name="Basis")
    ka=o.shape_key_add(name="Sea wind sine");kb=o.shape_key_add(name="Sea wind cosine")
    for k in (ka,kb):k.slider_min=-1;k.slider_max=1
    fixed=set();eligible=0;roots=0;max_o=0.0
    for ids in groups:
        p=pos[ids]
        # Any component touching the battlefield stays static in its entirety.
        if np.any(np.maximum(np.abs(p[:,0]),np.abs(p[:,1]))<4.018):
            fixed.update(ids);continue
        z=float(p[:,2].min());top=float(p[:,2].max())
        center=p.mean(axis=0);rx,ry=float(center[0]),float(center[1]);rootz=z
        if tree:
            if not trunks:fixed.update(ids);continue
            tr=min(trunks,key=lambda t:(rx-t[0])**2+(ry-t[1])**2)
            if math.hypot(rx-tr[0],ry-tr[1])>.24:fixed.update(ids);continue
            rx,ry,rootz,tz=tr
            span=max(.12,tz-rootz,top-rootz)
        else:span=max(.025,top-z)
        phase=(rx*.93+ry*.57)%TAU
        amax=.062 if tree else .043
        eligible+=1
        for i in ids:
            x,y,zz=pos[i]
            frac=max(0,min(1,(zz-rootz)/span))
            if zz<=rootz+.008 or frac<.07:
                fixed.add(i);roots+=1;continue
            amp=amax*frac**1.65*(.83+.17*math.sin(rx*3+ry))
            # Wind mostly to NE, with a smaller crosswind variation.
            dx=amp*.91;dy=amp*.42
            # No vertex may cross the playable border or extend farther
            # into the conservative fixed-view occlusion envelope.
            for _ in range(12):
                good=True
                for sign in (-1,1):
                    xx=x+sign*dx;yy=y+sign*dy
                    d=max(abs(xx),abs(yy))-4
                    old_d=max(abs(x),abs(y))-4
                    if d<.018 or zz>d*limit+max(0,zz-old_d*limit)+1e-6:good=False
                if good:break
                dx*=.5;dy*=.5
            A=inv@Vector((dx*math.cos(phase),dy*math.cos(phase),0))
            B=inv@Vector((dx*math.sin(phase),dy*math.sin(phase),0))
            ka.data[i].co=basis.data[i].co+A;kb.data[i].co=basis.data[i].co+B
            max_o=max(max_o,math.hypot(dx,dy))
    assert all((ka.data[i].co-basis.data[i].co).length<1e-8 and (kb.data[i].co-basis.data[i].co).length<1e-8 for i in fixed)
    maximum=max(maximum,max_o)
    for f in range(1,N+2):
        t=(f-1)*TAU/N
        for k,val in ((ka,math.sin(t)),(kb,math.cos(t))):
            k.value=val;k.keyframe_insert(data_path="value",frame=f)
    # Keys are sampled at uniform intervals; linear interpolation avoids overshoot.
    action=o.data.shape_keys.animation_data.action
    for fc in action.fcurves:
        for p in fc.keyframe_points:p.interpolation="LINEAR"
    report.append({"object":o.name,"vertices":len(pos),"components_eligible":eligible,"fixed_vertices":len(fixed),"root_vertices":roots,"max_tip_displacement_world":max_o})
    rigs.append((o,basis,ka,kb))
assert maximum>.015 and sum(v["root_vertices"] for v in report)>0
assert digest(originals)==before
scene.frame_start=1;scene.frame_end=N;scene.render.fps=3
grid=bpy.data.collections["15 | Review-only conformal tactical grid"];grid.hide_render=True
sea=bpy.data.collections["05 | Review-only sea"];sea.hide_render=False
scene.render.film_transparent=False;scene.render.resolution_percentage=50
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA"
# Preserve the master lighting and colors. Low resolution is intentional:
# this is the actual native pixel size, not an enlarged conceptual mockup.
scene.cycles.samples=12;scene.cycles.use_denoising=True
scene.cycles.seed=190026
def view(turn):
    az=math.radians(45+90*turn);d=30
    cam.location=Vector((d*math.cos(elev)*math.cos(az),d*math.cos(elev)*math.sin(az),d*math.sin(elev)))
    cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler()
    bpy.context.view_layer.update()
# Save actual editable animated scene, retaining the exact baseline meshes.
view(0);scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-wind-v019.blend"))
# Rasterized projected face coverage will later be clipped to the static
# land mask and exclude all 64 tactical cells. Include rest silhouette so
# that old baked foliage never remains as a duplicate.
for turn in range(4):
    view(turn)
    verts=[];faces=[];offset=0
    for o,base,ka,kb in rigs:
        for f in o.data.polygons:faces.append(tuple(offset+i for i in f.vertices))
        offset+=len(base.data)
    # Ragged faces encoded as flat indices plus face counts.
    lens=np.array([len(f) for f in faces],dtype=np.int32)
    idx=np.array([v for f in faces for v in f],dtype=np.int32)
    samples=[]
    def sample(rest=False):
        points=[]
        for o,base,ka,kb in rigs:
            for i,v in enumerate(base.data):
                q=v.co if rest else v.co+(ka.data[i].co-v.co)*ka.value+(kb.data[i].co-v.co)*kb.value
                p=world_to_camera_view(scene,cam,o.matrix_world@q)
                points.append(((1-p.x)*W,(1-p.y)*H))
        return np.array(points,dtype=np.float32)
    samples.append(sample(True))
    # Clean camera-visible terrain while retaining foliage's static bounce
    # light and shadows. Other objects, including cliffs, occlude normally.
    for o,_,_,_ in rigs:o.visible_camera=False
    scene.render.filepath=str(raw/f"no-foliage-{turn:02d}.png")
    bpy.ops.render.render(write_still=True)
    for o,_,_,_ in rigs:o.visible_camera=True
    for i in range(N):
        scene.frame_set(i+1);view(turn);samples.append(sample())
        scene.render.filepath=str(raw/f"wind-{turn:02d}-{i:02d}.png")
        bpy.ops.render.render(write_still=True)
    np.savez_compressed(raw/f"projected-{turn:02d}.npz",points=np.stack(samples),indices=idx,face_sizes=lens)
    print("Rendered rooted foliage heading",turn,flush=True)
assert digest(originals)==before
(out/"wind-rig.json").write_text(json.dumps({"source":"v017 native blend","geometry_before":before,"geometry_after":digest(originals),"grid":[8,8],"cells":64,"wind_objects":report,"max_tip_displacement_world":maximum,"frames":N,"period_ms":4000,"root_lock_verified":True,"outside_playable_only":True,"rig":"two additive shape keys with periodic sine/cosine weights; fixed lowest/root vertices; no Z change"},indent=2)+"\n")
