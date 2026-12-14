"""Rework the continuous V04 forest floor in Blender. Called by bake-s1-regions.py."""
import bpy, json, math, subprocess
from pathlib import Path
from mathutils import Vector, noise

def apply_grove_floor():
    floor = next(o for o in bpy.context.scene.objects if o.type=='MESH' and 'Meadow' in o.data.attributes)
    if floor.get('grove_floor')==6:
        return
    me = floor.data
    mat = me.materials[0]
    tree = mat.node_tree
    bs = tree.nodes['Principled BSDF']
    # Game x corresponds to Blender y. Share the moss profile with the
    # rendered mesh, including exact centre heights and level outer approaches.
    url = (Path(__file__).resolve().parents[2]/'dist/territos/v17/region-art.mjs').as_uri()
    program = f"""import {{groveProfile}} from {json.dumps(url)};
    console.log(JSON.stringify(Array.from({{length:97*97}},(_,i)=>
        groveProfile(Math.floor(i/97)/12-4,(i%97)/12-4))));"""
    profile = json.loads(subprocess.check_output(['node','--input-type=module','-e',program]))
    unit = 42*math.sqrt(2)*math.cos(math.asin(23/42))
    def smooth(a,b,t):
        t=max(0,min(1,(t-a)/(b-a)))
        return t*t*(3-2*t)
    def blend(a,b,t):
        return a.lerp(b,t)
    def rgb(hexcode):
        return Vector([((int(hexcode[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)])
    def field(x,y,z):
        return noise.noise(Vector((x,y,z)),noise_basis='PERLIN_ORIGINAL')
    me.attributes.new('GroveFace','FLOAT_COLOR','POINT')
    me.attributes.new('GroveWeight','FLOAT','POINT')
    pigments=me.attributes['GroveFace'].data
    weights=me.attributes['GroveWeight'].data
    # Exposed leaf mould gives way to shaded felt, then a soft sunlit crown.
    # The boundary follows the soil contour across cells.
    mould,loam,root,felt,fern,crown = map(rgb,('54473d','968161','4e5336','295d47','488156','7fab60'))
    for i,v in enumerate(me.vertices):
        y,x,_ = v.co
        r = max(abs(x),abs(y))
        if r>5.95:continue
        if i<len(profile):
            assert abs(x-i//97/12+4)<1e-5 and abs(y-i%97/12+4)<1e-5
            v.co.z += profile[i]['lift']/unit
            cover = profile[i]['cover']
        else:
            # Continue the painted edge until the existing woodland takes over.
            a,b = 4*x/r,4*y/r
            cover = profile[round((a+4)*12)*97+round((b+4)*12)]['cover']
        broad = field(.58*x,.58*y,1.33)
        drift = field(x*1.18+y*.28,y*1.22,4.38)
        fleck = field(x*3.24,y*3.24,3.84)
        grain = field(x*7.71,y*7.71,9.18)
        t = cover+.125*fleck+.107*grain+.12*drift
        weights[i].value = smooth(5.25,3.77,r+.49*drift+.40*fleck+.18*grain)
        soft = smooth(.26,.52,t)
        leaf = blend(felt,fern,smooth(.36,.66,t))
        leaf = blend(leaf,crown,smooth(.51,1.06,t+.23*drift+.2*grain))
        earth = blend(mould,loam,smooth(-.42,.38,.43*drift+.25*fleck+.21*grain+.15-t*.25))
        earth = blend(earth,root,.68*smooth(.21,.36,t))
        face = blend(earth,leaf,soft)
        face *= (.84+.32*broad+.13*fleck+.115*grain)*(1-.33*smooth(2.86,4.91,r))
        pigments[i].color = (*face,1.)
    me.update()
    def make(kind,x,y,**attrs):
        a=tree.nodes.new('ShaderNode'+kind)
        a.location=(x,y)
        for prop,val in attrs.items():setattr(a,prop,val)
        return a
    def feed(a,key,v):
        if hasattr(v,'is_output'):tree.links.new(v,a.inputs[key])
        else:a.inputs[key].default_value=v
    def mix(w,a,b,x,y,mode='MIX'):
        m=make('MixRGB',x,y,blend_type=mode)
        for k,v in enumerate((w,a,b)):feed(m,k,v)
        return m.outputs[0]
    pigment=make('Attribute',1100,-800,attribute_name='GroveFace').outputs['Color']
    mask=make('Attribute',1550,-450,attribute_name='GroveWeight').outputs['Fac']
    pos=make('NewGeometry',700,-1300).outputs['Position']
    grain=make('TexNoise',1050,-1300)
    for key,val in [(0,pos),('Scale',9.),('Detail',3.),('Roughness',.64)]:feed(grain,key,val)
    grain=grain.outputs[0]
    color=mix(.58,pigment,grain,1400,-810,'OVERLAY')
    normal=make('Bump',1530,-1110)
    for key,val in [('Height',grain),('Distance',.043),('Strength',.52)]:feed(normal,key,val)
    for k,key,val in [(0,'Base Color',color),(1,'Emission Color',color),(2,'Normal',normal.outputs[0])]:
        old=bs.inputs[key].links[0].from_socket
        feed(bs,key,mix(mask,old,val,2100,350-330*k))
    bs.location=(2480,650)
    tree.nodes['Material Output'].location=(2830,620)
    # Small clumps on the lip of the banks cast real contact shadows in the
    # four Cycles views. The taller wind-driven blades are added at runtime.
    import random
    rng=random.Random(130961)
    U=rng.uniform
    verts,polys,tints=[],[],[]
    def ground(x,y):
        u,v=(x+4)*12,(y+4)*12
        i,j=int(u),int(v)
        a,b=u-i,v-j
        k=97*i+j
        def value(k):return me.vertices[k].co.z,profile[k]['cover']
        return [sum(w*v for w,v in zip(((1-a)*(1-b),a*(1-b),(1-a)*b,a*b),vals))
                for vals in zip(value(k),value(k+97),value(k+1),value(k+98))]
    bottom,tip,olive,lit,fallen=map(rgb,('15362b','70a655','477441','a8be61','ad7a46'))
    def shoot(x,y,z,angle,h,w,reach,base,mid,end):
        dx,dy=math.cos(angle),math.sin(angle)
        k=len(verts)
        for u,v,t in [(0,0,-.125),(.4,-1,.58),(.38,0,.74),(.4,1,.58),(1,0,.84)]:
            verts.append((y+dy*reach*u+dx*w*v,x+dx*reach*u-dy*w*v,z+h*t))
        polys.extend([(k,k+1,k+2),(k,k+2,k+3),(k+1,k+4,k+2),(k+2,k+4,k+3)])
        tints.extend([base,mid*.76,mid*1.18,mid,end])
    for _ in range(2080):
        x,y=U(-3.91,3.91),U(-3.91,3.91)
        z,cover=ground(x,y)
        if cover<.34 or cover>.65:continue
        radius=U(.042,.134)
        # Feather the contour with groups of blades casting one soft shadow.
        scale=U(.69,1.28)
        head=blend(tip,lit,U(0,.63))*scale
        for j in range(rng.randint(7,16)):
            a=U(0,math.tau)
            r=radius*U(.08,.93)
            u,v=x+math.cos(a)*r,y+math.sin(a)*r
            if max(abs(u),abs(v))>=3.996:continue
            w,c=ground(u,v)
            h=radius*U(.32,.87)
            shoot(u,v,w,a+U(-.4,.4),h,h*U(.19,.54),h*U(.65,1.21),bottom,olive*scale,head)
    for j in range(135):
        x,y=U(-3.89,3.89),U(-3.89,3.89)
        z,cover=ground(x,y)
        if cover<.15 or cover>.44:continue
        for i in range(rng.randint(2,6)):
            u,v=x+U(-.105,.105),y+U(-.1,.1)
            w,_=ground(u,v)
            size=U(.038,.128)
            col=blend(olive,fallen,rng.random())*U(.69,1.15)
            shoot(u,v,w,U(0,math.tau),.017,size*.27,size,bottom,col,col*1.25)
    turf=bpy.data.meshes.new('Grove moss border')
    turf.from_pydata(verts,[],polys);turf.update()
    tuft=bpy.data.objects.new('Moss and fallen leaves',turf)
    floor.users_collection[0].objects.link(tuft)
    paint=turf.color_attributes.new(name='Blade',type='FLOAT_COLOR',domain='POINT')
    for i,col in enumerate(tints):paint.data[i].color=(*col,1.)
    tuftmat=bpy.data.materials.new('Understory | fine blades')
    tuftmat.use_nodes=True
    nt=tuftmat.node_tree
    c=nt.nodes.new('ShaderNodeVertexColor');c.layer_name='Blade';c.location=(-510,250)
    b=nt.nodes['Principled BSDF']
    nt.links.new(c.outputs[0],b.inputs['Base Color'])
    nt.links.new(c.outputs[0],b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value=.48
    b.inputs['Roughness'].default_value=.93
    turf.materials.append(tuftmat)
    # Preserve uniquely selectable art tiles on a single watertight mesh.
    tile=me.attributes.new('GroveTile','INT','FACE')
    for key,face in enumerate(tile.data):
        face.value=1+(key//96//12)*8+(key%96)//12 if key<96*96 else 0
    floor['grove_floor']=6

def add_living_layer():
    """Add the same folded plants to the editable scene for close inspection.
    The bake excludes this layer. Three.js plants it on each stage surface.
    """
    floor=next(o for o in bpy.context.scene.objects if o.get('grove_floor')==6)
    if bpy.data.objects.get('Grove | wind layer'):return
    url=(Path(__file__).resolve().parents[2]/'dist/territos/v17/region-art.mjs').as_uri()
    unit=42*math.sqrt(2)*math.cos(math.asin(23/42))
    heights=[floor.data.vertices[(6+x*12)*97+6+y*12].co.z*unit for y in range(8) for x in range(8)]
    program=f"""import {{surface,grovePlants}} from {json.dumps(url)};
    const levels={json.dumps(heights)};
    globalThis.TerrainRelief={{visualSurface:()=>({{base:0,levels,tileHeight:(x,y)=>levels[y*8+x]}})}};
    console.log(JSON.stringify(grovePlants(surface(11))));"""
    plants=json.loads(subprocess.check_output(['node','--input-type=module','-e',program]))
    p,c,ix=plants['positions'],plants['colors'],plants['indices']
    verts=[(p[j+2],p[j],p[j+1]) for j in range(0,len(p),3)]
    faces=[ix[j:j+3] for j in range(0,len(ix),3)]
    mesh=bpy.data.meshes.new('Folded blades, fern fronds and sedges')
    mesh.from_pydata(verts,[],faces);mesh.update()
    art=bpy.data.objects.new('Grove | wind layer',mesh)
    art['grove_live']=True
    floor.users_collection[0].objects.link(art)
    vertex=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    for j,cell in enumerate(vertex.data):cell.color=(*c[3*j:3*j+3],1.)
    bend=mesh.attributes.new('WindWeight','FLOAT','POINT')
    for j,cell in enumerate(bend.data):cell.value=plants['bend'][j]
    mat=bpy.data.materials.new('Grove | living tips')
    mat.use_nodes=True
    tree=mat.node_tree
    color=tree.nodes.new('ShaderNodeVertexColor');color.layer_name='Pigment';color.location=(-470,195)
    b=tree.nodes['Principled BSDF']
    tree.links.new(color.outputs[0],b.inputs['Base Color'])
    tree.links.new(color.outputs[0],b.inputs['Emission Color'])
    b.inputs['Roughness'].default_value=.9
    b.inputs['Emission Strength'].default_value=.5
    mesh.materials.append(mat)
    print('Live clusters',len(plants['shadows']),'triangles',len(faces))

apply_grove_floor()
if __name__=='__main__':add_living_layer()
