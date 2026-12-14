"""Rework the continuous V04 forest floor in Blender. Called by bake-s1-regions.py."""
import bpy, json, math, subprocess
from pathlib import Path
from mathutils import Vector, noise

def apply_grove_floor():
    floor = next(o for o in bpy.context.scene.objects if o.type=='MESH' and 'Meadow' in o.data.attributes)
    if floor.get('grove_floor')==5:
        return
    me = floor.data
    mat = me.materials[0]
    tree = mat.node_tree
    bs = tree.nodes['Principled BSDF']
    # Game x corresponds to Blender y. Share the recession profile with the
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
    # Continuous swathes of lichen and cool slate, with a little exposed loam.
    slate,stone,fern,sage,soil,lip = map(rgb,('637875','909789','406853','789363','252841','c7c8a2'))
    for i,v in enumerate(me.vertices):
        y,x,_ = v.co
        r = max(abs(x),abs(y))
        if r>5.8:continue
        recess = 0.
        if i<len(profile):
            assert abs(x-i//97/12+4)<1e-5 and abs(y-i%97/12+4)<1e-5
            v.co.z -= profile[i]['drop']/unit
            recess = profile[i]['hollow']
        broad = field(.49*x,.49*y,1.33)
        drift = field(x*.8+y*.28,y*1.15,4.38)
        fleck = field(x*3.23,y*3.23,3.84)
        grain = field(x*7.71,y*7.71,9.18)
        patch = .85*broad+.34*drift+.12*fleck+.09*grain
        w = smooth(4.96,3.57,r+.54*drift+.40*fleck+.21*grain)
        weights[i].value = w
        slab = field(2.3*math.floor(x),1.73*math.floor(y),.48)
        moss = smooth(-.08,.18,patch+.05+.14*smooth(2.65,4.4,r))
        rock = blend(slate,stone,smooth(-.54,.6,.52*slab+.45*drift+.28*fleck))
        leaf = blend(fern,sage,smooth(-.35,.68,drift*.74+broad*.38+fleck*.41))
        face = blend(rock,leaf,moss)
        # A worn light shoulder and a short, soft contact shadow. Vary the
        # break along the joint, so moss can run from one tile to the next.
        d = min(abs(x-round(x)),abs(y-round(y)))
        chipped = smooth(-.35,.42,.45*drift+.5*fleck+.4*grain+.25*slab)
        shoulder = smooth(.06,.1,d)*smooth(.22,.11,d)
        face = blend(face,lip,shoulder*(.03+.08*chipped)*(1-.58*moss))
        cavity = smooth(.55,1.67,recess+.24*fleck+.13*grain)
        face = blend(face,soil,cavity*(.44+.20*chipped)*(1-.25*moss))
        face *= .82*(1+.115*fleck+.095*grain+.15*slab)*(1-.31*smooth(3.0,4.75,r))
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
    color=mix(.33,pigment,grain,1400,-810,'OVERLAY')
    normal=make('Bump',1530,-1110)
    for key,val in [('Height',grain),('Distance',.024),('Strength',.31)]:feed(normal,key,val)
    for k,key,val in [(0,'Base Color',color),(1,'Emission Color',color),(2,'Normal',normal.outputs[0])]:
        old=bs.inputs[key].links[0].from_socket
        feed(bs,key,mix(mask,old,val,2100,350-330*k))
    bs.location=(2480,650)
    tree.nodes['Material Output'].location=(2830,620)
    floor['grove_floor']=5

apply_grove_floor()
