"""U01 V4: actual anatomy fitted plates, scanned metal, sculpted face and CC0 kit part,
Cycles texture baking, independent candidate. No Artlist model imported here.
"""
import bpy, addon_utils, importlib, math, sys, json, hashlib, struct, zlib
from pathlib import Path
from mathutils import Vector, Matrix, Quaternion
import numpy as np
from math import sin,cos,pi
OUT=Path(sys.argv[sys.argv.index('--')+1]);OUT.mkdir(parents=True,exist_ok=True)
SKINS=Path(sys.argv[sys.argv.index('--')+2])
INPUTS=Path(sys.argv[sys.argv.index('--')+3])
sys.path.insert(0,str(Path(__file__).parent.parent/'studio'))
from bake import active,unwrap_atlas,bake_maps,apply_atlas,triangles
report={'revision':'mercer-v4','artlist_credits':0,'deployed':False,'stages':{}}
def record(n,v):
    report['stages'][n]=v;(OUT/'v3-report.json').write_text(json.dumps(report,indent=2,default=str));print('V3',n,v,flush=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
mods=[m.__name__ for m in addon_utils.modules(refresh=True) if m.__name__.split('.')[-1]=='mpfb']
assert mods,'MPFB required'
module=mods[0];addon_utils.enable(module,default_set=False,persistent=False)
assert addon_utils.check(module)[1],'MPFB activation failed'
svc=importlib.import_module(module+'.services')
d=svc.TargetService.get_default_macro_info_dict();d.update({'gender':1.,'age':.69,'muscle':.88,'weight':.72,'height':.43})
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
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'U01-v4-anatomical-rig.blend'))
dg=bpy.context.evaluated_depsgraph_get();ev=body.evaluated_get(dg)
me=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg);me.transform(ev.matrix_world)
assert 1000<len(me.vertices)<19158 and me.uv_layers
coords=np.array([tuple(v.co) for v in me.vertices]);mn=coords.min(0);mx=coords.max(0)
f=1.015/(mx[2]-mn[2]);origin=Vector(((mn[0]+mx[0])/2,(mn[1]+mx[1])/2,mn[2]))
# Independent anatomy mapped to the wide, low silhouette seen in the approved benchmark.
def N(p):
    a=(Vector(p)-origin)*f;z=a.z
    h=float(np.clip((z-.82)/.10,0,1));h=h*h*(3-2*h)
    return Vector((a.x*(1.31+.36*h),a.y*(1.31+.05*h),float(np.interp(z,[0,.22,.45,.68,.82,.90,.96,1.015],[0,.185,.39,.58,.705,.785,.914,1.015]))))
J={b.name:(N(rig.matrix_world@b.head),N(rig.matrix_world@b.tail)) for b in rig.pose.bones}
eyes=[N(p) if p is not None else None for p in eyes]
for v in me.vertices:v.co=N(v.co)
me.update();P=np.array([tuple(v.co) for v in me.vertices])
body2=bpy.data.objects.new('U01 posed anatomical review mesh',me);bpy.context.collection.objects.link(body2)
for o in list(bpy.context.scene.objects):
    if o!=body2:bpy.data.objects.remove(o,do_unlink=True)
record('anatomy',{'proportion':'widened and lowered stance, enlarged cranial region','module':module,'vertices':len(me.vertices),'rig_bones':len(J),'pose_source':'MPFB game_engine weighted rig; static review evaluated from posed mesh'})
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
    raise RuntimeError('Required CC0 male skin unavailable; no silent substitute')
cloth=mat('Undersuit woven graphite','30343b',0,.95,cloth=True)
blue=mat('Cobalt military steel','34466b',.25,.69,wear=True)
blue2=mat('Armour raised slate','50648b',.22,.64,wear=True)
steel=mat('Worn bare metal','777e86',.48,.61,wear=True)
iron=mat('Black oxide','373e46',.30,.79,wear=True)
rubber=mat('Rubber gasket','25282c',0,.95,cloth=True)
gold=mat('Amber IFF','c2a04c',.12,.68,wear=True)
hair=mat('Short dark beard','494038',0,.93,cloth=True)
white=mat('Sclera','c7c1ae',0,.65);iris=mat('Grey green iris','65736b',0,.56);pupil=mat('Pupil','22262b',0,.7)
# Use real scanned blue painted steel before baking. Do not reuse Artlist textures.
def scanned(m,tint):
    n=m.node_tree.nodes;l=m.node_tree.links;p=n.get('Principled BSDF')
    uv=n.new('ShaderNodeTexCoord');mapping=n.new('ShaderNodeVectorMath');mapping.operation='SCALE';mapping.inputs[3].default_value=2.8;l.new(uv.outputs['Object'],mapping.inputs[0])
    maps={}
    for k in ['diff','nor_gl','rough']:
        file=INPUTS/(k+'.jpg');assert file.is_file() and file.stat().st_size>1000,file
        im=bpy.data.images.load(str(file),check_existing=True);im.colorspace_settings.name='sRGB' if k=='diff' else 'Non-Color';im.pack()
        t=n.new('ShaderNodeTexImage');t.image=im;t.projection='BOX';t.projection_blend=.20;l.new(mapping.outputs['Vector'],t.inputs['Vector']);maps[k]=t
    mix=n.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=.70;mix.inputs[2].default_value=rgba(tint)
    l.new(maps['diff'].outputs['Color'],mix.inputs[1]);l.new(mix.outputs[0],p.inputs['Base Color'])
    # Scan micro-normal is interpreted in the generated surface UV after atlas unwrap.
    normal=n.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.48;l.new(maps['nor_gl'].outputs['Color'],normal.inputs['Color']);l.new(normal.outputs['Normal'],p.inputs['Normal'])
    l.new(maps['rough'].outputs['Color'],p.inputs['Roughness'])
    p.inputs['Metallic'].default_value=.16
scanned(blue,'bbc8e0');scanned(blue2,'dce3f0')
record('scan_material',{'source':'Poly Haven blue_metal_plate, Rob Tuytel, CC0','files':{k:hashlib.sha256((INPUTS/(k+'.jpg')).read_bytes()).hexdigest() for k in ['diff','nor_gl','rough']}})
head=J['head'][0];neck=J['neck_01'][0];eye_z=sum(x.z for x in eyes if x is not None)/max(1,sum(x is not None for x in eyes))
if eye_z==0:eye_z=head.z+.035
# Clothe every surface below the anatomical head. No naked anatomy exported as a game unit.
body2.data.materials.clear();body2.data.materials.append(cloth);body2.data.materials.append(skin)
for poly in me.polygons:
    z=sum(me.vertices[i].co.z for i in poly.vertices)/len(poly.vertices);poly.material_index=1 if z>head.z-.070 else 0;poly.use_smooth=True
# Anatomical beard pigment follows the lower jaw, upper lip and sideburns.
hp=P[P[:,2]>head.z-.055];hmn=hp.min(0);hmx=hp.max(0);hx=max(abs(hp[:,0]));back_y=hmx[1]
eye_x=abs(eyes[0].x) if eyes[0] is not None else hx*.43
def ease(t):
    t=max(0,min(1,float(t)));return t*t*(3-2*t)
def beardmask(co):
    x,y,z=co;front=ease((back_y-y-.035)/.075)
    top=eye_z-.057+.043*min(1,abs(x)/max(hx*.80,.001))**1.8+.002*sin(x*460)
    chin=ease((top-z)/.012)*ease((z-(eye_z-.143))/.015)
    must=math.exp(-(x/max(hx*.54,.018))**4-((z-(eye_z-.047))/.008)**2)
    return max(chin,must*.98)*front*ease((hx*1.03-abs(x))/.015)
ca=me.color_attributes.new(name='MercerFaceMask',type='FLOAT_COLOR',domain='POINT')
for i,v in enumerate(me.vertices):
    x,y,z=v.co;br=math.exp(-((abs(x)-eye_x)/.029)**2-((z-(eye_z+.012))/.008)**2)*ease((back_y-y-.07)/.05)
    ca.data[i].color=(beardmask(v.co),br,0,1)
n=skin.node_tree.nodes;l=skin.node_tree.links;p=n.get('Principled BSDF');src=p.inputs['Base Color'].links[0].from_socket
attr=n.new('ShaderNodeVertexColor');attr.layer_name=ca.name;sep=n.new('ShaderNodeSeparateColor');l.new(attr.outputs['Color'],sep.inputs[0])
m1=n.new('ShaderNodeMath');m1.operation='MAXIMUM';l.new(sep.outputs['Red'],m1.inputs[0]);l.new(sep.outputs['Green'],m1.inputs[1])
hairnoise=n.new('ShaderNodeTexNoise');hairnoise.inputs['Scale'].default_value=165;hairnoise.inputs['Detail'].default_value=3
hr=n.new('ShaderNodeValToRGB');hr.color_ramp.elements[0].color=rgba('332d28');hr.color_ramp.elements[1].color=rgba('817568');l.new(hairnoise.outputs['Fac'],hr.inputs[0])
mix=n.new('ShaderNodeMixRGB');l.new(m1.outputs[0],mix.inputs[0]);l.new(src,mix.inputs[1]);l.new(hr.outputs['Color'],mix.inputs[2]);l.new(mix.outputs[0],p.inputs['Base Color'])
gear=[];attachments={};fit_log=[]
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
# Actual surface duplication -> SHRINKWRAP -> SOLIDIFY -> BEVEL.
waist=J['pelvis'][0].z;shoulder=(J['upperarm_l'][0].z+J['upperarm_r'][0].z)*.5
bw=abs(J['upperarm_l'][0].x);lo=waist+.015;hi=shoulder+.030;spanz=hi-lo
def conform(name,predicate,material,bone,offset=.012,thick=.012):
    polys=[p for p in me.polygons if predicate(Vector(p.center))]
    if len(polys)<7:raise RuntimeError('insufficient body surface '+name+' '+str(len(polys)))
    ids=sorted({i for p in polys for i in p.vertices});idx={v:i for i,v in enumerate(ids)}
    o=msh(name,[tuple(me.vertices[i].co) for i in ids],[[idx[i] for i in p.vertices] for p in polys],material,bone)
    active([o],o)
    sm=o.modifiers.new('Relax anatomical plate','SMOOTH');sm.factor=.5;sm.iterations=2;bpy.ops.object.modifier_apply(modifier=sm.name)
    sw=o.modifiers.new('Conform to actual body','SHRINKWRAP');sw.target=body2;sw.wrap_method='NEAREST_SURFACEPOINT';sw.wrap_mode='ABOVE_SURFACE';sw.offset=offset;bpy.ops.object.modifier_apply(modifier=sw.name)
    so=o.modifiers.new('Physical plate thickness','SOLIDIFY');so.thickness=thick;so.offset=1;so.use_rim=True;bpy.ops.object.modifier_apply(modifier=so.name)
    be=o.modifiers.new('Machined edge','BEVEL');be.width=min(.0023,thick*.22);be.segments=1;be.limit_method='ANGLE';be.angle_limit=.52;bpy.ops.object.modifier_apply(modifier=be.name)
    for p in o.data.polygons:p.use_smooth=True
    fit_log.append({'part':name,'body_faces':len(polys),'offset':offset,'thickness':thick,'applied':['SHRINKWRAP','SOLIDIFY','BEVEL']})
    return o
mid=lo+.66*spanz
for k in [-1,1]:
    conform('Anatomic breastplate '+str(k),lambda p,k=k:lo+.16*spanz<p.z<hi and .009<k*p.x<bw*.95 and p.y<-.005,blue,'spine_03',.017,.019)
    conform('Anatomic back armor '+str(k),lambda p,k=k:lo+.16*spanz<p.z<hi and .006<k*p.x<bw*.95 and p.y>.028,blue,'spine_03',.016,.016)
for i in range(3):
    z=lo+(i+.55)*spanz*.20;h=spanz*.10
    conform('Overlapping abdominal lame '+str(i),lambda p,z=z,h=h:abs(p.z-z)<h and abs(p.x)<bw*.83 and p.y<-.006,blue2,'spine_02',.012+i*.002,.011)
rx,ry,cy=section(mid,limit=bw*.95,band=.028);fy=cy-ry-.039
plate('Central sternum armor',(0,fy,mid+.012),octa(.069,.092),.024,iron,'spine_03',curve=.012)
plate('Amber chest identification',(-.072,fy-.005,mid+.036),octa(.039,.015),.006,gold,'spine_03',curve=.002)
rx,ry,cy=section(waist+.018,limit=bw*.95)
loft('Load-bearing waist belt',(0,cy,0),(0,0,1),[(waist-.014,rx+.021,ry+.018,0,0),(waist+.024,rx+.023,ry+.021,0,0)],iron,'pelvis',24)
plate('Belt latch',(0,cy-ry-.027,waist+.005),octa(.066,.041),.020,steel,'pelvis',curve=.006)
def near(p,a,b,t0,t1,r):
    v=b-a;L=v.length;d=v/L;t=(p-a).dot(d);return t0*L<t<t1*L and (p-a-d*t).length<r
for s,k in [('l',1),('r',-1)]:
    for stem,rad,material in [('upperarm',.100,blue),('lowerarm',.085,blue2),('thigh',.115,blue),('calf',.095,blue2)]:
        n=stem+'_'+s;a,b=J[n]
        conform('Anatomic '+n,lambda p,a=a,b=b,rad=rad,k=k:near(p,a,b,.09,.88,rad) and p.x*k>.030,material,n,.013,.013)
        c=a.lerp(b,.54)
        if stem in ('lowerarm','calf'):
            conform('Raised impact zone '+n,lambda p,a=a,b=b,rad=rad,k=k,c=c:near(p,a,b,.22,.77,rad) and p.x*k>.030 and p.y<c.y+.010,blue,n,.028,.009)
    a=J['upperarm_'+s][0];b=J['upperarm_'+s][1]
    conform('Deltoid shoulder pauldron '+s,lambda p,a=a,b=b,k=k:near(p,a,b,-.20,.54,.12) and p.x*k>bw*.60 and p.z>shoulder-.085,blue2,'upperarm_'+s,.031,.020)
    c=a+Vector((k*.028,0,-.019))
    loft('Layered shoulder skirt '+s,c,(0,0,1),[(-.051,.071,.072,0,0),(-.033,.086,.090,0,0),(-.010,.084,.089,0,0)],blue,'upperarm_'+s,18,.82,arc=(-pi*.9,pi*.9))
    knee=J['calf_'+s][0];plate('Knee guard '+s,knee+Vector((0,-.063,.005)),octa(.119,.084),.026,blue2,'calf_'+s,k*.08,.018)
    a=J['foot_'+s][0];toe=J['ball_'+s][0];c=(a+toe)*.5
    loft('Broad grounded boot '+s,(c.x,c.y,0),(0,0,1),[(0,.073,.102,0,0),(.017,.078,.111,0,0),(.043,.074,.103,0,0),(.073,.061,.078,0,.010),(.094,.054,.058,0,.019)],iron,'foot_'+s,20,.65)
    loft('Boot tread '+s,(c.x,c.y,0),(0,0,1),[(0,.078,.111,0,0),(.016,.079,.112,0,0)],rubber,'foot_'+s,16,.64)
    plate('Boot toe cap '+s,(c.x,c.y-.084,.045),octa(.135,.044),.024,blue,'foot_'+s,curve=.013)
    hand=J['hand_'+s][0].lerp(J['hand_'+s][1],.55)
    plate('Heavy glove knuckle '+s,hand+Vector((0,-.035,0)),octa(.075,.046),.017,iron,'hand_'+s,curve=.012)
    for dx in [-.026,0,.026]:bolt(hand.x+dx,hand.y-.053,hand.z+.005,'hand_'+s)
    plate('Field kit pouch '+s,(k*.111,cy-ry-.031,waist-.023),octa(.070,.086),.046,iron,'pelvis',k*.10,.005)
# Beard has real jaw volume in addition to the painted beard mask.
conform('Short sculpted beard',lambda p:eye_z-.142<p.z<eye_z-.047 and beardmask(p)>.48,hair,'head',.003,.003)
record('body_fitted_armor',{'count':len(fit_log),'parts':fit_log})
# Actual licensed modular part only for rear equipment, recolored to Union material.
before=set(bpy.context.scene.objects);kitpath=INPUTS/'kit.glb'
bpy.ops.import_scene.gltf(filepath=str(kitpath));added=list(set(bpy.context.scene.objects)-before);bpy.context.view_layer.update()
kit_meshes=[]
for o in added:
    if o.type!='MESH':continue
    dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);m=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg);m.transform(ev.matrix_world)
    x=bpy.data.objects.new('Kenney rear equipment module',m);bpy.context.collection.objects.link(x);kit_meshes.append(x)
for o in added:bpy.data.objects.remove(o,do_unlink=True)
assert kit_meshes
ks=np.array([tuple(v.co) for o in kit_meshes for v in o.data.vertices]);kmin=ks.min(0);kmax=ks.max(0)
scale=np.array([.180,.074,.175])/np.maximum(kmax-kmin,1e-6);center=np.array([0,cy+ry+.054,mid])
for o in kit_meshes:
    for v in o.data.vertices:v.co=Vector((np.array(v.co)-(kmin+kmax)/2)*scale+center)
    o.data.materials.clear();o.data.materials.append(iron)
    for p in o.data.polygons:p.material_index=0
    reg(o,'spine_03')
plate('Rear module frame',center+np.array([0,-.026,0]),octa(.220,.211),.033,blue,'spine_03',pi,.008)
record('kitbash',{'source':'Kenney Space Kit machine-wireless.glb CC0; pinned converted copy Hidencod/tge-assets','sha256':hashlib.sha256(kitpath.read_bytes()).hexdigest(),'mesh_objects':len(kit_meshes)})
# No opaque bottom cap or brim crossing the facial aperture.
hp=P[P[:,2]>head.z-.060];hmin=hp.min(0);hmax=hp.max(0)
cx=(hmin[0]+hmax[0])*.5;cy=(hmin[1]+hmax[1])*.5+.005
rx=max(.119,max(abs(hp[:,0]-cx))+.011);ry=max(.102,max(abs(hp[:,1]-cy))+.011)
bottom=eye_z+.019;top=hmax[2]+.020
assert top-bottom>.027
n=32;v=[];fs=[]
for t,rad in [(0,1),(.13,1.01),(.42,.96),(.69,.80),(.87,.55),(.97,.24),(1,.040)]:
    for i in range(n):
        a=2*pi*i/n;v.append((cx+rx*rad*sin(a),cy-ry*rad*cos(a),bottom+(top-bottom)*t))
for k in range(6):
    for i in range(n):
        a=k*n+i;b=k*n+(i+1)%n;fs.append((a,b,b+n,a+n))
fs.append(tuple(range(6*n,7*n)))
o=msh('Open-bottom sculpted helmet',v,fs,blue,'head');active([o],o)
m=o.modifiers.new('Helmet shell thickness','SOLIDIFY');m.thickness=.007;m.offset=1;bpy.ops.object.modifier_apply(modifier=m.name);bevel(o,.0018)
loft('Open face side and rear helmet',(cx,cy,0),(0,0,1),[(eye_z-.052,rx*.91,ry*.90,0,0),(eye_z-.018,rx*1.03,ry,0,0),(bottom+.010,rx,ry,0,0)],blue,'head',28,.85,arc=(pi*.36,pi*1.64))
plate('Curved brow plate',(cx,cy-ry-.004,bottom+.005),octa(rx*1.55,.023),.018,blue2,'head',curve=.023)
plate('Brow steel rim',(cx,cy-ry-.016,bottom+.010),octa(rx*1.38,.009),.006,steel,'head',curve=.020)
for k in [-1,1]:
    poly=[(-.020,-.043),(.017,-.041),(.027,-.011),(.023,.031),(-.018,.033),(-.026,.005)]
    plate('Angular cheek guard',(cx+k*rx*.91,cy-.012,eye_z-.032),poly,.023,blue,'head',-k*.82,.010)
    plate('Temple module',(cx+k*(rx+.007),cy+.009,eye_z+.013),octa(.038,.046),.022,iron,'head',-k*pi/2,.006)
    plate('Helmet amber strip',(cx+k*(rx+.019),cy+.010,eye_z+.033),octa(.012,.019),.005,gold,'head',-k*pi/2,0)
for p in eyes:
    if p is None:continue
    sphere('Inset eye',p,(.011,.011,.010),white,'head',16)
    sphere('Grey-green iris',p+Vector((0,-.0104,0)),(.0041,.0018,.0041),iris,'head',12)
    sphere('Pupil',p+Vector((0,-.012,0)),(.0021,.0008,.0022),pupil,'head',12)
cz=head.z-.066
loft('Open neck collar',(0,.005,0),(0,0,1),[(cz-.043,.106,.087,0,0),(cz-.014,.137,.103,0,0),(cz+.005,.119,.092,0,0)],blue,'spine_03',24,.84,arc=(pi*.25,pi*1.75))
record('helmet',{'bounds':[hmin.tolist(),hmax.tolist()],'eye':eye_z,'brow':bottom,'open_bottom':True})
# Shield is one large readable, beveled industrial assembly with an actual grip position.
shield_start=len(gear);hand=J['hand_l'][0];c=Vector((hand.x+.006,hand.y-.072,.435))
o=[(-.130,-.270),(.117,-.270),(.167,-.221),(.177,.219),(.128,.268),(-.118,.268),(-.174,.215),(-.173,-.222)]
plate('Shield structural frame',c,o,.061,iron,'hand_l',-.13,.019)
plate('Shield steel edge reinforcement',c+Vector((0,-.037,0)),[(x*.96,z*.96) for x,z in o],.017,steel,'hand_l',-.13,.014)
plate('Shield cobalt main strike face',c+Vector((0,-.051,0)),[(x*.85,z*.89) for x,z in o],.019,blue,'hand_l',-.13,.014)
plate('Shield raised angular front field',c+Vector((0,-.066,.006)),[(-.065,-.177),(.066,-.177),(.077,-.140),(.074,.145),(.051,.182),(-.052,.182),(-.077,.145),(-.078,-.138)],.014,blue2,'hand_l',-.13,.010)
plate('Shield dark IFF recess',c+Vector((0,-.077,.082)),octa(.074,.031),.007,iron,'hand_l',-.13,.002)
plate('Shield amber IFF',c+Vector((0,-.082,.082)),octa(.049,.011),.004,gold,'hand_l',-.13,0)
plate('Shield hand attachment',hand+Vector((0,-.035,0)),octa(.082,.055),.061,iron,'hand_l',-.13,.004)
for x in [-.114,.114]:
    for z in [-.19,.19]:bolt(c.x+x,c.y-.067,c.z+z,'hand_l')
for ob in gear[shield_start:]:
    ob.matrix_world=Matrix.Translation(c)@Matrix.Rotation(-.16,4,'Y')@Matrix.Translation(-c)@ob.matrix_world
record('geometry',{'armor_objects':len(gear),'armor_triangles':sum(triangles(o) for o in gear),'head_bounds':[hmin.tolist(),hmax.tolist()],'eye_height':eye_z,'helmet_brow_height':bottom})
# The artist-approved candidate will be static until motion/rig approval. Preserve authoring groups.
for o in gear:
    vg=o.vertex_groups.new(name=attachments[o.name]);vg.add(list(range(len(o.data.vertices))),1,'REPLACE')
active(gear,gear[0]);bpy.ops.object.join();armor=bpy.context.object;armor.name='U01 V4 anatomical armor'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for o in [armor,body2]:
    active([o],o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
unwrap_atlas(armor)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'U01-mercer-v4-authoring.blend'))
# Source meshes retained in authoring blend. Lower review meshes have original UVs.
highs=[]
for o,ratio in [(body2,.50),(armor,.46)]:
    hi=o.copy();hi.data=o.data.copy();hi.name=o.name+' HIGH SOURCE';bpy.context.collection.objects.link(hi);hi.hide_render=True;hi.hide_set(True);highs.append(hi)
    active([o],o);m=o.modifiers.new('Low poly review reduction','DECIMATE');m.ratio=ratio;bpy.ops.object.modifier_apply(modifier=m.name)
record('reduction',{'high_triangles':sum(triangles(o) for o in highs),'low_triangles':triangles(body2)+triangles(armor)})
# Bakes are performed from the low meshes with real material source, then true
# selected-to-active high-to-low normal transfer. Keep full-resolution map files.
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=12
def single_bake(o,path,btype,space='TANGENT',hi=None,passes=None):
    path.parent.mkdir(parents=True,exist_ok=True);im=bpy.data.images.new(path.stem,1024,1024,alpha=False)
    if btype=='NORMAL':im.colorspace_settings.name='Non-Color'
    nodes=[]
    for mat in o.data.materials:
        n=mat.node_tree.nodes.new('ShaderNodeTexImage');n.image=im;mat.node_tree.nodes.active=n;nodes.append((mat,n))
    kw={'type':btype,'margin':10,'use_selected_to_active':hi is not None}
    if btype=='NORMAL':kw['normal_space']=space
    if passes:kw['pass_filter']=passes
    if hi is not None:hi.hide_set(False);hi.hide_render=False;kw['cage_extrusion']=.010;kw['max_ray_distance']=.040
    active([hi,o] if hi is not None else [o],o)
    try:
        bpy.ops.object.bake(**kw);im.filepath_raw=str(path);im.file_format='PNG';im.save();im.pack()
    finally:
        for mat,n in nodes:mat.node_tree.nodes.remove(n)
        if hi is not None:hi.hide_render=True;hi.hide_set(True)
    return im
# A fixed key, fill, AO and surface normal make an unlit tactical texture.
# Normal-map and PBR bakes are retained independently in the evidence folder.
scene.world.use_nodes=True;bg=scene.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.40,.47,.58,1);bg.inputs['Strength'].default_value=.72
def lamp(name,loc,power,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,.55))-o.location).to_track_quat('-Z','Y').to_euler()
lamp('Tactical key',(-2,-3,4),170,2.5);lamp('Tactical fill',(2,-3,1.6),85,3);lamp('Tactical rim',(1,2,3),95,2)
def read(im):
    a=np.empty(im.size[0]*im.size[1]*4,dtype=np.float32);im.pixels.foreach_get(a);return a.reshape(im.size[1],im.size[0],4)[:,:,:3]
def srgb(a):return np.where(a<=.0031308,12.92*a,1.055*np.maximum(a,0)**(1/2.4)-.055)
def write_rgb(path,rgb):
    rgb=np.ascontiguousarray(np.clip(srgb(rgb[::-1]),0,1)*255+.5,dtype=np.uint8);h,w=rgb.shape[:2]
    def chunk(tag,d):return struct.pack('>I',len(d))+tag+d+struct.pack('>I',zlib.crc32(tag+d)&0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+rgb[i].tobytes() for i in range(h)),6))+chunk(b'IEND',b''))
    im=bpy.data.images.load(str(path),check_existing=False);im.colorspace_settings.name='sRGB';im.pack();return im
for o,hi,name in [(body2,highs[0],'body'),(armor,highs[1],'armor')]:
    p=OUT/(name+'-atlas');maps=bake_maps(o,p,1024)
    hi_normal=single_bake(o,p/'high-to-low-normal.png','NORMAL',hi=hi)
    lit=single_bake(o,p/'studio-diffuse.png','DIFFUSE',passes={'COLOR','DIRECT','INDIRECT'})
    base=read(maps['baseColor']);ao=np.clip(read(maps['ao']).mean(2),0,1);L=read(lit)
    rgb=np.clip((.39*base+.73*L)*(.77+.23*ao[...,None]),0,1)
    baked=write_rgb(p/'tactical-unlit.png',rgb)
    # Preserve map evidence; game-style candidate uses identical unlit shader as reference.
    m=bpy.data.materials.new('CORIUM V4 '+name+' baked tactical color');m.use_nodes=True
    n=m.node_tree.nodes;l=m.node_tree.links;bs=n.get('Principled BSDF');t=n.new('ShaderNodeTexImage');t.image=baked;t.interpolation='Closest';l.new(t.outputs['Color'],bs.inputs['Base Color'])
    o.data.materials.clear();o.data.materials.append(m)
    for poly in o.data.polygons:poly.material_index=0
    record('baked_'+name,{'resolution':1024,'maps':['baseColor','normal','ao','high-to-low-normal','studio-diffuse','tactical-unlit'],'actual_selected_to_active':True,'baked_lighting_and_ao':True})
for o in highs:bpy.data.objects.remove(o,do_unlink=True)
active([body2,armor],armor);bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'U01-mercer-v4.blend'))
p=OUT/'candidate.glb';bpy.ops.export_scene.gltf(filepath=str(p),export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT')
# Standard glTF unlit extension, with all actual geometry and baked textures unchanged.
b=p.read_bytes();magic,ver,total=struct.unpack_from('<4sII',b);assert magic==b'glTF' and ver==2 and total==len(b)
n,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON';j=json.loads(b[20:20+n]);rest=b[20+n:]
for m in j['materials']:
    m.setdefault('extensions',{})['KHR_materials_unlit']={};m.pop('normalTexture',None);m.pop('occlusionTexture',None);m['pbrMetallicRoughness']['metallicFactor']=0
j['extensionsUsed']=sorted(set(j.get('extensionsUsed',[])+['KHR_materials_unlit']))
raw=json.dumps(j,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4);p.write_bytes(struct.pack('<4sII',b'glTF',2,20+len(raw)+len(rest))+struct.pack('<I4s',len(raw),b'JSON')+raw+rest)
record('export',{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'triangles':triangles(body2)+triangles(armor),'material':'KHR_materials_unlit with actual baked maps','rigged_glb':False,'source_rig_saved':True,'approved':False})
