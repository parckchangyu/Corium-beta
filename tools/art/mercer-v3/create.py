"""U01 V3 review: real MPFB male anatomy, posed rig, fitted hard-surface armor,
Cycles texture baking, independent candidate. No Artlist model imported here.
"""
import bpy, addon_utils, importlib, math, sys, json, hashlib
from pathlib import Path
from mathutils import Vector, Matrix, Quaternion
import numpy as np
from math import sin,cos,pi
OUT=Path(sys.argv[sys.argv.index('--')+1]);OUT.mkdir(parents=True,exist_ok=True)
SKINS=Path(sys.argv[sys.argv.index('--')+2])
sys.path.insert(0,str(Path(__file__).parent.parent/'studio'))
from bake import active,unwrap_atlas,bake_maps,apply_atlas,triangles
report={'revision':'mercer-v3','artlist_credits':0,'deployed':False,'stages':{}}
def record(n,v):
    report['stages'][n]=v;(OUT/'v3-report.json').write_text(json.dumps(report,indent=2,default=str));print('V3',n,v,flush=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
mods=[m.__name__ for m in addon_utils.modules(refresh=True) if m.__name__.split('.')[-1]=='mpfb']
assert mods,'MPFB required'
module=mods[0];addon_utils.enable(module,default_set=False,persistent=False)
assert addon_utils.check(module)[1],'MPFB activation failed'
svc=importlib.import_module(module+'.services')
d=svc.TargetService.get_default_macro_info_dict();d.update({'gender':1.,'age':.64,'muscle':.78,'weight':.64,'height':.47})
body=svc.HumanService.create_human(mask_helpers=True,detailed_helpers=True,extra_vertex_groups=True,feet_on_ground=True,scale=.1,macro_detail_dict=d)
rig=svc.HumanService.add_builtin_rig(body,'game_engine',import_weights=True)
assert rig and rig.type=='ARMATURE' and len(rig.data.bones)>15
rig.name='U01 anatomical source rig';body.name='U01 MPFB anatomy source'
bpy.context.view_layer.update()
def helper(name):
    g=body.vertex_groups.get(name)
    if not g:return None
    pts=[];keys=body.data.shape_keys
    for v in body.data.vertices:
        if not any(x.group==g.index and x.weight>.1 for x in v.groups):continue
        p=v.co.copy()
        if keys:
            basis=keys.key_blocks[0].data[v.index].co;p=basis.copy()
            for k in list(keys.key_blocks)[1:]:
                if abs(k.value)>1e-7:p+=(k.data[v.index].co-basis)*k.value
        pts.append(body.matrix_world@p)
    return sum(pts,Vector())/len(pts) if pts else None
eyes=[helper('joint-'+s+'-eye') for s in ['l','r']]
# Aim actual anatomical arm chains at a neutral combat pose.
for pb in rig.pose.bones:pb.rotation_mode='QUATERNION'
def aim(name,direction):
    b=rig.pose.bones[name];q=(b.tail-b.head).normalized().rotation_difference(Vector(direction).normalized())
    old=b.matrix.copy();m=q.to_matrix().to_4x4()@old;m.translation=old.translation;b.matrix=m;bpy.context.view_layer.update()
for s,k in [('l',1),('r',-1)]:
    aim('upperarm_'+s,(k*.31,-.05,-.95));aim('lowerarm_'+s,(-k*.12,-.83,-.55));aim('hand_'+s,(-k*.12,-.83,-.55))
for s in ['l','r']:
    for f in ['index','middle','ring','pinky']:
        for i in range(1,4):
            n=f+'_%02d_'%i+s
            if n in rig.pose.bones:rig.pose.bones[n].rotation_quaternion=Quaternion((1,0,0),.30 if i==1 else .42)
bpy.context.view_layer.update()
# Preserve editable full anatomical rig BEFORE creating the static review mesh.
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'U01-v3-anatomical-rig.blend'))
dg=bpy.context.evaluated_depsgraph_get();ev=body.evaluated_get(dg)
me=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg);me.transform(ev.matrix_world)
assert 1000<len(me.vertices)<19158 and me.uv_layers
coords=np.array([tuple(v.co) for v in me.vertices]);mn=coords.min(0);mx=coords.max(0)
f=1.015/(mx[2]-mn[2]);origin=Vector(((mn[0]+mx[0])/2,(mn[1]+mx[1])/2,mn[2]))
def N(p):return (Vector(p)-origin)*f
J={b.name:(N(rig.matrix_world@b.head),N(rig.matrix_world@b.tail)) for b in rig.pose.bones}
eyes=[N(p) if p is not None else None for p in eyes]
for v in me.vertices:v.co=N(v.co)
me.update();P=np.array([tuple(v.co) for v in me.vertices])
body2=bpy.data.objects.new('U01 posed anatomical review mesh',me);bpy.context.collection.objects.link(body2)
for o in list(bpy.context.scene.objects):
    if o!=body2:bpy.data.objects.remove(o,do_unlink=True)
record('anatomy',{'module':module,'vertices':len(me.vertices),'rig_bones':len(J),'pose_source':'MPFB game_engine weighted rig; static review evaluated from posed mesh'})
def rgba(h):
    vals=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in vals)+(1,)
def mat(name,h,metal=0,rough=.7,wear=False,cloth=False):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=rgba(h);n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgba(h);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    t=n.new('ShaderNodeTexCoord');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=34 if wear else 60;noise.inputs['Detail'].default_value=4;l.new(t.outputs['Generated'],noise.inputs['Vector'])
    ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.20;ramp.color_ramp.elements[1].position=.83
    c=rgba(h);ramp.color_ramp.elements[0].color=tuple(x*.50 for x in c[:3])+(1,);ramp.color_ramp.elements[1].color=tuple(min(1,x*1.40+.01) for x in c[:3])+(1,)
    l.new(noise.outputs['Fac'],ramp.inputs[0])
    if wear:
        geo=n.new('ShaderNodeNewGeometry');edge=n.new('ShaderNodeMapRange');edge.inputs['From Min'].default_value=.50;edge.inputs['From Max'].default_value=.60;l.new(geo.outputs['Pointiness'],edge.inputs['Value'])
        mlt=n.new('ShaderNodeMath');mlt.operation='MULTIPLY';l.new(edge.outputs[0],mlt.inputs[0]);l.new(noise.outputs['Fac'],mlt.inputs[1])
        mix=n.new('ShaderNodeMixRGB');l.new(mlt.outputs[0],mix.inputs[0]);l.new(ramp.outputs['Color'],mix.inputs[1]);mix.inputs[2].default_value=rgba('838991');l.new(mix.outputs[0],p.inputs['Base Color'])
    else:l.new(ramp.outputs['Color'],p.inputs['Base Color'])
    fine=n.new('ShaderNodeTexNoise');fine.inputs['Scale'].default_value=200 if cloth else 130;fine.inputs['Detail'].default_value=2;l.new(t.outputs['Generated'],fine.inputs['Vector'])
    bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.23 if cloth else .12;bump.inputs['Distance'].default_value=.0018;l.new(fine.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs['Normal'],p.inputs['Normal'])
    return m
skin=mat('Weathered skin','b18468',0,.84)
skin_path=None
for p in sorted(SKINS.rglob('*.mhmat')):
    if 'middleage_slavic_male' not in str(p).lower():continue
    for line in p.read_text(errors='ignore').splitlines():
        a=line.strip().split(None,1)
        if len(a)==2 and a[0].lower()=='diffusetexture':
            q=(p.parent/a[1].strip()).resolve()
            if q.is_file() and q.is_relative_to(SKINS.resolve()):skin_path=q;break
    if skin_path:break
if skin_path:
    im=bpy.data.images.load(str(skin_path),check_existing=False)
    if max(im.size)>1024:
        w,h=im.size;k=1024/max(w,h);im.scale(max(1,round(w*k)),max(1,round(h*k)))
    im.pack();n=skin.node_tree.nodes;t=n.new('ShaderNodeTexImage');t.image=im;skin.node_tree.links.new(t.outputs['Color'],n.get('Principled BSDF').inputs['Base Color'])
    record('skin',{'source':'MakeHuman skins02 CC0 / jartur69 middleage slavic male','sha256':hashlib.sha256(skin_path.read_bytes()).hexdigest(),'texture':list(im.size)})
else:
    record('skin',{'source':'procedural fallback; source CC0 skin not acquired'})
cloth=mat('Undersuit woven graphite','30343b',0,.95,cloth=True)
blue=mat('Cobalt military steel','34466b',.25,.69,wear=True)
blue2=mat('Armour raised slate','50648b',.22,.64,wear=True)
steel=mat('Worn bare metal','777e86',.48,.61,wear=True)
iron=mat('Black oxide','373e46',.30,.79,wear=True)
rubber=mat('Rubber gasket','25282c',0,.95,cloth=True)
gold=mat('Amber IFF','c2a04c',.12,.68,wear=True)
hair=mat('Short dark beard','494038',0,.93,cloth=True)
white=mat('Sclera','c7c1ae',0,.65);iris=mat('Grey green iris','65736b',0,.56);pupil=mat('Pupil','22262b',0,.7)
head=J['head'][0];neck=J['neck_01'][0];eye_z=sum(x.z for x in eyes if x is not None)/max(1,sum(x is not None for x in eyes))
if eye_z==0:eye_z=head.z+.035
# Clothe every surface below the anatomical head. No naked anatomy exported as a game unit.
body2.data.materials.clear();body2.data.materials.append(cloth);body2.data.materials.append(skin)
for poly in me.polygons:
    z=sum(me.vertices[i].co.z for i in poly.vertices)/len(poly.vertices);poly.material_index=1 if z>head.z-.037 else 0;poly.use_smooth=True
gear=[];attachments={}
def reg(o,bone):
    gear.append(o);attachments[o.name]=bone;return o
def msh(name,v,fs,m,bone):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],fs);me.update()
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);me.materials.append(m);return reg(o,bone)
def bevel(o,w=.002):
    active([o],o);b=o.modifiers.new('Machined edge','BEVEL');b.width=w;b.segments=2;bpy.ops.object.modifier_apply(modifier=b.name)
    b=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=b.name);return o
def octa(w,h,k=.16):
    w/=2;h/=2;c=min(w,h)*k;return [(-w+c,-h),(w-c,-h),(w,-h+c),(w,h-c),(w-c,h),(-w+c,h),(-w,h-c),(-w,-h+c)]
def plate(name,c,outline,d,m,bone,a=0,curve=.006):
    c=Vector(c);n=len(outline);v=[];fs=[];w=max(abs(x) for x,z in outline)
    for y,s in [(d/2,.85),(d*.29,1),(-d*.29,1),(-d/2,.85)]:
        for x,z in outline:
            x*=s;z*=s;yy=y-curve*(1-(x/w)**2);v.append(tuple(c+Vector((x*cos(a)-yy*sin(a),x*sin(a)+yy*cos(a),z))))
    for i in range(3):
        for j in range(n):k=i*n+j;l=i*n+(j+1)%n;fs.append((k,l,l+n,k+n))
    fs.extend([tuple(reversed(range(n))),tuple(range(3*n,4*n))]);return bevel(msh(name,v,fs,m,bone),min(.002,d*.08))
def loft(name,c,axis,rings,m,bone,n=20,power=.60,arc=(-pi,pi)):
    c=Vector(c);z=Vector(axis).normalized();x=Vector((1,0,0));x-=z*x.dot(z)
    if x.length<.01:x=Vector((0,1,0));x-=z*x.dot(z)
    x.normalize();y=z.cross(x);v=[];fs=[];full=abs(arc[1]-arc[0]-2*pi)<1e-5;nn=n if full else n+1
    for pos,rx,ry,ox,oy in rings:
        for i in range(nn):
            t=arc[0]+(arc[1]-arc[0])*i/n
            xx=math.copysign(abs(sin(t))**power,sin(t))*rx+ox;yy=-math.copysign(abs(cos(t))**power,cos(t))*ry+oy
            v.append(tuple(c+z*pos+x*xx+y*yy))
    for j in range(len(rings)-1):
        for i in range(n):a=j*nn+i;b=j*nn+(i+1)%nn;fs.append((a,b,b+nn,a+nn))
    if full:fs.extend([tuple(reversed(range(nn))),tuple(range((len(rings)-1)*nn,len(rings)*nn))])
    o=msh(name,v,fs,m,bone)
    if not full:
        active([o],o);m=o.modifiers.new('Armour shell thickness','SOLIDIFY');m.thickness=.005;bpy.ops.object.modifier_apply(modifier=m.name)
    return bevel(o,.0015)
def sphere(name,p,r,m,bone,n=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=8,location=p);o=bpy.context.object;o.name=name;o.scale=r;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    return reg(o,bone)
def bolt(x,y,z,bone):
    bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.0038,depth=.003,location=(x,y,z),rotation=(pi/2,0,0));o=bpy.context.object;o.name='Mechanical fastener';o.data.materials.append(steel);reg(o,bone)
def section(z,limit=.15,band=.022):
    q=P[(abs(P[:,2]-z)<band)&(abs(P[:,0])<limit)]
    if len(q)<6:return .1,.06,.0
    return max(abs(q[:,0])),(q[:,1].max()-q[:,1].min())*.5,(q[:,1].max()+q[:,1].min())*.5
waist=J['pelvis'][0].z;shoulder=(J['upperarm_l'][0].z+J['upperarm_r'][0].z)*.5
lo=waist+.015;hi=shoulder+.025;span=hi-lo
rings=[]
for t in [0,.13,.44,.77,.92,1]:
    z=lo+t*span;rx,ry,cy=section(z);rings.append((z,max(.093,rx)+.014,max(.055,ry)+.019,0,cy))
loft('Fitted chest main shell',(0,0,0),(0,0,1),rings,blue,'spine_03',24)
mid=lo+.66*span;rx,ry,cy=section(mid);fy=cy-ry-.035
for s in [-1,1]:
    outline=[(-.074,-.040),(.053,-.058),(.083,-.032),(.080,.040),(.037,.063),(-.057,.053),(-.079,.018)]
    plate('Separate angular breastplate',(s*.073,fy,mid),outline,.030,blue2,'spine_03',s*.14,.012)
    plate('Worn breastplate rim',(s*.073,fy-.019,mid+.040),octa(.105,.014),.006,steel,'spine_03',s*.14)
    for dx in [-.04,.04]:bolt(s*.073+dx,fy-.026,mid+.008,'spine_03')
plate('Sternum recessed armor',(0,fy-.020,mid-.036),octa(.060,.068),.018,iron,'spine_03')
plate('Chest amber badge',(-.078,fy-.027,mid+.022),octa(.035,.015),.006,gold,'spine_03',curve=0)
for j in range(3):
    z=lo+.026+j*.033;rr,dd,yy=section(z)
    plate('Layered abdominal armor',(0,yy-dd-.022,z),octa(.178-j*.011,.040),.023,blue if j%2 else iron,'spine_02',curve=.014)
by=cy+ry+.031
plate('Backpack base',(0,by,mid),octa(.215,.209),.067,blue,'spine_03',pi,.015)
plate('Backpack inset',(0,by+.037,mid),octa(.155,.149),.020,iron,'spine_03',pi,.005)
for j in range(5):plate('Rear heat vent',(0,by+.051,mid+.04-j*.021),octa(.112,.010),.006,steel,'spine_03',pi,0)
rx,ry,cy=section(waist+.005)
loft('Fitted webbing belt',(0,cy,0),(0,0,1),[(waist-.018,rx+.018,ry+.02,0,0),(waist+.018,rx+.018,ry+.02,0,0)],iron,'pelvis')
plate('Belt latch',(0,cy-ry-.025,waist),octa(.062,.041),.021,steel,'pelvis')
for s,sign in [('l',1),('r',-1)]:
    for stem,r,mm in [('upperarm',.049,blue),('lowerarm',.044,blue2),('thigh',.058,blue),('calf',.051,blue)]:
        n=stem+'_'+s;a,b=J[n];axis=b-a;L=axis.length;direction=axis.normalized()
        # Fit cross-section to the actual anatomical surface near the bone's central span.
        A=np.array(a);D=np.array(direction);q=P-A;t=q@D;off=q-t[:,None]*D
        sel=(t>.17*L)&(t<.79*L)&(np.linalg.norm(off,axis=1)<r*1.7)
        if sel.sum()>12:r=max(r,min(r*1.18,float(np.percentile(np.linalg.norm(off[sel],axis=1),92))+.007))
        loft(stem+' tapered articulated shell',a,axis,[(.10*L,r*.75,r*.82,0,0),(.22*L,r*1.07,r*1.06,0,0),(.60*L,r*1.03,r*1.04,0,0),(.88*L,r*.79,r*.84,0,0)],mm,n,16)
        c=a.lerp(b,.50);plate(stem+' raised angular overlay',c+Vector((0,-r*.82,0)),octa(r*1.50,L*.46),.017,blue2,n,sign*.10,.009)
    a=J['upperarm_'+s][0]+Vector((sign*.021,0,-.017))
    # Faceted shoulder rather than rounded toy dome.
    loft('Angular layered pauldron',a,(0,0,1),[(-.047,.065,.073,0,0),(-.022,.087,.092,0,0),(.015,.087,.091,0,0),(.048,.053,.060,0,0)],blue,'upperarm_'+s,16,.48)
    plate('Shoulder inset plate',a+Vector((0,-.071,.004)),[(-.067,-.023),(.057,-.032),(.078,-.005),(.043,.036),(-.043,.041),(-.076,.012)],.026,blue2,'upperarm_'+s,sign*.12,.008)
    plate('Shoulder scuffed lower edge',a+Vector((0,-.087,-.024)),octa(.113,.012),.007,steel,'upperarm_'+s,sign*.10)
    k=J['calf_'+s][0];plate('Patella armor',k+Vector((0,-.061,.005)),octa(.105,.083),.032,blue2,'calf_'+s,sign*.08,.011)
    a=J['foot_'+s][0];toe=J['ball_'+s][0];c=(a+toe)*.5
    loft('Grounded heavy boot',(c.x,c.y,0),(0,0,1),[(0,.065,.096,0,0),(.016,.070,.100,0,0),(.043,.064,.095,0,0),(.077,.056,.071,0,.012),(.107,.048,.052,0,.026)],iron,'foot_'+s,18,.55)
    loft('Boot tread rubber',(c.x,c.y,0),(0,0,1),[(0,.070,.102,0,0),(.016,.070,.102,0,0)],rubber,'foot_'+s,16,.55)
    plate('Boot toe armor',(c.x,c.y-.075,.048),octa(.105,.042),.028,blue,'foot_'+s,curve=.012)
    hand=J['hand_'+s][0].lerp(J['hand_'+s][1],.6);plate('Gauntlet knuckle plate',hand+Vector((0,-.033,0)),octa(.059,.042),.014,iron,'hand_'+s)
    plate('Belt utility pouch',(sign*.092,cy-ry-.026,waist-.012),octa(.056,.065),.034,iron,'pelvis')
# Helmet crown derives from *actual* head mesh; protect top/side without facial clipping.
hp=P[P[:,2]>head.z-.018];hmin=hp.min(0);hmax=hp.max(0)
cx=(hmin[0]+hmax[0])*.5;cy=(hmin[1]+hmax[1])*.5+.006
rx=max(abs(hp[:,0]-cx))+.012;ry=max(abs(hp[:,1]-cy))+.014
bottom=max(eye_z+.015,head.z+.018);top=hmax[2]+.016
assert top-bottom>.025,('helmet eye aperture',bottom,top)
rings=[]
for t in [0,.10,.38,.67,.87,.96,1]:
    z=bottom+(top-bottom)*t;h=hp[abs(hp[:,2]-z)<.023]
    r1=max(abs(h[:,0]-cx))+.012 if len(h)>4 else rx*max(.10,cos(t*pi/2))
    r2=max(abs(h[:,1]-cy))+.013 if len(h)>4 else ry*max(.10,cos(t*pi/2))
    if t==1:r1*=.45;r2*=.45
    rings.append((z,max(.009,r1),max(.009,r2),0,0))
loft('Measured helmet crown',(cx,cy,0),(0,0,1),rings,blue,'head',28,.70)
loft('Helmet brow brim',(cx,cy,0),(0,0,1),[(bottom-.002,rx,ry,0,0),(bottom+.006,rx+.004,ry+.004,0,0),(bottom+.014,rx,ry,0,0)],blue2,'head',24,.63)
loft('Helmet open-face side and rear protection',(cx,cy,0),(0,0,1),[(eye_z-.055,rx*.92,ry*.90,0,0),(eye_z-.028,rx*1.03,ry,0,0),(bottom+.005,rx,ry,0,0)],blue,'head',24,.72,arc=(pi*.36,pi*1.64))
plate('Helmet visor metal strip',(cx,cy-ry-.006,bottom+.006),octa(rx*1.50,.010),.009,steel,'head',curve=.006)
for sign in [-1,1]:
    plate('Angled cheek guard',(cx+sign*rx*.96,cy-.014,eye_z-.026),[(-.018,-.030),(.018,-.030),(.022,-.009),(.021,.031),(-.017,.028),(-.022,.005)],.020,blue,'head',-sign*.90,.004)
    plate('Side comms housing',(cx+sign*(rx+.005),cy+.009,eye_z+.016),octa(.034,.046),.019,iron,'head',-sign*pi/2,.003)
    plate('Helmet amber stripe',(cx+sign*(rx+.015),cy+.01,eye_z+.034),octa(.010,.019),.005,gold,'head',-sign*pi/2,0)
for p in eyes:
    if p is None:continue
    sphere('Inset eye',p,(.009,.010,.008),white,'head')
    sphere('Grey-green iris',p+Vector((0,-.009,0)),(.0033,.0016,.0033),iris,'head',12)
    sphere('Pupil',p+Vector((0,-.0102,0)),(.0018,.0008,.0018),pupil,'head',12)
if skin_path is None:sphere('Short beard volume',(cx,hmin[1]+.022,eye_z-.044),(rx*.57,.017,.022),hair,'head',20)
# High collar below face, separate from helmet.
loft('Neck armored collar',(0,0,0),(0,0,1),[(neck.z-.042,.094,.073,0,.008),(neck.z-.019,.112,.084,0,.008),(neck.z+.003,.085,.070,0,.008)],blue2,'spine_03',22)
# Shield is one large readable, beveled industrial assembly with an actual grip position.
hand=J['hand_l'][0];c=Vector((hand.x+.025,hand.y-.086,.450))
o=[(-.115,-.270),(.103,-.270),(.148,-.221),(.156,.219),(.113,.268),(-.105,.268),(-.154,.215),(-.153,-.222)]
plate('Shield structural frame',c,o,.061,iron,'hand_l',-.13,.019)
plate('Shield steel edge reinforcement',c+Vector((0,-.037,0)),[(x*.96,z*.96) for x,z in o],.017,steel,'hand_l',-.13,.014)
plate('Shield cobalt main strike face',c+Vector((0,-.051,0)),[(x*.85,z*.89) for x,z in o],.019,blue,'hand_l',-.13,.014)
plate('Shield raised angular front field',c+Vector((0,-.066,.006)),[(-.065,-.177),(.066,-.177),(.077,-.140),(.074,.145),(.051,.182),(-.052,.182),(-.077,.145),(-.078,-.138)],.014,blue2,'hand_l',-.13,.010)
plate('Shield dark IFF recess',c+Vector((0,-.077,.082)),octa(.074,.031),.007,iron,'hand_l',-.13,.002)
plate('Shield amber IFF',c+Vector((0,-.082,.082)),octa(.049,.011),.004,gold,'hand_l',-.13,0)
plate('Shield hand attachment',hand+Vector((0,-.035,0)),octa(.082,.055),.061,iron,'hand_l',-.13,.004)
for x in [-.114,.114]:
    for z in [-.19,.19]:bolt(c.x+x,c.y-.067,c.z+z,'hand_l')
record('geometry',{'armor_objects':len(gear),'armor_triangles':sum(triangles(o) for o in gear),'head_bounds':[hmin.tolist(),hmax.tolist()],'eye_height':eye_z,'helmet_brow_height':bottom})
# Bake single gear atlas, separately bake body UVs to keep face resolution.
# Store each rigid piece's bone assignment in a vertex group before join for later rigging.
for o in gear:
    vg=o.vertex_groups.new(name=attachments[o.name]);vg.add(list(range(len(o.data.vertices))),1,'REPLACE')
active(gear,gear[0]);bpy.ops.object.join();armor=bpy.context.object;armor.name='U01 V3 gear with bone attachment groups'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for o in [armor,body2]:
    active([o],o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
unwrap_atlas(armor)
maps=bake_maps(armor,OUT/'armor-atlas',1024);apply_atlas(armor,maps)
bm=bake_maps(body2,OUT/'body-atlas',1024);apply_atlas(body2,bm)
record('baking',{'maps':['baseColor','normal','ao'],'body_resolution':1024,'armor_resolution':1024,'actual_cycles_surface_bake':True,'high_to_low_transfer':False})
# Keep the editable unoptimized scene. Reduce only the static review mesh, preserving UVs.
active([body2,armor],armor);bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'U01-mercer-v3.blend'))
for o,r in [(body2,.43),(armor,.74)]:
    active([o],o);mod=o.modifiers.new('Static review reduction','DECIMATE');mod.ratio=r;bpy.ops.object.modifier_apply(modifier=mod.name)
active([body2,armor],armor)
bpy.ops.export_scene.gltf(filepath=str(OUT/'candidate.glb'),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT')
p=OUT/'candidate.glb';record('export',{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'triangles':triangles(body2)+triangles(armor),'rigged_glb':False,'anatomical_source_rig_saved':True,'status':'static visual candidate; final armor rig and clips gated on visual approval'})
