"""V010 environmental art: new rock kit and coastal field props, preserving the master.
Original mesh data and transforms are never modified. Added art stays exterior.
"""
import bpy,sys,json,hashlib,struct,random,math
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,asin,radians,pi,sqrt
maps,raw,out=map(Path,sys.argv[sys.argv.index("--")+1:])
raw.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assert bpy.app.version_string.startswith("4.5.16")
grid=bpy.data.collections["04 | Review-only tactical lines"]
sea=bpy.data.collections["05 | Review-only sea"]
camera=scene.camera
assert camera.data.type=="ORTHO" and abs(camera.data.ortho_scale-1120/(42*2**.5))<1e-4
assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
originals=sorted([o for o in scene.objects if o.type=="MESH"],key=lambda o:o.name)
assert sum(o.name.startswith("Tile_") for o in originals)==64
assert sum(o.name.startswith("Massif_") for o in originals)==28
assert sum(o.name.startswith("Footstone_") for o in originals)==48
def digest():
    h=hashlib.sha256()
    for o in originals:
        h.update(o.name.encode())
        h.update(struct.pack("<16d",*(x for row in o.matrix_world for x in row)))
        h.update(struct.pack("<II",len(o.data.vertices),len(o.data.polygons)))
        for v in o.data.vertices:h.update(struct.pack("<3d",*v.co))
        for p in o.data.polygons:
            h.update(struct.pack("<I",len(p.vertices)))
            h.update(struct.pack("<"+"I"*len(p.vertices),*p.vertices))
    return h.hexdigest()
before=digest()
elev=asin(23/42);limit=math.tan(elev)*sqrt(2)*.91
rng=random.Random(101026)
images={}
for f in sorted(maps.glob("*.png")):
    im=bpy.data.images.load(str(f),check_existing=False)
    if f.stem.startswith("height-") or f.stem=="art-cover":im.colorspace_settings.name="Non-Color"
    im.pack();images[f.stem]=im
def material(name,c,rough=.9,emit=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*c,1);bs.inputs["Roughness"].default_value=rough
    if emit:bs.inputs["Emission Color"].default_value=(*c,1);bs.inputs["Emission Strength"].default_value=emit
    return m
def setup(m):
    m.use_nodes=True;nt=m.node_tree;nt.nodes.clear()
    n,l=nt.nodes,nt.links
    bs=n.new("ShaderNodeBsdfPrincipled");bs.inputs["Roughness"].default_value=.91
    o=n.new("ShaderNodeOutputMaterial");l.new(bs.outputs["BSDF"],o.inputs["Surface"])
    g=n.new("ShaderNodeNewGeometry")
    return n,l,bs,g
def mth(n,l,op,a,b=0):
    v=n.new("ShaderNodeMath");v.operation=op
    for value,socket in zip((a,b),v.inputs):
        if isinstance(value,(float,int)):socket.default_value=value
        else:l.new(value,socket)
    return v.outputs[0]
def mix(n,l,f,a,b,op="MIX"):
    v=n.new("ShaderNodeMixRGB");v.blend_type=op
    for value,socket in zip((f,a,b),v.inputs):
        if isinstance(value,(float,int)):socket.default_value=value
        elif isinstance(value,tuple):socket.default_value=value
        else:l.new(value,socket)
    return v.outputs[0]
def tex(n,l,p,name,scale,box=False):
    s=n.new("ShaderNodeVectorMath");s.operation="MULTIPLY";s.inputs[1].default_value=scale;l.new(p,s.inputs[0])
    t=n.new("ShaderNodeTexImage");t.image=images[name];t.interpolation="Linear";t.extension="REPEAT"
    t.projection="BOX" if box else "FLAT"
    if box:t.projection_blend=.16
    l.new(s.outputs["Vector"],t.inputs["Vector"])
    return t.outputs["Color"]
def bump(n,l,bs,h,strength,dist):
    b=n.new("ShaderNodeBump");b.inputs["Strength"].default_value=strength;b.inputs["Distance"].default_value=dist
    l.new(h,b.inputs["Height"]);l.new(b.outputs["Normal"],bs.inputs["Normal"])
def rock_shader(m,key="rock",value=1):
    n,l,bs,g=setup(m);p=g.outputs["Position"]
    scale=(.48,.48,.64) if key=="rock" else (.57,.57,.72)
    color=tex(n,l,p,"art-"+key,scale,True)
    height=tex(n,l,p,"height-"+key,scale,True)
    # Dark cool clefts and restrained warm light on exposed shoulders.
    tint=(min(1.4,value),min(1.4,value*.98),min(1.4,value*.95),1)
    col=mix(n,l,1,color,tint,"MULTIPLY")
    sep=n.new("ShaderNodeSeparateXYZ");l.new(p,sep.inputs[0])
    damp=mth(n,l,"MAXIMUM",0,mth(n,l,"MINIMUM",1,mth(n,l,"MULTIPLY",mth(n,l,"ADD",sep.outputs["Z"],1.08),2.25)))
    wet=mix(n,l,1,col,(.31,.42,.45,1),"MULTIPLY")
    l.new(mix(n,l,damp,wet,col),bs.inputs["Base Color"])
    bump(n,l,bs,height,.76,.13)
def ground_shader(m,mode="mix"):
    n,l,bs,g=setup(m);p=g.outputs["Position"]
    sand=tex(n,l,p,"art-sand",(.48,.48,.48))
    grass=tex(n,l,p,"art-grass",(.62,.62,.62))
    sh=tex(n,l,p,"height-sand",(.48,.48,.48));gh=tex(n,l,p,"height-grass",(.62,.62,.62))
    mask=tex(n,l,p,"art-cover",(.17,.17,.17))
    # Darker moss/sand patches stay coherent across 64 separate tiles.
    weight=mth(n,l,"MINIMUM",1,mth(n,l,"MAXIMUM",0,mth(n,l,"MULTIPLY",mask,1.45)))
    if mode=="sand":weight=.10
    if mode=="grass":weight=.83
    col=mix(n,l,weight,sand,grass)
    l.new(col,bs.inputs["Base Color"])
    bump(n,l,bs,mix(n,l,weight,sh,gh),.45,.045)
mapped=[]
for mat in list(bpy.data.materials):
    name=mat.name
    if name.startswith("Sandstone"):
        i=int(name.split()[-1]);rock_shader(mat,"ledge" if i==2 else "rock",[.66,.85,1.02,.48,1.16][i]);mapped.append(name)
    elif name.startswith("Wet intertidal"):
        rock_shader(mat,"rock",.66);mapped.append(name)
    elif name.startswith("Dry ochre"):
        rock_shader(mat,"ledge",.80);mapped.append(name)
    elif name.startswith("Coastal meadow"):
        ground_shader(mat);mapped.append(name)
    elif name.startswith(("Weathered sand","Pale coastal")):
        ground_shader(mat,"sand");mapped.append(name)
    elif name.startswith(("Olive turf","Sunlit dry turf")):
        ground_shader(mat,"grass");mapped.append(name)
assert len(mapped)>=9
rocks=[]
for i,(key,val) in enumerate([("rock",.57),("rock",.76),("ledge",.91),("rock",1.13),("ledge",.68)]):
    m=material("V010 rock kit "+str(i),(.12,.10,.08));rock_shader(m,key,val);rocks.append(m)
forest=[material("V010 pine shadow",(.022,.044,.009)),material("V010 pine dark",(.045,.075,.013)),material("V010 pine mid",(.09,.125,.023)),material("V010 pine sun",(.18,.20,.035)),material("V010 bark",(.075,.042,.022))]
gear=[material("V010 weathered olive field gear",(.13,.15,.085),.76),material("V010 gear dark edges",(.047,.059,.046),.75),material("V010 worn metal highlights",(.26,.26,.17),.62),material("V010 amber marker",(.95,.38,.038),.52,1.3),material("V010 weathered concrete",(.27,.24,.17))]
# Build ray-cast surface from the approved original exterior meshes.
points=[];faces=[]
for ob in originals:
    if not ob.name.startswith(("Single eroded island shell","Massif_","Footstone_")):continue
    off=len(points);points.extend([tuple(ob.matrix_world@v.co) for v in ob.data.vertices])
    faces.extend(tuple(off+i for i in p.vertices) for p in ob.data.polygons)
assert points and faces
bvh=BVHTree.FromPolygons(points,faces,all_triangles=False)
coll=bpy.data.collections.new("10 | Environment art - nonblocking exterior kit")
scene.collection.children.link(coll)
def sidepoint(side,t,d):
    return [(t,-4-d),(4+d,t),(-t,4+d),(-4-d,-t)][side]
def outward(side):return [(0,-1),(1,0),(0,1),(-1,0)][side]
def top(x,y):
    hit,normal,idx,d=bvh.ray_cast(Vector((x,y,3.2)),Vector((0,0,-1)),5.0)
    return None if hit is None else hit.z
def flank(side,t,z):
    x,y=sidepoint(side,t,2.60);nx,ny=outward(side)
    hit,normal,idx,d=bvh.ray_cast(Vector((x,y,z)),Vector((-nx,-ny,0)),2.55)
    return hit
def safe(v):
    x,y,z=v;edge=max(abs(x),abs(y))-4
    return .018<=edge<=2.10 and -1.35<=z<=min(1.30,edge*limit-1e-5)
class Batch:
    def __init__(self):self.v=[];self.f=[];self.m=[];self.parts=0
    def add(self,v,f,mi):
        if not all(safe(q) for q in v):return False
        off=len(self.v);self.v.extend(v);self.f.extend(tuple(off+i for i in p) for p in f);self.m.extend(mi);self.parts+=1;return True
    def object(self,name,materials):
        assert self.v and self.f
        me=bpy.data.meshes.new(name);me.from_pydata(self.v,[],self.f);me.update()
        ob=bpy.data.objects.new(name,me);coll.objects.link(ob)
        for m in materials:me.materials.append(m)
        for p,i in zip(me.polygons,self.m):p.material_index=i
        ob["collision"]=False;return ob
rockbatch=Batch()
def block(cx,cy,cz,rx,ry,rz,ang,lean=0):
    # Irregular interlocking rounded angular slabs: broad foot, shifted
    # shoulder and chipped summit, rather than repeated simple cones.
    vv=[];ff=[];mi=[]
    num=rng.choice([7,8,9]);jitter=[rng.uniform(.76,1.18) for _ in range(num)]
    for k,(fac,zf) in enumerate([(1,-.76),(1.08,-.30),(.86,.34),(.48,.92)]):
        for i in range(num):
            t=2*pi*i/num+rng.uniform(-.07,.07)
            xx=rx*fac*jitter[i]*cos(t)+lean*rz*(zf+.4)
            yy=ry*fac*jitter[i]*sin(t)
            vv.append((cx+xx*cos(ang)-yy*sin(ang),cy+xx*sin(ang)+yy*cos(ang),cz+rz*zf+rng.uniform(-.065,.065)*rz))
    ff.append(tuple(reversed(range(num))));mi.append(0)
    for k in range(3):
        for i in range(num):
            j=(i+1)%num;a=k*num+i;b=k*num+j;c=(k+1)*num+j;d=(k+1)*num+i
            if rng.random()<.46:
                ff.extend([(a,b,d),(b,c,d)]);mi.extend([rng.choice([0,1,1,2]),rng.choice([1,2,3])])
            else:
                ff.append((a,b,c,d));mi.append(rng.choice([1,1,2,3,4]))
    ff.append(tuple(range(num*3,num*4)));mi.append(rng.choice([2,3,3,4]))
    return rockbatch.add(vv,ff,mi)
cliff=0;ridge=0
# Wrap the large flat lower wall in overlapping sculpted relief, with
# staggered heights and broad dark seams. Keep original landform underneath.
for side in range(4):
    nx,ny=outward(side)
    for k in range(16):
        t=-4.8+9.6*(k+.5)/16+rng.uniform(-.15,.15)
        for j in range(rng.choice([2,3,3])):
            z=[-.76,-.43,-.09][j]+rng.uniform(-.13,.11)
            hit=flank(side,t+rng.uniform(-.22,.22),z)
            if hit is None:continue
            cx=hit.x-nx*.11;cy=hit.y-ny*.11
            a=(0 if side%2==0 else pi/2)+rng.uniform(-.35,.35)
            if block(cx,cy,hit.z+rng.uniform(-.045,.045),rng.uniform(.24,.52),rng.uniform(.16,.32),rng.uniform(.15,.30),a,rng.uniform(-.4,.4)):cliff+=1
    # Larger shoulder rocks with split faces, nest into the master.
    for k in range(46):
        t=rng.uniform(-3.92,3.92);d=rng.uniform(.48,1.56)
        x,y=sidepoint(side,t,d);z=top(x,y)
        if z is None or z<-.28:continue
        rx=rng.uniform(.15,.36);ry=rng.uniform(.12,.29);rz=rng.uniform(.11,.30)
        if block(x,y,z-.045,rx,ry,rz,rng.uniform(0,pi),rng.uniform(-.4,.4)):ridge+=1
assert cliff>=40 and ridge>=20,(cliff,ridge)
rockbatch.object("V010 overlapping cliff and ledge rock kit",rocks)
# Small evergreen clumps in corner ledges; shorter than silhouette cap.
treebatch=Batch()
def tapered(v,f,mi,x,y,z0,z1,r0,r1,num,matid,ang=0,jag=.10):
    off=len(v)
    for k,(z,r) in enumerate(((z0,r0),(z1,r1))):
        for j in range(num):
            t=ang+2*pi*j/num;rad=r*rng.uniform(1-jag,1+jag)
            v.append((x+rad*cos(t),y+rad*sin(t),z+r*rng.uniform(-jag,jag)))
    for j in range(num):
        f.append((off+j,off+(j+1)%num,off+num+(j+1)%num,off+num+j));mi.append(matid if matid>=4 else rng.choice([matid,matid,min(3,matid+1)]))
    f.append(tuple(off+num+j for j in range(num)));mi.append(matid)
def tree(x,y,z,h):
    v=[];f=[];mi=[]
    tapered(v,f,mi,x,y,z-.035,z+h*.9,h*.047,h*.018,7,4)
    for k in range(6):
        base=z+h*(.19+k*.115);r=h*(.235*(1-k*.132))
        a=rng.uniform(0,pi);xx=x+rng.uniform(-.03,.03)*h;yy=y+rng.uniform(-.03,.03)*h
        tapered(v,f,mi,xx,yy,base,base+h*.25,r,max(.008,r*.11),11,k%3,a,.29)
        # Dark lower skirt gives branches rather than a uniform cone.
        tapered(v,f,mi,xx,yy,base-h*.035,base+h*.035,r*.70,r*.96,11,max(0,k%3-1),a,.18)
    return treebatch.add(v,f,mi)
trees=0
for side in range(4):
    for sign in (-1,1):
        for i in range(18):
            t=sign*rng.uniform(2.50,3.94);d=rng.uniform(.94,1.65)
            x,y=sidepoint(side,t,d);z=top(x,y)
            if z is None or not -.32<z<.68:continue
            if any((x-a)**2+(y-b)**2<.30**2 for a,b in getattr(treebatch,"centers",[])):continue
            h=min(rng.uniform(.42,.78),limit*(d-.18)-z-.10)
            if h<.36:continue
            if tree(x,y,z,h):
                trees+=1
                treebatch.centers=getattr(treebatch,"centers",[])+[(x,y)]
                if sum(1 for a,b in treebatch.centers if (a-x)**2+(b-y)**2<1.5**2)>=4:break
assert trees>=4,trees
treebatch.object("V010 clustered coastal evergreen trees",forest)
# Low field equipment: crates with inset panels and marker beacons, all
# outside the game tiles. No fantasy temples or new combat obstacles.
propbatch=Batch()
def box(v,f,mi,x,y,z,w,d,h,i):
    off=len(v);v.extend([(x+a*w*.5,y+b*d*.5,z+c*h) for c in (0,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]])
    f.extend(tuple(off+j for j in face) for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]);mi.extend([i,min(2,i+1),i,i,i,i])
def crate(x,y,z,w,d,h):
    v=[];f=[];mi=[];box(v,f,mi,x,y,z-.02,w,d,h,0)
    for a in (-.32,.32):box(v,f,mi,x+w*a,y,z+h*.05,w*.085,d*1.03,h*.99,1)
    box(v,f,mi,x,y-d*.51,z+h*.39,w*.35,.017,h*.28,2)
    return propbatch.add(v,f,mi)
def marker(x,y,z,h):
    v=[];f=[];mi=[]
    box(v,f,mi,x,y,z-.02,.19,.19,.075,4)
    box(v,f,mi,x,y,z+.045,.11,.11,h,1)
    box(v,f,mi,x,y,z+h,.15,.15,.055,2)
    box(v,f,mi,x,y,z+h+.048,.073,.073,.035,3)
    return propbatch.add(v,f,mi)
props=0
for side in range(4):
    for sign in (-1,1):
        for attempt in range(28):
            t=sign*rng.uniform(2.25,3.65);d=rng.uniform(.40,.92)
            x,y=sidepoint(side,t,d);z=top(x,y)
            if z is None or not -.06<z<.36:continue
            if crate(x,y,z,.23,.17,.14):
                props+=1
                x2,y2=sidepoint(side,t+.25*sign,d+.11);z2=top(x2,y2)
                if z2 is not None and marker(x2,y2,z2,.18):props+=1
                break
assert props>=4,props
propbatch.object("V010 coastal field equipment and marker lamps",gear)
assert all(safe(v) for batch in (rockbatch,treebatch,propbatch) for v in batch.v)
assert before==digest()
# Reference calls for rich light/shadow, not the pale, flat v009 fill.
scene.view_settings.view_transform="AgX";scene.view_settings.look="AgX - Medium High Contrast"
scene.world.node_tree.nodes.get("Background").inputs[1].default_value=.27
for name,power,size,color in [("Warm key",3400,4.5,(1,.87,.70)),("Sky fill",780,9,(.66,.79,1)),("Coastal rim",1200,5.5,(1,.93,.79))]:
    ob=bpy.data.objects.get(name)
    if ob and ob.type=="LIGHT":ob.data.energy=power;ob.data.size=size;ob.data.color=color
scene.cycles.samples=32
scene.cycles.use_denoising=True
target=Vector((0,0,0))
def view(i):
    az=radians(45+90*i);d=30
    camera.location=target+Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    camera.rotation_euler=(target-camera.location).to_track_quat("-Z","Y").to_euler()
view(0);grid.hide_render=False;sea.hide_render=True;scene.render.film_transparent=True
scene.render.filepath="//clean-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-master-v010.blend"))
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
for i in range(4):
    view(i);grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
    scene.render.filepath=str(raw/("clean-%02d.png"%i));bpy.ops.render.render(write_still=True)
    grid.hide_render=False;sea.hide_render=False;scene.render.film_transparent=False
    scene.render.filepath=str(raw/("painted-%02d.png"%i));bpy.ops.render.render(write_still=True)
assert before==digest()
(out/"art-application.json").write_text(json.dumps({"source":"v009 native blend","geometry_sha256_before":before,"geometry_sha256_after":digest(),"original_mesh_count":len(originals),"mapped_materials":sorted(mapped),"packed_in_blend":True,"texture_images":sorted(f.name for f in maps.glob("*.png")),"new_cliff_blocks":cliff,"new_ridge_blocks":ridge,"new_trees":trees,"new_field_props":props,"added_vertices":sum(len(batch.v) for batch in (rockbatch,treebatch,propbatch)),"outside_playable":True,"fixed_view_geometric_envelope":True,"render_views":8,"scope":"original mesh unchanged; added exterior artwork only; actual fixed-view carrier silhouette solver runs separately"},indent=2)+"\n")
print("ENVIRONMENT ART V010 PASS",cliff,ridge,trees,props,flush=True)
