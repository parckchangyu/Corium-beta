"""V016 art-directed floor rework on exact v014 landform with v015 modular props.
Only floor materials, render-only low relief details, and lighting may change.
Original mesh coordinates, logical grid, and props remain immutable.
"""
import bpy,sys,json,hashlib,struct,math,random
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,asin,pi,radians,sqrt
src,props,raw,out=map(Path,sys.argv[sys.argv.index("--")+1:])
raw.mkdir(parents=True,exist_ok=True);out.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene
assert bpy.app.version_string.startswith("4.5.16")
cam=scene.camera
assert cam.data.type=="ORTHO" and abs(cam.data.ortho_scale-1120/(42*sqrt(2)))<1e-4
assert (scene.render.resolution_x,scene.render.resolution_y)==(1120,800)
grid=bpy.data.collections["15 | Review-only conformal tactical grid"]
sea=bpy.data.collections["05 | Review-only sea"]
originals=sorted((o for o in scene.objects if o.type=="MESH"),key=lambda o:o.name)
field=bpy.data.objects["V013 shared sloped 8x8 render surface"]
shell=bpy.data.objects["Single eroded island shell"]
WATER=-1.03;elev=asin(23/42)
rng=random.Random(160026)
def digest(objects):
    h=hashlib.sha256()
    for o in sorted(objects,key=lambda o:o.name):
        h.update(o.name.encode())
        h.update(struct.pack("<16d",*(x for row in o.matrix_world for x in row)))
        h.update(struct.pack("<II",len(o.data.vertices),len(o.data.polygons)))
        for v in o.data.vertices:h.update(struct.pack("<3d",*v.co))
        for p in o.data.polygons:
            h.update(struct.pack("<I",len(p.vertices)))
            h.update(struct.pack("<"+"I"*len(p.vertices),*p.vertices))
    return h.hexdigest()

before=digest(originals)
assert len(field.data.vertices)==9409
assert sum(o.name.startswith("Tile_") for o in originals)==64
profile=json.loads((src/"surface-profile.json").read_text())
assert profile["logical_tile_centers"]==64
layouts=json.loads((props/"stage-layouts.json").read_text())["stages"]
# Preserve the standing center and all actual mine/obstacle locations.
reserved={tuple(p) for stage in layouts for key in ("mines","obstacles") for p in stage[key]}
def packed(stem,noncolor=False):
    matches=[im for im in bpy.data.images if Path(im.filepath).stem==stem or im.name==stem+".png" or im.name.startswith(stem+".png.")]
    matches=[im for im in matches if im.packed_file is not None]
    assert matches,stem
    im=matches[0]
    if noncolor:im.colorspace_settings.name="Non-Color"
    return im
sand=packed("art-sand");grass=packed("art-grass");rock=packed("art-rock");ledge=packed("art-ledge")
sandh=packed("height-sand",True);grassh=packed("height-grass",True);rockh=packed("height-rock",True)
def material(name,c,rough=.92):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
    b=m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value=(*c,1);b.inputs["Roughness"].default_value=rough
    return m
def mathn(n,l,op,a,b=0):
    t=n.new("ShaderNodeMath");t.operation=op
    for v,s in zip((a,b),t.inputs):
        if isinstance(v,(float,int)):s.default_value=v
        else:l.new(v,s)
    return t.outputs[0]
def clamp(n,l,a):
    return mathn(n,l,"MAXIMUM",0,mathn(n,l,"MINIMUM",1,a))
def mix(n,l,f,a,b,op="MIX"):
    t=n.new("ShaderNodeMixRGB");t.blend_type=op
    for v,s in zip((f,a,b),t.inputs):
        if isinstance(v,(float,int)):s.default_value=v
        elif isinstance(v,tuple):s.default_value=v
        else:l.new(v,s)
    return t.outputs[0]
def tex(n,l,p,im,scale,box=False):
    v=n.new("ShaderNodeVectorMath");v.operation="MULTIPLY";v.inputs[1].default_value=scale;l.new(p,v.inputs[0])
    t=n.new("ShaderNodeTexImage");t.image=im;t.interpolation="Linear";t.extension="REPEAT"
    t.projection="BOX" if box else "FLAT"
    if box:t.projection_blend=.20
    l.new(v.outputs["Vector"],t.inputs["Vector"]);return t.outputs["Color"]
def noise(n,l,p,s,detail=2):
    t=n.new("ShaderNodeTexNoise");t.inputs["Scale"].default_value=s;t.inputs["Detail"].default_value=detail
    l.new(p,t.inputs["Vector"]);return t.outputs["Fac"]
def ramp(n,l,v,stops):
    t=n.new("ShaderNodeValToRGB");r=t.color_ramp
    r.elements[0].position=stops[0][0];r.elements[0].color=stops[0][1]
    r.elements[1].position=stops[-1][0];r.elements[1].color=stops[-1][1]
    for x,c in stops[1:-1]:r.elements.new(x).color=c
    l.new(v,t.inputs[0]);return t.outputs["Color"]
def bump(n,l,bs,h,strength,dist):
    t=n.new("ShaderNodeBump");t.inputs["Strength"].default_value=strength;t.inputs["Distance"].default_value=dist
    l.new(h,t.inputs["Height"]);l.new(t.outputs["Normal"],bs.inputs["Normal"])

def bvh(objects):
    vs=[];fs=[]
    for o in objects:
        offset=len(vs);vs.extend(tuple(o.matrix_world@v.co) for v in o.data.vertices)
        fs.extend(tuple(offset+i for i in p.vertices) for p in o.data.polygons)
    return BVHTree.FromPolygons(vs,fs,all_triangles=False)
coast=bvh([o for o in originals if o==shell or o.name.startswith(("Massif_","Footstone_","V010 overlapping","V013 four-side","V013 sparse shingle")) and len(o.data.polygons)])
field_bvh=bvh([field])
def hit(tree,x,y):
    p,n,i,d=tree.ray_cast(Vector((x,y,3.2)),Vector((0,0,-1)),5.5)
    return None if p is None else (p.z,n.z)

# Inspect the actual adjoining shell and rock geometry, rather than assume
# that all perimeter cells border one material. The old shore attribute
# encodes the sand/rock blend from v013. Add local exposed-rock influence
# from actual exterior rock surfaces sampled just outside each cell.
shore_attr=shell.data.attributes["v013_shore"]
shell_bvh=bvh([shell])
coast=bvh([o for o in originals if o==shell or (o.name.startswith(("Massif_","Footstone_","V010 overlapping","V013 four-side")) and len(o.data.polygons))])
field_bvh=bvh([field])
def clamp01(a):return max(0,min(1,a))
def smooth(a):a=clamp01(a);return a*a*(3-2*a)
# The approved v013 shore curve is only used to assign the context mask.
COVES={"A":(-.34,1.20,.90),"B":(.32,1.36,.86),"C":(-.12,2.57,1.10),"D":(.21,2.45,1.15)}
def sidepoint(site,t,d):return {"A":(-t,4+d),"B":(4+d,t),"C":(t,-4-d),"D":(-4-d,-t)}[site]
def actual_context(site,t):
    c,w,b=COVES[site]
    sandy=1-smooth((abs(t-c)-w)/b)
    relief=0.0;valid=0
    for dt in (-.23,0,.23):
        for d in (.20,.43,.68):
            x,y=sidepoint(site,t+dt,d)
            a=hit(shell_bvh,x,y);b=hit(coast,x,y)
            if a is None or b is None:continue
            valid+=1
            relief=max(relief,clamp01((b[0]-a[0])/.27))
            if b[0]>.12:relief=max(relief,clamp01((b[0]-.12)/.38))
    stone=clamp01((1-sandy)*.86+relief*.67)
    sand=clamp01(sandy*(1-stone*.70))
    return sand,stone,valid
edge_cells=[]
for iy in range(8):
    for ix in range(8):
        adjacent=[]
        if iy==7:adjacent.append(("A",-(ix-3.5)))
        if ix==7:adjacent.append(("B",iy-3.5))
        if iy==0:adjacent.append(("C",ix-3.5))
        if ix==0:adjacent.append(("D",-(iy-3.5)))
        if not adjacent:continue
        a=[actual_context(s,t) for s,t in adjacent]
        sandv=max(v[0] for v in a);rockv=max(v[1] for v in a)
        edge_cells.append({"cell":[ix,iy],"sides":[s for s,t in adjacent],"sand":round(sandv,4),"rock":round(rockv,4),"samples":sum(v[2] for v in a)})
assert len(edge_cells)==28 and all(c["samples"]>0 for c in edge_cells)
assert any(c["sand"]>.65 for c in edge_cells) and any(c["rock"]>.65 for c in edge_cells)
# A continuous context attribute interpolates between neighboring cells.
# It vanishes toward the interior and does not make rectangular textures.
attrs=[]
for name in ("v016_sand_context","v016_rock_context"):
    a=field.data.attributes.get(name) or field.data.attributes.new(name,"FLOAT","POINT")
    attrs.append(a)
bycell={tuple(c["cell"]):c for c in edge_cells}
def context(x,y):
    vals=[]
    for key in ("sand","rock"):
        v=0.0
        for c in edge_cells:
            ix,iy=c["cell"];cx=ix-3.5;cy=iy-3.5
            wt=max(0,1-math.hypot(x-cx,y-cy)/1.19)
            v=max(v,c[key]*smooth(wt))
        vals.append(v)
    return vals
for i,v in enumerate(field.data.vertices):
    x,y,z=field.matrix_world@v.co
    for attr,value in zip(attrs,context(x,y)):attr.data[i].value=value
# Art-directed ground palette. Actual scan detail stays, but broad
# contrasting clusters and exposed earth read at the small gameplay scale.
m=material("V016 sculpted turf, sandy shoulders and rocky roots",(.22,.24,.08),.91)
n,l=m.node_tree.nodes,m.node_tree.links;bs=n.get("Principled BSDF")
g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
normal=n.new("ShaderNodeSeparateXYZ");l.new(g.outputs["Normal"],normal.inputs[0])
def attribute(name):
    a=n.new("ShaderNodeAttribute");a.attribute_name=name;return a.outputs["Fac"]
sand_context=attribute("v016_sand_context");rock_context=attribute("v016_rock_context")
macro=noise(n,l,p,.75,2.4);patch=noise(n,l,p,3.2,2.2);grain=noise(n,l,p,16,1.6)
f=mathn(n,l,"ADD",mathn(n,l,"MULTIPLY",macro,.65),mathn(n,l,"MULTIPLY",patch,.35))
cover=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"SUBTRACT",f,.35),7.2))
cover=mathn(n,l,"MULTIPLY",cover,mathn(n,l,"SUBTRACT",1,mathn(n,l,"MULTIPLY",sand_context,.91)))
cover=mathn(n,l,"MULTIPLY",cover,mathn(n,l,"SUBTRACT",1,mathn(n,l,"MULTIPLY",rock_context,.48)))
slope=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"SUBTRACT",1,normal.outputs["Z"]),27))
cover=mathn(n,l,"MULTIPLY",cover,mathn(n,l,"SUBTRACT",1,mathn(n,l,"MULTIPLY",slope,.55)))
grassc=tex(n,l,p,grass,(.73,.73,.73))
grasspaint=ramp(n,l,patch,[(.18,(.046,.085,.011,1)),(.38,(.085,.145,.025,1)),(.56,(.17,.225,.051,1)),(.76,(.29,.32,.090,1))])
grassc=mix(n,l,.49,grassc,grasspaint)
sandc=tex(n,l,p,sand,(.67,.67,.67))
earth=mix(n,l,.33,sandc,(.27,.16,.063,1))
earth=mix(n,l,sand_context,earth,mix(n,l,.27,sandc,(.62,.43,.21,1)))
col=mix(n,l,cover,earth,grassc)
stone_color=tex(n,l,p,ledge,(.80,.80,.80))
stone_weight=mathn(n,l,"MULTIPLY",rock_context,clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"SUBTRACT",patch,.35),2.3)))
col=mix(n,l,stone_weight,col,mix(n,l,.25,stone_color,(.29,.245,.15,1)))
# Controlled broad relief value, not dark artificial tile risers.
height=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"ADD",xyz.outputs["Z"],.063),4.1))
ht=ramp(n,l,height,[(0,(.61,.68,.59,1)),(.26,(.85,.87,.77,1)),(.56,(1,1,.92,1)),(1,(1.28,1.21,.97,1))])
col=mix(n,l,.60,col,ht,"MULTIPLY")
col=mix(n,l,mathn(n,l,"MULTIPLY",slope,.32),col,mix(n,l,.32,earth,stone_color))
l.new(col,bs.inputs["Base Color"])
h=mix(n,l,cover,tex(n,l,p,sandh,(.75,.75,.75)),tex(n,l,p,grassh,(.77,.77,.77)))
h=mix(n,l,stone_weight,h,tex(n,l,p,rockh,(.85,.85,.85)))
h=mathn(n,l,"ADD",mathn(n,l,"MULTIPLY",h,.76),mathn(n,l,"MULTIPLY",grain,.24))
bump(n,l,bs,h,.56,.043)
field.data.materials[0]=m
# Low relief geometry with deliberate medium-sized readable pixel groups.
# Each detail is confined to the owning tile shoulder. No full square
# extrusions; no changes to the existing shared terrain mesh.
coll=bpy.data.collections.new("17 | V016 floor art relief");scene.collection.children.link(coll)
def mesh(name,v,f,mi,materials):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    o=bpy.data.objects.new(name,me);coll.objects.link(o)
    for m in materials:me.materials.append(m)
    for p,i in zip(me.polygons,mi):p.material_index=i
    o["collision"]=False;return o
class Batch:
    def __init__(self):self.v=[];self.f=[];self.m=[];self.count=0
    def add(self,v,f,mi,ix,iy,maxh):
        cx=ix-3.5;cy=iy-3.5
        for x,y,z in v:
            if abs(x-cx)>.485 or abs(y-cy)>.485 or (x-cx)**2+(y-cy)**2<.23**2:return False
            q=hit(field_bvh,x,y)
            if q is None or z<q[0]-.024 or z>q[0]+maxh:return False
        off=len(self.v);self.v.extend(v);self.f.extend(tuple(off+i for i in p) for p in f);self.m.extend(mi);self.count+=1;return True
    def emit(self,name,mats):
        assert self.v
        return mesh(name,self.v,self.f,self.m,mats)
plants=[material("V016 dark olive plant",(.024,.055,.008)),material("V016 leafy mid-green",(.085,.145,.021)),material("V016 leaf highlight",(.225,.29,.061)),material("V016 straw",(.37,.31,.078))]
rockm=[bpy.data.materials["V010 rock kit "+str(i)] for i in range(5)]
dirtm=[material("V016 exposed soil dark",(.15,.087,.035)),material("V016 dry ochre soil",(.32,.205,.083)),material("V016 sunlit earth chips",(.47,.32,.143))]
flower=[material("V016 pale coastal flower",(.77,.70,.44)),material("V016 muted yellow bloom",(.74,.47,.055))]
grass_batch=Batch();stone_batch=Batch();earth_batch=Batch();flowers=Batch()
tile_records=[]
def ground(x,y):
    q=hit(field_bvh,x,y)
    return None if q is None else q[0]
def tuft(ix,iy,x,y,scale):
    v=[];f=[];mi=[]
    for k in range(rng.randint(5,9)):
        a=rng.uniform(0,2*pi);rr=rng.uniform(.020,.065)*scale;w=rng.uniform(.012,.022)*scale;h=rng.uniform(.048,.100)*scale
        bx=x+rng.uniform(-.018,.018);by=y+rng.uniform(-.018,.018)
        dx=cos(a);dy=sin(a)
        coords=[(bx,by,0),(bx+dx*rr*.45-dy*w,by+dy*rr*.45+dx*w,h*.56),(bx+dx*rr*.45,by+dy*rr*.45,h*.73),(bx+dx*rr*.45+dy*w,by+dy*rr*.45-dx*w,h*.56),(bx+dx*rr,by+dy*rr,h)]
        o=len(v)
        for xx,yy,z in coords:
            q=ground(xx,yy)
            if q is None:return False
            v.append((xx,yy,q+z-.008))
        f.extend([(o,o+1,o+2),(o,o+2,o+3),(o+1,o+4,o+2),(o+2,o+4,o+3)]);mi.extend([0,1,1,rng.choice([2,2,3])])
    return grass_batch.add(v,f,mi,ix,iy,.13)
def chip(batch,ix,iy,x,y,r,h,palette):
    a=rng.uniform(0,2*pi);v=[];f=[];mi=[];num=rng.choice([5,6,7])
    for fac,z in [(1,-.007),(.72,h*.43),(.32,h)]:
        for k in range(num):
            q=a+2*pi*k/num;rr=r*fac*rng.uniform(.85,1.10)
            xx=x+rr*cos(q);yy=y+rr*.76*sin(q);base=ground(xx,yy)
            if base is None:return False
            v.append((xx,yy,base+z))
    for j in range(2):
        for k in range(num):
            a=j*num+k;b=j*num+(k+1)%num
            f.append((a,b,b+num,a+num));mi.append(rng.randrange(palette))
    f.append(tuple(range(2*num,3*num)));mi.append(palette-1)
    return batch.add(v,f,mi,ix,iy,.10)
for iy in range(8):
    for ix in range(8):
        cx=ix-3.5;cy=iy-3.5
        c=bycell.get((ix,iy),{"sand":0,"rock":0})
        # All 64 cells receive material art. Existing prop footprints and
        # spawn centers are kept free of raised dressing.
        rec={"cell":[ix,iy],"sand":c["sand"],"rock":c["rock"],"reserved":(ix,iy) in reserved,"grass":0,"stones":0,"earth":0,"flowers":0}
        tile_records.append(rec)
        if (ix,iy) in reserved:continue
        ang=rng.uniform(0,2*pi)
        for j in range(7 if c["rock"]>.5 else 5):
            a=ang+j*2*pi/5+rng.uniform(-.35,.35)
            rr=rng.uniform(.30,.39);x=cx+rr*cos(a);y=cy+rr*sin(a)
            if rng.random()<.70*(1-c["sand"]*.74):
                rec["grass"]+=int(tuft(ix,iy,x,y,rng.uniform(.70,1.03)))
            if rng.random()<(.31+.46*c["rock"]+.15*c["sand"]):
                rec["stones"]+=int(chip(stone_batch,ix,iy,x,y,rng.uniform(.038,.080),rng.uniform(.025,.065),5))
            if rng.random()<.32:
                rec["earth"]+=int(chip(earth_batch,ix,iy,x,y,rng.uniform(.045,.072),rng.uniform(.012,.028),3))
        if c["sand"]<.44 and rng.random()<.40:
            a=ang+.9;x=cx+.34*cos(a);y=cy+.34*sin(a)
            for j in range(3):
                xx=x+rng.uniform(-.026,.026);yy=y+rng.uniform(-.026,.026)
                rec["flowers"]+=int(chip(flowers,ix,iy,xx,yy,.017,.048,2))
assert grass_batch.count>=35 and stone_batch.count>=20 and earth_batch.count>=12
grass_batch.emit("V016 modeled grass shoulder clusters",plants)
stone_batch.emit("V016 readable embedded stone facets",rockm)
earth_batch.emit("V016 small sculpted earth crusts",dirtm)
if flowers.count:flowers.emit("V016 sparse wildflower highlights",flower)
# Keep approved ocean and entire landform. Stronger grazing illumination
# makes actual leaf/stone geometry read in isometric view.
for name,power,size,color,pos in [("Warm key",3000,3.0,(1,.90,.76),(-10,-12,9)),("Sky fill",1010,8,(.70,.83,1),(8,3,10)),("Coastal rim",1420,6,(1,.94,.80),(1,9,8))]:
    o=bpy.data.objects.get(name)
    if o is not None and o.type=="LIGHT":
        o.location=pos;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat("-Z","Y").to_euler()
        o.data.energy=power;o.data.size=size;o.data.color=color
scene.world.node_tree.nodes.get("Background").inputs[1].default_value=.31
scene.view_settings.view_transform="AgX";scene.view_settings.look="AgX - Medium High Contrast"
scene.cycles.samples=28;scene.cycles.use_denoising=True
assert digest(originals)==before
target=Vector((0,0,0))
def view(i):
    az=radians(45+90*i);d=30
    cam.location=target+Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    cam.rotation_euler=(target-cam.location).to_track_quat("-Z","Y").to_euler()
view(0);grid.hide_render=False;sea.hide_render=True;scene.render.film_transparent=True
scene.render.filepath="//clean-00.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-master-v016.blend"))
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
for i in range(4):
    view(i);grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
    scene.render.filepath=str(raw/("clean-%02d.png"%i));bpy.ops.render.render(write_still=True)
    grid.hide_render=True;sea.hide_render=False;scene.render.film_transparent=False
    scene.render.filepath=str(raw/("painted-%02d.png"%i));bpy.ops.render.render(write_still=True)

assert digest(originals)==before
report={"source":"exact v014 native blend; v015 independent props unchanged","geometry_before":before,"geometry_after":digest(originals),
"original_meshes":len(originals),"logical_cells":64,"perimeter_context_cells":edge_cells,
"tile_records":tile_records,"reserved_cells":sorted([list(t) for t in reserved]),"modeled_grass_clusters":grass_batch.count,
"embedded_stone_clusters":stone_batch.count,"earth_crust_clusters":earth_batch.count,"flower_clusters":flowers.count,
"max_added_ground_detail_height_world":.13,"new_details_nonblocking":True,"coast_shape_locked":True,"logical_height_locked":True,
"scope":"original ground geometry and coast preserved; new context-aware ground material and small 3D art only; no runtime changes"}
(out/"floor-polish.json").write_text(json.dumps(report,indent=2)+"\n")
print("V016 FLOOR PASS",json.dumps(report),flush=True)
