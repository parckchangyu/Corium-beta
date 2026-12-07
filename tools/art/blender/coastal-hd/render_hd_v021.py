"""V021 HD coastal master, one art pass. Original mesh coordinates and battle
layout are immutable. Native 2240x1600 orthographic rendering, no upscale."""
import bpy,sys,math,random,struct,hashlib,json
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from bpy_extras.object_utils import world_to_camera_view
import numpy as np
from math import sin,cos,pi,sqrt,asin
src,wind,raw=map(Path,sys.argv[sys.argv.index("--")+1:][:3])
turn=int(sys.argv[-1]);assert turn in range(4)
raw.mkdir(parents=True,exist_ok=True)
scene=bpy.context.scene;cam=scene.camera;W,H=2240,1600;N=12
assert bpy.app.version_string.startswith("4.5.16") and cam.data.type=="ORTHO"
assert abs(cam.data.ortho_scale-1120/(42*sqrt(2)))<1e-4
manifest=json.loads((src/"manifest.json").read_text());wm=json.loads((wind/"wind-manifest.json").read_text())
assert manifest["grid_contract"]["cells"]==64 and wm["rig"]["root_lock_verified"]
assert wm["rig"]["geometry_before"]==wm["rig"]["geometry_after"]
for path,m in ((src,manifest),(wind,wm)):
    for name,h in m["files"].items():assert hashlib.sha256((path/name).read_bytes()).hexdigest()==h,name
grid=bpy.data.collections["15 | Review-only conformal tactical grid"];grid.hide_render=True
sea=bpy.data.collections["05 | Review-only sea"]
field=bpy.data.objects["V013 shared sloped 8x8 render surface"]
shell=bpy.data.objects["Single eroded island shell"]
originals=sorted((o for o in scene.objects if o.type=="MESH"),key=lambda o:o.name)
def digest(objects):
    h=hashlib.sha256()
    for o in sorted(objects,key=lambda o:o.name):
        h.update(o.name.encode());h.update(struct.pack("<16d",*(x for row in o.matrix_world for x in row)))
        for v in o.data.vertices:h.update(struct.pack("<3d",*v.co))
        for p in o.data.polygons:h.update(struct.pack("<I",len(p.vertices)));h.update(struct.pack("<"+"I"*len(p.vertices),*p.vertices))
    return h.hexdigest()
before=digest(originals)
assert len(field.data.vertices)==9409 and sum(o.name.startswith("Tile_") for o in originals)==64
def packed(stem,nc=False):
    ims=[i for i in bpy.data.images if i.packed_file and (Path(i.filepath).stem==stem or i.name==stem+".png" or i.name.startswith(stem+".png."))]
    assert ims,stem
    im=ims[0]
    if nc:im.colorspace_settings.name="Non-Color"
    return im
grass=packed("art-grass");sand=packed("art-sand");rock=packed("art-rock");ledge=packed("art-ledge")
gh=packed("height-grass",True);sh=packed("height-sand",True);rh=packed("height-rock",True)
def mat(name,c,rough=.88,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
    b=m.node_tree.nodes.get("Principled BSDF");b.inputs["Base Color"].default_value=(*c,1);b.inputs["Roughness"].default_value=rough;b.inputs["Metallic"].default_value=metal
    return m
def connect(l,value,socket):
    if isinstance(value,(int,float,tuple)):socket.default_value=value
    else:l.new(value,socket)
def mn(n,l,op,a,b=0):
    q=n.new("ShaderNodeMath");q.operation=op;connect(l,a,q.inputs[0]);connect(l,b,q.inputs[1]);return q.outputs[0]
def sat(n,l,a):return mn(n,l,"MAXIMUM",0,mn(n,l,"MINIMUM",1,a))
def mul(n,l,a,b):return mn(n,l,"MULTIPLY",a,b)
def mix(n,l,f,a,b,op="MIX"):
    q=n.new("ShaderNodeMixRGB");q.blend_type=op
    for v,s in zip((f,a,b),q.inputs):connect(l,v,s)
    return q.outputs[0]
def ramp(n,l,v,stops):
    q=n.new("ShaderNodeValToRGB");r=q.color_ramp
    r.elements[0].position=stops[0][0];r.elements[0].color=stops[0][1]
    r.elements[1].position=stops[-1][0];r.elements[1].color=stops[-1][1]
    for p,c in stops[1:-1]:r.elements.new(p).color=c
    l.new(v,q.inputs[0]);return q.outputs["Color"]
def tx(n,l,p,image,s,box=False):
    q=n.new("ShaderNodeVectorMath");q.operation="SCALE";q.inputs["Scale"].default_value=s;l.new(p,q.inputs[0])
    t=n.new("ShaderNodeTexImage");t.image=image;t.interpolation="Linear";t.extension="REPEAT"
    t.projection="BOX" if box else "FLAT"
    if box:t.projection_blend=.16
    l.new(q.outputs[0],t.inputs["Vector"]);return t.outputs["Color"]
def noise(n,l,p,scale,detail=2):
    q=n.new("ShaderNodeTexNoise");q.inputs["Scale"].default_value=scale;q.inputs["Detail"].default_value=detail;l.new(p,q.inputs["Vector"]);return q.outputs["Fac"]
def bump(n,l,b,h,strength,dist,stack=True):
    q=n.new("ShaderNodeBump");q.inputs["Strength"].default_value=strength;q.inputs["Distance"].default_value=dist;l.new(h,q.inputs["Height"])
    normal=b.inputs["Normal"]
    if stack and normal.is_linked:l.new(normal.links[0].from_socket,q.inputs["Normal"])
    l.new(q.outputs["Normal"],normal)
def old_value(b,k):return b.inputs[k].links[0].from_socket if b.inputs[k].is_linked else tuple(b.inputs[k].default_value)
# Real 1024px scanned materials at two physical scales: preserve macro
# composition, replace the old broad polygon patches with coherent turf,
# exposed grain and eroded soil. The edge context is measured from v013.
m=mat("V021 HD field | coherent grass soil and weathered grain",(.23,.27,.09))
n,l=m.node_tree.nodes,m.node_tree.links;b=n.get("Principled BSDF")
g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"];xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
ng=n.new("ShaderNodeSeparateXYZ");l.new(g.outputs["Normal"],ng.inputs[0])
coarse=noise(n,l,p,.64,3);middle=noise(n,l,p,3.1,2.7);fine=noise(n,l,p,13.0,2.0)
cover=sat(n,l,mul(n,l,mn(n,l,"SUBTRACT",mn(n,l,"ADD",mul(n,l,coarse,.68),mul(n,l,middle,.32)),.33),5.2))
sandctx=n.new("ShaderNodeAttribute");sandctx.attribute_name="v017_sand_context"
rockctx=n.new("ShaderNodeAttribute");rockctx.attribute_name="v017_rock_context"
cover=mul(n,l,cover,mn(n,l,"SUBTRACT",1,mul(n,l,sandctx.outputs["Fac"],.94)))
cover=mul(n,l,cover,mn(n,l,"SUBTRACT",1,mul(n,l,rockctx.outputs["Fac"],.70)))
slope=sat(n,l,mul(n,l,mn(n,l,"SUBTRACT",1,ng.outputs["Z"]),17))
cover=mul(n,l,cover,mn(n,l,"SUBTRACT",1,mul(n,l,slope,.46)))
gc=mix(n,l,.23,tx(n,l,p,grass,.72),tx(n,l,p,grass,2.2))
gc=mix(n,l,.29,gc,(.56,.73,.33,1),"MULTIPLY")
ec=mix(n,l,.29,tx(n,l,p,sand,.80),tx(n,l,p,sand,2.45))
ec=mix(n,l,.30,ec,(.63,.43,.22,1),"MULTIPLY")
sc=mix(n,l,.20,tx(n,l,p,sand,1.12),(.82,.67,.39,1))
ec=mix(n,l,sandctx.outputs["Fac"],ec,sc)
ec=mix(n,l,mul(n,l,rockctx.outputs["Fac"],.53),ec,tx(n,l,p,ledge,1.1,True))
col=mix(n,l,cover,ec,gc)
col=mix(n,l,.34,col,ramp(n,l,middle,[(.20,(.67,.70,.59,1)),(.49,(1,1,.92,1)),(.77,(1.18,1.14,.91,1))]),"MULTIPLY")
l.new(col,b.inputs["Base Color"])
bump(n,l,b,mix(n,l,cover,tx(n,l,p,sh,1.6),tx(n,l,p,gh,1.35)),.54,.032,False)
bump(n,l,b,fine,.20,.010)
field.data.materials[0]=m
# Strong, readable rock seams and actual mineral facets; damp sand band
# and small directional ridges at the water contact, never displace terrain.
rock_count=0;sand_count=0
for material in list(bpy.data.materials):
    if not material.use_nodes or not material.name.startswith(("V013 shore blend |","V010 rock kit","Sandstone")):continue
    n,l=material.node_tree.nodes,material.node_tree.links
    for b in [q for q in n if q.type=="BSDF_PRINCIPLED"]:
        is_sand=material.name.startswith("V013 shore blend |") and abs(b.inputs["Roughness"].default_value-.94)<1e-4
        g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"];xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0]);z=xyz.outputs["Z"]
        old=old_value(b,"Base Color")
        if is_sand:
            dry=sat(n,l,mul(n,l,mn(n,l,"ADD",z,1.03),3.9))
            mid=tx(n,l,p,sand,1.5);grain=tx(n,l,p,sand,3.1)
            cc=mix(n,l,.38,old,mid);cc=mix(n,l,.18,cc,grain)
            wet=mix(n,l,1,cc,(.47,.57,.50,1),"MULTIPLY")
            l.new(mix(n,l,dry,wet,cc),b.inputs["Base Color"])
            l.new(mn(n,l,"ADD",.53,mul(n,l,dry,.39)),b.inputs["Roughness"])
            w=n.new("ShaderNodeTexWave");w.wave_type="BANDS";w.bands_direction="DIAGONAL"
            w.inputs["Scale"].default_value=15.0;w.inputs["Distortion"].default_value=6.2
            w.inputs["Detail Scale"].default_value=2.0;l.new(p,w.inputs["Vector"])
            h=mn(n,l,"ADD",mul(n,l,w.outputs["Fac"],.33),mul(n,l,tx(n,l,p,sh,1.6),.67))
            bump(n,l,b,h,.62,.032);sand_count+=1
        else:
            vor=n.new("ShaderNodeTexVoronoi");vor.feature="DISTANCE_TO_EDGE";vor.inputs["Scale"].default_value=4.4;l.new(p,vor.inputs["Vector"])
            fracture=ramp(n,l,vor.outputs["Distance"],[(.010,(.35,.36,.33,1)),(.045,(.78,.79,.72,1)),(.17,(1,1,.94,1))])
            cc=mix(n,l,.37,old,tx(n,l,p,rock,1.55,True))
            cc=mix(n,l,.48,cc,fracture,"MULTIPLY")
            l.new(cc,b.inputs["Base Color"])
            bump(n,l,b,vor.outputs["Distance"],.36,.052);bump(n,l,b,tx(n,l,p,rh,1.65,True),.34,.025);rock_count+=1
assert rock_count>=10 and sand_count>=5,(rock_count,sand_count)
# Strong directional contact shading, but no black pepper/noisy texture.
for name,energy,size in (("Warm key",3450,2.6),("Sky fill",950,8),("Coastal rim",1550,5.0)):
    o=bpy.data.objects.get(name)
    if o and o.type=="LIGHT":o.data.energy=energy;o.data.size=size
scene.world.node_tree.nodes.get("Background").inputs[1].default_value=.29
scene.view_settings.view_transform="AgX";scene.view_settings.look="AgX - Medium High Contrast"
# Add actual non-blocking geometry: ribbed fan shells, sculpted shingle,
# forked bleached driftwood, dried seaweed and grass groups on dry sand.
def bvh(objs):
    v=[];f=[]
    for o in objs:
        k=len(v);v.extend(tuple(o.matrix_world@x.co) for x in o.data.vertices);f.extend(tuple(k+i for i in q.vertices) for q in o.data.polygons)
    return BVHTree.FromPolygons(v,f,all_triangles=False)
coast=bvh([o for o in originals if o==shell or o.name.startswith(("Massif_","Footstone_","V010 overlapping","V013 four-side","V013 sparse shingle")) and len(o.data.polygons)])
ground=bvh([field])
def hit(tree,x,y):
    q,n,_,_=tree.ray_cast(Vector((x,y,3.5)),Vector((0,0,-1)),6.0);return None if q is None else (q.z,n.z)
rng=random.Random(210026);WATER=-1.03;elev=asin(23/42);limit=math.tan(elev)*sqrt(2)*.91
coll=bpy.data.collections.new("V021 HD coastal nonblocking dressing");scene.collection.children.link(coll)
class Batch:
    def __init__(self):self.v=[];self.f=[];self.mi=[];self.count=0
    def add(self,v,f,mi,safe):
        if not v or not all(safe(q) for q in v):return False
        off=len(self.v);self.v.extend(v);self.f.extend(tuple(off+i for i in a) for a in f);self.mi.extend(mi);self.count+=1;return True
    def emit(self,name,mats):
        if not self.v:return None
        me=bpy.data.meshes.new(name);me.from_pydata(self.v,[],self.f);me.update()
        o=bpy.data.objects.new(name,me);coll.objects.link(o)
        for m in mats:me.materials.append(m)
        for p,i in zip(me.polygons,self.mi):p.material_index=i
        o["collision"]=False;return o
stone_m=[mat("V021 pebble shadow",(.095,.087,.066)),mat("V021 sandstone pebble",(.30,.27,.20)),mat("V021 warm stone plane",(.49,.41,.30)),mat("V021 tidal stone",(.135,.20,.18))]
shell_m=[mat("V021 shell ochre",(.41,.21,.105)),mat("V021 shell ivory",(.76,.63,.43)),mat("V021 shell pale ridge",(.9,.77,.60)),mat("V021 shell shadow",(.22,.10,.045))]
wood_m=[mat("V021 wood shadow",(.11,.065,.036)),mat("V021 wood bleached",(.39,.28,.16)),mat("V021 wood cut pale",(.57,.42,.25))]
leaf_m=[mat("V021 grass deep",(.041,.078,.016)),mat("V021 olive leaf",(.12,.20,.043)),mat("V021 lit leaf",(.26,.34,.083)),mat("V021 dry coastal straw",(.40,.32,.11))]
weed_m=[mat("V021 kelp dark",(.075,.10,.025)),mat("V021 dried seaweed",(.17,.18,.046)),mat("V021 kelp ridge",(.28,.25,.065))]
def pebble(x,y,z,r,h):
    v=[];f=[];mi=[];a=rng.uniform(0,2*pi);n=7;rr=[rng.uniform(.78,1.12) for _ in range(n)]
    for scale,t in ((1,0),(.86,.38),(.52,1)):
        for j in range(n):
            ang=a+j*2*pi/n;v.append((x+r*rr[j]*scale*cos(ang),y+r*.76*rr[j]*scale*sin(ang),z+h*t+rng.uniform(-.006,.004)))
    for k in range(2):
        for j in range(n):
            f.append((k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j));mi.append(rng.choice([0,1,1,2,3] if z<WATER+.15 else [0,1,1,2]))
    f.append(tuple(range(n*2,n*3)));mi.append(2);return v,f,mi
def shell_fan(x,y,z,a,r):
    v=[];f=[];mi=[];n=13
    # Angular scalloped ribs and raised convex shell; visibly distinct from rocks.
    for k,t in enumerate((.14,.42,.73,1)):
        for j in range(n):
            b=a+(j/(n-1)-.5)*2.08;rib=1+.09*(j%2)
            rr=r*t*rib
            v.append((x+rr*cos(b),y+rr*sin(b),z+r*(.20*sin(pi*t)+.04+(.085 if j%2==0 else 0))))
    for k in range(3):
        for j in range(n-1):
            f.append((k*n+j,k*n+j+1,(k+1)*n+j+1,(k+1)*n+j));mi.append(2 if j%2==0 else 1 if k<2 else 0)
    return v,f,mi
def branch(x,y,z,a,length,r):
    v=[];f=[];mi=[];n=8
    for k,t in enumerate((-.5,0,.5)):
        for j in range(n):
            b=j*2*pi/n;rr=r*(1-.15*k)*rng.uniform(.88,1.08)
            v.append((x+cos(a)*length*t-sin(a)*rr*cos(b),y+sin(a)*length*t+cos(a)*rr*cos(b),z+r*.82+rr*sin(b)+.012*sin(k*2.2)))
    for k in range(2):
        for j in range(n):
            f.append((k*n+j,k*n+(j+1)%n,(k+1)*n+(j+1)%n,(k+1)*n+j));mi.append(0 if j in (0,4) else 1)
    f.extend([tuple(reversed(range(n))),tuple(range(n*2,n*3))]);mi.extend([2,2]);return v,f,mi
def blade(x,y,z,a,length,w,rise,color):
    dx,dy=cos(a),sin(a);px,py=-dy,dx
    v=[(x,y,z),(x+dx*length*.47+px*w,y+dy*length*.47+py*w,z+rise*.54),(x+dx*length*.5,y+dy*length*.5,z+rise*.72),(x+dx*length*.47-px*w,y+dy*length*.47-py*w,z+rise*.54),(x+dx*length,y+dy*length,z+rise)]
    return v,[(0,1,2),(0,2,3),(1,4,2),(2,4,3)],[color,min(3,color+1),color,min(3,color+1)]
def sidepoint(s,t,d):return {"A":(-t,4+d),"B":(4+d,t),"C":(t,-4-d),"D":(-4-d,-t)}[s]
shore={s:sorted((q["t"],q["waterline_outward_distance"]) for q in manifest["coast_remodel"]["beach_transects"] if q["site"]==s) for s in "ABCD"}
def outside(v):
    x,y,z=v;d=max(abs(x),abs(y))-4
    return .035<d<3.05 and -1.15<z<min(.65,d*limit-1e-5)
batches={k:Batch() for k in ("shingle","shells","driftwood","seaweed","coastal_grass","field_grass","field_stones")}
per_side={}
for site,samples in shore.items():
    ts,ds=np.array(samples).T
    # Distinct groups rather than scatter pepper. Keep the middle of each
    # berth free of new tall objects. Beach samples on ALL four sides.
    count={k:0 for k in ("shingle","shells","driftwood","seaweed","coastal_grass")}
    for k in range(19):
        t=float(ts[0]+(ts[-1]-ts[0])*(k+.55)/19+rng.uniform(-.045,.045))
        d=float(np.interp(t,ts,ds))*rng.choice([.29,.44,.58,.72,.88,.95])
        x,y=sidepoint(site,t,d);q=hit(coast,x,y)
        if not q or not WATER-.025<q[0]<.20 or q[1]<.58:continue
        z=q[0]-.007
        # Actual large/small clusters, each composed of a few readable items.
        kind=("shingle","shells","seaweed","shingle","coastal_grass","driftwood")[k%6]
        if kind in ("driftwood","coastal_grass") and abs(t)<.73:kind="shells"
        if kind=="coastal_grass" and z<WATER+.36:kind="shingle"
        if kind=="seaweed" and z>WATER+.42:kind="shells"
        batch=batches[kind];old=batch.count
        if kind=="shingle":
            for i in range(5):
                xx=x+rng.uniform(-.12,.12);yy=y+rng.uniform(-.11,.11);q2=hit(coast,xx,yy)
                if q2 and q2[1]>.55:
                    r=rng.uniform(.030,.080) if i else .105
                    batch.add(*pebble(xx,yy,q2[0]-.01,r,r*.55),outside)
        elif kind=="shells":
            for i in range(3):
                xx=x+rng.uniform(-.10,.10);yy=y+rng.uniform(-.08,.08);q2=hit(coast,xx,yy)
                if q2 and q2[1]>.58:batch.add(*shell_fan(xx,yy,q2[0]+.005,rng.random()*2*pi,rng.uniform(.045,.090)),outside)
        elif kind=="driftwood":
            a=rng.random()*2*pi
            batch.add(*branch(x,y,z,a,rng.uniform(.23,.40),.030),outside)
            batch.add(*branch(x+.09*cos(a),y+.09*sin(a),z+.02,a+.82,.15,.018),outside)
        elif kind=="seaweed":
            for j in range(7):batch.add(*blade(x,y,z+.011,rng.random()*2*pi,rng.uniform(.08,.17),.016,rng.uniform(.015,.045),rng.choice([0,1])),outside)
        else:
            for j in range(11):batch.add(*blade(x,y,z,rng.random()*2*pi,rng.uniform(.07,.16),rng.uniform(.012,.024),rng.uniform(.07,.14),rng.choice([0,1,2])),outside)
        count[kind]+=batch.count-old
    per_side[site]=count
assert all(sum(v.values())>=5 for v in per_side.values()),per_side
# Readable, low-relief field shoulder groups. Keep every cell center and
# all stage prop cells clear; no new collider or terrain height change.
reserved={tuple(p) for st in manifest["stage_layouts"]["stages"] for key in ("mines","obstacles") for p in st[key]}
for iy in range(8):
    for ix in range(8):
        if (ix,iy) in reserved or (ix+iy*2)%3==0:continue
        cx,cy=ix-3.5,iy-3.5;a=((ix*5+iy*3)%8)*pi/4+.27
        x=cx+.34*cos(a);y=cy+.34*sin(a);q=hit(ground,x,y)
        if not q:continue
        z=q[0]
        def safe(v):
            xx,yy,zz=v
            return abs(xx-cx)<.49 and abs(yy-cy)<.49 and (xx-cx)**2+(yy-cy)**2>.22**2 and z-.035<=zz<=z+.065
        if (ix*7+iy)%4==0:
            for j in range(3):batches["field_stones"].add(*pebble(x+.018*j,y-.012*j,z-.005,.033+.008*j,.022+.005*j),safe)
        else:
            for j in range(9):batches["field_grass"].add(*blade(x,y,z-.006,rng.random()*2*pi,rng.uniform(.025,.082),rng.uniform(.008,.014),rng.uniform(.035,.060),rng.choice([0,1,1,2])),safe)
mats={"shingle":stone_m,"shells":shell_m,"driftwood":wood_m,"seaweed":weed_m,"coastal_grass":leaf_m,"field_grass":leaf_m,"field_stones":stone_m}
new=[]
for k,b in batches.items():
    o=b.emit("V021 "+k,mats[k])
    if o:new.append(o)
assert batches["shells"].count>10 and batches["shingle"].count>20 and batches["driftwood"].count>=3
assert digest(originals)==before
# Preserve actual rooted V019 rig and include the new coastal grass batch
# in the same four-second wind loop, without animating tactical field tufts.
wind_objects=[o for o in originals if o.data.shape_keys and "Sea wind sine" in o.data.shape_keys.key_blocks]
assert len(wind_objects)>=2
newgrass=next((o for o in new if o.name=="V021 coastal_grass"),None)
if newgrass:
    base=newgrass.shape_key_add(name="Basis");ka=newgrass.shape_key_add(name="Sea wind sine");kb=newgrass.shape_key_add(name="Sea wind cosine")
    for k in (ka,kb):k.slider_min=-1;k.slider_max=1
    for i in range(0,len(base.data),5):
        root=base.data[i].co;ph=root.x*.93+root.y*.57
        for j,w in enumerate((0,.36,.50,.36,1)):
            at=i+j;v=base.data[at].co
            # New leaves are only outside the tactical plane. Keep root
            # stationary and constrain wind at the original outer envelope.
            amp=.025*w
            for _ in range(10):
                if all(outside((v.x+sign*amp*.91,v.y+sign*amp*.42,v.z)) for sign in (-1,1)):break
                amp*=.5
            ka.data[at].co=v+Vector((amp*.91*cos(ph),amp*.42*cos(ph),0))
            kb.data[at].co=v+Vector((amp*.91*sin(ph),amp*.42*sin(ph),0))
    for i in range(N+1):
        for k,val in ((ka,sin(i*2*pi/N)),(kb,cos(i*2*pi/N))):
            k.value=val;k.keyframe_insert(data_path="value",frame=i+1)
    wind_objects.append(newgrass)
assert digest(originals)==before
def view(i):
    az=math.radians(45+90*i);d=30
    cam.location=Vector((d*cos(elev)*cos(az),d*cos(elev)*sin(az),d*sin(elev)))
    cam.rotation_euler=(-cam.location).to_track_quat("-Z","Y").to_euler()
    bpy.context.view_layer.update()
view(turn)
scene.render.resolution_x=W;scene.render.resolution_y=H;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
scene.render.engine="CYCLES";scene.cycles.device="CPU";scene.cycles.samples=20;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.045;scene.cycles.use_denoising=True;scene.cycles.seed=210026
scene.cycles.max_bounces=6;scene.cycles.diffuse_bounces=3;scene.cycles.glossy_bounces=3
scene.frame_start=1;scene.frame_end=N;scene.render.fps=3
scene.frame_set(1);view(turn)
for o in sea.all_objects:
    if any(x in o.name.lower() for x in ("surf rim","surf ripples")):o.hide_render=True
sea.hide_render=False;scene.render.film_transparent=False;scene.render.use_border=False
# Full beauty with real shallow sea shading and coast contact; independent
# dynamic surf remains a runtime layer. Never bake a tactical grid/actors.
if turn==0:
    bpy.ops.wm.save_as_mainfile(filepath=str(raw/"coastal-hd-v021.blend"))
scene.render.filepath=str(raw/"sea.png");bpy.ops.render.render(write_still=True)
# True depth cut at the ocean plane, instead of v018's RGB water guessing.
# Camera-only holdout clips submerged island material; no shadow casting.
sea.hide_render=True;scene.render.film_transparent=True
me=bpy.data.meshes.new("V021 camera waterline clip")
me.from_pydata([(-80,-80,WATER),(80,-80,WATER),(80,80,WATER),(-80,80,WATER)],[],[(0,1,2,3)]);me.update()
clip=bpy.data.objects.new("V021 camera-only waterline holdout",me);scene.collection.objects.link(clip)
hm=bpy.data.materials.new("Water plane camera holdout");hm.use_nodes=True
nn=hm.node_tree.nodes;nn.clear();h=nn.new("ShaderNodeHoldout");oo=nn.new("ShaderNodeOutputMaterial");hm.node_tree.links.new(h.outputs[0],oo.inputs["Surface"]);me.materials.append(hm)
for name in ("visible_shadow","visible_diffuse","visible_glossy","visible_transmission","visible_volume_scatter"):
    setattr(clip,name,False)
# Actual projected union of every rooted animation phase. Pack patches
# only in this region, later clip to opaque land and outside planar board.
faces=[];offset=0
for o in wind_objects:
    for f in o.data.polygons:faces.append(tuple(offset+i for i in f.vertices))
    offset+=len(o.data.vertices)
def sample():
    pts=[]
    for o in wind_objects:
        sk=o.data.shape_keys.key_blocks;base=sk["Basis"];ka=sk["Sea wind sine"];kb=sk["Sea wind cosine"]
        for i,v in enumerate(base.data):
            q=v.co+(ka.data[i].co-v.co)*ka.value+(kb.data[i].co-v.co)*kb.value
            pp=world_to_camera_view(scene,cam,o.matrix_world@q);pts.append(((1-pp.x)*W,(1-pp.y)*H))
    return np.array(pts,dtype=np.float32)
points=[]
for i in range(N):
    scene.frame_set(i+1);view(turn);points.append(sample())
points=np.stack(points);np.savez_compressed(raw/"wind-projected.npz",points=points,indices=np.array([i for f in faces for i in f],dtype=np.int32),face_sizes=np.array([len(f) for f in faces],dtype=np.int32))
# Render region is the mirrored inverse of the projected image bbox.
mn=np.floor(points.min(axis=(0,1))-16).astype(int);mx=np.ceil(points.max(axis=(0,1))+16).astype(int)
left,top=max(0,mn[0]),max(0,mn[1]);right,bottom=min(W,mx[0]),min(H,mx[1])
assert right>left and bottom>top
for i in range(N):
    scene.frame_set(i+1);view(turn)
    scene.render.use_border=i!=0;scene.render.use_crop_to_border=False
    if i:
        scene.render.border_min_x=(W-right)/W;scene.render.border_max_x=(W-left)/W
        scene.render.border_min_y=(H-bottom)/H;scene.render.border_max_y=(H-top)/H
    scene.render.filepath=str(raw/f"land-{i:02d}.png");bpy.ops.render.render(write_still=True)
    print("HD WIND",turn,i,flush=True)
assert digest(originals)==before
report={"heading":turn,"resolution":[W,H],"frames":N,"geometry_before":before,"geometry_after":digest(originals),"grid":[8,8],"original_meshes":len(originals),"shell_and_field_unchanged":True,"material_counts":{"rock":rock_count,"sand":sand_count},"new_nonblocking_details":{k:b.count for k,b in batches.items()},"per_side":per_side,"rooted_wind_objects":[o.name for o in wind_objects],"water_clip_z":WATER,"floor":"actual packed scan maps, continuous mixture with contextual edge masks, low-relief grouped geometry","source_wind":47613892040,"source_floor":47612069193}
(raw/"art-report.json").write_text(json.dumps(report,indent=2)+"\n")
print("HD ART",json.dumps(report),flush=True)
