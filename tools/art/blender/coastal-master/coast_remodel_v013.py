"""V013 actual coastal remodeling on the successful v010 native scene.
Mixed natural beaches and cliff outcrops on all four sides; preserve all logical tiles and add a continuous render surface.
"""
import bpy,bmesh,sys,json,hashlib,struct,math,random
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,asin,radians,pi,sqrt
src,raw,out=map(Path,sys.argv[sys.argv.index("--")+1:])
raw.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assert bpy.app.version_string.startswith("4.5.16")
grid=bpy.data.collections["04 | Review-only tactical lines"]
sea=bpy.data.collections["05 | Review-only sea"]
cam=scene.camera
assert cam.data.type=="ORTHO" and abs(cam.data.ortho_scale-1120/(42*sqrt(2)))<1e-4
assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
elev=asin(23/42);limit=math.tan(elev)*sqrt(2)*.91
WATER=-1.03
rng=random.Random(130026)
shell=bpy.data.objects["Single eroded island shell"]
base_objects=[o for o in scene.objects if o.type=="MESH"]
tiles=[o for o in base_objects if o.name.startswith("Tile_")]
assert len(tiles)==64
protected=[o for o in base_objects if o.name.startswith(("Tile_","Riser_","Review grid","Sea context"))]
def digest(objects):
    h=hashlib.sha256()
    for o in sorted(objects,key=lambda o:o.name):
        h.update(o.name.encode());h.update(struct.pack("<16d",*(x for row in o.matrix_world for x in row)))
        for v in o.data.vertices:h.update(struct.pack("<3d",*v.co))
        for p in o.data.polygons:
            h.update(struct.pack("<I",len(p.vertices)))
            h.update(struct.pack("<"+"I"*len(p.vertices),*p.vertices))
    return h.hexdigest()
before=digest(protected)
def smooth(a):
    a=max(0,min(1,a));return a*a*(3-2*a)
# All four frontages contain rock AND sand, with broad beaches on C/D.
# Normalized coordinates avoid a seam across the corner headlands.
COVES={"A":(-.34,1.20,.90,.18),"B":(.32,1.36,.86,.23),
       "C":(-.12,2.57,1.10,.75),"D":(.21,2.45,1.15,.68)}
def site_t(x,y):
    r=max(abs(x),abs(y))
    if abs(y)>=abs(x):return ("A",-x*4/r) if y>0 else ("C",x*4/r)
    return ("B",y*4/r) if x>0 else ("D",-y*4/r)
def opening(x,y):
    r=max(abs(x),abs(y))
    if r<4-1e-7:return 0.0
    site,t=site_t(x,y);center,width,blend,_=COVES[site]
    return 1-smooth((abs(t-center)-width)/blend)
def shore_profile(u):
    # Nonuniform slope, a wide lower beach shelf, wet sand into the water.
    points=[(0,0),(.10,-.06),(.28,-.23),(.49,-.49),(.67,-.76),(.83,-.99),(.94,-1.12),(1,-1.29)]
    u=max(0,min(1,u))
    for (a,z),(b,w) in zip(points,points[1:]):
        if u<=b:return z+(w-z)*(u-a)/(b-a)
    return -1.29
def bvh_for(o):
    v=[tuple(o.matrix_world@p.co) for p in o.data.vertices]
    f=[tuple(p.vertices) for p in o.data.polygons]
    return BVHTree.FromPolygons(v,f,all_triangles=False)
def ground(bvh,x,y):
    h,n,i,d=bvh.ray_cast(Vector((x,y,4)),Vector((0,0,-1)),7)
    return None if h is None else h.z
old_surface=bvh_for(shell)
old_shell=[tuple(shell.matrix_world@v.co) for v in shell.data.vertices]
assert len(old_shell)==1280,len(old_shell)
assert all(abs(max(abs(x),abs(y))-4)<1e-5 for x,y,z in old_shell[:128])
inv=shell.matrix_world.inverted()
changed_shell=0
# Widen actual beach footprint, leaving the logical seam and headland corners fixed.
for i,v in enumerate(shell.data.vertices):
    x,y,z=old_shell[i];w=opening(x,y)
    if w<=1e-9 or i<128:continue
    ox,oy,_=old_shell[9*128+i%128]
    extent=max(abs(ox),abs(oy))-4
    d=max(abs(x),abs(y))-4
    u=d/max(.01,extent)
    site,t=site_t(x,y)
    phase={"A":.4,"B":1.7,"C":.8,"D":2.5}[site]
    waviness=.04*sin(t*1.85+phase)+.025*sin(t*3.6-phase)
    target=shore_profile(u)+waviness*sin(pi*min(1,max(0,u)))
    newz=z*(1-w)+target*w
    extra=COVES[site][3]*w*(.90+.18*sin(t*1.30+phase)+.11*sin(t*2.9-phase))
    radius=max(abs(x),abs(y))
    scale=(radius+extra*max(0,min(1,u)))/radius
    v.co=inv@Vector((x*scale,y*scale,newz));changed_shell+=1
shell.data.update()
for i,v in enumerate(shell.data.vertices):
    x,y,z=old_shell[i]
    if opening(x,y)<=1e-9 or i<128:assert (shell.matrix_world@v.co-Vector((x,y,z))).length<1e-7
new_surface=bvh_for(shell)
assert changed_shell>350
# Smooth per-vertex shoreline material blending over the original rock slots.
# Only the shell copies get this shader; preserved headlands retain original rock.
attr=shell.data.attributes.get("v013_shore") or shell.data.attributes.new("v013_shore","FLOAT","POINT")
for i,v in enumerate(attr.data):v.value=smooth((opening(*old_shell[i][:2])-.12)/.68)
def mat(name,c,rough=.86,metal=0,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
    b=m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value=(*c,1);b.inputs["Roughness"].default_value=rough;b.inputs["Metallic"].default_value=metal
    if emit:b.inputs["Emission Color"].default_value=(*c,1);b.inputs["Emission Strength"].default_value=emit
    return m
def mathnode(n,l,op,a,b=0):
    t=n.new("ShaderNodeMath");t.operation=op
    for v,s in zip((a,b),t.inputs):
        if isinstance(v,(int,float)):s.default_value=v
        else:l.new(v,s)
    return t.outputs[0]
def mixcolor(n,l,f,a,b):
    t=n.new("ShaderNodeMixRGB")
    for v,s in zip((f,a,b),t.inputs):
        if isinstance(v,(int,float)):s.default_value=v
        elif isinstance(v,tuple):s.default_value=v
        else:l.new(v,s)
    return t.outputs[0]
def image_node(n,l,p,img,scale):
    v=n.new("ShaderNodeVectorMath");v.operation="MULTIPLY";v.inputs[1].default_value=scale;l.new(p,v.inputs[0])
    t=n.new("ShaderNodeTexImage");t.image=img;t.extension="REPEAT";t.interpolation="Linear";l.new(v.outputs[0],t.inputs["Vector"])
    return t.outputs["Color"]
sand_image=bpy.data.images.load(str(src/"art-sand.png"),check_existing=False);sand_image.pack()
sand_height=bpy.data.images.load(str(src/"height-sand.png"),check_existing=False);sand_height.colorspace_settings.name="Non-Color";sand_height.pack()
for idx,old in enumerate(list(shell.data.materials)):
    m=old.copy();m.name="V013 shore blend | "+old.name
    shell.data.materials[idx]=m
    n,l=m.node_tree.nodes,m.node_tree.links
    o=next(t for t in n if t.type=="OUTPUT_MATERIAL" and t.is_active_output)
    orig=o.inputs["Surface"].links[0].from_socket
    g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
    sand=n.new("ShaderNodeBsdfPrincipled");sand.inputs["Roughness"].default_value=.94
    color=image_node(n,l,p,sand_image,(.55,.55,.55))
    # True image-based sand color with broad tonal bands, tiny ripple
    # clusters and a saturated wet/dry boundary, rather than flat ochre.
    broad=n.new("ShaderNodeTexNoise");broad.inputs["Scale"].default_value=2.4;broad.inputs["Detail"].default_value=2.1;l.new(p,broad.inputs["Vector"])
    variation=n.new("ShaderNodeValToRGB")
    variation.color_ramp.elements[0].position=.26;variation.color_ramp.elements[0].color=(.35,.24,.115,1)
    variation.color_ramp.elements[1].position=.78;variation.color_ramp.elements[1].color=(.76,.59,.34,1)
    l.new(broad.outputs["Fac"],variation.inputs[0])
    hi=mixcolor(n,l,.24,color,variation.outputs["Color"])
    dark=mixcolor(n,l,.60,hi,(.19,.135,.073,1))
    sep=n.new("ShaderNodeSeparateXYZ");l.new(p,sep.inputs[0])
    wet=mathnode(n,l,"MAXIMUM",0,mathnode(n,l,"MINIMUM",1,mathnode(n,l,"MULTIPLY",mathnode(n,l,"ADD",sep.outputs["Z"],1.04),3.9)))
    l.new(mixcolor(n,l,wet,dark,hi),sand.inputs["Base Color"])
    b=n.new("ShaderNodeBump");b.inputs["Strength"].default_value=.38;b.inputs["Distance"].default_value=.035
    scan=image_node(n,l,p,sand_height,(.68,.68,.68))
    ripple=n.new("ShaderNodeTexWave");ripple.wave_type="BANDS";ripple.bands_direction="DIAGONAL"
    ripple.inputs["Scale"].default_value=11;ripple.inputs["Distortion"].default_value=6.4;ripple.inputs["Detail Scale"].default_value=1.3
    l.new(p,ripple.inputs["Vector"])
    h=mathnode(n,l,"ADD",mathnode(n,l,"MULTIPLY",scan,.82),mathnode(n,l,"MULTIPLY",ripple.outputs["Color"],.18))
    l.new(h,b.inputs["Height"]);l.new(b.outputs["Normal"],sand.inputs["Normal"])
    a=n.new("ShaderNodeAttribute");a.attribute_name="v013_shore"
    blend=n.new("ShaderNodeMixShader");l.new(a.outputs["Fac"],blend.inputs[0]);l.new(orig,blend.inputs[1]);l.new(sand.outputs["BSDF"],blend.inputs[2]);l.new(blend.outputs[0],o.inputs["Surface"])
# Suppress the old mountain and cliff kit in the openings. The original
# terrain shell is the reference: remap remaining component vertices to its
# lowered surface. No props may remain suspended over the beach.
removed=0;lowered=0;unchanged_vertices=0
prefix=("Massif_","Footstone_","Polish coastal scree","Polish sparse dry grasses","V010 ")
exterior=[o for o in base_objects if o.name.startswith(prefix)]
for ob in exterior:
    me=ob.data;world=ob.matrix_world.copy();inverse=world.inverted()
    coords=[tuple(world@v.co) for v in me.vertices]
    weights=[opening(x,y) for x,y,z in coords]
    if not any(w>1e-7 for w in weights):
        unchanged_vertices+=len(coords);continue
    bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table()
    # Connected components are actual individual rocks or pieces of props.
    seen=set();kill=[]
    for v in bm.verts:
        if v.index in seen:continue
        stack=[v];seen.add(v.index);group=[]
        while stack:
            u=stack.pop();group.append(u)
            for e in u.link_edges:
                q=e.other_vert(u)
                if q.index not in seen:seen.add(q.index);stack.append(q)
        ww=[weights[u.index] for u in group]
        # Keep original untouched parts at the opening edges. In the
        # central beach remove old cliffs/trees rather than flatten into clutter.
        if min(ww)>.30 and sum(ww)/len(ww)>.71:
            kill.extend(group);removed+=1;continue
        for u in group:
            w=weights[u.index];x,y,z=coords[u.index]
            if w<=1e-7:unchanged_vertices+=1;continue
            a=ground(old_surface,x,y);b=ground(new_surface,x,y)
            if a is None or b is None:
                zz=z-w*1.0
            else:
                zz=b+(z-a)*(1-w)**1.55
            zz=max(-1.34,min(zz,(max(abs(x),abs(y))-4)*limit-1e-5))
            u.co=inverse@Vector((x,y,zz));lowered+=1
    if kill:bmesh.ops.delete(bm,geom=kill,context="VERTS")
    bm.to_mesh(me);bm.free();me.update()
# New beach dressing. Strict nonplayable boundary and original visibility
# envelope. Use low stone clusters only, not a second ring of mountains.
coll=bpy.data.collections.new("13 | Natural mixed rocky beaches and tide details")
scene.collection.children.link(coll)
def make(name,vs,fs,materials,mi,col=coll):
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update()
    o=bpy.data.objects.new(name,me);col.objects.link(o)
    for m in materials:me.materials.append(m)
    for p,i in zip(me.polygons,mi):p.material_index=i
    o["collision"]=False;return o
def sidepoint(site,t,d):
    return {"A":(-t,4+d),"B":(4+d,t),"C":(t,-4-d),"D":(-4-d,-t)}[site]
def safe(v,outer=3.20):
    x,y,z=v;d=max(abs(x),abs(y))-4
    return .018<=d<=outer and -1.4<=z<=min(1.3,d*limit-1e-6)
class Batch:
    def __init__(self):self.v=[];self.f=[];self.m=[];self.count=0
    def add(self,v,f,m):
        if not all(safe(p) for p in v):return False
        off=len(self.v);self.v.extend(v);self.f.extend(tuple(off+i for i in q) for q in f);self.m.extend(m);self.count+=1;return True
    def emit(self,name,mats):return make(name,self.v,self.f,mats,self.m)
# Sculpted rock families on every side. Real volume, not a flat pattern.
# Keep the middle of each cove clear; place low, asymmetric outcrops at
# shoulders and isolated waterline stones, with a few small companion rocks.
rockm=[bpy.data.materials["V010 rock kit "+str(i)] for i in range(5)]
outcrops=Batch();rocks_per_side={}
def pebble(batch,site,t,d,r,h,seed_index):
    x,y=sidepoint(site,t,d);z=ground(new_surface,x,y)
    if z is None or z<WATER-.12:return False
    vv=[];ff=[];mi=[];num=rng.choice([7,8,9])
    a=rng.uniform(0,2*pi);elong=rng.uniform(.64,.90)
    shape=[rng.uniform(.78,1.20) for _ in range(num)]
    for k,(fac,frac) in enumerate(((1,-.18),(.98,.14),(.68,.67),(.30,1))):
        for q in range(num):
            ang=a+q*2*pi/num
            xx=x+r*fac*shape[q]*cos(ang)+r*.10*frac
            yy=y+r*elong*fac*shape[q]*sin(ang)
            local=ground(new_surface,xx,yy)
            if local is None or abs(local-z)>.42:return False
            zz=(local-.055) if k==0 else z+h*frac+rng.uniform(-.07,.07)*h
            if k>0 and zz<local+.015:zz=local+.015
            vv.append((xx,yy,zz))
    for k in range(3):
        for q in range(num):
            a=k*num+q;b=k*num+(q+1)%num;c=(k+1)*num+(q+1)%num;dd=(k+1)*num+q
            ff.extend([(a,b,c),(a,c,dd)]);mi.extend([rng.choice([0,1,2,4]),rng.choice([1,2,3,4])])
    ff.append(tuple(range(3*num,4*num)));mi.append(3)
    return batch.add(vv,ff,mi)

families={"A":[(-1.18,.72),(.82,1.16)],
          "B":[(-.91,1.05),(1.39,.57)],
          "C":[(-2.27,.79),(-1.97,1.55),(2.48,.64),(1.91,1.93)],
          "D":[(-2.37,.62),(-1.83,1.71),(2.23,.85),(2.16,1.93)]}
for site,centers in families.items():
    count=0
    for t,d in centers:
        for k in range(7):
            tt=t+rng.uniform(-.27,.27);dd=d+rng.uniform(-.18,.18)
            radius=rng.uniform(.16,.29) if k<2 else rng.uniform(.072,.15)
            height=radius*rng.uniform(.62,1.05)
            if pebble(outcrops,site,tt,dd,radius,height,k):count+=1
    rocks_per_side[site]=count
    assert count>=4,(site,count)
outcrops.emit("V013 four-side low sculpted shoreline outcrops",rockm)

stones=Batch()
for site,centers in families.items():
    for t,d in centers:
        for k in range(8):
            tt=t+rng.uniform(-.47,.47);dd=d+rng.uniform(-.29,.29)
            radius=rng.uniform(.023,.061)
            pebble(stones,site,tt,dd,radius,radius*rng.uniform(.45,.72),k)
assert stones.count>=35
stones.emit("V013 sparse shingle around rock families",rockm)

plants=Batch()
plantm=[mat("V013 coastal grass dark",(.039,.065,.017)),mat("V013 coastal grass olive",(.12,.16,.035)),mat("V013 straw tips",(.32,.29,.095))]
for site,centers in families.items():
    for t,d in centers:
        # Plant clusters only above the wet beach and around rock roots.
        for i in range(9):
            tt=t+rng.uniform(-.23,.23);dd=min(.72,d)+rng.uniform(-.16,.11)
            x,y=sidepoint(site,tt,dd);z=ground(new_surface,x,y)
            if z is None or not -.59<z<.45:continue
            v=[];f=[];mi=[]
            for k in range(rng.randint(6,10)):
                a=rng.uniform(0,2*pi);rr=rng.uniform(0,.055);bx=x+rr*cos(a);by=y+rr*sin(a)
                h=rng.uniform(.055,.15);w=rng.uniform(.014,.029)
                q=len(v);v.extend([(bx-w*sin(a),by+w*cos(a),z-.025),(bx+w*sin(a),by-w*cos(a),z-.025),(bx+cos(a)*h*.48,by+sin(a)*h*.48,z+h)])
                f.append((q,q+1,q+2));mi.append(rng.randrange(3))
            plants.add(v,f,mi)
assert plants.count>10
plants.emit("V013 coastal grass and straw at outcrop roots",plantm)

# POLISH ROCK ART: genuine scan maps remain; avoid heavy noisy bump that
# erased the individually sculpted silhouettes. Subtle contact shading.
for m in list(bpy.data.materials):
    if not m.use_nodes or not m.name.startswith(("Sandstone","V010 rock kit","V013 shore blend | Sandstone","V013 shore blend | Wet intertidal")):continue
    n,l=m.node_tree.nodes,m.node_tree.links
    for node in list(n):
        if node.type=="BUMP":
            node.inputs["Strength"].default_value=min(node.inputs["Strength"].default_value,.54)
            node.inputs["Distance"].default_value=min(node.inputs["Distance"].default_value,.078)
    # Keep directional highlight and actual material values; use local AO
    # for the original cliff BSDF only, never flatten the sand colors.
    for bs in [node for node in n if node.type=="BSDF_PRINCIPLED"][:1]:
        col=bs.inputs["Base Color"];old=col.links[0].from_socket if col.is_linked else tuple(col.default_value)
        ao=n.new("ShaderNodeAmbientOcclusion");ao.inputs["Distance"].default_value=.16
        shade=mathnode(n,l,"ADD",.69,mathnode(n,l,"MULTIPLY",ao.outputs["AO"],.31))
        shaded=n.new("ShaderNodeMixRGB");shaded.blend_type="MULTIPLY";shaded.inputs[0].default_value=1
        if isinstance(old,tuple):shaded.inputs[1].default_value=old
        else:l.new(old,shaded.inputs[1])
        l.new(shade,shaded.inputs[2]);l.new(shaded.outputs[0],col)

# SMOOTH PLAYABLE ART SURFACE. Original flat tops and vertical risers are
# kept as hidden logical reference geometry; no logical XYZ data changes.
# A shared sampled surface replaces ONLY the render appearance.
tile_h={}
for o in tiles:
    _,ix,iy=o.name.split("_");ix=int(ix);iy=int(iy)
    vv=[o.matrix_world@v.co for v in o.data.vertices]
    z=sum(v.z for v in vv)/len(vv)
    assert max(abs(v.z-z) for v in vv)<1e-7
    assert abs(sum(v.x for v in vv)/len(vv)-(ix-3.5))<1e-6
    assert abs(sum(v.y for v in vv)/len(vv)-(iy-3.5))<1e-6
    tile_h[ix,iy]=z
assert len(tile_h)==64
def axis(q):
    u=max(0,min(7,q+3.5));i=int(u);j=min(i+1,7)
    return i,j,smooth((u-i-.15)/.70)
def field_z(x,y):
    i,j,u=axis(x);k,l,v=axis(y)
    a=tile_h[i,k]*(1-u)+tile_h[j,k]*u
    b=tile_h[i,l]*(1-u)+tile_h[j,l]*u
    return a*(1-v)+b*v
assert all(abs(field_z(x-3.5,y-3.5)-tile_h[x,y])<1e-8 for x,y in tile_h)
assert all(abs(field_z(x,y))<1e-8 for a in range(65) for x,y in [(-4,-4+a/8),(4,-4+a/8),(-4+a/8,-4),(-4+a/8,4)])
# Continuous ground material uses genuine image scans, mixed at world
# scale with elevation/slope and subtle patch variation.
grass_image=bpy.data.images.load(str(src/"art-grass.png"),check_existing=False);grass_image.pack()
grass_height=bpy.data.images.load(str(src/"height-grass.png"),check_existing=False);grass_height.colorspace_settings.name="Non-Color";grass_height.pack()
terrain_mat=mat("V013 seamless meadow and exposed slope earth",(.29,.26,.13),.96)
n,l=terrain_mat.node_tree.nodes,terrain_mat.node_tree.links
bs=n.get("Principled BSDF");g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
grass_tex=image_node(n,l,p,grass_image,(.48,.48,.48));sand_tex=image_node(n,l,p,sand_image,(.47,.47,.47))
big=n.new("ShaderNodeTexNoise");big.inputs["Scale"].default_value=.71;big.inputs["Detail"].default_value=2.6;l.new(p,big.inputs["Vector"])
small=n.new("ShaderNodeTexNoise");small.inputs["Scale"].default_value=5.0;small.inputs["Detail"].default_value=2.3;l.new(p,small.inputs["Vector"])
f=mathnode(n,l,"ADD",mathnode(n,l,"MULTIPLY",big.outputs["Fac"],.81),mathnode(n,l,"MULTIPLY",small.outputs["Fac"],.19))
mask=mathnode(n,l,"MINIMUM",1,mathnode(n,l,"MAXIMUM",0,mathnode(n,l,"MULTIPLY",mathnode(n,l,"SUBTRACT",f,.32),3.15)))
sep=n.new("ShaderNodeSeparateXYZ");l.new(g.outputs["Normal"],sep.inputs[0])
slope=mathnode(n,l,"MINIMUM",1,mathnode(n,l,"MAXIMUM",0,mathnode(n,l,"MULTIPLY",mathnode(n,l,"SUBTRACT",1,sep.outputs["Z"]),4.5)))
weight=mathnode(n,l,"MULTIPLY",mask,mathnode(n,l,"SUBTRACT",1,mathnode(n,l,"MULTIPLY",slope,.73)))
sand_col=mixcolor(n,l,.16,sand_tex,(.49,.36,.17,1))
grass_col=mixcolor(n,l,.13,grass_tex,(.24,.29,.074,1))
l.new(mixcolor(n,l,weight,sand_col,grass_col),bs.inputs["Base Color"])
b=n.new("ShaderNodeBump");b.inputs["Strength"].default_value=.33;b.inputs["Distance"].default_value=.026
sh=image_node(n,l,p,sand_height,(.58,.58,.58));gh=image_node(n,l,p,grass_height,(.56,.56,.56))
l.new(mixcolor(n,l,weight,sh,gh),b.inputs["Height"]);l.new(b.outputs["Normal"],bs.inputs["Normal"])
field_coll=bpy.data.collections.new("14 | Continuous visual terrain - no new collision");scene.collection.children.link(field_coll)
res=96;fv=[];ff=[]
for y in range(res+1):
    for x in range(res+1):
        xx=-4+x*8/res;yy=-4+y*8/res;fv.append((xx,yy,field_z(xx,yy)))
for y in range(res):
    for x in range(res):
        i=y*(res+1)+x;ff.append((i,i+1,i+res+2,i+res+1))
field=make("V013 shared sloped 8x8 render surface",fv,ff,[terrain_mat],[0]*len(ff),field_coll)
for face in field.data.polygons:face.use_smooth=True
field["visual_only"]=True
for ob in protected:
    if ob.name.startswith(("Tile_","Riser_","Review grid")):ob.hide_render=True
# Separate review grid follows the SAME surface, never deforms X/Y.
old_grid=grid;old_grid.hide_render=True
grid=bpy.data.collections.new("15 | Review-only conformal tactical grid");scene.collection.children.link(grid)
grid_mat=mat("V013 fine subdued tactical line",(.044,.055,.035),.99)
gv=[];gf=[]
for vertical in (True,False):
    for line in range(9):
        q=-4+line
        for k in range(res):
            a=-4+8*k/res;b=-4+8*(k+1)/res
            w=.0085
            p=[(q-w,a),(q+w,a),(q+w,b),(q-w,b)] if vertical else [(a,q-w),(b,q-w),(b,q+w),(a,q+w)]
            idx=len(gv);gv.extend((x,y,field_z(x,y)+.004) for x,y in p);gf.append((idx,idx+1,idx+2,idx+3))
make("V013 conformal tactical lines",gv,gf,[grid_mat],[0]*len(gf),grid)
# Small nonblocking stone and grass chips around a few tile edges. Avoid
# mines, obstacle tiles and central standing footprints.
sv=[];sf=[];sm=[];num_detail=0
reserved={(2,2),(5,3),(3,5),(1,3),(6,4)}
for ix,iy in sorted(tile_h):
    if (ix,iy) in reserved or rng.random()>.43:continue
    cx=ix-3.5;cy=iy-3.5;angle=rng.choice([0,pi/2,pi,3*pi/2])+rng.uniform(-.36,.36)
    x=cx+.38*cos(angle);y=cy+.38*sin(angle)
    for k in range(rng.randint(2,4)):
        xx=x+rng.uniform(-.036,.036);yy=y+rng.uniform(-.036,.036)
        if max(abs(xx),abs(yy))>=3.94:continue
        z=field_z(xx,yy);rr=rng.uniform(.019,.039);h=rng.uniform(.012,.030)
        v=[(xx+rr*cos(a*2*pi/5),yy+rr*.70*sin(a*2*pi/5),field_z(xx+rr*cos(a*2*pi/5),yy+rr*.70*sin(a*2*pi/5))-.003) for a in range(5)]
        v.append((xx,yy,z+h));off=len(sv);sv.extend(v)
        sf.extend((off+i,off+(i+1)%5,off+5) for i in range(5));sm.extend([rng.choice([1,2,3]) for _ in range(5)]);num_detail+=1
assert num_detail>12
make("V013 tiny nonblocking terrain chips",sv,sf,rockm,sm,field_coll)
max_step=max(abs(fv[a][2]-fv[b][2]) for f in ff for a,b in zip(f,f[1:]+f[:1]))
field_bvh=bvh_for(field)
center_errors=[abs(ground(field_bvh,x-3.5,y-3.5)-z) for (x,y),z in tile_h.items()]
assert max(center_errors)<1e-6
assert max_step<.06,max_step
surface_report={"logical_tile_centers":64,"max_center_height_error":max(center_errors),"shared_surface_vertices":len(fv),
    "shared_surface_faces":len(ff),"maximum_sample_edge_height_delta":max_step,"sample_spacing":8/res,
    "logical_grid_xy_unchanged":True,"original_tiles_and_risers_retained":True,"visual_only":True,
    "nonblocking_ground_chips":num_detail,"height_rows":[[tile_h[x,y] for x in range(8)] for y in range(8)]}
(out/"surface-profile.json").write_text(json.dumps(surface_report,indent=2)+"\n")
# User requested entirely natural beaches. No berth, landing, dock,
# pilings, walkways or boarding structures are introduced. Source v010
# predates the v011 service landing, so no dock geometry can leak through.
assert not any("service landing" in o.name.lower() or "quay" in o.name.lower() for o in scene.objects)
# Sea foam is a review-only independent layer; not baked in transparent
# runtime terrain. Trace actual shoreline in each fully open frontage.
foam_mat=mat("V013 broken tide foam",(.48,.70,.65),.95)
foam_v=[];foam_f=[];shore_points={}
def shore_at(site,t):
    lo=.08;hi=3.20
    if (ground(new_surface,*sidepoint(site,t,lo)) or -4)<WATER:return None
    for i in range(22):
        mid=(lo+hi)/2;z=ground(new_surface,*sidepoint(site,t,mid))
        if z is not None and z>WATER:lo=mid
        else:hi=mid
    return (lo+hi)/2
for site,t0,t1 in (("A",-1.36,.68),("B",-.82,1.44),("C",-2.48,2.34),("D",-2.11,2.47)):
    pts=[]
    for i in range(57):
        t=t0+(t1-t0)*i/56
        d=shore_at(site,t)
        if d is None:pts.append(None);continue
        x,y=sidepoint(site,t,d)
        pts.append((t,d) if opening(x,y)>.76 else None)
    shore_points[site]=[p for p in pts if p]
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        if a is None or b is None or i%11 in (7,8):continue
        k=len(foam_v);w=.017+.024*(.5+.5*sin(i*1.7))
        for t,d in (a,b):
            for dd in (d+.009,d+.009+w):
                x,y=sidepoint(site,t,dd);foam_v.append((x,y,WATER+.008))
        foam_f.append((k,k+1,k+3,k+2))
assert len(foam_f)>20
make("V013 review-only broken surf rim",foam_v,foam_f,[foam_mat],[0]*len(foam_f),sea)
# Verify beach geometry in the actual remodeled shell, not only intent.
transects=[]
for site,ts in (("A",(-1,-.34,.5)),("B",(-.5,.32,1)),("C",(-2,-1,0,1,2)),("D",(-2,-1,0,1,2))):
    for t in ts:
        d=shore_at(site,t);assert d is not None and d>(1.85 if site in ('C','D') else 1.0),(site,t,d)
        samples=[]
        for f in (.08,.25,.5,.75,.98):
            z=ground(new_surface,*sidepoint(site,t,d*f))
            assert z is not None,(site,t,f)
            samples.append(round(z,5))
        assert samples[0]>-.30 and samples[-1]<-.83 and all(a>=b-.08 for a,b in zip(samples,samples[1:])),(site,t,samples)
        transects.append({"site":site,"t":t,"waterline_outward_distance":round(d,4),"surface_z":samples})
assert digest(protected)==before
assert all(safe(v) for b in (stones,plants,outcrops) for v in b.v)
# Terrain data and camera rig remain unchanged. C/D beach art is allowed
# to change its exterior carrier height context, never the carrier solve.
scene.cycles.samples=24;scene.cycles.use_denoising=True
target=Vector((0,0,0))
def view(i):
    az=radians(45+90*i);d=30
    cam.location=target+Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
view(0);grid.hide_render=False;sea.hide_render=True;scene.render.film_transparent=True
scene.render.filepath="//clean-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-master-v013.blend"))
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
for i in range(4):
    view(i);grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
    scene.render.filepath=str(raw/("clean-%02d.png"%i));bpy.ops.render.render(write_still=True)
    grid.hide_render=False;sea.hide_render=False;scene.render.film_transparent=False
    scene.render.filepath=str(raw/("painted-%02d.png"%i));bpy.ops.render.render(write_still=True)
assert digest(protected)==before
# Count actual opening coverage along the 32-tile logical perimeter.
core=0;blend=0;side_core={s:0 for s in "ABCD"}
for i in range(800):
    t=-4+(i+.5)/100
    for site in "ABCD":
        w=opening(*sidepoint(site,t,0))
        core+=w>=.8;blend+=w>.01;side_core[site]+=w>=.8
for s in "ABCD":side_core[s]/=800
report={"source":"v010 successful native blend","protected_geometry_before":before,"protected_geometry_after":digest(protected),
"protected_tiles":64,"untouched_headlands_verified":True,"changed_shell_vertices":changed_shell,
"removed_exterior_components":removed,"lowered_exterior_vertices":lowered,"untouched_exterior_vertices":unchanged_vertices,
"beach_shingle_count":stones.count,"coastal_scrub_count":plants.count,"rock_outcrops_per_site":rocks_per_side,"rock_outcrop_count":outcrops.count,"open_fraction_by_site":side_core,"continuous_surface":surface_report,"metal_quay_parts":0,"dock_geometry_absent":True,
"sea_foam_segments":len(foam_f),"beach_transects":transects,"core_open_perimeter_fraction":core/3200,
"blended_perimeter_fraction":blend/3200,"outside_playable":True,"render_views":8,
"waterline_z":WATER,"fixed_view_geometric_envelope":True,
"scope":"all four rocky beaches, C/D widened; no dock; original tactical geometry retained, smooth art surface and conformal review grid; no game deployment"}
(out/"coast-remodel.json").write_text(json.dumps(report,indent=2)+"\n")
print("COASTAL REMODEL V013 PASS",json.dumps(report),flush=True)
