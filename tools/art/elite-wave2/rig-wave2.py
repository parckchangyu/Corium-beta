"""Wave 2 per-model Tripo post-processing: retain topology, UVs and all original maps.
Generate a 15-joint, 13-clip candidate for visual approval, never overwrite the intake.
Source facing +X -> game facing +Z. The source is one fused surface, so equipment
weights are explicit spatial masks; candidate must pass real visual QA before use.
"""
import argparse, hashlib, json, struct
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation, Slerp
from scipy.sparse import coo_matrix, diags

parser=argparse.ArgumentParser()
parser.add_argument("source",type=Path)
parser.add_argument("output",type=Path)
args=parser.parse_args()
src=args.source.read_bytes()
digest=lambda b:hashlib.sha256(b).hexdigest()
unit=args.source.stem
if unit=='U01':unit='U01-redesign' # preserve exact reviewed bytes after canonical rename
profiles={
  "U01-redesign": {
    "hash": "fcee634f5a45e384bb14f7bed0cb10f1843ec65fa3d654e590d2ec0e1363a9e7",
    "center": 0,
    "hip": 0.41,
    "chest": 0.58,
    "head": 0.82,
    "z": -0.07,
    "headStart": 0.77,
    "headEnd": 0.86,
    "shoulder": 0.75,
    "legs": [
      [
        -0.11,
        0.375,
        -0.075
      ],
      [
        -0.145,
        0.21,
        -0.085
      ],
      [
        -0.17,
        0.075,
        -0.09
      ],
      [
        0.11,
        0.375,
        -0.075
      ],
      [
        0.145,
        0.21,
        -0.085
      ],
      [
        0.17,
        0.075,
        -0.09
      ]
    ],
    "arms": [
      [
        -0.19,
        0.75,
        -0.04
      ],
      [
        -0.275,
        0.55,
        -0.04
      ],
      [
        -0.31,
        0.405,
        0.045
      ],
      [
        0.19,
        0.75,
        -0.05
      ],
      [
        0.24,
        0.55,
        -0.01
      ],
      [
        0.26,
        0.47,
        0.075
      ]
    ]
  },
  "U08": {
    "hash": "f1cab65e6b13da1d903f68f5e3e3282e9fa1208e569febf13e4b09ede5ab8cab",
    "center": 0.02,
    "hip": 0.39,
    "chest": 0.55,
    "head": 0.75,
    "z": -0.045,
    "headStart": 0.72,
    "headEnd": 0.8,
    "shoulder": 0.69,
    "legs": [
      [
        -0.09,
        0.35,
        -0.055
      ],
      [
        -0.12,
        0.2,
        -0.055
      ],
      [
        -0.14,
        0.075,
        -0.07
      ],
      [
        0.12,
        0.35,
        -0.05
      ],
      [
        0.15,
        0.2,
        -0.055
      ],
      [
        0.16,
        0.075,
        -0.07
      ]
    ],
    "arms": [
      [
        -0.13,
        0.7,
        -0.045
      ],
      [
        -0.18,
        0.56,
        -0.025
      ],
      [
        -0.255,
        0.56,
        0.135
      ],
      [
        0.16,
        0.7,
        -0.045
      ],
      [
        0.23,
        0.52,
        -0.04
      ],
      [
        0.25,
        0.4,
        0.015
      ]
    ]
  },
  "U09": {
    "hash": "e704922d8f28ee5544bdae41869dfd8b09fbb0a66cb5cd203f6b419ee9f16623",
    "center": 0,
    "hip": 0.43,
    "chest": 0.6,
    "head": 0.82,
    "z": -0.055,
    "headStart": 0.77,
    "headEnd": 0.85,
    "shoulder": 0.75,
    "legs": [
      [
        -0.105,
        0.39,
        -0.07
      ],
      [
        -0.13,
        0.21,
        -0.07
      ],
      [
        -0.15,
        0.075,
        -0.08
      ],
      [
        0.1,
        0.39,
        -0.065
      ],
      [
        0.13,
        0.21,
        -0.07
      ],
      [
        0.16,
        0.075,
        -0.08
      ]
    ],
    "arms": [
      [
        -0.15,
        0.74,
        -0.05
      ],
      [
        -0.21,
        0.64,
        0.02
      ],
      [
        -0.13,
        0.59,
        0.105
      ],
      [
        0.16,
        0.75,
        -0.05
      ],
      [
        0.22,
        0.53,
        -0.035
      ],
      [
        0.245,
        0.39,
        0.015
      ]
    ]
  },
  "U10": {
    "hash": "0e0874203788ea6587989b1af8af41e95cb4bef7e62dcdf45a1e43291e833924",
    "center": 0.005,
    "hip": 0.41,
    "chest": 0.59,
    "head": 0.82,
    "z": -0.07,
    "headStart": 0.77,
    "headEnd": 0.86,
    "shoulder": 0.78,
    "legs": [
      [
        -0.1,
        0.38,
        -0.06
      ],
      [
        -0.13,
        0.21,
        -0.06
      ],
      [
        -0.16,
        0.075,
        -0.08
      ],
      [
        0.11,
        0.38,
        -0.06
      ],
      [
        0.15,
        0.21,
        -0.06
      ],
      [
        0.18,
        0.075,
        -0.08
      ]
    ],
    "arms": [
      [
        -0.2,
        0.78,
        -0.065
      ],
      [
        -0.27,
        0.61,
        0.025
      ],
      [
        -0.15,
        0.56,
        0.17
      ],
      [
        0.2,
        0.78,
        -0.055
      ],
      [
        0.27,
        0.63,
        0.04
      ],
      [
        0.16,
        0.55,
        0.19
      ]
    ]
  },
  "U11": {
    "hash": "30afcf451e88957eea9c8ec326e352374e7501e33647fc274e11eced5cf189f3",
    "center": 0,
    "hip": 0.405,
    "chest": 0.58,
    "head": 0.81,
    "z": 0.035,
    "headStart": 0.76,
    "headEnd": 0.84,
    "shoulder": 0.73,
    "legs": [
      [
        -0.1,
        0.37,
        0.015
      ],
      [
        -0.13,
        0.21,
        0.02
      ],
      [
        -0.16,
        0.075,
        0
      ],
      [
        0.1,
        0.37,
        0.015
      ],
      [
        0.13,
        0.21,
        0.02
      ],
      [
        0.16,
        0.075,
        0
      ]
    ],
    "arms": [
      [
        -0.16,
        0.73,
        0.035
      ],
      [
        -0.235,
        0.56,
        0.07
      ],
      [
        -0.14,
        0.54,
        0.2
      ],
      [
        0.16,
        0.73,
        0.035
      ],
      [
        0.235,
        0.56,
        0.07
      ],
      [
        0.14,
        0.54,
        0.2
      ]
    ]
  },
  "U12": {
    "hash": "9781d7eb8ca55daa125ca0d92de3a6559ceead3d281256a177961029d1932d0c",
    "center": -0.02,
    "hip": 0.4,
    "chest": 0.59,
    "head": 0.82,
    "z": -0.035,
    "headStart": 0.77,
    "headEnd": 0.85,
    "shoulder": 0.75,
    "legs": [
      [
        -0.125,
        0.36,
        -0.05
      ],
      [
        -0.14,
        0.2,
        -0.05
      ],
      [
        -0.15,
        0.075,
        -0.06
      ],
      [
        0.085,
        0.36,
        -0.05
      ],
      [
        0.105,
        0.2,
        -0.05
      ],
      [
        0.13,
        0.075,
        -0.06
      ]
    ],
    "arms": [
      [
        -0.18,
        0.75,
        -0.03
      ],
      [
        -0.23,
        0.64,
        0.03
      ],
      [
        -0.13,
        0.61,
        0.12
      ],
      [
        0.15,
        0.75,
        -0.03
      ],
      [
        0.215,
        0.61,
        0.03
      ],
      [
        0.12,
        0.53,
        0.14
      ]
    ]
  }
}
assert unit in profiles
cfg=profiles[unit]
assert digest(src)==cfg["hash"], "Unreviewed or changed wave 2 source"
n=struct.unpack_from("<I",src,12)[0]
j=json.loads(src[20:20+n])
raw=src[28+n:]
assert len(j["meshes"])==len(j["nodes"])==1 and not j.get("skins")
prim=j["meshes"][0]["primitives"][0]
def view(index):
    v=j["bufferViews"][index]
    start=v.get("byteOffset",0)
    return raw[start:start+v["byteLength"]]
def read_accessor(index,dtype,width):
    a=j["accessors"][index]
    v=j["bufferViews"][a["bufferView"]]
    assert not v.get("byteStride")
    return np.frombuffer(view(a["bufferView"]),dtype=dtype,count=a["count"]*width,offset=a.get("byteOffset",0)).reshape(-1,width).copy()
p=read_accessor(prim["attributes"]["POSITION"],"<f4",3)
norm=read_accessor(prim["attributes"]["NORMAL"],"<f4",3)
index_dtype={5121:"u1",5123:"<u2",5125:"<u4"}[j["accessors"][prim["indices"]]["componentType"]]
ind=read_accessor(prim["indices"],index_dtype,1).reshape(-1,3)
assert len(ind)>0 and len(p)>0
# Proper rotation (determinant +1), uniform scale and ground alignment only.
p=p[:,[2,1,0]]*[-1,1,1]
norm=norm[:,[2,1,0]]*[-1,1,1]
p-=[(p[:,0].min()+p[:,0].max())/2,p[:,1].min(),(p[:,2].min()+p[:,2].max())/2]
p*=1.05/p[:,1].max()
x,y,z=p.T
names=["pelvis","chest","head","right_upper_arm","right_forearm","right_hand","left_upper_arm","left_forearm","left_hand","right_thigh","right_shin","right_foot","left_thigh","left_shin","left_foot"]
parents=[-1,0,1,1,3,4,1,6,7,0,9,10,0,12,13]
# Landmarks fitted to each source's front/side coordinate plots and eight actual WebGL renders.
cx=cfg["center"];hz=cfg["z"]
piv=np.array([[cx,cfg["hip"],hz],[cx,cfg["chest"],hz],[cx,cfg["head"],hz*.5],*cfg["arms"],*cfg["legs"]],dtype=float)
B=len(names)
def smooth(a,b,v):
    t=np.clip((v-a)/(b-a),0,1)
    return t*t*(3-2*t)
def segdist(a,b):
    a,b=np.asarray(a),np.asarray(b); d=b-a
    t=np.clip((p-a)@d/(d@d),0,1)
    return np.linalg.norm(p-a-t[:,None]*d,axis=1)
W=np.zeros((len(p),B))
# Distinct body landmarks and limb envelopes. Rigid weapons and backpack below override.
hip=cfg["hip"]; shoulder=cfg["shoulder"]
leg=1-smooth(hip-.06,hip+.04,y)
head=smooth(cfg["headStart"],cfg["headEnd"],y)
arm=smooth(.105,.21,np.abs(x-cx))*smooth(hip-.06,hip+.02,y)*(1-smooth(shoulder+.015,cfg["headEnd"],y))*(1-leg)*(1-head)
body=np.maximum(0,1-leg-head-arm)
W[:,0]=body*(1-smooth(hip+.015,cfg["chest"]+.02,y));W[:,1]=body-W[:,0];W[:,2]=head
left=smooth(cx-.025,cx+.025,x)
for upper,fore,hand,side in [(3,4,5,1-left),(6,7,8,left)]:
    w=arm*side
    # Segment proximity works with bent/elbow-held weapons as well as lowered arms.
    distances=np.stack([segdist(piv[upper],piv[fore]),segdist(piv[fore],piv[hand]),np.linalg.norm(p-piv[hand],axis=1)],axis=1)
    q=np.exp(-(distances-distances.min(1,keepdims=True))/.035)
    q/=q.sum(1,keepdims=True)
    W[:,[upper,fore,hand]]=w[:,None]*q
for thigh,shin,foot,side in [(9,10,11,1-left),(12,13,14,left)]:
    w=leg*side
    knee=smooth(.16,.26,y);ankle=1-smooth(.065,.13,y)
    W[:,thigh]=w*knee;W[:,shin]=w*(1-knee)*(1-ankle);W[:,foot]=w*(1-knee)*ankle
shield=np.zeros(len(p),bool);baton=np.zeros(len(p),bool);other=np.zeros(len(p),bool);hammer=np.zeros(len(p),bool)
locked=np.zeros(len(p),bool)
def rigid(mask,bone):
    W[mask]=0;W[mask,bone]=1;locked[mask]=True
if unit=="U01-redesign":
    shield=(x>.205)&(y>.19)&(y<.84)&((z>.02)|(x>.28))
    baton=(segdist([-.30,.40,.065],[-.07,.29,.27])<.065)&(y<.46)&(x<.02)
    rigid(shield,8);rigid(baton&~shield,5)
    rigid((z<-.14)&(y>.48)&(y<.94),1)
elif unit=="U08":
    baton=(segdist([-.245,.015,.075],[-.25,1.05,.164])<.050)&(x<-.18)
    rigid(baton,5)
    rigid((x<-.075)&(x>-.145)&(y>.57)&(y<.82)&(z>.065),2) # front braid
elif unit=="U09":
    # One-hand downward rifle; preserve the rifle and gripping arm as one assembly.
    baton=(segdist([-.175,.73,.065],[.25,.23,.275])<.075)&(y>.19)&(y<.79)
    rigid(baton,1)
    rigid((x<-.095)&(y>.54)&(y<.77)&(z>.015),1)
    rigid((x<-.075)&(y>.65)&(z<-.10),2) # long tied hair
elif unit=="U10":
    # Two-hand minigun and continuous belt-to-backpack assembly.
    hammer=(y>.43)&(y<.72)&(z>.06)
    rigid(hammer,1)
    rigid((y>.48)&(z<-.14),1)
    rigid((x<-.20)&(y>.50)&(y<.95),1)
elif unit=="U11":
    # Over-shoulder gun and its backpack must not follow the head.
    hammer=((z<-.09)&(y>.41))|((y>.83)&((x>.09)|(z>.15)))|((z>.14)&(y>.45)&(y<.65))
    rigid(hammer,1)
elif unit=="U12":
    hammer=(y>.41)&(y<.76)&(z>.065)
    rigid(hammer,1)
    rigid((z<-.095)&(y>.48),1)
    rigid((x<-.105)&(y>.74)&(z<-.03),1)
# Every welded position must have finite normalized influences.
empty=W.sum(1)<1e-10;W[empty,1]=1
# Coincident UV seam vertices get identical weights.
unique,inv=np.unique(p.round(5),axis=0,return_inverse=True)
weights_sum=np.zeros((len(unique),B)); np.add.at(weights_sum,inv,W)
W=weights_sum[inv]
joint=np.argsort(-W,axis=1,kind="stable")[:,:4]
weight=np.take_along_axis(W,joint,axis=1)
assert np.all(weight.sum(axis=1)>0)
weight/=weight.sum(axis=1,keepdims=True)
# V2: diffuse joint transitions along the actual welded triangle connectivity,
# not through space (which would mix nearby but separate armor surfaces).
# Lock the two-ring rigid hand/equipment interior; preserve the authored poses,
# original positions, UV seams and topology. All root contact keys below are
# recomputed using these refined weights.
_, first, welded = np.unique(p.round(5), axis=0, return_index=True, return_inverse=True)
wp = p[first]
initial = np.zeros((len(p), B))
np.put_along_axis(initial, joint, weight, axis=1)
base = initial[first]
edges = np.unique(np.sort(welded[ind][:, [[0,1],[1,2],[2,0]]].reshape(-1,2), axis=1), axis=0)
edges = edges[edges[:,0] != edges[:,1]]
a,b = edges.T
strength = 1 / np.maximum(np.linalg.norm(wp[a]-wp[b],axis=1), .005)
adj = coo_matrix((np.r_[strength,strength], (np.r_[a,b],np.r_[b,a])), shape=(len(wp),len(wp))).tocsr()
adj = diags(1/np.maximum(np.asarray(adj.sum(1)).ravel(),1e-12)) @ adj
dominant = base.argmax(1)
rigid_hand = (base.max(1)>.999) & np.isin(dominant,[5,8])
same = (adj @ np.eye(B)[dominant])[np.arange(len(wp)),dominant]
core = rigid_hand & (same>.999)
core &= (adj @ core.astype(float))>.999
core |= locked[first]
refined = base.copy()
for _ in range(30):
    refined = .55*refined + .45*(adj @ refined)
    refined[core] = base[core]
order = np.argsort(-refined,axis=1,kind="stable")[:,:4]
values = np.take_along_axis(refined,order,axis=1)
values /= values.sum(1,keepdims=True)
joint,weight = order[welded],values[welded]
assert np.allclose(weight.sum(1),1) and np.allclose(refined[core],base[core])
# Keep all original buffer bytes (including images and UVs), append rig data.
blob=bytearray(raw)
views=j["bufferViews"]; acc=j["accessors"]
def append(values,dtype,typ,component,bounds=False,target=None):
    a=np.ascontiguousarray(values,dtype=dtype)
    while len(blob)%4:blob.append(0)
    row=dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes)
    if target:row["target"]=target
    views.append(row);blob.extend(a.tobytes())
    r=dict(bufferView=len(views)-1,componentType=component,type=typ,count=len(a))
    if bounds:r.update(min=a.min(axis=0).reshape(-1).tolist(),max=a.max(axis=0).reshape(-1).tolist())
    acc.append(r);return len(acc)-1
prim["attributes"].update(POSITION=append(p,"<f4","VEC3",5126,True,34962),NORMAL=append(norm,"<f4","VEC3",5126,False,34962),
  JOINTS_0=append(joint,"<u2","VEC4",5123,False,34962),WEIGHTS_0=append(weight,"<f4","VEC4",5126,False,34962))
j["nodes"][0].update(name=unit.split("-")[0],skin=0)
for i,name in enumerate(names):
    q=dict(name=name,translation=(piv[i] if parents[i]<0 else piv[i]-piv[parents[i]]).tolist())
    children=[k+1 for k,par in enumerate(parents) if par==i]
    if children:q["children"]=children
    j["nodes"].append(q)
ib=np.tile(np.eye(4),(B,1,1));ib[:,3,:3]=-piv
j["skins"]=[dict(name=unit+" armor rig",joints=list(range(1,B+1)),skeleton=1,inverseBindMatrices=append(ib,"<f4","MAT4",5126))]
j["scenes"][0]["nodes"]=[0,1]
j["animations"]=[]
# Authored motion offsets in degrees on anatomical local joints, no gameplay translation.
# One-shot clips settle to neutral; guard and death intentionally hold their final pose.
def motion(name,times,poses,ground_all=False):
    times=np.asarray(times,dtype=float)
    angles=np.zeros((len(times),B,3))
    for k,pose in enumerate(poses):
        for bone,xyz in pose.items():angles[k,names.index(bone)]=xyz
    # Equipment is fused to the scan; both grips/backpack remain rigidly related.
    if unit in ("U10","U11","U12"):
        angles[:,3:9]=0
    if unit=="U09":
        angles[:,3:6]=0
        angles[:,6:9]*=.5
    if unit=="U08" and name not in ("attack","critical","skill","cast","death"):
        angles[:,3:6]=0
    if unit=="U08":
        angles[:,6:9]*=.75
    dense=np.unique(np.r_[times,np.linspace(0,times[-1],int(np.ceil(times[-1]*60))+1)])
    local=np.stack([Slerp(times,Rotation.from_euler("xyz",angles[:,i],degrees=True))(dense).as_matrix() for i in range(B)],axis=1)
    qs=[Rotation.from_euler("xyz",angles[:,i],degrees=True).as_quat() for i in range(B)]
    ids=append(times,"<f4","SCALAR",5126,True)
    samplers=[];channels=[]
    def channel(node,path,i,o):
        channels.append(dict(sampler=len(samplers),target=dict(node=node,path=path)))
        samplers.append(dict(input=i,output=o,interpolation="LINEAR"))
    for i in range(B):
        if np.any(angles[:,i]):
            channel(i+1,"rotation",ids,append(qs[i],"<f4","VEC4",5126))
    # Dense root contact solve, with full-mesh check (including shield/baton).
    # Preserve the ground plane without altering the underlying battle position.
    keys=[];mins=[];maxstretch=[]
    mask=np.ones(len(p),dtype=bool) if ground_all else (y<.16)&(~locked)
    v=p[mask];jj=joint[mask];ww=weight[mask]
    for lm in local:
        R=np.empty_like(lm);T=np.empty_like(piv)
        for i,par in enumerate(parents):
            if par<0:R[i]=lm[i];T[i]=piv[i]
            else:R[i]=R[par]@lm[i];T[i]=T[par]+R[par]@(piv[i]-piv[par])
        transformed=np.zeros_like(v)
        for lane in range(4):
            idx=jj[:,lane];transformed+=(np.einsum("nij,nj->ni",R[idx],v-piv[idx])+T[idx])*ww[:,lane,None]
        bottom=float(transformed[:,1].min())
        keys.append(piv[0]-[0,bottom,0]);mins.append(bottom)
    gt=append(dense,"<f4","SCALAR",5126,True)
    channel(1,"translation",gt,append(keys,"<f4","VEC3",5126))
    j["animations"].append(dict(name=name,samplers=samplers,channels=channels))
    return dict(name=name,duration=float(times[-1]),channels=len(channels),groundCorrectionMax=max(abs(v) for v in mins))
N={}
def pose(**kw):return kw
motions=[]
def add(name,t,frames,all_vertices=False):motions.append(motion(name,t,frames,all_vertices))
add("idle",[0,.6,1.2,1.8,2.4],[N,pose(chest=[1,1,0],head=[-1,2,0],right_upper_arm=[1,0,0]),N,pose(chest=[-1,-1,0],head=[1,-2,0]),N])
add("walk",[0,.15,.30,.45,.60],[N,pose(pelvis=[0,3,0],right_thigh=[-19,0,0],right_shin=[12,0,0],right_foot=[6,0,0],left_thigh=[17,0,0],left_shin=[9,0,0],right_upper_arm=[8,0,0],left_upper_arm=[-5,0,0]),N,pose(pelvis=[0,-3,0],left_thigh=[-19,0,0],left_shin=[12,0,0],left_foot=[6,0,0],right_thigh=[17,0,0],right_shin=[9,0,0],right_upper_arm=[-8,0,0],left_upper_arm=[5,0,0]),N])
wind=pose(chest=[0,-10,0],right_upper_arm=[10,-8,-9],right_forearm=[-13,0,0],right_hand=[-7,0,0])
swing=pose(chest=[2,18,0],right_upper_arm=[-40,10,8],right_forearm=[-22,0,0],right_hand=[8,0,0],left_upper_arm=[-8,0,0])
if unit=="U08":
    wind=pose(chest=[-5,-8,0],right_upper_arm=[-8,0,0],right_forearm=[-6,0,0],right_hand=[22,0,0])
    swing=pose(chest=[9,6,0],right_upper_arm=[-16,0,0],right_forearm=[6,0,0],right_hand=[68,0,0],right_thigh=[-8,0,0])
    recovery=pose(chest=[2,2,0],right_hand=[24,0,0])
elif unit=="U09":
    wind=pose(chest=[-3,-3,0],head=[2,1,0])
    swing=pose(chest=[-8,2,0],head=[4,0,0],right_thigh=[-4,0,0],left_shin=[5,0,0])
    recovery=pose(chest=[-2,0,0])
elif unit=="U10":
    wind=pose(chest=[5,0,0],pelvis=[4,0,0],right_thigh=[-6,0,0],left_thigh=[-6,0,0])
    swing=pose(chest=[-6,3,0],head=[4,0,0],pelvis=[3,0,0],right_shin=[9,0,0],left_shin=[9,0,0])
    recovery=pose(chest=[-3,-2,0])
elif unit=="U11":
    wind=pose(chest=[4,0,0],head=[-4,0,0],right_thigh=[-8,0,0],left_thigh=[-8,0,0],right_shin=[14,0,0],left_shin=[14,0,0])
    swing=pose(chest=[-10,0,0],head=[5,0,0],pelvis=[-3,0,0],right_shin=[9,0,0],left_shin=[9,0,0])
    recovery=pose(chest=[-3,0,0])
elif unit=="U12":
    wind=pose(chest=[3,-5,0],head=[-2,0,0])
    swing=pose(chest=[-11,3,0],head=[4,0,0],pelvis=[-3,0,0],right_thigh=[-4,0,0])
    recovery=pose(chest=[-3,0,0])
else:
    recovery=pose(chest=[2,8,0],right_upper_arm=[-18,0,3])
timing={"U01-redesign":[0,.09,.19,.28,.42],"U08":[0,.12,.23,.35,.48],"U09":[0,.12,.20,.29,.48],"U10":[0,.07,.13,.20,.35],"U11":[0,.16,.28,.40,.66],"U12":[0,.13,.23,.35,.52]}[unit]
add("attack",timing,[N,wind,swing,recovery,N])
guard=pose(chest=[4,0,0],head=[-4,0,0],left_upper_arm=[-25,0,5],left_forearm=[-16,0,0],left_hand=[4,0,0],right_thigh=[-4,0,0],left_thigh=[-4,0,0],right_shin=[8,0,0],left_shin=[8,0,0])
add("guard",[0,.16,.36],[N,guard,guard])
add("hit",[0,.065,.14,.24],[N,pose(chest=[-9,-5,2],head=[-8,3,0],right_upper_arm=[8,0,0],left_upper_arm=[6,0,0]),pose(chest=[-3,-2,0]),N])
add("dodge",[0,.09,.20,.36],[N,pose(pelvis=[5,0,-10],chest=[2,0,-5],right_thigh=[-14,0,0],right_shin=[19,0,0],left_thigh=[-10,0,0],left_shin=[13,0,0],left_upper_arm=[-15,0,0]),pose(pelvis=[3,0,-4],chest=[2,0,0]),N])
if unit=="U08":
    add("critical",[0,.16,.31,.46,.68],[N,pose(chest=[-8,-13,0],right_upper_arm=[-12,0,0],right_hand=[32,0,0]),pose(chest=[14,10,0],right_upper_arm=[-18,0,0],right_hand=[82,0,0],right_thigh=[-10,0,0],left_shin=[12,0,0]),pose(chest=[4,3,0],right_hand=[25,0,0]),N])
elif unit in ("U09","U10","U11","U12"):
    power={"U09":-13,"U10":-12,"U11":-17,"U12":-16}[unit]
    add("critical",[0,.14,.30,.43,.68],[N,wind,pose(chest=[power,6,0],head=[6,0,0],pelvis=[-4,0,0],right_thigh=[-7,0,0],left_thigh=[-7,0,0],right_shin=[12,0,0],left_shin=[12,0,0]),recovery,N])
else:
    add("critical",[0,.12,.29,.43,.65],[N,pose(chest=[-3,-16,0],right_upper_arm=[-50,-6,-12],right_forearm=[-40,0,0]),pose(chest=[11,26,0],right_upper_arm=[-20,12,10],right_forearm=[12,0,0],left_upper_arm=[-12,0,0]),pose(chest=[3,9,0],right_upper_arm=[-13,0,0]),N])
add("heal",[0,.18,.48,.8],[N,pose(chest=[-3,0,0],head=[-7,0,0],right_forearm=[-22,0,0],left_forearm=[-6,0,0]),pose(chest=[-2,0,0],head=[-3,0,0]),N])
add("death",[0,.15,.42,.8],[N,pose(pelvis=[-12,0,-7],chest=[-10,0,0],head=[7,0,0],right_thigh=[-14,0,0]),pose(pelvis=[-52,0,-17],chest=[-7,0,0],right_upper_arm=[10,0,-10],left_upper_arm=[10,0,10]),pose(pelvis=[-83,0,-12],chest=[-6,0,0],head=[9,0,0],right_upper_arm=[8,0,-13],left_upper_arm=[7,0,12])],True)
crouch=pose(pelvis=[5,0,0],chest=[6,0,0],head=[-5,0,0],right_thigh=[-14,0,0],left_thigh=[-14,0,0],right_shin=[24,0,0],left_shin=[24,0,0],left_upper_arm=[-12,0,0])
add("deploy",[0,.17,.48,.7],[crouch,crouch,pose(chest=[-3,0,0],head=[3,0,0]),N])
add("retreat",[0,.16,.36,.58],[N,pose(chest=[0,-12,0],head=[0,-14,0],left_upper_arm=[-8,0,0]),pose(right_thigh=[13,0,0],left_thigh=[-14,0,0],left_shin=[10,0,0]),N])
add("cast",[0,.18,.42],[N,pose(chest=[-3,-5,0],left_upper_arm=[-13,0,0],right_upper_arm=[-12,0,0],right_forearm=[-35,0,0]),pose(chest=[-3,-5,0],left_upper_arm=[-13,0,0],right_upper_arm=[-12,0,0],right_forearm=[-35,0,0])])
add("skill",[0,.14,.32,.62],[pose(chest=[-3,-5,0],left_upper_arm=[-13,0,0],right_upper_arm=[-12,0,0],right_forearm=[-35,0,0]),pose(chest=[6,8,0],left_upper_arm=[-32,0,0],right_upper_arm=[-28,0,0],right_forearm=[-12,0,0]),pose(chest=[3,0,0],left_upper_arm=[-14,0,0]),N])
assert len(motions)==13 and all(m["channels"]>1 for m in motions)
assert blob[:len(raw)]==raw
assert np.allclose(weight.sum(1),1)
# Preserve PBR maps and source material; Three.js handles roughness/lighting.
j["asset"]["generator"]="CORIUM batch source-preserving rig candidate"
while len(blob)%4:blob.append(0)
j["buffers"][0]["byteLength"]=len(blob)
header=json.dumps(j,separators=(",",":"),allow_nan=False).encode();header+=b" "*(-len(header)%4)
out=struct.pack("<4sIIII",b"glTF",2,28+len(header)+len(blob),len(header),0x4e4f534a)+header+struct.pack("<II",len(blob),0x004e4942)+blob
args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_bytes(out)
report=dict(sourceSha256=digest(src),sha256=digest(out),bytes=len(out),triangles=len(ind),vertices=len(p),bones=B,clips=motions,sourceBufferPreserved=True,originalUVsAndMapsPreserved=True,orientation="+X to +Z",height=float(np.ptp(p[:,1])),groundY=float(p[:,1].min()),shieldVertices=int(shield.sum()),batonVertices=int(baton.sum()),weightSumMaxError=float(abs(weight.sum(1)-1).max()),weightRefinement="welded triangle adjacency, 30 steps, rigid hand interiors locked",weldedVertices=int(len(wp)),lockedEquipmentCoreVertices=int(core.sum()),rigProfile=unit,pivots=piv.tolist(),status="wave 2: source-specific candidate; visual review pending",approved=False,deployed=False)
args.output.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report))
