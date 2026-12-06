"""V014 detail-only art polish, on the approved v013 native master.
No original mesh coordinates, transforms, shoreline, logical heights, or grid changes.
"""
import bpy,sys,json,hashlib,struct,math,random
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from math import sin,cos,asin,pi,radians,sqrt
src,raw,out=map(Path,sys.argv[sys.argv.index("--")+1:])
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
WATER=-1.03;elev=asin(23/42);limit=math.tan(elev)*sqrt(2)*.91
rng=random.Random(140026)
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
before=digest(originals);assert len(field.data.vertices)==9409
assert sum(o.name.startswith("Tile_") for o in originals)==64
profile=json.loads((src/"surface-profile.json").read_text());assert profile["logical_tile_centers"]==64
assert not any("service landing" in o.name.lower() or "quay" in o.name.lower() for o in originals)
# Reuse actual packed v010 source texture scans; no outside downloads.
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
# Existing world-space height field is immutable. Art lighting reveals
# convex dry hilltops and exposed sides; a soft contour tint adds depth.
m=material("V014 art-directed continuous meadow",(.24,.25,.10))
n,l=m.node_tree.nodes,m.node_tree.links;bs=n.get("Principled BSDF")
g=n.new("ShaderNodeNewGeometry");p=g.outputs["Position"]
xyz=n.new("ShaderNodeSeparateXYZ");l.new(p,xyz.inputs[0])
norm=n.new("ShaderNodeSeparateXYZ");l.new(g.outputs["Normal"],norm.inputs[0])
macro=noise(n,l,p,.61,3);medium=noise(n,l,p,3.7,2.7);fine=noise(n,l,p,14,2)
f=mathn(n,l,"ADD",mathn(n,l,"MULTIPLY",macro,.66),mathn(n,l,"MULTIPLY",medium,.34))
cover=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"SUBTRACT",f,.39),5.9))
slope=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"SUBTRACT",1,norm.outputs["Z"]),22))
cover=mathn(n,l,"MULTIPLY",cover,mathn(n,l,"SUBTRACT",1,mathn(n,l,"MULTIPLY",slope,.80)))
sandc=tex(n,l,p,sand,(.60,.60,.60));grassc=tex(n,l,p,grass,(.66,.66,.66))
# Larger coherent patches, but gritty real grass edges; preserve playfield readability.
sandc=mix(n,l,.16,sandc,(.43,.32,.14,1))
grassc=mix(n,l,.17,grassc,(.13,.20,.048,1))
col=mix(n,l,cover,sandc,grassc)
z=xyz.outputs["Z"]
height=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"ADD",z,.063),4.10))
height_tint=ramp(n,l,height,[(0,(.52,.57,.49,1)),(.26,(.78,.80,.69,1)),(.55,(1.05,1.02,.88,1)),(1,(1.34,1.25,.95,1))])
col=mix(n,l,.65,col,height_tint,"MULTIPLY")
# Narrow exposed eroded soil patches on sloped faces, no vertical steps.
earth=mix(n,l,.28,sandc,(.18,.12,.050,1))
earth=mix(n,l,.14,earth,tex(n,l,p,ledge,(.95,.95,.95)))
col=mix(n,l,mathn(n,l,"MULTIPLY",slope,.44),col,earth)
l.new(col,bs.inputs["Base Color"])
bump(n,l,bs,mix(n,l,cover,tex(n,l,p,sandh,(.68,.68,.68)),tex(n,l,p,grassh,(.68,.68,.68))),.44,.029)
field.data.materials[0]=m
# Enhance existing coast and rock shaders instead of introducing a new
# geometry silhouette. Dark local cracks, edge material contrast, wet tide band.
rock_materials=0;sand_materials=0
for mat in list(bpy.data.materials):
    if not mat.use_nodes:continue
    is_shore=mat.name.startswith("V013 shore blend |")
    is_rock=mat.name.startswith(("Sandstone","V010 rock kit"))
    if not (is_shore or is_rock):continue
    n,l=mat.node_tree.nodes,mat.node_tree.links
    bss=[v for v in n if v.type=="BSDF_PRINCIPLED"]
    if not bss:continue
    geom=n.new("ShaderNodeNewGeometry");p=geom.outputs["Position"]
    for b in bss:
        # Shell's new shore BSDF uses the explicit .94 sand roughness.
        is_sand=is_shore and abs(b.inputs["Roughness"].default_value-.94)<1e-4
        c=b.inputs["Base Color"];old=c.links[0].from_socket if c.is_linked else tuple(c.default_value)
        sep=n.new("ShaderNodeSeparateXYZ");l.new(p,sep.inputs[0])
        if is_sand:
            # Two scales of genuine sand scan, wave wrinkles and damp border.
            scan=tex(n,l,p,sand,(1.24,1.24,1.24))
            broad=noise(n,l,p,1.8,2.6)
            variation=ramp(n,l,broad,[(.25,(.62,.47,.25,1)),(.51,(.94,.81,.51,1)),(.78,(1.14,.99,.67,1))])
            cc=mix(n,l,.22,old,scan);cc=mix(n,l,.48,cc,variation,"MULTIPLY")
            dry=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"ADD",sep.outputs["Z"],1.035),3.65))
            damp=mix(n,l,1,cc,(.54,.58,.51,1),"MULTIPLY")
            l.new(mix(n,l,dry,damp,cc),c)
            ripple=n.new("ShaderNodeTexWave");ripple.wave_type="BANDS";ripple.bands_direction="DIAGONAL"
            ripple.inputs["Scale"].default_value=14;ripple.inputs["Distortion"].default_value=8
            ripple.inputs["Detail Scale"].default_value=1.8;l.new(p,ripple.inputs["Vector"])
            h=mathn(n,l,"ADD",mathn(n,l,"MULTIPLY",tex(n,l,p,sandh,(.85,.85,.85)),.77),mathn(n,l,"MULTIPLY",ripple.outputs["Color"],.23))
            bump(n,l,b,h,.48,.034);sand_materials+=1
        else:
            # Paint-like value separation between larger ledges and fine mineral detail.
            cr=noise(n,l,p,4.3,2.1);val=ramp(n,l,cr,[(.21,(.66,.69,.68,1)),(.51,(.97,.95,.88,1)),(.79,(1.23,1.17,1.00,1))])
            cc=mix(n,l,.44,old,val,"MULTIPLY")
            detail=tex(n,l,p,rock,(1.05,1.05,1.26),True)
            cc=mix(n,l,.14,cc,detail)
            # Slightly cooler shadows at the tidal rock roots.
            dry=clamp(n,l,mathn(n,l,"MULTIPLY",mathn(n,l,"ADD",sep.outputs["Z"],1.06),3.4))
            wet=mix(n,l,1,cc,(.55,.67,.65,1),"MULTIPLY")
            l.new(mix(n,l,dry,wet,cc),c);rock_materials+=1
assert rock_materials>=10 and sand_materials>=5,(rock_materials,sand_materials)
# Real small modeled foliage, drift and stones. Attach to raycast surfaces
# without editing existing rock or coast geometry.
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
coll=bpy.data.collections.new("16 | V014 nonblocking micro art");scene.collection.children.link(coll)
def mesh(name,v,f,mi,materials,col=coll):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    o=bpy.data.objects.new(name,me);col.objects.link(o)
    for m in materials:me.materials.append(m)
    for p,i in zip(me.polygons,mi):p.material_index=i
    o["collision"]=False;return o
def sidepoint(site,t,d):return {"A":(-t,4+d),"B":(4+d,t),"C":(t,-4-d),"D":(-4-d,-t)}[site]
def outside(v):
    x,y,z=v;d=max(abs(x),abs(y))-4
    return .018<=d<=3.20 and -1.37<=z<=min(1.30,d*limit-1e-5)
class Batch:
    def __init__(self):self.v=[];self.f=[];self.m=[];self.count=0
    def add(self,v,f,m,safe):
        if not all(safe(q) for q in v):return False
        o=len(self.v);self.v.extend(v);self.f.extend(tuple(o+i for i in p) for p in f);self.m.extend(m);self.count+=1;return True
    def emit(self,name,mats):
        assert self.v
        return mesh(name,self.v,self.f,self.m,mats)
plants=[material("V014 olive leaf shade",(.028,.052,.012)),material("V014 fern leaf green",(.075,.13,.022)),material("V014 leaf highlight",(.18,.23,.047)),material("V014 golden dried grasses",(.32,.26,.073)),material("V014 weathered stalk",(.10,.067,.026))]
rockm=[bpy.data.materials["V010 rock kit "+str(i)] for i in range(5)]
foliage=Batch();grass_tufts=0;ferns=0
def leaf(v,f,mi,x,y,z,a,length,w,rise,matid):
    # Bent 3D blade with a central ridge and split highlight/shadow facets.
    k=len(v);dx=cos(a);dy=sin(a);px=-dy;py=dx
    v.extend([(x,y,z),(x+dx*length*.48+px*w,y+dy*length*.48+py*w,z+rise*.68),(x+dx*length*.48,y+dy*length*.48,z+rise*.83),(x+dx*length*.48-px*w,y+dy*length*.48-py*w,z+rise*.68),(x+dx*length,y+dy*length,z+rise)])
    f.extend([(k,k+1,k+2),(k,k+2,k+3),(k+1,k+4,k+2),(k+2,k+4,k+3)])
    mi.extend([matid,min(3,matid+1),matid,min(3,matid+1)])
families={"A":[(-1.18,.72),(.82,1.16)],"B":[(-.91,1.05),(1.39,.57)],"C":[(-2.27,.79),(-1.97,1.55),(2.48,.64),(1.91,1.93)],"D":[(-2.37,.62),(-1.83,1.71),(2.23,.85),(2.16,1.93)]}
for site,centers in families.items():
    for t,d in centers:
        # Fern and tall-ish beach grass clumps near rocks, no giant tree wall.
        for i in range(12):
            x,y=sidepoint(site,t+rng.uniform(-.35,.35),max(.22,d+rng.uniform(-.32,.18)))
            q=hit(coast,x,y)
            if q is None:continue
            z,nz=q
            if not -.64<z<.48 or abs(nz)<.44:continue
            v=[];f=[];mi=[];fern=i<3
            for k in range(rng.randint(8,13) if fern else rng.randint(10,17)):
                a=rng.uniform(0,2*pi)
                rr=rng.uniform(.09,.18) if fern else rng.uniform(.035,.11)
                rise=rng.uniform(.09,.18) if fern else rng.uniform(.085,.17)
                leaf(v,f,mi,x,y,z-.018,a,rr,rng.uniform(.015,.036) if fern else rng.uniform(.009,.018),rise,rng.choice([0,1,1,2] if fern else [1,2,3]))
            if foliage.add(v,f,mi,outside):
                if fern:ferns+=1
                else:grass_tufts+=1
assert foliage.count>=25
foliage.emit("V014 layered coastal leaf clusters",plants)
# Ground art at tile shoulders: small believable grass/stone groups,
# no mine/obstacle tile or 0.27 radius center standing region.
fielddetail=Batch();tile_groups=0
reserved={(2,2),(5,3),(3,5),(1,3),(6,4)}
for iy in range(8):
    for ix in range(8):
        if (ix,iy) in reserved or rng.random()>.46:continue
        cx=ix-3.5;cy=iy-3.5
        a=rng.choice([0,pi/2,pi,3*pi/2])+rng.uniform(-.30,.30)
        x=cx+cos(a)*.37;y=cy+sin(a)*.37
        q=hit(field_bvh,x,y)
        if q is None:continue
        z,nz=q;v=[];f=[];mi=[]
        for k in range(rng.randint(4,7)):
            ang=rng.uniform(0,2*pi);rr=rng.uniform(.022,.047)
            leaf(v,f,mi,x,y,z-.006,ang,rr,rng.uniform(.009,.014),rng.uniform(.025,.048),rng.choice([0,1,2,3]))
        def ground_safe(v):
            xx,yy,zz=v
            return abs(xx-cx)<=.48 and abs(yy-cy)<=.48 and (xx-cx)**2+(yy-cy)**2>=.27**2 and zz<=z+.055 and zz>=z-.025
        if fielddetail.add(v,f,mi,ground_safe):tile_groups+=1
assert tile_groups>=8
fielddetail.emit("V014 tiny grass clusters at tactical shoulders",plants)
# A handful of weathered drift fragments, shells and tiny rounded stones
# in the dry sand near outcrops. Avoid central beach strips.
drift=Batch();driftm=[material("V014 driftwood dark grain",(.082,.049,.025)),material("V014 sun bleached driftwood",(.28,.22,.125)),material("V014 exposed shell ivory",(.65,.56,.38)),material("V014 shell ochre",(.34,.24,.12))]
def log_piece(x,y,z,a,length,r):
    v=[];f=[];mi=[]
    for k in range(3):
        t=(k-1)*length*.5
        for j in range(7):
            p=j*2*pi/7;rr=r*rng.uniform(.78,1.17)
            v.append((x+cos(a)*t-sin(a)*rr*cos(p),y+sin(a)*t+cos(a)*rr*cos(p),z+r*.72+rr*sin(p)+rng.uniform(-.012,.012)))
    for k in range(2):
        for j in range(7):
            q=k*7+j;qq=k*7+(j+1)%7
            f.append((q,qq,qq+7,q+7));mi.append(rng.choice([0,1,1]))
    f.extend([tuple(reversed(range(7))),tuple(range(14,21))]);mi.extend([1,1])
    return drift.add(v,f,mi,outside)
for site,t,d in [("A",-.95,1.12),("B",1.0,1.26),("C",-1.86,1.35),("C",2.1,1.55),("D",-1.8,1.42),("D",2.05,1.7)]:
    x,y=sidepoint(site,t,d);q=hit(coast,x,y)
    if q is not None and -.94<q[0]<-.20:
        for i in range(3):
            xx=x+rng.uniform(-.16,.16);yy=y+rng.uniform(-.16,.16);h=hit(coast,xx,yy)
            if h:log_piece(xx,yy,h[0],rng.uniform(0,pi),rng.uniform(.09,.21),rng.uniform(.018,.031))
assert drift.count>0
drift.emit("V014 tiny beach drift fragments",driftm)
# More readable water contact: a subtle teal wash and secondary broken
# shallow ripple ribbons traced from the unchanged shell, review-only.
shore=bvh([shell])
def waterline(site,t):
    lo=.03;hi=3.2
    for k in range(22):
        mid=(lo+hi)*.5;q=hit(shore,*sidepoint(site,t,mid))
        if q is not None and q[0]>WATER:lo=mid
        else:hi=mid
    return (lo+hi)*.5
foam=material("V014 secondary broken foam",(.28,.52,.49),.91)
thin=material("V014 bright small foam crests",(.60,.77,.67),.95)
wash=material("V014 shallow turquoise ripple",(.045,.23,.24),.73)
vv=[];ff=[];mm=[]
for site,t0,t1 in (("A",-1.36,.68),("B",-.82,1.44),("C",-2.48,2.34),("D",-2.11,2.47)):
    pts=[(t0+(t1-t0)*i/80,waterline(site,t0+(t1-t0)*i/80)) for i in range(81)]
    for i,(a,b) in enumerate(zip(pts,pts[1:])):
        if i%17 in (8,9,10,11) or abs(a[1]-b[1])>.15:continue
        for layer in range(2):
            gap=.115+layer*.13+.033*sin(i*.63+layer)
            width=.016+.018*(.5+.5*sin(i*1.72))
            o=len(vv)
            for t,d in (a,b):
                for dd in (d+gap,d+gap+width):
                    x,y=sidepoint(site,t,dd);vv.append((x,y,WATER+.012+layer*.001))
            ff.append((o,o+1,o+3,o+2));mm.append((1 if i%9==0 else 0) if layer==0 else 2)
assert len(ff)>100
mesh("V014 review-only secondary surf ripples",vv,ff,mm,[foam,thin,wash],sea)
# The lower-angle warm key makes the actual smooth hills legible. Do not
# increase terrain height or fake a hard tile riser.
for name,power,size,color,pos in [("Warm key",3150,3.6,(1,.88,.73),(-10,-12,9)),("Sky fill",1150,9,(.70,.83,1),(8,3,10)),("Coastal rim",1450,6,(1,.94,.80),(1,9,8))]:
    o=bpy.data.objects.get(name)
    if o is not None and o.type=="LIGHT":
        o.location=pos;o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat("-Z","Y").to_euler()
        o.data.energy=power;o.data.size=size;o.data.color=color
scene.world.node_tree.nodes.get("Background").inputs[1].default_value=.32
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
bpy.ops.wm.save_as_mainfile(filepath=str(out/"coastal-master-v014.blend"))
scene.render.image_settings.file_format="PNG";scene.render.image_settings.color_mode="RGBA";scene.render.image_settings.color_depth="8"
for i in range(4):
    view(i);grid.hide_render=True;sea.hide_render=True;scene.render.film_transparent=True
    scene.render.filepath=str(raw/("clean-%02d.png"%i));bpy.ops.render.render(write_still=True)
    grid.hide_render=False;sea.hide_render=False;scene.render.film_transparent=False
    scene.render.filepath=str(raw/("painted-%02d.png"%i));bpy.ops.render.render(write_still=True)
assert digest(originals)==before
report={"source":"approved v013 native blend","original_meshes":len(originals),"geometry_before":before,"geometry_after":digest(originals),
"coast_shape_locked":True,"logical_height_locked":True,"rock_materials_polished":rock_materials,"sand_materials_polished":sand_materials,
"new_fern_clusters":ferns,"new_grass_clusters":grass_tufts,"playfield_edge_grass_groups":tile_groups,"drift_pieces":drift.count,
"secondary_surf_segments":len(ff),"new_details_nonblocking":True,"render_views":8,
"scope":"geometry preserved; material, lighting and small added visual-only detail pass; static surf preview; no beta deployment"}
(out/"detail-polish.json").write_text(json.dumps(report,indent=2)+"\n")
print("V014 DETAIL PASS",json.dumps(report),flush=True)
