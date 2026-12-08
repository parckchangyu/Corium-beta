"""Bake the reviewed Artlist Mercer mesh into a self-contained CORIUM GLB."""
import argparse
import hashlib
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation, Slerp

parser = argparse.ArgumentParser()
parser.add_argument("original", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
source = args.original.read_bytes()
assert hashlib.sha256(source).hexdigest() == "fe27fe3c4a9fb1487eb15b59eea3e86e801a266b683b50f5ab7cf1c5d20cad11"
n = struct.unpack_from("<I", source, 12)[0]
raw = memoryview(source)[28 + n:]
doc = json.loads(source[20:20 + n])


def view(index):
    v = doc["bufferViews"][index]
    start = v.get("byteOffset", 0)
    return raw[start:start + v["byteLength"]]


def array(index, dtype, width):
    return np.frombuffer(view(index), dtype).reshape(-1, width)


pos = array(0, "<f4", 3).copy()
normal = array(1, "<f4", 3)
uv = array(2, "<f4", 2)
indices = array(3, "<u4", 3)
height = pos[:, 1].min()
pos[:, 1] -= height
pos *= 1.05 / pos[:, 1].max()
# Weld UV seams for component labels only. Keep all original triangles and UVs.
unique, welded = np.unique(pos.round(5), axis=0, return_inverse=True)
faces = welded[indices]
graph = coo_matrix((np.ones(faces.size), (faces.ravel(), np.roll(faces, 1, axis=1).ravel())), shape=(len(unique), len(unique)))
count, components = connected_components(graph, directed=False)
assert count == 2
shield = components[welded] == components[unique[:, 2].argmax()]
assert pos[shield, 2].min() > .14

# Root, helmet, two shoulders and two hips. The separate shield is rigidly
# attached to the same shoulder as the gauntlet behind the shield.
names = ["pelvis", "head", "right_arm", "shield_arm", "right_leg", "left_leg"]
pivots = np.array([[0,.48,0], [0,.79,0], [-.18,.72,0], [.18,.72,0], [-.13,.45,0], [.13,.45,0]])
x, y, z = pos.T


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


weights = np.zeros((len(pos), 6))
legs = 1-smooth(.40,.49,y)
left = smooth(-.04,.04,x)
weights[:, 4] = legs*(1-left)
weights[:, 5] = legs*left
arms = (1-legs)*smooth(.105,.21,abs(x))*(1-smooth(.71,.85,y))*smooth(.37,.50,y)
weights[:, 2] = arms*(x<0)
weights[:, 3] = arms*(x>=0)
weights[:, 1] = smooth(.75,.84,y)*(1-arms)
weights[:, 0] = 1-weights.sum(axis=1)
weights[shield] = [0,0,0,1,0,0]
joints = np.argsort(-weights, axis=1, kind="stable")[:, :4]
weights = np.take_along_axis(weights, joints, axis=1)
weights /= weights.sum(axis=1,keepdims=True)

texture = Image.open(io.BytesIO(view(4))).convert("RGB").resize((1024,1024), Image.Resampling.LANCZOS)
texture = texture.filter(ImageFilter.UnsharpMask(radius=1, percent=65, threshold=3))
encoded = io.BytesIO()
texture.save(encoded, format="PNG", optimize=True)
blob = bytearray()
views, accessors = [], []


def append(data):
    while len(blob) % 4:
        blob.append(0)
    views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(data)))
    blob.extend(data)
    return len(views)-1


def accessor(values, dtype, tag, gl_type, bounds=False):
    values = np.ascontiguousarray(values, dtype=dtype)
    row = dict(bufferView=append(values.tobytes()), componentType=tag, type=gl_type, count=len(values))
    if bounds:
        row.update(min=values.min(axis=0).reshape(-1).tolist(), max=values.max(axis=0).reshape(-1).tolist())
    accessors.append(row)
    return len(accessors)-1


attributes = dict(POSITION=accessor(pos,"<f4",5126,"VEC3",True), NORMAL=accessor(normal,"<f4",5126,"VEC3"), TEXCOORD_0=accessor(uv,"<f4",5126,"VEC2"),
                  JOINTS_0=accessor(joints,"u1",5121,"VEC4"), WEIGHTS_0=accessor(weights,"<f4",5126,"VEC4"))
triangles = accessor(indices.ravel(),"<u2",5123,"SCALAR")
image_view = append(encoded.getvalue())
ibm = np.tile(np.eye(4), (6,1,1))
ibm[:,3,:3] = -pivots  # glTF stores matrices column-major
bind = accessor(ibm,"<f4",5126,"MAT4")
nodes = [dict(name="Mercer", mesh=0, skin=0)]
for j,name in enumerate(names):
    nodes.append(dict(name=name, translation=(pivots[j] if j==0 else pivots[j]-pivots[0]).tolist()))
nodes[1]["children"] = list(range(2,7))
animations = []
# Joint rotations in degrees at each key. Legs counter-swing and the shield
# leads the strike. One-shot poses settle to neutral except held guard.
def motion(name, times, factors, angles):
    time = accessor(times,"<f4",5126,"SCALAR",True)
    samplers, channels = [], []
    ground_times = np.unique(np.r_[times, np.linspace(0, times[-1], int(np.ceil(times[-1]*90))+1)])
    ground_input = accessor(ground_times,"<f4",5126,"SCALAR",True)
    rotations = np.tile(np.eye(3), (len(ground_times), 6, 1, 1))
    for joint, xyz in angles.items():
        rotation = Rotation.from_euler("xyz", np.outer(factors, xyz), degrees=True)
        rotations[:,joint] = Slerp(times, rotation)(ground_times).as_matrix()
        index = accessor(rotation.as_quat(),"<f4",5126,"VEC4")
        channels.append(dict(sampler=len(samplers),target=dict(node=joint+1,path="rotation")))
        samplers.append(dict(input=time,output=index,interpolation="LINEAR"))
    # Compute sole contact from the weighted vertices at authored key poses.
    root_keys = []
    sole = y < .15
    feet = pos[sole]
    for matrices in rotations:
        deformed = np.zeros_like(feet)
        for lane in range(4):
            joint = joints[sole,lane]
            p = (matrices[joint] @ (feet-pivots[joint])[:,:,None]).squeeze(2) + pivots[joint]
            child = joint != 0
            p[child] = (p[child]-pivots[0]) @ matrices[0].T+pivots[0]
            deformed += p*weights[sole,lane,None]
        root_keys.append(pivots[0]-[0,deformed[:,1].min(),0])
    key = accessor(root_keys,"<f4",5126,"VEC3")
    channels.append(dict(sampler=len(samplers),target=dict(node=1,path="translation")))
    samplers.append(dict(input=ground_input,output=key,interpolation="LINEAR"))
    animations.append(dict(name=name,samplers=samplers,channels=channels))


motion("idle",[0,.6,1.2,1.8,2.4],[0,1,0,-1,0],{1:[1,2,0],2:[2,0,0],3:[-1.5,0,0]})
motion("walk",[0,.15,.30,.45,.60],[0,1,0,-1,0],{0:[0,3,0],2:[10,0,0],3:[-6,0,0],4:[-23,0,0],5:[23,0,0]})
motion("attack",[0,.09,.18,.25,.38],[0,-.2,1,.84,0],{0:[0,-13,0],1:[-3,8,0],2:[12,0,0],3:[-42,-6,0]})
motion("guard",[0,.12,.25,.36],[0,.63,1,1],{1:[4,0,0],2:[-10,0,0],3:[-37,-8,0]})
motion("hit",[0,.06,.12,.22],[0,1,.62,0],{0:[-5,3,0],1:[-11,4,0],3:[7,0,0]})
motion("dodge",[0,.07,.14,.24,.36],[0,.65,1,.62,0],{0:[6,0,-11],1:[-3,0,5],2:[-13,0,0],3:[-20,0,0],4:[-10,0,0],5:[9,0,0]})

data = dict(asset=dict(version="2.0",generator="CORIUM / Mercer rig"),scene=0,scenes=[dict(nodes=[0,1])],nodes=nodes,
            meshes=[dict(primitives=[dict(attributes=attributes,indices=triangles,material=0)])],skins=[dict(joints=list(range(1,7)),skeleton=1,inverseBindMatrices=bind)],
            animations=animations,images=[dict(bufferView=image_view,mimeType="image/png")],samplers=[dict(magFilter=9728,minFilter=9728)],textures=[dict(source=0,sampler=0)],
            extensionsUsed=["KHR_materials_unlit"],materials=[dict(extensions={"KHR_materials_unlit":{}},pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=1))],
            buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=accessors)
header = json.dumps(data,separators=(",",":"),allow_nan=False).encode()
header += b" "*(-len(header)%4)
blob.extend(b"\0"*(-len(blob)%4))
args.output.write_bytes(struct.pack("<4sIIII",b"glTF",2,28+len(header)+len(blob),len(header),0x4e4f534a)+header+struct.pack("<II",len(blob),0x004e4942)+blob)
