"""V011 actual coastal remodeling on the successful v010 native scene.
Open C beach, partially open D service berth; preserve 64 rigid tops and A/B cliffs.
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
rng=random.Random(110026)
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
def opening(x,y):
    r=max(abs(x),abs(y))
    if r<4-1e-7:return 0.0
    # C = negative Y, D = negative X. T is on original square frontage.
    # A and B are absolutely unchanged.
    if abs(y)>=abs(x) and y<0:
        t=x*4/r;d=abs(t+.16)
        return 1-smooth((d-2.60)/1.23)
    if abs(x)>abs(y) and x<0:
        t=-y*4/r;d=abs(t-.35)
        return 1-smooth((d-1.70)/1.12)
    return 0.0
def shore_profile(u):
    # Nonuniform slope, a wide lower beach shelf, wet sand into the water.
    points=[(0,0),(.10,-.09),(.28,-.29),(.49,-.57),(.67,-.83),(.83,-1.00),(.94,-1.12),(1,-1.29)]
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
# Original radial column X/Y stays fixed. Lower vertical coordinate only
# where the frontage is selected. Keep the exact 8x8 seam at z=0.
for i,v in enumerate(shell.data.vertices):
    x,y,z=old_shell[i];w=opening(x,y)
    if w<=1e-9 or i<128:continue
    ox,oy,_=old_shell[9*128+i%128]
    extent=max(abs(ox),abs(oy))-4
    d=max(abs(x),abs(y))-4
    u=d/max(.01,extent)
    target=shore_profile(u)+.035*sin((x+y)*2.8)*sin(pi*min(1,max(0,u)))
    newz=z*(1-w)+target*w
    v.co=inv@Vector((x,y,newz));changed_shell+=1
shell.data.update()
for i,v in enumerate(shell.data.vertices):
    x,y,z=old_shell[i]
    if opening(x,y)<=1e-9 or i<128:assert (shell.matrix_world@v.co-Vector((x,y,z))).length<1e-7
new_surface=bvh_for(shell)
assert changed_shell>150
# Smooth per-vertex shoreline material blending over the original rock slots.
# Only the shell copies get this shader; A/B original materials elsewhere stay intact.
attr=shell.data.attributes.get("v011_shore") or shell.data.attributes.new("v011_shore","FLOAT","POINT")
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
    m=old.copy();m.name="V011 shore blend | "+old.name
    shell.data.materials[idx]=m
    n,l=m.node_tree.nodes,m.node_tree.links
    o=next(t for t in n if t.type=="OUTPUT_MATERIAL" and t.is_active_output)
    orig=o.inputs["Surface"].links[0].from_socket
    g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
    sand=n.new("ShaderNodeBsdfPrincipled");sand.inputs["Roughness"].default_value=.94
    color=image_node(n,l,p,sand_image,(.55,.55,.55))
    hi=mixcolor(n,l,.30,color,(.48,.35,.17,1))
    dark=mixcolor(n,l,.58,hi,(.105,.087,.052,1))
    sep=n.new("ShaderNodeSeparateXYZ");l.new(p,sep.inputs[0])
    wet=mathnode(n,l,"MAXIMUM",0,mathnode(n,l,"MINIMUM",1,mathnode(n,l,"MULTIPLY",mathnode(n,l,"ADD",sep.outputs["Z"],1.07),3.2)))
    l.new(mixcolor(n,l,wet,dark,hi),sand.inputs["Base Color"])
    b=n.new("ShaderNodeBump");b.inputs["Strength"].default_value=.31;b.inputs["Distance"].default_value=.028
    l.new(image_node(n,l,p,sand_height,(.55,.55,.55)),b.inputs["Height"]);l.new(b.outputs["Normal"],sand.inputs["Normal"])
    a=n.new("ShaderNodeAttribute");a.attribute_name="v011_shore"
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
coll=bpy.data.collections.new("11 | Open beach and metal service berth")
scene.collection.children.link(coll)
def make(name,vs,fs,materials,mi,col=coll):
    me=bpy.data.meshes.new(name);me.from_pydata(vs,[],fs);me.update()
    o=bpy.data.objects.new(name,me);col.objects.link(o)
    for m in materials:me.materials.append(m)
    for p,i in zip(me.polygons,mi):p.material_index=i
    o["collision"]=False;return o
def sidepoint(site,t,d):
    return (t,-4-d) if site=="C" else (-4-d,-t)
def safe(v,outer=2.55):
    x,y,z=v;d=max(abs(x),abs(y))-4
    return .018<=d<=outer and -1.4<=z<=min(1.3,d*limit-1e-6)
class Batch:
    def __init__(self):self.v=[];self.f=[];self.m=[];self.count=0
    def add(self,v,f,m):
        if not all(safe(p) for p in v):return False
        off=len(self.v);self.v.extend(v);self.f.extend(tuple(off+i for i in q) for q in f);self.m.extend(m);self.count+=1;return True
    def emit(self,name,mats):return make(name,self.v,self.f,mats,self.m)
stones=Batch()
rockm=[bpy.data.materials["V010 rock kit "+str(i)] for i in range(5)]
for site in ("C","D"):
    for i in range(110):
        t=rng.uniform(-2.65,2.65) if site=="C" else rng.uniform(-1.1,1.9)
        d=rng.uniform(.22,1.60);x,y=sidepoint(site,t,d)
        z=ground(new_surface,x,y)
        if z is None or z<WATER-.02 or opening(x,y)<.76:continue
        if site=="D" and .35<t<1.9 and d>.65:continue
        r=rng.uniform(.035,.13);h=rng.uniform(.025,.075);a=rng.uniform(0,2*pi)
        v=[]
        for k,(fac,zz) in enumerate(((1,z-.025),(.56,z+h))):
            for j in range(7):
                ang=a+2*pi*j/7;rr=r*fac*rng.uniform(.8,1.12)
                v.append((x+rr*cos(ang),y+.72*rr*sin(ang),zz+rng.uniform(-.01,.01)))
        f=[(j,(j+1)%7,(j+1)%7+7,j+7) for j in range(7)]+[tuple(range(7,14))]
        stones.add(v,f,[rng.randrange(5) for _ in f])
assert stones.count>=35,stones.count
stones.emit("V011 sparse rounded beach shingle",rockm)
# Low coastal scrub and fuller pine clumps in rocky shoulders, never in
# the open center or on a playable tile.
plants=Batch()
plantm=[mat("V011 coastal grass dark",(.036,.065,.018)),mat("V011 coastal grass olive",(.11,.145,.035)),mat("V011 straw tips",(.28,.25,.078))]
for site in ("C","D"):
    for i in range(90):
        t=rng.uniform(-3.6,3.6);d=rng.uniform(.18,.60);x,y=sidepoint(site,t,d)
        z=ground(new_surface,x,y)
        if z is None or not -.55<z<.25 or opening(x,y)<.35:continue
        if site=="D" and .25<t<1.9 and d>.35:continue
        v=[];f=[];mi=[]
        for j in range(rng.randint(5,9)):
            a=rng.uniform(0,2*pi);rr=rng.uniform(0,.055);bx=x+rr*cos(a);by=y+rr*sin(a)
            h=rng.uniform(.045,.13);w=rng.uniform(.012,.023)
            q=len(v);v.extend([(bx-w*sin(a),by+w*cos(a),z-.016),(bx+w*sin(a),by-w*cos(a),z-.016),(bx+cos(a)*h*.46,by+sin(a)*h*.46,z+h)])
            f.append((q,q+1,q+2));mi.append(rng.randrange(3))
        plants.add(v,f,mi)
assert plants.count>10
plants.emit("V011 clumped coastal scrub",plantm)
# D service quay: short industrial metal deck, not the deleted wood tiles
# and not a mandatory carrier dock. Lower than the board, above sea.
dock=Batch()
metal=[mat("V011 dock weathered steel",(.18,.23,.235),.66,.4),mat("V011 dock dark seam",(.049,.071,.079),.75,.3),mat("V011 dock zinc edge",(.29,.34,.32),.66,.35),mat("V011 dock ochre hazard paint",(.65,.40,.07),.82),mat("V011 dock amber beacon",(.95,.34,.035),.48,0,1.4),mat("V011 dock concrete footing",(.22,.20,.16))]
def box(x,y,z,w,d,h,i,top_i=None):
    v=[(x+a*w*.5,y+b*d*.5,z+c*h) for c in (0,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    f=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    assert dock.add(v,f,[i,i if top_i is None else top_i,i,i,i,i])
# A longitudinal width of 1.08 tiles; extends only 0.4 tile into the sea.
t=.88;start=.88;end=2.32;dx=(start+end)/2
x,y=sidepoint("D",t,dx)
deck=-.66
box(x,y,deck-.17,end-start,1.08,.16,1,0)
for i in range(8):
    q=start+(i+.5)*(end-start)/8;xx,yy=sidepoint("D",t,q)
    box(xx,yy,deck-.015,(end-start)/8-.012,1.04,.028,0,2 if i%3==0 else 0)
for s in (-1,1):
    xx,yy=sidepoint("D",t+s*.54,dx);box(xx,yy,deck-.13,end-start,.075,.15,2)
    for d in (1.22,1.82,2.20):
        xx,yy=sidepoint("D",t+s*.40,d)
        box(xx,yy,-1.33,.14,.14,deck+.04+1.33,1,2)
# Short hazard edge stripes and low terminal equipment, no tall railing.
for i in range(5):
    xx,yy=sidepoint("D",t-.40+i*.2,2.24);box(xx,yy,deck+.017,.10,.12,.012,3)
for t0 in (t-.39,t+.39):
    xx,yy=sidepoint("D",t0,2.14);box(xx,yy,deck+.022,.105,.105,.15,1,2);box(xx,yy,deck+.165,.08,.08,.045,4)
xx,yy=sidepoint("D",t+.30,1.12);box(xx,yy,deck+.025,.21,.25,.16,1,2)
for t0 in (t-.38,t+.36):
    xx,yy=sidepoint("D",t0,.97);box(xx,yy,deck+.018,.17,.17,.12,5,2)
dock.emit("V011 low metal service landing and pilings",metal)
# Sea foam is a review-only independent layer; not baked in transparent
# runtime terrain. Trace actual shoreline in each fully open frontage.
foam_mat=mat("V011 broken tide foam",(.49,.72,.66),.98)
foam_v=[];foam_f=[];shore_points={}
def shore_at(site,t):
    lo=.08;hi=2.2
    if (ground(new_surface,*sidepoint(site,t,lo)) or -4)<WATER:return None
    for i in range(22):
        mid=(lo+hi)/2;z=ground(new_surface,*sidepoint(site,t,mid))
        if z is not None and z>WATER:lo=mid
        else:hi=mid
    return (lo+hi)/2
for site,t0,t1 in (("C",-2.58,2.45),("D",-1.20,1.98)):
    pts=[]
    for i in range(57):
        t=t0+(t1-t0)*i/56
        d=shore_at(site,t)
        if d is None:pts.append(None);continue
        x,y=sidepoint(site,t,d)
        pts.append((t,d) if opening(x,y)>.76 else None)
    shore_points[site]=[p for p in pts if p]
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        if a is None or b is None or i%11 in (7,8) or (site=="D" and .27<a[0]<1.45):continue
        k=len(foam_v);w=.025+.026*(.5+.5*sin(i*1.7))
        for t,d in (a,b):
            for dd in (d+.009,d+.009+w):
                x,y=sidepoint(site,t,dd);foam_v.append((x,y,WATER+.008))
        foam_f.append((k,k+1,k+3,k+2))
assert len(foam_f)>20
make("V011 review-only broken surf rim",foam_v,foam_f,[foam_mat],[0]*len(foam_f),sea)
# Verify beach geometry in the actual remodeled shell, not only intent.
transects=[]
for site,ts in (("C",(-2,-1,0,1,2)),("D",(-.8,.35,1.35))):
    for t in ts:
        d=shore_at(site,t);assert d is not None and d>1.0,(site,t,d)
        samples=[]
        for f in (.08,.25,.5,.75,.98):
            z=ground(new_surface,*sidepoint(site,t,d*f))
            assert z is not None,(site,t,f)
            samples.append(round(z,5))
        assert samples[0]>-.30 and samples[-1]<-.83 and all(a>=b-.08 for a,b in zip(samples,samples[1:])),(site,t,samples)
        transects.append({"site":site,"t":t,"waterline_outward_distance":round(d,4),"surface_z":samples})
assert digest(protected)==before
assert all(safe(v) for b in (stones,plants,dock) for v in b.v)
# Terrain data and camera rig remain unchanged. C/D beach art is allowed
# to change its exterior carrier height context, never the carrier solve.
scene.cycles.samples=32;scene.cycles.use_denoising=True
target=Vector((0,0,0))
def view(i):
    az=radians(45+90*i);d=30
    cam.location=target+Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
view(0);grid.hide_render=False;sea.hide_render=True;scene.render.film_transparent=True
scene.render.filepath="//clean-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-master-v011.blend"))
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
for i in range(4):
    view(i);grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
    scene.render.filepath=str(raw/("clean-%02d.png"%i));bpy.ops.render.render(write_still=True)
    grid.hide_render=False;sea.hide_render=False;scene.render.film_transparent=False
    scene.render.filepath=str(raw/("painted-%02d.png"%i));bpy.ops.render.render(write_still=True)
assert digest(protected)==before
# Count actual opening coverage along the 32-tile logical perimeter.
core=0;blend=0
for i in range(800):
    t=-4+(i+.5)/100
    for site in ("C","D"):
        w=opening(*sidepoint(site,t,0))
        core+=w>=.8;blend+=w>.01
report={"source":"v010 successful native blend","protected_geometry_before":before,"protected_geometry_after":digest(protected),
"protected_tiles":64,"untouched_A_B_shell_vertices_verified":True,"changed_shell_vertices":changed_shell,
"removed_exterior_components":removed,"lowered_exterior_vertices":lowered,"untouched_exterior_vertices":unchanged_vertices,
"beach_shingle_count":stones.count,"coastal_scrub_count":plants.count,"metal_quay_parts":dock.count,
"sea_foam_segments":len(foam_f),"beach_transects":transects,"core_open_perimeter_fraction":core/3200,
"blended_perimeter_fraction":blend/3200,"outside_playable":True,"render_views":8,
"waterline_z":WATER,"fixed_view_geometric_envelope":True,
"scope":"C and D exterior remodel only; static sea foam is context-only, no gameplay or deployment"}
(out/"coast-remodel.json").write_text(json.dumps(report,indent=2)+"\n")
print("COASTAL REMODEL V011 PASS",json.dumps(report),flush=True)
