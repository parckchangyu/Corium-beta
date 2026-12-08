"""Independent Blender U01 sculpt, no Artlist mesh or texture used in candidate.
Artlist GLB is imported only AFTER candidate save/export for A/B renders.
Blender 4.5; X across, -Y forward, Z up, model height 1.05.
"""
import bpy, math, sys, json, hashlib, os
from pathlib import Path
from mathutils import Vector
import numpy as np
from math import sin,cos,pi
OUT=Path(sys.argv[sys.argv.index("--")+1]); OUT.mkdir(parents=True,exist_ok=True)
REF=Path(sys.argv[sys.argv.index("--")+2])
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
rng=np.random.default_rng(8101)
def srgb(h):
    a=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
    return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def tex(name,h,style,sz=256):
    # Actual UV image maps: correlated scuffs, fabric grain, scraped edges.
    y,x=np.mgrid[0:sz,0:sz]/sz
    n=rng.normal(0,1,(sz,sz))
    coarse=np.sin(x*49+np.sin(y*17))*np.sin(y*37+np.cos(x*19))
    micro=np.sin(x*2*pi*42)*np.sin(y*2*pi*39)
    f=1+.045*n+.08*coarse
    if style=='cloth': f+=.055*micro+.055*np.sin(y*2*pi*18)
    if style=='metal':
        f+=.045*micro
        for k in range(115):
            u,v=rng.random(2); w=rng.uniform(.001,.003); l=rng.uniform(.009,.055)
            d=((x-u)+(y-v)*.3)
            mask=(abs(d)<w)&(abs(y-v)<l)
            f[mask]+=rng.uniform(.10,.33)
    col=np.clip(srgb(h)[None,None,:]*f[:,:,None],0,1)
    a=np.ones((sz,sz,4),np.float32); a[:,:,:3]=col
    im=bpy.data.images.new(name,sz,sz,alpha=True)
    im.pixels.foreach_set(a.ravel());im.pack()
    return im
def mat(name,h,style='metal',metal=.16,rough=.78,image=None):
    m=bpy.data.materials.new(name);m.diffuse_color=(*srgb(h),1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    im=image or tex(name+' painted UV',h,style)
    node=m.node_tree.nodes.new('ShaderNodeTexImage');node.image=im;node.interpolation='Closest'
    m.node_tree.links.new(node.outputs['Color'],p.inputs['Base Color'])
    return m
blue=mat('01 | slate-blue armour','40516b')
blue2=mat('02 | raised armour','52637d')
steel=mat('03 | worn steel rim','74797f')
iron=mat('04 | gunmetal','42464d')
cloth=mat('05 | woven undersuit','303237','cloth',0,.96)
boot=mat('06 | rubber sole','25282b','cloth',0,.92)
amber=mat('07 | amber identification','c6a45a','metal',.05,.7)
objects=[]
def mesh(name,v,f,material,uv=None,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);o.data.materials.append(material)
    if uv is not None:
        layer=me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            poly.use_smooth=smooth
            for li in poly.loop_indices:layer.data[li].uv=uv[me.loops[li].vertex_index]
    else:
        for poly in me.polygons:poly.use_smooth=smooth
    objects.append(o);return o
def select(o):
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
def ell(name,xyz,r,material,rot=(0,0,0),seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=20,location=xyz)
    o=bpy.context.object;o.name=name;o.scale=r;o.rotation_euler=rot
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material)
    for p in o.data.polygons:p.use_smooth=True
    objects.append(o);return o
def limb(name,a,b,r,material):
    a,b=Vector(a),Vector(b);o=ell(name,(a+b)/2,(r[0],r[1],(b-a).length*.5+r[2]),material)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return o
def fuse(name,parts,voxel=.006):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:o.select_set(True)
    bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();o=bpy.context.object;o.name=name
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    rem=o.modifiers.new('Anatomical volume fusion','REMESH');rem.mode='VOXEL';rem.voxel_size=voxel;rem.use_smooth_shade=True
    bpy.ops.object.modifier_apply(modifier=rem.name)
    sm=o.modifiers.new('Sculpt surface relaxation','SMOOTH');sm.factor=.9;sm.iterations=5;bpy.ops.object.modifier_apply(modifier=sm.name)
    # Simple cylindrical projection for the seamless tiled fabric.
    uv=o.data.uv_layers.new(name='Surface UV')
    for poly in o.data.polygons:
        poly.use_smooth=True
        for li in poly.loop_indices:
            co=o.matrix_world@o.data.vertices[o.data.loops[li].vertex_index].co
            uv.data[li].uv=(.5+math.atan2(co.y,co.x)/(2*pi),co.z*2)
    return o
def ring(name,rings,material,N=40,power=.80):
    # Continuous curved armour, fitted to the profile of the body.
    v=[];uv=[];f=[]
    for i,(z,rx,ry,cx,cy) in enumerate(rings):
        for j in range(N):
            t=2*pi*j/N
            a,b=sin(t),-cos(t)
            v.append((cx+rx*math.copysign(abs(a)**power,a),cy+ry*math.copysign(abs(b)**power,b),z))
            uv.append((j/N,i/max(1,len(rings)-1)))
    for i in range(len(rings)-1):
        for j in range(N):a=i*N+j;b=i*N+(j+1)%N;f.append((a,b,b+N,a+N))
    f.extend([tuple(reversed(range(N))),tuple(range((len(rings)-1)*N,len(rings)*N))])
    return mesh(name,v,f,material,uv)
def panel(name,outline,center,depth,material,bevel=.11,rot=0,curve=.035):
    # Bevelled, curved plate with designed outline and real thickness, not a cube.
    cx,cy,cz=center;w=max(abs(a) for a,b in outline);v=[];uv=[];f=[];n=len(outline)
    for t,s in [(.5,1-bevel),(.30,1),(-.27,1),(-.5,1-bevel)]:
        for x,z in outline:
            xx=x*s;zz=z*s;yy=depth*t-curve*(1-(xx/max(w,.001))**2)
            v.append((cx+xx*cos(rot)-yy*sin(rot),cy+xx*sin(rot)+yy*cos(rot),cz+zz))
            uv.append((.5+xx/(2*w),.5+zz/(2*max(abs(b) for a,b in outline))))
    for i in range(3):
        for j in range(n):a=i*n+j;b=i*n+(j+1)%n;f.append((a,b,b+n,a+n))
    f.append(tuple(reversed(range(n))));f.append(tuple(range(3*n,4*n)))
    o=mesh(name,v,f,material,uv,False)
    mod=o.modifiers.new('Edge light bevel','BEVEL');mod.width=.002;mod.segments=2
    mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    return o
def octagon(w,h,k=.19):
    w/=2;h/=2;d=min(w,h)*k
    return [(-w+d,-h),(w-d,-h),(w,-h+d),(w,h-d),(w-d,h),(-w+d,h),(-w,h-d),(-w,-h+d)]
# Anatomical undersuit, merged into a single continuous sculpt.
an=[]
for xyz,r in [((0,.01,.61),(.202,.119,.175)),((0,.025,.49),(.14,.104,.125)),((0,.018,.405),(.153,.108,.09)),((0,.018,.755),(.085,.079,.073))]:
    an.append(ell('anatomy mass',xyz,r,cloth))
for s in [-1,1]:
    hip=(s*.102,.021,.43);knee=(s*.129,-.024,.239);ankle=(s*.146,.004,.083)
    an += [limb('sculpted thigh',hip,knee,(.079,.088,.045),cloth),limb('sculpted calf',knee,ankle,(.061,.072,.04),cloth),ell('grounded foot',(s*.146,-.054,.055),(.079,.118,.052),boot)]
    shoulder=(s*.202,.01,.688); elbow=(s*.247,-.015,.55); wrist=(s*.205,-.139,.494)
    an += [limb('upper arm',shoulder,elbow,(.074,.077,.045),cloth),limb('forearm',elbow,wrist,(.064,.065,.035),cloth),ell('hand',(s*.205,-.168,.48),(.055,.052,.057),cloth)]
body=fuse('Sculpted continuous tactical undersuit',an)
# Anatomical shape-conforming cuirass and layered plates.
ring('Chest fitted curved shell',[(.48,.131,.106,0,.018),(.53,.16,.124,0,.013),(.63,.196,.146,0,.006),(.70,.187,.132,0,.01),(.748,.101,.096,0,.018)],blue)
for s in [-1,1]:
    poly=[(-.078,-.047),(.050,-.063),(.078,-.031),(.087,.039),(.045,.061),(-.072,.056)]
    poly=[(s*x,z) for x,z in poly]
    panel('Contoured chest plate',poly,(s*.081,-.125,.640),.030,blue2,rot=-s*.17,curve=.018)
    panel('Scapula raised armour',octagon(.130,.148),(s*.075,.133,.653),.031,blue,rot=pi+s*.18,curve=.017)
    panel('Chest steel seam',octagon(.106,.023),(s*.084,-.160,.665),.012,steel,rot=-s*.17,curve=.008)
    panel('Lower flank plate',octagon(.088,.073),(s*.113,-.100,.528),.032,blue,rot=-s*.38,curve=.014)
for i in range(3):
    panel('Segmented sternum',octagon(.080,.044),(0,-.149,.59-i*.035),.020,iron,curve=.007)
ring('Wide neck guard',[(.738,.124,.115,0,.009),(.755,.132,.122,0,.009),(.779,.122,.114,0,.009),(.799,.090,.086,0,.009)],blue2)
ring('Belt wrap',[(.416,.148,.113,0,.016),(.424,.155,.119,0,.016),(.455,.155,.118,0,.016),(.463,.145,.109,0,.016)],iron,power=.63)
panel('Belt clasp',octagon(.066,.048),(0,-.107,.44),.023,steel,curve=.005)
panel('Chest IFF tag',octagon(.047,.017),(-.067,-.167,.689),.009,amber,curve=0)
panel('Back pack chassis',octagon(.235,.232),(0,.155,.607),.105,blue,rot=pi,curve=.016)
panel('Back pack service cover',octagon(.174,.168),(0,.223,.61),.025,iron,rot=pi,curve=.006)
for i in range(5):panel('Back heat vent',octagon(.112,.010),(0,.244,.65-i*.023),.006,steel,rot=pi,curve=0)
for s in [-1,1]:
    x=s*.14
    ring('Fitted thigh armour',[(.277,.073,.073,s*.126,.002),(.30,.084,.086,s*.124,.006),(.37,.09,.087,s*.114,.021),(.40,.08,.083,s*.105,.022)],blue)
    panel('Knee guard',octagon(.144,.100),(s*.129,-.084,.241),.041,blue2,rot=s*.12,curve=.025)
    panel('Knee rim',octagon(.124,.023),(s*.129,-.111,.264),.011,steel,curve=.008)
    ring('Curved shin exoshell',[(.087,.064,.083,x,.005),(.106,.076,.090,x,.008),(.190,.079,.082,s*.137,.002),(.219,.067,.073,s*.131,-.012)],blue)
    panel('Shin reinforcement',octagon(.109,.105),(s*.139,-.071,.151),.025,blue2,curve=.021)
    ring('Moulded combat boot',[(.006,.081,.126,s*.146,-.048),(.023,.085,.130,s*.146,-.048),(.049,.081,.122,s*.146,-.048),(.086,.073,.097,s*.146,-.026),(.108,.064,.071,s*.146,.005)],iron,power=.60)
    panel('Toe cap',octagon(.136,.043),(s*.146,-.142,.057),.044,blue2,curve=.019)
    for k in range(2):panel('Boot strap',octagon(.129,.014),(s*.146,-.103,.077+k*.019),.009,steel,curve=.016)
    # Shoulder armour with a continuous rounded pauldron profile; rim conforms to the same shell.
    x=s*.205
    ring('Pauldron sculpt',[(.637,.082,.088,x,.003),(.659,.116,.115,x,.003),(.696,.117,.119,x,.008),(.736,.098,.101,s*.199,.012),(.763,.048,.057,s*.19,.01)],blue2,power=.78)
    ring('Pauldron rolled lower rim',[(.643,.089,.095,x,.004),(.650,.117,.117,x,.005),(.660,.121,.120,x,.006),(.670,.115,.112,x,.006)],steel,power=.8)
    panel('Upper arm scale',octagon(.113,.091),(s*.236,-.054,.598),.037,blue,rot=-s*.30,curve=.020)
    # Oblique forearm profile and glove, with sculpted geometry following joint pose.
    limb('Tapered gauntlet',(s*.246,-.031,.552),(s*.207,-.143,.496),(.074,.067,.021),blue)
    panel('Gauntlet raised plate',octagon(.102,.078),(s*.227,-.130,.53),.037,blue2,rot=-s*.22,curve=.02)
    for i in range(3):panel('Glove finger reinforcement',octagon(.017,.036),(s*.205+(i-1)*.023,-.211,.481),.010,iron,curve=.002)
    panel('Hip utility armour',octagon(.061,.098),(s*.152,-.002,.402),.060,blue,rot=-s*.75,curve=.008)
    panel('Belt kit',octagon(.062,.066),(s*.099,-.101,.435),.028,iron,rot=-s*.2,curve=.004)
# Sculpt the face as one coherent continuously displaced surface with a fitted face-specific UV texture.
# z from neck to skull, variable jaw, cheek, brow, nose and lips.
zs=np.array([.798,.812,.832,.854,.880,.903,.929,.954,.975])
rx=np.array([.036,.059,.071,.079,.080,.080,.077,.061,.012])
ry=np.array([.038,.050,.060,.064,.066,.066,.069,.057,.013])
def G(x,z,x0,z0,sx,sz):return np.exp(-((x-x0)/sx)**2-((z-z0)/sz)**2)
def relief(x,z):
    f=.009*G(x,z,0,.884,.019,.031)+.018*G(x,z,0,.861,.016,.013)
    f+=.005*G(x,z,0,.834,.030,.010)+.006*G(x,z,0,.812,.037,.012)
    for s in [-1,1]:
        f+=.008*G(x,z,s*.044,.854,.026,.021)+.008*G(x,z,s*.034,.894,.026,.009)
        f-=.009*G(x,z,s*.036,.881,.021,.010)+.003*G(x,z,s*.053,.834,.014,.018)
    return f-.003*G(x,z,0,.830,.032,.004)
SZ=512; yy,xx=np.mgrid[0:SZ,0:SZ]/(SZ-1); theta=xx*2*pi-pi; z=.798+yy*(.975-.798)
x=np.interp(z,zs,rx)*np.sin(theta);front=np.maximum(0,np.cos(theta))
skin=np.broadcast_to(srgb('bb8a70'),(SZ,SZ,3)).copy()
grain=rng.normal(0,.035,(SZ,SZ));skin*= (1+grain+.04*np.sin(x*340)*np.sin(z*290))[:,:,None]
for s in [-1,1]:
    g=G(x,z,s*.045,.858,.025,.026)*front;skin=skin*(1-.12*g[:,:,None])+srgb('ba7c67')*.12*g[:,:,None]
# Jaw beard boundary painted on actual UV and diffuse mottled gray strands.
beardline=.838+.015*(abs(x)/.08)**1.6 + .002*np.sin(x*410)
beardmask=np.clip((beardline-z)*550+.5,0,1)*np.clip((front-.08)*3,0,1)
moustache=np.maximum(G(x,z,.022,.842,.026,.006),G(x,z,-.022,.842,.026,.006))*front
bm=np.maximum(beardmask,np.clip(moustache*1.25,0,1))
strands=.13*np.sin(x*1750+z*65)+.09*rng.normal(size=(SZ,SZ))+.09*np.sin(x*435+z*170)
bc=np.clip(srgb('514740')[None,None,:]*(1+strands[:,:,None]),0,1)
skin=skin*(1-bm[:,:,None])+bc*bm[:,:,None]
def paint(mask,col):
    global skin
    m=np.clip(mask,0,1)*front
    skin=skin*(1-m[:,:,None])+srgb(col)*m[:,:,None]
for s in [-1,1]:
    dx=x-s*.035
    # Narrow natural eye contour, integrated in texture, no spherical eyeballs.
    line=.881+s*dx*.09
    socket=np.exp(-(dx/.025)**2-((z-line)/.009)**2)
    paint(socket*.72,'795849')
    eye=np.clip(1-(dx/.020)**2-((z-line)/.0042)**2,0,1)
    paint(eye*2.2,'ded2b6')
    pupil=np.exp(-((dx+.001)/.005)**2-((z-line)/.004)**2)
    paint(pupil*2.6,'58655d');paint(np.exp(-((dx+.001)/.0022)**2-((z-line)/.0035)**2)*2,'292d2d')
    paint(G(x,z,s*.036,.893,.025,.0036)*.94,'55483d')
    paint(G(x,z,s*.010,.851,.006,.0025)*.8,'694639')
    paint(G(x,z,s*.049,.871,.026,.0015)*.3,'8b6454')
paint(G(x,z,0,.831,.032,.0024)*.94,'48312d')
paint(G(x,z,0,.829,.021,.003)*.35,'9e7164')
a=np.ones((SZ,SZ,4),np.float32);a[:,:,:3]=np.clip(skin,0,1)
im=bpy.data.images.new('Mercer hand-painted face UV',SZ,SZ,alpha=True);im.pixels.foreach_set(a.ravel());im.pack()
facemat=mat('08 | sculpted weathered face','bb8a70','cloth',0,.87,im)
v=[];uv=[];f=[];R=100;N=128
for i in range(R):
    z=.798+i/(R-1)*(.975-.798);r1=np.interp(z,zs,rx);r2=np.interp(z,zs,ry)
    for j in range(N+1):
        t=-pi+2*pi*j/N;x=r1*sin(t);y=-r2*cos(t)-.013-relief(x,z)*max(0,cos(t))**3
        v.append((x,y,z));uv.append((j/N,i/(R-1)))
for i in range(R-1):
    for j in range(N):
        a=i*(N+1)+j;f.append((a,a+1,a+N+2,a+N+1))
face=mesh('Continuous sculpted jaw, cheek, nose and brow',v,f,facemat,uv)
# Helmet silhouette is a fitted sculpted crown, thick brow and enclosing side protection.
ring('Helmet integrated crown',[(.892,.089,.087,0,-.007),(.914,.109,.106,0,.006),(.951,.113,.112,0,.009),(.997,.095,.096,0,.009),(1.034,.063,.062,0,.010),(1.048,.023,.025,0,.01),(1.05,.003,.003,0,.01)],blue,power=.85)
ring('Helmet reinforced brow wrap',[(.892,.100,.108,0,.006),(.898,.117,.123,0,.005),(.913,.118,.124,0,.005),(.924,.111,.113,0,.005)],blue2,power=.77)
panel('Visor front bar',octagon(.185,.018),(0,-.119,.901),.015,steel,curve=.017)
for s in [-1,1]:
    panel('Helmet cheek guard',octagon(.058,.103),(s*.089,-.042,.864),.057,blue,rot=-s*.9,curve=.012)
    panel('Ear comms housing',octagon(.048,.064),(s*.112,.006,.906),.045,iron,rot=-s*pi/2,curve=.005)
    panel('Helmet IFF strip',octagon(.013,.030),(s*.113,.008,.938),.007,amber,rot=-s*pi/2,curve=0)
panel('Rear cervical guard',octagon(.162,.099),(0,.077,.851),.043,blue,rot=pi,curve=.018)
# Shield remains a separately authored hard-surface asset with bevels and broad curved face.
shield_outline=[(-.112,-.268),(.093,-.268),(.146,-.216),(.154,.206),(.113,.267),(-.103,.267),(-.155,.216),(-.150,-.209)]
shrot=-.20; c=(.223,-.275,.423)
panel('Shield steel structural perimeter',shield_outline,c,.073,steel,rot=shrot,curve=.028)
panel('Shield slate curved strike face',[(x*.87,z*.91) for x,z in shield_outline],(.223,-.322,.423),.020,blue,rot=shrot,curve=.026)
panel('Shield raised central rib',octagon(.130,.274),(.223,-.347,.447),.025,blue2,rot=shrot,curve=.015)
panel('Shield ID inset',octagon(.082,.039),(.223,-.374,.535),.008,iron,rot=shrot,curve=.003)
panel('Shield amber identification',octagon(.052,.011),(.223,-.382,.54),.006,amber,rot=shrot,curve=0)
panel('Shield glove attachment',octagon(.105,.076),(.216,-.222,.484),.062,iron,rot=shrot,curve=.004)
# Clean mesh normals and modifiers, limit actual candidate mesh density.
candidate=[o for o in bpy.context.scene.objects if o.type=='MESH']
for o in candidate:
    select(o)
    for mod in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
    if o==body or o==face:
        # Retain sculpted silhouette and UV, remove unnecessarily dense topology.
        dec=o.modifiers.new('Game mesh reduction','DECIMATE');dec.ratio=.36 if o==body else .43
        bpy.ops.object.modifier_apply(modifier=dec.name)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
# Export model BEFORE loading benchmark; independent source and material proof.
for o in candidate:o.select_set(True)
bpy.context.view_layer.objects.active=body
triangles=sum(len(o.data.loop_triangles) for o in candidate if (o.data.calc_loop_triangles() or True))
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'U01-mercer-blender-sculpt.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'U01-mercer-blender-sculpt.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_materials='EXPORT')
glb=OUT/'U01-mercer-blender-sculpt.glb'
report={'blender':bpy.app.version_string,'candidate':'independent sculpt + fitted armour + UV textures','candidate_triangles':triangles,'candidate_objects':len(candidate),'candidate_glb_bytes':glb.stat().st_size,'candidate_sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),'benchmark_sha256':hashlib.sha256(REF.read_bytes()).hexdigest(),'artlist_credits':0,'rigged':False,'deployed':False}
# Re-import exported GLB to render actual shipping format, not concept art or scene-only approximation.
for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)
def import_asset(p):
    before=set(bpy.context.scene.objects);bpy.ops.import_scene.gltf(filepath=str(p));return list(set(bpy.context.scene.objects)-before)
A=import_asset(REF);B=import_asset(glb)
# Normalize scale and ground in the comparison, but never rewrite source file.
def bounds(group):
    bpy.context.view_layer.update()
    return np.array([list(o.matrix_world@Vector(c)) for o in group if o.type=='MESH' for c in o.bound_box])
def fit(group):
    box=bounds(group);mn=box.min(0);mx=box.max(0);scale=1.05/(mx[2]-mn[2])
    roots=[o for o in group if o.parent not in group]
    # Keep hierarchy and skin data unchanged, transform only root parents.
    empty=bpy.data.objects.new('Comparison normalization',None);bpy.context.collection.objects.link(empty)
    for o in roots:
        mw=o.matrix_world.copy();o.parent=empty;o.matrix_world=mw
    empty.scale=(scale,)*3;empty.location=(-scale*(mx[0]+mn[0])/2,-scale*(mx[1]+mn[1])/2,-scale*mn[2])
    return empty
fit(A);fit(B)
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
scene.world.color=(.28,.28,.28);scene.view_settings.view_transform='Standard'
def light(name,pos,power,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=pos;o.rotation_euler=(Vector((0,0,.52))-o.location).to_track_quat('-Z','Y').to_euler()
light('Key',(-2,-3,4),125,3);light('Fill',(2,-1,2),75,3);light('Rim',(1,3,3),100,2)
camd=bpy.data.cameras.new('Locked orthographic camera');cam=bpy.data.objects.new('Camera',camd);bpy.context.collection.objects.link(cam);scene.camera=cam;camd.type='ORTHO';camd.ortho_scale=1.36
def render(group,other,prefix,angle,elev,res,focus,scale,suffix):
    for o in group:o.hide_render=False
    for o in other:o.hide_render=True
    a=math.radians(angle);e=math.radians(elev);f=Vector(focus)
    cam.location=f+Vector((sin(a)*cos(e),-cos(a)*cos(e),sin(e)))*4
    cam.rotation_euler=(f-cam.location).to_track_quat('-Z','Y').to_euler();camd.ortho_scale=scale
    scene.render.resolution_x=res;scene.render.resolution_y=res;scene.render.resolution_percentage=100
    scene.render.filepath=str(OUT/(prefix+'-'+suffix+'.png'));bpy.ops.render.render(write_still=True)
for group,other,label in [(A,B,'A-artlist'),(B,A,'B-blender')]:
    for a,e,s in [(0,0,'front'),(90,0,'side'),(180,0,'rear'),(45,30,'quarter')]:
        render(group,other,label,a,e,192,(0,0,.53),1.36,s)
    render(group,other,label,45,30,56,(0,0,.53),1.36,'pixel56')
    render(group,other,label,0,4,256,(0,-.01,.87),.34,'face')
(OUT/'report.json').write_text(json.dumps(report,indent=2))
print('CORIUM SCULPT QA',json.dumps(report))
