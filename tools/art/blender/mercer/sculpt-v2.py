"""Independent Blender U01 sculpt, no Artlist mesh or texture used in candidate.
Artlist GLB is imported only AFTER candidate save/export for A/B renders.
Blender 4.5; X across, -Y forward, Z up, model height 1.05.
"""
import bpy, math, sys, json, hashlib, os, struct, zlib
from pathlib import Path
from mathutils import Vector
import numpy as np
from math import sin,cos,pi
OUT=Path(sys.argv[sys.argv.index("--")+1]); OUT.mkdir(parents=True,exist_ok=True)
REF=Path(sys.argv[sys.argv.index("--")+2])
MH=Path(sys.argv[sys.argv.index("--")+3])
PORTRAIT=Path(sys.argv[sys.argv.index("--")+4])
TEX=OUT/'painted-textures'; TEX.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
rng=np.random.default_rng(8101)
def srgb(h):
    a=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
    return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def png_image(name,rgb):
    # Explicit sRGB PNG bytes; glTF export cannot silently reinterpret our palette.
    rgb=np.ascontiguousarray(np.clip(rgb,0,1)*255+.5,dtype=np.uint8); h,w=rgb.shape[:2]
    def chunk(tag,data):return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
    data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+rgb[i].tobytes() for i in range(h)),7))+chunk(b'IEND',b'')
    path=TEX/(name.split('|')[-1].strip().replace(' ','-').replace('/','-')+'.png');path.write_bytes(data)
    im=bpy.data.images.load(str(path),check_existing=False);im.colorspace_settings.name='sRGB';im.pack();return im
def tex(name,h,style,sz=512):
    y,x=np.mgrid[0:sz,0:sz]/(sz-1)
    rgb=np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
    noise=rng.normal(0,1,(sz,sz))
    mottles=.53*np.sin(x*39+np.sin(y*21))*np.sin(y*33+np.cos(x*17))+.31*np.sin(x*107+y*51)*np.cos(y*91-x*37)
    grime=np.clip(.45+.35*np.sin(12*x+np.sin(25*y))*np.sin(14*y+np.cos(17*x))+.20*mottles,0,1)
    edge=np.minimum.reduce([x,1-x,y,1-y])
    if style=='cloth':
        weave=.035*(np.cos(x*2*pi*100)+np.cos(y*2*pi*92))
        folds=.10*np.sin(y*54+2*np.sin(x*12))*.65+.065*mottles
        a=rgb[None,None,:]*(1+weave+folds+.028*noise)[:,:,None]
        # Sewn panel threads, dirty depressions, abrasion on raised creases.
        seam=np.exp(-((x-.04)/.007)**2)+np.exp(-((x-.96)/.007)**2)
        a+=seam[:,:,None]*.055
        return png_image(name,a)
    # Painted steel: irregular primer chips, polished edges, oxide in cavities.
    a=rgb[None,None,:]*(.92+.16*mottles+.038*noise-.10*grime)[:,:,None]
    boundary=np.clip((.046-edge)*18,0,1)
    chips=(np.sin(x*185+np.sin(y*57))*np.sin(y*171+np.cos(x*63))+.36*noise)>1.00
    wear=np.clip(boundary*(.15+.70*chips)+.04*chips,0,.92)
    bare=np.array([.55,.57,.61]) if h not in ('898f96','767e86') else np.array([.72,.72,.73])
    a=a*(1-wear[:,:,None])+bare[None,None,:]*wear[:,:,None]
    for k in range(145):
        u,v=rng.random(2);l=rng.uniform(.006,.042);w=rng.uniform(.0008,.0028)
        dx=x-u;dy=y-v;mask=(abs(dx+dy*.43)<w)&(abs(dy)<l)
        a[mask]=a[mask]*(1-.35)+bare*.35
    rim=np.exp(-((edge-.018)/.008)**2)*(.06+.025*mottles)
    a+=rim[:,:,None]
    return png_image(name,a)
def mat(name,h,style='metal',metal=.16,rough=.78,image=None):
    m=bpy.data.materials.new(name);m.diffuse_color=(*srgb(h),1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
    im=image or tex(name+' painted UV',h,style)
    node=m.node_tree.nodes.new('ShaderNodeTexImage');node.image=im;node.interpolation='Closest'
    m.node_tree.links.new(node.outputs['Color'],p.inputs['Base Color'])
    return m
blue=mat('01 | slate-blue armour','34476a')
blue2=mat('02 | raised armour','48618a')
steel=mat('03 | worn steel rim','898f96')
iron=mat('04 | gunmetal','444b55')
cloth=mat('05 | woven undersuit','353941','cloth',0,.96)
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
def ell(name,xyz,r,material,rot=(0,0,0),seg=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=12,location=xyz)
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
def ring(name,rings,material,N=28,power=.72):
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
    mod=o.modifiers.new('Edge light bevel','BEVEL');mod.width=.002;mod.segments=1
    mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
    return o
def octagon(w,h,k=.19):
    w/=2;h/=2;d=min(w,h)*k
    return [(-w+d,-h),(w-d,-h),(w,-h+d),(w,h-d),(w-d,h),(-w+d,h),(-w,h-d),(-w,-h+d)]
# Actual artist-authored anatomical topology (MakeHuman CC0), not primitive volumes.
# Morph targets and original quad/UV topology are independent of Artlist.
def load_mh():
    verts=[];uvs=[];faces=[];group='';groups={}
    for l in (MH/'base.obj').read_text().splitlines():
        a=l.split()
        if not a:continue
        if a[0]=='v':verts.append(tuple(map(float,a[1:4])))
        elif a[0]=='vt':uvs.append(tuple(map(float,a[1:3])))
        elif a[0]=='g':group=a[1]
        elif a[0]=='f':
            fs=[tuple(int(z)-1 if z else -1 for z in token.split('/')[:2]) for token in a[1:]]
            if group=='body':faces.append(fs)
            elif group.startswith('joint-'):groups.setdefault(group,set()).update(q[0] for q in fs)
    base=np.array(verts);deformed=base.copy()
    for name,w in [('caucasian-male-young.target',.55),('caucasian-male-old.target',.45),('universal-male-young-maxmuscle-averageweight.target',.52),('universal-male-young-averagemuscle-maxweight.target',.20)]:
        for line in (MH/name).read_text().splitlines():
            a=line.split()
            if len(a)==4 and a[0].isdigit():deformed[int(a[0])]+=w*np.array(list(map(float,a[1:])))
    return base,deformed,np.array(uvs),faces,groups
BASE,HUM,UV,FACES,GROUPS=load_mh()
def smoothstep(x):
    x=np.clip(x,0,1);return x*x*(3-2*x)
def joint(name):return BASE[list(GROUPS['joint-'+name])].mean(0)
def basis(d):
    d=d/np.linalg.norm(d);r=np.cross(d,[0,0,1])
    if np.linalg.norm(r)<.05:r=np.cross(d,[0,1,0])
    r/=np.linalg.norm(r);return np.column_stack([d,r,np.cross(d,r)])
def map_person(p,q):
    x,y,z=p;ax=abs(x);s=1 if x>=0 else -1
    # Match the approved figure's crouched heavy-armour proportions, not a tall generic human.
    Z=np.interp(y,[-8.35,-7.45,-3.695,.49,.73,3.5,5.25,5.89,6.15,7.28,8.5],[.012,.071,.246,.423,.439,.581,.695,.755,.794,.895,.997])
    width=np.interp(y,[-8.4,-3.7,.4,1.4,4.6,5.5,6.15,7.3,8.5],[.068,.080,.096,.100,.106,.107,.085,.089,.090])
    body=np.array([x*width,.014-z*.087,Z])
    if abs(q[0])>1.45 and q[1]>.65 and q[1]<5.72:
        sign='l' if s==1 else 'r'
        A=np.array([joint(sign+'-shoulder'),joint(sign+'-elbow'),joint(sign+'-hand'),[s*4.72,1.65,2.68]])
        B=np.array([[s*.202,.011,.692],[s*.246,-.022,.554],[s*.205,-.139,.489],[s*.205,-.192,.465]])
        choices=[]
        for k in range(3):
            da=A[k+1]-A[k];db=B[k+1]-B[k]
            t=np.clip(np.dot(q-A[k],da)/np.dot(da,da),0,1);closest=A[k]+da*t
            choices.append((np.linalg.norm(q-closest),k,t))
        _,k,t=min(choices)
        da=A[k+1]-A[k];db=B[k+1]-B[k]
        # Work in the final Blender coordinate system, maintaining cross-section orientation.
        # Original axes are X,Y(up),Z(forward); map them to X,-Z,Y.
        convert=lambda v:np.array([v[0],-v[2],v[1]])
        A0=convert(A[k]);A1=convert(A[k+1]);src=convert(p)
        ba=basis(A1-A0);bb=basis(db)
        delta=ba.T@(src-(A0+(A1-A0)*t))
        arm=B[k]+db*t+bb@(delta*np.array([np.linalg.norm(db)/np.linalg.norm(da),.086,.086]))
        blend=smoothstep((abs(q[0])-1.48)/.80)*smoothstep((5.75-q[1])/.60)
        body=body*(1-blend)+arm*blend
    return body
MAPPED=np.array([map_person(p,q) for p,q in zip(HUM,BASE)])
def surface(name,fs,material,skin=False):
    ids=sorted({i for f in fs for i,_ in f});ix={v:k for k,v in enumerate(ids)}
    m=bpy.data.meshes.new(name);m.from_pydata(MAPPED[ids].tolist(),[],[[ix[i] for i,j in f] for f in fs]);m.update()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);m.materials.append(material)
    layer=m.uv_layers.new(name='UVMap')
    for poly,f in zip(m.polygons,fs):
        poly.use_smooth=True
        for li,(i,j) in zip(poly.loop_indices,f):layer.data[li].uv=UV[j] if j>=0 else (0,0)
    return o
# Separate anatomical head from clothed body, preserve genuine eyelids, nose, lips, ears, jaw.
head_faces=[f for f in FACES if np.mean([BASE[i,1] for i,j in f])>5.94]
body_faces=[f for f in FACES if np.mean([BASE[i,1] for i,j in f])<=5.94]
body=surface('Anatomical male body / fitted woven undersuit',body_faces,cloth)
# Build face UV from the actual approved original U01 portrait, plus spatial beard/skin pigment.
# The portrait is only used as a painted texture source; not as an Artlist-derived 3D model.
src=bpy.data.images.load(str(PORTRAIT),check_existing=False)
sw,sh=src.size;pix=np.empty(sw*sh*4,np.float32);src.pixels.foreach_get(pix);pix=pix.reshape(sh,sw,4)[::-1,:,:3]
pix=np.where(pix<=.0031308,pix*12.92,1.055*np.maximum(pix,0)**(1/2.4)-.055)
SIZE=1024
atlas=np.ones((SIZE,SIZE,3),float)*np.array([.66,.48,.37])
def pigment(p):
    X,Y,Z=p[...,0],p[...,1],p[...,2]
    front=np.clip((-Y-.018)/.055,0,1)
    facial=np.clip((.096-np.abs(X))/.026,0,1)*front
    warmth=np.array([.71,.52,.40])
    grain=.026*np.sin(X*1900+Z*520)+.022*np.sin(Z*1250+X*700)
    skin=warmth[None,None,:]*(1+grain)[...,None]
    # Weathered lower face and short salt-and-pepper beard, following real jaw.
    beardTop=.853+.025*(abs(X)/.075)**1.2+.003*np.sin(X*350)
    beard=smoothstep((beardTop-Z)/.011)*facial
    moustache=np.exp(-(X/.039)**4-((Z-.853)/.007)**2)*facial
    beard=np.maximum(beard,moustache*.86)
    hairgrain=.075*np.sin(X*2360+Z*240)+.045*np.sin(X*780+Z*1020)
    brown=np.array([.31,.28,.26])[None,None,:]+hairgrain[...,None]
    skin=skin*(1-beard[...,None])+brown*beard[...,None]
    # Project the approved pixel portrait into the actual UV islands. Soft mask excludes helmet.
    px=np.clip(np.rint((144+X*620)*sw/256).astype(int),0,sw-1)
    py=np.clip(np.rint((128-(Z-.809)*625)*sh/256).astype(int),0,sh-1)
    c=pix[py,px]
    warm=np.clip((c[...,0]-c[...,2]+.035)*8,0,1)
    gate=facial*warm*smoothstep((Z-.803)/.015)*smoothstep((.923-Z)/.022)
    # Preserve skin's dimensional relief, but use the source portrait's weathering and beard tones.
    w=gate*.78
    return np.clip(skin*(1-w[...,None])+c*w[...,None],0,1)
def bake_tri(ids,ui):
    coords=UV[ui]*(SIZE-1);coords[:,1]=(SIZE-1)-coords[:,1]
    lo=np.maximum(0,np.floor(coords.min(0)).astype(int));hi=np.minimum(SIZE-1,np.ceil(coords.max(0)).astype(int))
    if (hi<lo).any():return
    yy,xx=np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1];a,b,c=coords;den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
    if abs(den)<1e-8:return
    w1=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/den
    w2=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/den;w3=1-w1-w2
    mask=(w1>=-.04)&(w2>=-.04)&(w3>=-.04)
    P=MAPPED[ids];p=w1[...,None]*P[0]+w2[...,None]*P[1]+w3[...,None]*P[2]
    region=atlas[lo[1]:hi[1]+1,lo[0]:hi[0]+1];region[mask]=pigment(p)[mask]
for f in head_faces:
    for k in range(1,len(f)-1):
        t=[f[0],f[k],f[k+1]]
        if all(j>=0 for i,j in t):bake_tri([i for i,j in t],[j for i,j in t])
facemat=mat('08 | original portrait projected and painted anatomical face','bb8a70','cloth',0,.88,png_image('Mercer facial UV atlas',atlas))
face=surface('Anatomical head / portrait-derived painted UV',head_faces,facemat,True)
# Eye geometry sits inside the actual anatomical eye sockets.
eyewhite=mat('09 | sclera','d2c8b1','cloth',0,.70)
iris=mat('10 | iris gray-green','66716a','cloth',0,.72)
pupil=mat('11 | pupil','23262b','cloth',0,.82)
for k in ['l','r']:
    q=joint(k+'-eye');p=map_person(q,q)
    ell('Anatomical eyeball',p,(.0115,.0125,.010),eyewhite,seg=16)
    ell('Iris',p+np.array([0,-.0114,0]),(.0045,.0017,.0045),iris,seg=16)
    ell('Pupil',p+np.array([0,-.0127,0]),(.0023,.0009,.0025),pupil,seg=12)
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
# Anatomical face and actual facial UV already authored above.
# Fitted angular helmet, open eye/cheek aperture; blue steel layers and industrial trim.
ring('Helmet armoured crown',[(.922,.090,.087,0,-.006),(.936,.112,.113,0,.007),(.970,.113,.112,0,.009),(1.006,.095,.096,0,.009),(1.034,.067,.064,0,.010),(1.048,.027,.025,0,.01),(1.05,.003,.003,0,.01)],blue,power=.63)
ring('Helmet separate reinforced brow',[(.918,.108,.120,0,.004),(.925,.120,.126,0,.004),(.936,.121,.128,0,.004),(.945,.112,.115,0,.006)],blue2,power=.60)
panel('Visor front steel brow',octagon(.176,.019),(0,-.123,.928),.013,steel,curve=.017)
for s in [-1,1]:
    poly=[(-.031,-.055),(.022,-.052),(.032,-.022),(.027,.054),(-.024,.043),(-.034,.015)]
    panel('Helmet cheek guard',poly,(s*.095,-.022,.869),.042,blue,rot=-s*.85,curve=.010)
    panel('Ear comms housing',octagon(.055,.067),(s*.113,.014,.928),.032,iron,rot=-s*pi/2,curve=.004)
    panel('Helmet IFF strip',octagon(.013,.033),(s*.119,.012,.951),.007,amber,rot=-s*pi/2,curve=0)
panel('Helmet centre ridge',octagon(.060,.031),(0,-.092,.988),.016,steel,curve=.003)
panel('Rear cervical guard',octagon(.170,.107),(0,.083,.864),.035,blue,rot=pi,curve=.013)
# Add smaller angular overlapped plates and deliberate material breaks; avoid smooth toy shell.
for s in [-1,1]:
    panel('Pauldron frontal angular overlay',[(-.075,-.028),(.061,-.035),(.087,-.002),(.052,.047),(-.043,.052),(-.083,.017)],(s*.211,-.086,.704),.024,blue,rot=-s*.22,curve=.015)
    panel('Shoulder steel chipped edge',octagon(.135,.016),(s*.212,-.111,.678),.009,steel,rot=-s*.22,curve=.007)
    panel('Forearm trim strip',octagon(.077,.018),(s*.223,-.169,.534),.009,steel,rot=-s*.22,curve=.003)
    panel('Thigh raised inset',octagon(.099,.073),(s*.120,-.075,.349),.025,blue2,rot=s*.08,curve=.012)
panel('Pelvis frontal armour',[( -.052,.033),(.052,.033),(.045,-.038),(0,-.052),(-.045,-.038)],(0,-.102,.389),.028,blue,curve=.013)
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
        dec=o.modifiers.new('Game mesh reduction','DECIMATE');dec.ratio=.34 if o==body else .85
        bpy.ops.object.modifier_apply(modifier=dec.name)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
# Export model BEFORE loading benchmark; independent source and material proof.
for o in candidate:o.select_set(True)
bpy.context.view_layer.objects.active=body
triangles=sum(len(o.data.loop_triangles) for o in candidate if (o.data.calc_loop_triangles() or True))
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'U01-mercer-blender-sculpt.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'U01-mercer-blender-sculpt.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_materials='EXPORT')
glb=OUT/'U01-mercer-blender-sculpt.glb'
report={'blender':bpy.app.version_string,'candidate':'MakeHuman CC0 morph topology + fitted armour + original portrait UV projection + layered painted textures','candidate_triangles':triangles,'candidate_objects':len(candidate),'candidate_glb_bytes':glb.stat().st_size,'candidate_sha256':hashlib.sha256(glb.read_bytes()).hexdigest(),'benchmark_sha256':hashlib.sha256(REF.read_bytes()).hexdigest(),'artlist_credits':0,'anatomy_source':'makehumancommunity/makehuman @ a8bc2d54ff0ac92e78ff71431b1023eda42bf482 CC0','portrait_source':str(PORTRAIT.name),'rigged':False,'deployed':False}
# Re-import exported GLB to render actual shipping format, not concept art or scene-only approximation.
for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)
def import_asset(p):
    before=set(bpy.context.scene.objects);bpy.ops.import_scene.gltf(filepath=str(p));group=list(set(bpy.context.scene.objects)-before)
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get()
    # Flatten actual evaluated meshes to world coordinates BEFORE normalization.
    # This avoids inherited armature/root transforms and previous scale mismatch.
    baked=[]
    for o in group:
        if o.type!='MESH':continue
        ev=o.evaluated_get(dg);m=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dg)
        m.transform(ev.matrix_world);r=bpy.data.objects.new(o.name+' baked review',m);bpy.context.collection.objects.link(r);baked.append(r)
    for o in group:bpy.data.objects.remove(o,do_unlink=True)
    if not baked:raise RuntimeError('Empty evaluated asset')
    return baked
A=import_asset(REF);B=import_asset(glb)
def fit(group):
    coords=np.array([tuple(v.co) for o in group for v in o.data.vertices]);mn=coords.min(0);mx=coords.max(0)
    scale=1.05/(mx[2]-mn[2]);origin=np.array([(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,mn[2]])
    for o in group:
        for v in o.data.vertices:v.co=Vector((np.array(v.co)-origin)*scale)
        o.data.update()
    cc=np.array([tuple(v.co) for o in group for v in o.data.vertices])
    assert abs((cc[:,2].max()-cc[:,2].min())-1.05)<.0001
    return {'original_min':mn.tolist(),'original_max':mx.tolist(),'normalized_height':float(cc[:,2].max()-cc[:,2].min())}
report['comparison_bounds']={'artlist':fit(A),'candidate':fit(B)}
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=16;scene.cycles.use_denoising=True
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
scene.world.use_nodes=True;scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.34,.38,.46,1);scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.65;scene.view_settings.view_transform='Standard';scene.view_settings.exposure=.25
def light(name,pos,power,size):
    d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size
    o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=pos;o.rotation_euler=(Vector((0,0,.52))-o.location).to_track_quat('-Z','Y').to_euler()
light('Key',(-2,-3,4),190,2.5);light('Fill',(2,-1,2),95,3);light('Rim',(1,3,3),145,2)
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
        render(group,other,label,a,e,256,(0,0,.53),1.36,s)
    render(group,other,label,45,30,56,(0,0,.53),1.36,'pixel56')
    render(group,other,label,0,4,384,(0,-.04,.87),.36,'face')
(OUT/'report.json').write_text(json.dumps(report,indent=2))
print('CORIUM SCULPT QA',json.dumps(report))
