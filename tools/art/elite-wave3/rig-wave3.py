"""Wave 3 per-model Tripo post-processing: retain topology, UVs and all original maps.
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
profiles={
  "U13": {
    "hash": "989c482195c50305927ababcf0beae7012a82f5d7b05f70acca972b1a3af4659",
    "center": 0.015,
    "hip": 0.46,
    "chest": 0.64,
    "head": 0.82,
    "z": -0.035,
    "headStart": 0.77,
    "headEnd": 0.85,
    "shoulder": 0.75,
    "arms": [
      [
        -0.105,
        0.755,
        -0.02
      ],
      [
        -0.158,
        0.58,
        0
      ],
      [
        -0.19,
        0.38,
        0.045
      ],
      [
        0.13,
        0.755,
        -0.025
      ],
      [
        0.2,
        0.66,
        0.01
      ],
      [
        0.17,
        0.63,
        0.115
      ]
    ],
    "legs": [
      [
        -0.083,
        0.44,
        -0.025
      ],
      [
        -0.105,
        0.24,
        -0.012
      ],
      [
        -0.13,
        0.065,
        -0.025
      ],
      [
        0.103,
        0.44,
        -0.025
      ],
      [
        0.14,
        0.24,
        -0.01
      ],
      [
        0.157,
        0.065,
        -0.022
      ]
    ]
  },
  "U14": {
    "hash": "b99f00b6774223af038aad721271167051c5758426b2127996f3fed5fdc383ad",
    "center": 0.005,
    "hip": 0.39,
    "chest": 0.6,
    "head": 0.78,
    "z": -0.06,
    "headStart": 0.75,
    "headEnd": 0.85,
    "shoulder": 0.73,
    "arms": [
      [
        -0.19,
        0.73,
        -0.04
      ],
      [
        -0.27,
        0.58,
        0.045
      ],
      [
        -0.115,
        0.49,
        0.15
      ],
      [
        0.19,
        0.73,
        -0.04
      ],
      [
        0.26,
        0.57,
        0.05
      ],
      [
        0.125,
        0.49,
        0.15
      ]
    ],
    "legs": [
      [
        -0.11,
        0.37,
        -0.035
      ],
      [
        -0.15,
        0.215,
        -0.03
      ],
      [
        -0.17,
        0.07,
        -0.045
      ],
      [
        0.11,
        0.37,
        -0.035
      ],
      [
        0.15,
        0.215,
        -0.03
      ],
      [
        0.17,
        0.07,
        -0.045
      ]
    ]
  },
  "U15": {
    "hash": "5df3dbda39e22c15544f3229e5d290747b9fd87ef79318c6a3504913b06cb6cb",
    "center": 0.008,
    "hip": 0.47,
    "chest": 0.64,
    "head": 0.82,
    "z": -0.005,
    "headStart": 0.765,
    "headEnd": 0.85,
    "shoulder": 0.73,
    "arms": [
      [
        -0.11,
        0.735,
        0.005
      ],
      [
        -0.175,
        0.61,
        0.018
      ],
      [
        -0.15,
        0.64,
        0.143
      ],
      [
        0.115,
        0.735,
        0.005
      ],
      [
        0.176,
        0.55,
        0.023
      ],
      [
        0.21,
        0.365,
        0.037
      ]
    ],
    "legs": [
      [
        -0.08,
        0.44,
        0
      ],
      [
        -0.112,
        0.245,
        0.014
      ],
      [
        -0.14,
        0.07,
        -0.02
      ],
      [
        0.087,
        0.44,
        0
      ],
      [
        0.128,
        0.245,
        0.014
      ],
      [
        0.147,
        0.07,
        -0.02
      ]
    ]
  },
  "U16": {
    "hash": "3c6807202fe91d982f30da47dde13cd944a9d429e08a7d559f8944329a63eef4",
    "center": -0.015,
    "hip": 0.4,
    "chest": 0.6,
    "head": 0.84,
    "z": -0.06,
    "headStart": 0.775,
    "headEnd": 0.87,
    "shoulder": 0.76,
    "arms": [
      [
        -0.185,
        0.76,
        -0.03
      ],
      [
        -0.246,
        0.58,
        0.005
      ],
      [
        -0.21,
        0.49,
        0.09
      ],
      [
        0.167,
        0.76,
        -0.03
      ],
      [
        0.24,
        0.575,
        -0.01
      ],
      [
        0.26,
        0.46,
        0.03
      ]
    ],
    "legs": [
      [
        -0.115,
        0.37,
        -0.07
      ],
      [
        -0.143,
        0.21,
        -0.07
      ],
      [
        -0.155,
        0.07,
        -0.085
      ],
      [
        0.09,
        0.37,
        -0.07
      ],
      [
        0.132,
        0.21,
        -0.07
      ],
      [
        0.146,
        0.07,
        -0.085
      ]
    ]
  },
  "U17": {
    "hash": "91043588ac1e2dd3518ad87a0aa74e6f9aaa0e594133fe808f3785f5b8462b6d",
    "center": -0.015,
    "hip": 0.455,
    "chest": 0.64,
    "head": 0.82,
    "z": 0,
    "headStart": 0.77,
    "headEnd": 0.86,
    "shoulder": 0.75,
    "arms": [
      [
        -0.145,
        0.75,
        0
      ],
      [
        -0.218,
        0.57,
        0.01
      ],
      [
        -0.25,
        0.42,
        0.045
      ],
      [
        0.13,
        0.75,
        0
      ],
      [
        0.2,
        0.56,
        0.01
      ],
      [
        0.226,
        0.4,
        0.045
      ]
    ],
    "legs": [
      [
        -0.1,
        0.425,
        0.02
      ],
      [
        -0.128,
        0.24,
        0.02
      ],
      [
        -0.157,
        0.075,
        0.01
      ],
      [
        0.078,
        0.425,
        0.02
      ],
      [
        0.113,
        0.24,
        0.02
      ],
      [
        0.14,
        0.075,
        0.01
      ]
    ]
  },
  "U18": {
    "hash": "f2387dd94b08c90338e40567ec8b9069643cadb2deaa1c87f928596b9f239ceb",
    "center": 0,
    "hip": 0.44,
    "chest": 0.63,
    "head": 0.84,
    "z": -0.015,
    "headStart": 0.79,
    "headEnd": 0.88,
    "shoulder": 0.79,
    "arms": [
      [
        -0.19,
        0.785,
        -0.015
      ],
      [
        -0.28,
        0.62,
        0.01
      ],
      [
        -0.292,
        0.43,
        0.025
      ],
      [
        0.19,
        0.785,
        -0.015
      ],
      [
        0.27,
        0.6,
        0.01
      ],
      [
        0.28,
        0.43,
        0.045
      ]
    ],
    "legs": [
      [
        -0.12,
        0.41,
        -0.015
      ],
      [
        -0.15,
        0.23,
        -0.015
      ],
      [
        -0.165,
        0.075,
        -0.04
      ],
      [
        0.12,
        0.41,
        -0.015
      ],
      [
        0.15,
        0.23,
        -0.015
      ],
      [
        0.165,
        0.075,
        -0.04
      ]
    ]
  },
  "U19": {
    "hash": "51bd590323e549a4eff0135b6f89241ca0e7ba5c0a54bbfac1aae793ee6f55fb",
    "center": 0,
    "hip": 0.445,
    "chest": 0.64,
    "head": 0.79,
    "z": 0.025,
    "headStart": 0.73,
    "headEnd": 0.81,
    "shoulder": 0.7,
    "arms": [
      [
        -0.13,
        0.715,
        0.025
      ],
      [
        -0.2,
        0.55,
        0.03
      ],
      [
        -0.216,
        0.39,
        0.06
      ],
      [
        0.135,
        0.715,
        0.025
      ],
      [
        0.219,
        0.6,
        0.07
      ],
      [
        0.24,
        0.61,
        0.156
      ]
    ],
    "legs": [
      [
        -0.095,
        0.415,
        0.015
      ],
      [
        -0.13,
        0.235,
        0.015
      ],
      [
        -0.15,
        0.075,
        -0.01
      ],
      [
        0.095,
        0.415,
        0.015
      ],
      [
        0.13,
        0.235,
        0.015
      ],
      [
        0.15,
        0.075,
        -0.01
      ]
    ]
  },
  "U20": {
    "hash": "b8e5c59e07970ae868b2737c4b1fc8e62c4e460cf807461700a6bcc2c3e7bbd3",
    "center": 0.015,
    "hip": 0.405,
    "chest": 0.61,
    "head": 0.82,
    "z": -0.015,
    "headStart": 0.765,
    "headEnd": 0.855,
    "shoulder": 0.755,
    "arms": [
      [
        -0.14,
        0.745,
        -0.01
      ],
      [
        -0.215,
        0.57,
        0.005
      ],
      [
        -0.24,
        0.41,
        0.06
      ],
      [
        0.158,
        0.745,
        -0.01
      ],
      [
        0.23,
        0.645,
        0.03
      ],
      [
        0.12,
        0.66,
        0.155
      ]
    ],
    "legs": [
      [
        -0.095,
        0.37,
        -0.01
      ],
      [
        -0.14,
        0.215,
        -0.01
      ],
      [
        -0.16,
        0.07,
        -0.035
      ],
      [
        0.11,
        0.37,
        -0.01
      ],
      [
        0.145,
        0.215,
        -0.01
      ],
      [
        0.17,
        0.07,
        -0.035
      ]
    ]
  }
}
assert unit in profiles
cfg=profiles[unit]
assert digest(src)==cfg["hash"], "Unreviewed or changed wave 3 source"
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
# Masks fitted against each actual front/side vertex cloud and WebGL render.
# Forward +Z; fixed backpack attachments override head/limb blending.
if unit=="U13":
    rigid((z<-.078)&(y>.58),1)
    rigid((x<-.05)&(x>-.105)&(y>.79)&(z<.025),1)
    baton=(x<-.14)&(y<.44)&(y>.22);rigid(baton,5)
    rigid((x>.105)&(y>.58)&(y<.72)&(z>.05),8)
elif unit=="U14":
    # Both coil towers, backpack and shared two-handed magnetic tool.
    rigid(((z<-.095)&(y>.56))|((np.abs(x)>.14)&(y>.80)),1)
    hammer=(y>.39)&(y<.64)&(z>.06);rigid(hammer,1)
elif unit=="U15":
    # Antenna stalks extend beyond head; keep both attached to backpack.
    rigid((z<-.075)&(y>.60),1)
    rigid((np.abs(x)>.095)&(y>.87),1)
    rigid((x<-.09)&(y>.53)&(y<.71)&(z>.07),5)
    baton=(x>.17)&(y>.22)&(y<.46);rigid(baton,8)
elif unit=="U16":
    # Low detector shaft and side-mounted engineering case; two distinct grips.
    baton=(segdist([-.22,.49,.09],[-.25,.30,.215])<.09)&(x<-.11)&(y>.23)&(y<.54)
    other=(x>.17)&(y<.51)&(y>.25);rigid(baton,5);rigid(other,8)
    rigid((z<-.12)&(y>.52),1)
    rigid((y>.47)&(y<.72)&(z>.08)&(np.abs(x)<.16),1)
elif unit=="U17":
    rigid((z<-.07)&(y>.55)&(y<.87),1)
    other=(x>.165)&(y<.48)&(y>.23);rigid(other,8)
elif unit=="U18":
    # Vertical battery rails, cabling and projector must not follow head.
    rigid(((z<-.075)&(y>.52))|((np.abs(x)>.095)&(y>.88)&(z<.02)),1)
    baton=(x<-.21)&(y<.51)&(y>.33);rigid(baton,5)
    other=(x>.17)&(y<.47)&(y>.26);rigid(other,8)
elif unit=="U19":
    # Backpack repair boom extends above the head and to the rear.
    rigid((z<-.07)&(y>.56),1)
    rigid((x<-.10)&(y>.81)&(z<.04),1)
    baton=(x<-.165)&(y>.24)&(y<.46);rigid(baton,5)
    rigid((x>.14)&(y>.52)&(y<.73)&(z>.06),8)
elif unit=="U20":
    rigid((z<-.075)&(y>.54),1)
    rigid((x<-.055)&(x>-.14)&(y>.82)&(z<.035),1)
    baton=(x<-.17)&(y>.26)&(y<.47);rigid(baton,5)
    rigid((x>.06)&(y>.58)&(y<.72)&(z>.08),8)
    # Coat skirt follows the pelvis rather than individual swinging legs.
    rigid((y>.37)&(y<.49)&(np.abs(x-cx)<.17)&(z<.07),0)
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
    # Preserve fused gear and use controlled arm arcs. The two-hand
    # magnetic assembly is driven by chest and pelvis, not divergent wrists.
    if unit=="U14":
        angles[:,3:9]=0
    else:
        angles[:,3:9]*=.65
    if unit=="U16":
        angles[:,3:9]*=.55
    if unit in ("U13","U15","U19","U20") and name=="walk":
        angles[:,3:9]*=.35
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
# Weapon/role-specific beats. Small angular arcs respect the fused source mesh.
if unit=="U13":
    wind=pose(chest=[-2,-6,0],left_upper_arm=[-8,0,0],head=[0,-5,0])
    swing=pose(chest=[2,7,0],right_upper_arm=[-24,0,0],right_forearm=[-16,0,0],left_forearm=[-8,0,0])
    recovery=pose(chest=[1,2,0],right_upper_arm=[-9,0,0])
elif unit=="U14":
    wind=pose(chest=[4,-6,0],pelvis=[3,0,0])
    swing=pose(chest=[-9,7,0],head=[4,0,0],right_thigh=[-5,0,0],left_shin=[8,0,0])
    recovery=pose(chest=[-3,1,0])
elif unit=="U15":
    wind=pose(head=[8,0,0],right_forearm=[-10,0,0])
    swing=pose(chest=[2,5,0],right_forearm=[-16,0,0],left_upper_arm=[-22,0,0],left_forearm=[-10,0,0])
    recovery=pose(chest=[-2,0,0],left_upper_arm=[-6,0,0])
elif unit=="U16":
    wind=pose(chest=[9,-4,0],right_upper_arm=[-12,0,0])
    swing=pose(chest=[-6,5,0],right_upper_arm=[-18,0,0],right_forearm=[-8,0,0])
    recovery=pose(chest=[-1,1,0])
elif unit=="U17":
    wind=pose(chest=[3,-5,0],left_upper_arm=[-12,0,0])
    swing=pose(chest=[-4,7,0],left_upper_arm=[-28,0,0],left_forearm=[-18,0,0])
    recovery=pose(chest=[-1,2,0],left_upper_arm=[-9,0,0])
elif unit=="U18":
    wind=pose(chest=[3,-5,0],right_upper_arm=[-10,0,0])
    swing=pose(chest=[-7,6,0],right_upper_arm=[-24,0,0],right_forearm=[-14,0,0])
    recovery=pose(chest=[-2,1,0])
elif unit=="U19":
    wind=pose(head=[7,0,0],left_forearm=[-10,0,0])
    swing=pose(chest=[-5,6,0],right_upper_arm=[-21,0,0],right_forearm=[-12,0,0])
    recovery=pose(chest=[-2,1,0],right_upper_arm=[-7,0,0])
else:
    wind=pose(chest=[-3,-6,0],right_upper_arm=[-17,0,0],right_forearm=[-8,0,0])
    swing=pose(chest=[-7,5,0],right_upper_arm=[-32,0,0],right_forearm=[-14,0,0])
    recovery=pose(chest=[-2,2,0],right_upper_arm=[-12,0,0])
timing={"U13":[0,.10,.20,.30,.46],"U14":[0,.15,.28,.40,.62],"U15":[0,.12,.24,.34,.50],"U16":[0,.13,.23,.34,.52],"U17":[0,.11,.24,.35,.52],"U18":[0,.13,.25,.38,.57],"U19":[0,.14,.26,.38,.56],"U20":[0,.09,.18,.28,.44]}[unit]
add("attack",timing,[N,wind,swing,recovery,N])
guard=pose(chest=[4,0,0],head=[-4,0,0],left_upper_arm=[-25,0,5],left_forearm=[-16,0,0],left_hand=[4,0,0],right_thigh=[-4,0,0],left_thigh=[-4,0,0],right_shin=[8,0,0],left_shin=[8,0,0])
add("guard",[0,.16,.36],[N,guard,guard])
add("hit",[0,.065,.14,.24],[N,pose(chest=[-9,-5,2],head=[-8,3,0],right_upper_arm=[8,0,0],left_upper_arm=[6,0,0]),pose(chest=[-3,-2,0]),N])
add("dodge",[0,.09,.20,.36],[N,pose(pelvis=[5,0,-10],chest=[2,0,-5],right_thigh=[-14,0,0],right_shin=[19,0,0],left_thigh=[-10,0,0],left_shin=[13,0,0],left_upper_arm=[-15,0,0]),pose(pelvis=[3,0,-4],chest=[2,0,0]),N])
def amplified(p,factor):
    return {k:[v*factor for v in xyz] for k,xyz in p.items()}
add("critical",[0,.15,.30,.45,.68],[N,amplified(wind,1.15),amplified(swing,1.35),recovery,N])
add("heal",[0,.18,.48,.8],[N,pose(chest=[-3,0,0],head=[-7,0,0],right_forearm=[-22,0,0],left_forearm=[-6,0,0]),pose(chest=[-2,0,0],head=[-3,0,0]),N])
add("death",[0,.15,.42,.8],[N,pose(pelvis=[-12,0,-7],chest=[-10,0,0],head=[7,0,0],right_thigh=[-14,0,0]),pose(pelvis=[-52,0,-17],chest=[-7,0,0],right_upper_arm=[10,0,-10],left_upper_arm=[10,0,10]),pose(pelvis=[-83,0,-12],chest=[-6,0,0],head=[9,0,0],right_upper_arm=[8,0,-13],left_upper_arm=[7,0,12])],True)
crouch=pose(pelvis=[5,0,0],chest=[6,0,0],head=[-5,0,0],right_thigh=[-14,0,0],left_thigh=[-14,0,0],right_shin=[24,0,0],left_shin=[24,0,0],left_upper_arm=[-12,0,0])
add("deploy",[0,.17,.48,.7],[crouch,crouch,pose(chest=[-3,0,0],head=[3,0,0]),N])
add("retreat",[0,.16,.36,.58],[N,pose(chest=[0,-12,0],head=[0,-14,0],left_upper_arm=[-8,0,0]),pose(right_thigh=[13,0,0],left_thigh=[-14,0,0],left_shin=[10,0,0]),N])
# Control/support skill presentation respects the actual carried equipment.
if unit in ("U13","U15","U19","U20"):
    cast=pose(head=[8,0,0],chest=[2,0,0],left_forearm=[-10,0,0],right_forearm=[-8,0,0])
    release=pose(head=[-4,0,0],chest=[-4,6,0],left_upper_arm=[-16,0,0],right_upper_arm=[-15,0,0])
elif unit=="U14":
    cast=pose(chest=[5,-5,0],head=[2,0,0],pelvis=[3,0,0])
    release=pose(chest=[-12,7,0],pelvis=[-3,0,0],right_shin=[10,0,0],left_shin=[10,0,0])
elif unit=="U16":
    cast=pose(chest=[11,0,0],right_forearm=[-12,0,0])
    release=pose(chest=[-5,6,0],right_upper_arm=[-17,0,0])
elif unit=="U17":
    cast=pose(head=[5,0,0],chest=[4,-3,0],left_upper_arm=[-14,0,0],left_forearm=[-12,0,0])
    release=pose(chest=[-3,5,0],left_upper_arm=[-32,0,0],left_forearm=[-18,0,0])
else:
    cast=pose(chest=[4,-4,0],right_upper_arm=[-12,0,0],right_forearm=[-10,0,0])
    release=pose(chest=[-6,6,0],right_upper_arm=[-28,0,0],right_forearm=[-16,0,0])
add("cast",[0,.18,.42],[N,cast,cast])
add("skill",[0,.14,.32,.62],[cast,release,recovery,N])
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
report=dict(sourceSha256=digest(src),sha256=digest(out),bytes=len(out),triangles=len(ind),vertices=len(p),bones=B,clips=motions,sourceBufferPreserved=True,originalUVsAndMapsPreserved=True,orientation="+X to +Z",height=float(np.ptp(p[:,1])),groundY=float(p[:,1].min()),shieldVertices=int(shield.sum()),batonVertices=int(baton.sum()),weightSumMaxError=float(abs(weight.sum(1)-1).max()),weightRefinement="welded triangle adjacency, 30 steps, rigid hand interiors locked",weldedVertices=int(len(wp)),lockedEquipmentCoreVertices=int(core.sum()),rigProfile=unit,pivots=piv.tolist(),status="wave 3: source-specific candidate; visual review pending",approved=False,deployed=False)
args.output.with_suffix(".json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report))
