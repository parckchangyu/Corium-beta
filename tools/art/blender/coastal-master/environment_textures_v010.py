"""Acquire real CC0 material scans, art-direct their value ranges, and preserve provenance.
No reference screenshot is sampled, traced or embedded.
"""
from pathlib import Path
from PIL import Image,ImageOps,ImageEnhance,ImageFilter
import numpy as np
import hashlib,json,subprocess,sys,urllib.parse,shutil
src,out=map(Path,sys.argv[1:3]);out.mkdir(parents=True,exist_ok=True)
tmp=out.parent/"polyhaven-downloads";tmp.mkdir(exist_ok=True)
assets={"rock":"rock_face_03","ledge":"aerial_rocks_02","sand":"dry_ground_rocks","grass":"sparse_grass"}
records=[]
def curl(url,path):
    subprocess.run(["curl","--fail","--location","--retry","3","--retry-all-errors","--connect-timeout","20","--max-time","90","--user-agent","CORIUM-Environment-Art/1.0","-o",str(path),url],check=True)
def fetch(asset,kind):
    path=tmp/(asset+"_"+kind+".jpg")
    api=tmp/(asset+".json")
    if not api.exists():
        try:curl("https://api.polyhaven.com/files/"+asset,api)
        except subprocess.CalledProcessError:api.write_text("{}")
    meta=json.loads(api.read_text())
    choices=meta.get(kind,{})
    desc=None
    for res in ("2k","1k","4k"):
        for ext in ("jpg","png"):
            candidate=choices.get(res,{}).get(ext)
            if isinstance(candidate,dict) and candidate.get("url"):
                desc=candidate;break
        if desc:break
    if desc is None:
        # Official CDN naming convention; verify content before use.
        desc={"url":f"https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/{asset}/{asset}_{kind}_2k.jpg"}
    url=desc["url"]
    assert urllib.parse.urlparse(url).hostname in {"dl.polyhaven.org","polyhaven.com","cdn.polyhaven.com"}
    curl(url,path)
    data=path.read_bytes()
    if desc.get("md5"):assert hashlib.md5(data).hexdigest()==desc["md5"],url
    with Image.open(path) as im:
        assert im.width>=512 and im.height>=512
        im.verify()
    records.append({"asset":asset,"map":kind,"source_url":url,"asset_page":"https://polyhaven.com/a/"+asset,"license":"CC0","sha256":hashlib.sha256(data).hexdigest(),"bytes":len(data)})
    return Image.open(path).convert("RGB").resize((1024,1024),Image.Resampling.LANCZOS)
def grade(im,stops,saturation=.16):
    # Keep the genuine shapes and fractures, but compress the photographic
    # color into a coherent painted game palette with decisive light/dark.
    ar=np.asarray(im,dtype=np.float32)/255
    lum=ar@np.array([.2126,.7152,.0722],dtype=np.float32)
    lo,hi=np.percentile(lum,[3,97]);v=np.clip((lum-lo)/max(.06,hi-lo),0,1)
    pos=np.array([s[0] for s in stops]);colors=np.array([s[1] for s in stops])
    rgb=np.stack([np.interp(v,pos,colors[:,c]) for c in range(3)],axis=-1)
    rgb=rgb+(ar-lum[:,:,None])*255*saturation
    return Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=1.1,percent=55,threshold=3))
rock_colors=[(0,(44,42,41)),(.22,(71,66,61)),(.50,(107,99,87)),(.74,(150,138,117)),(1,(198,180,149))]
ledge_colors=[(0,(42,44,42)),(.25,(67,70,59)),(.52,(112,110,87)),(.78,(157,147,113)),(1,(198,181,143))]
sand_colors=[(0,(98,82,49)),(.25,(130,112,66)),(.54,(168,149,88)),(.80,(193,175,112)),(1,(218,198,142))]
grass_colors=[(0,(39,51,24)),(.23,(60,78,32)),(.52,(98,116,48)),(.77,(144,153,65)),(1,(184,181,91))]
for key,asset in assets.items():
    im=fetch(asset,"diff")
    palette={"rock":rock_colors,"ledge":ledge_colors,"sand":sand_colors,"grass":grass_colors}[key]
    grade(im,palette).save(out/f"art-{key}.png")
    height=fetch(asset,"disp").convert("L")
    ImageOps.autocontrast(height,cutoff=2).save(out/f"height-{key}.png")
# The old coverage mask is only a grass/earth blend weight, not visible art.
Image.open(src/"art-cover.png").convert("L").resize((1024,1024),Image.Resampling.LANCZOS).save(out/"art-cover.png")
Image.open(out/"art-rock.png").point(lambda p:int(p*.52)).save(out/"art-wet.png")
(out/"art-source-manifest.json").write_text(json.dumps({"sources":records,"license":"https://polyhaven.com/license","method":"CC0 scans graded to a warm olive and slate game palette; actual displacement maps used as bump only","resolution":[1024,1024]},indent=2)+"\n")
print("Four authentic surface scans with color and relief maps prepared",flush=True)
