"""Reusable water/foam and mine light pilot on exact v017 artwork; no gameplay changes."""
from pathlib import Path
import sys,json,hashlib,zipfile,io,math
import numpy as np
from PIL import Image,ImageOps,ImageDraw
from scipy.ndimage import gaussian_filter,binary_propagation
src,out=Path(sys.argv[1]),Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
z=zipfile.ZipFile(src) if src.is_file() else None
read=(lambda n:z.read(n)) if z else (lambda n:(src/n).read_bytes())
m=json.loads(read('manifest.json'));assert m['kind']=='coastal-master-floor-v017-review-only'
for n,h in m['files'].items():assert hashlib.sha256(read(n)).hexdigest()==h,n
assert m['grid_contract']['cells']==64 and m['props_byte_identical']
def im(n):return Image.open(io.BytesIO(read(n))).convert('RGBA')
N=24;W=560;H=400;T=192;DUR=4000;TAU=math.tau
# Seamless animated, world-space modulation; discrete 24 temporal samples.
Y,X=np.indices((T,T),dtype=np.float32);u=X/T*TAU;v=Y/T*TAU
waves=[];atlas=Image.new('RGBA',(T*6,T*4))
for i in range(N):
    t=TAU*i/N
    a=np.sin(3*u+10*v-t+1.45*np.sin(2*u-v+t)+.55*np.sin(5*u+3*v-2*t))
    b=np.sin(7*u-13*v+2*t+1.20*np.sin(v+2*u-t))
    c=np.sin(5*u+4*v+t+.65*np.sin(3*u-5*v));breaks=np.clip(.57+.24*np.sin(6*u+3*v-t)+.19*np.sin(3*u-5*v+2*t),0,1)
    w=(.56*a+.25*b+.19*c);crest=np.maximum(0,(w-.20))*breaks
    ar=np.empty((T,T,4),np.uint8)
    ar[:,:,:3]=np.where((w>=0)[:,:,None],np.array([101,188,188]),np.array([3,36,61]))
    ar[:,:,3]=np.clip(np.round((np.where(w>=0,crest*64,np.abs(w)*21))/3)*3,0,76).astype(np.uint8)
    waves.append(ar);atlas.alpha_composite(Image.fromarray(ar,'RGBA'),((i%6)*T,(i//6)*T))
atlas.save(out/'water-waves.webp',lossless=True,method=6)
shore={s:sorted([[v['t'],v['waterline_outward_distance']] for v in m['coast_remodel']['beach_transects'] if v['site']==s]) for s in 'ABCD'}
assert sum(map(len,shore.values()))==16
for name in ['coastal-props.webp','prop-atlas.json','corium-glow.webp','stage-layouts.json','grid-contract.json','surface-profile.json']+[f'terrain-{i:02d}.webp' for i in range(4)]:
    (out/name).write_bytes(read(name))
props=im('coastal-props.webp');glow=im('corium-glow.webp');meta=json.loads(read('prop-atlas.json'))['assets'];stage=m['stage_layouts']['stages'][0];heights=m['height_px']
YY,XX=np.indices((H,W),dtype=np.float32);water_z=-1.03*42*math.sqrt(2)*math.cos(math.asin(23/42))
frames=[];checks=[]
for turn in range(4):
    a=turn*TAU/4;c,s=math.cos(a),math.sin(a)
    land=im(f'terrain-{turn:02d}.webp');clean=np.asarray(land)
    sea=ImageOps.mirror(im('sea-overview.png' if turn==0 else f'sea-view-{turn:02d}.png')).resize((W,H),Image.Resampling.NEAREST)
    b=np.asarray(sea)[:,:,:3].astype(np.float32);rgb=clean[:,:,:3].astype(np.float32)
    # The sea render resolves the portion of the underlying mesh submerged
    # by the real water plane. Only water-colored pixels connected to the
    # exterior are eligible; protect all tactical land and all rock faces.
    delta=np.abs(b-rgb).mean(2)
    waterlike=(b[:,:,2]>b[:,:,0]+12)&(b[:,:,1]>b[:,:,0]+12)&(delta>8)
    outside=clean[:,:,3]<16
    water=binary_propagation(outside,mask=outside|waterlike)
    landmask=~water
    # Preserve the verified grid-free land pixels. Smooth ONLY
    # the existing sea colors to remove baked foam/wave grain from base.
    wt=gaussian_filter(water.astype(np.float32),3.2);den=np.maximum(wt,1e-5)
    base=np.stack([gaussian_filter(b[:,:,k]*water,3.2)/den for k in range(3)],-1)
    base[wt<1e-5]=[11,65,86];base=np.clip(base,0,255).astype(np.uint8)
    Image.fromarray(base).save(out/f'water-base-{turn:02d}.webp',lossless=True,method=6)
    Image.fromarray((landmask*255).astype(np.uint8)).save(out/f'land-mask-{turn:02d}.png')
    # Native 42:23 projection, at sea plane, not the tactical plane.
    vx=(2*(XX+.5)-560)/42;vy=(2*(YY+.5)-400+water_z)/23
    x=((c+s)*vx+(c-s)*vy)/2;y=((s-c)*vx+(c+s)*vy)/2
    wx=(np.floor(x/8*T).astype(int))%T;wy=(np.floor(y/8*T).astype(int))%T
    shores=[]
    for site,(t,d) in {'A':(-x,y-4),'B':(y,x-4),'C':(x,-y-4),'D':(-y,-x-4)}.items():
        ts,ds=np.array(shore[site]).T;dd=d-np.interp(t,ts,ds);fade=np.clip(np.minimum(t-ts[0],ts[-1]-t)/.27,0,1)
        shores.append((t,dd,fade))
    def project(xx,yy,zz):return (280+21*(xx*(c+s)+yy*(s-c)),200+11.5*(xx*(c-s)+yy*(c+s))-zz/2)
    objects=[]
    for kind,key in [('mine','mines'),('obstacle','obstacles')]:
        for j,(ix,iy) in enumerate(stage[key]):
            p=project(ix-3.5,iy-3.5,heights[iy][ix]);f=meta[f'{kind}-{j%3:02d}']['frames'][2*turn%8];rx,ry,rw,rh=f['rect'];sprite=props.crop((rx,ry,rx+rw,ry+rh));xy=(round(p[0]-36),round(p[1]-50));objects.append((p,sprite,xy,kind,j))
    objects.sort(key=lambda v:v[0][1]);original_land=np.asarray(sea).copy()
    # Use the grid-free verified native terrain, then draw the independent
    # planar grid at the output resolution. Avoid nearest-sampling 1px lines.
    board=Image.new('L',(W,H));bd=ImageDraw.Draw(board)
    bd.polygon([project(x,y,0) for x,y in ((-4,-4),(4,-4),(4,4),(-4,4))],fill=255)
    boardmask=(np.asarray(board)>0)&landmask
    original_land[boardmask,:3]=clean[boardmask,:3]
    visible=original_land.copy();visible[:,:,3]=(landmask*255).astype(np.uint8)
    Image.fromarray(visible,'RGBA').save(out/f'visible-land-{turn:02d}.webp',lossless=True,method=6)
    overlay=Image.new('RGBA',(W,H));d=ImageDraw.Draw(overlay)
    for k in range(9):
        q=k-4
        d.line([project(q,-4,0),project(q,4,0)],fill=(40,46,30,115),width=1)
        d.line([project(-4,q,0),project(4,q,0)],fill=(40,46,30,115),width=1)
    viewframes=[]
    for i in range(N):
        q=waves[i][wy,wx];alpha=q[:,:,3:4].astype(np.float32)/255
        color=base*(1-alpha)+q[:,:,:3]*alpha
        # Broken wave crests travel shoreward, then dissolve. Only the
        # measured beach intervals are used; no invented headland paths.
        fo=np.zeros((H,W),np.float32)
        for t,dd,fade in shores:
            for offset in (0,.5):
                phase=(i/N+offset)%1;pos=.45-.41*phase
                band=np.maximum(0,1-np.abs(dd-pos-.035*np.sin(t*8+TAU*phase))/.060)
                broken=np.clip((np.sin(t*17+TAU*phase)+.55*np.sin(t*32-TAU*phase)+.45)*.7,0,1)
                fo=np.maximum(fo,band*fade*broken*math.sin(math.pi*phase)*.72*(dd>0))
        fo*=water;fo=np.round(fo*12)/12
        color=color*(1-fo[:,:,None])+np.array([202,238,225])*fo[:,:,None]
        ar=original_land.copy();ar[water,:3]=np.clip(color,0,255).astype(np.uint8)[water]
        assert np.array_equal(ar[landmask],original_land[landmask])
        bg=Image.fromarray(ar,'RGBA');bg.alpha_composite(overlay)
        for p,sprite,xy,kind,j in objects:
            if kind=='mine':
                k=(int(i*16/N)+j*2)%8;bg.alpha_composite(glow.crop((72*k,0,72*(k+1),72)),xy)
            bg.alpha_composite(sprite,xy)
            if kind=='mine':
                light=Image.new('RGBA',bg.size);d=ImageDraw.Draw(light)
                # One soft moving mote per deposit, plus small crown glint.
                phase=(i/N+j*.31)%1;fade=math.sin(math.pi*phase)**2
                px=round(p[0]+math.sin(TAU*phase+j)*5);py=round(p[1]-13-11*phase)
                d.point((px,py),fill=(235,200,255,round(180*fade)))
                bg.alpha_composite(light)
        viewframes.append(bg.convert('RGB'))
    viewframes[0].resize((1120,800),Image.Resampling.NEAREST).save(out/f'motion-view-{turn:02d}.png')
    if turn==2:frames=viewframes
    checks.append({'turn':turn,'visible_land_pixels':int(landmask.sum()),'water_pixels':int(water.sum()),'preserved_land_before_grid_and_fx':True,'unique_frames':len({hashlib.sha256(f.tobytes()).hexdigest() for f in viewframes})})
assert len(frames)==N and all(c['unique_frames']==N for c in checks)
# Pixel-resolution loop; separate full-res still for inspection.
frames=[f.resize((840,600),Image.Resampling.NEAREST) for f in frames]
frames[0].save(out/'coastal-motion.gif',save_all=True,append_images=frames[1:],duration=[170 if i%3 else 160 for i in range(N)],loop=0,optimize=False,disposal=2)
report={'source_run':47612069193,'source_commit':'48a82eed13a51cdd86f53807d5a81a8235479fad','source_manifest_sha256':hashlib.sha256(read('manifest.json')).hexdigest(),'grid':[8,8],'cells':64,'water':{'atlas':'water-waves.webp','frames':N,'frame_size':[T,T],'columns':6,'world_period':8,'loop_ms':DUR,'base_and_visibility_masks':'four fixed views; derived from actual sea and clean terrain renders, with visible-land layers'},'foam':{'samples':shore,'source':'16 measured v013 beach transects, linear interpolation only inside measured intervals','loop_ms':DUR},'mine':{'atlas':'corium-glow.webp','frames':8,'loop_ms':2000,'placement':'existing stage coordinates'},'checks':checks,'terrain_and_props_unchanged':True,'vegetation':'static baked foliage; separation and wind rig deferred','scope':'working offline animation pilot, four fixed review views; not PixiJS integration, no live deployment'}
for name in ['coastal-props.webp','prop-atlas.json','corium-glow.webp','stage-layouts.json','grid-contract.json','surface-profile.json']+[f'terrain-{i:02d}.webp' for i in range(4)]:assert hashlib.sha256((out/name).read_bytes()).hexdigest()==m['files'][name]
names=['water-waves.webp','coastal-motion.gif','coastal-props.webp','prop-atlas.json','corium-glow.webp','stage-layouts.json','grid-contract.json','surface-profile.json']+[name for i in range(4) for name in [f'terrain-{i:02d}.webp',f'water-base-{i:02d}.webp',f'land-mask-{i:02d}.png',f'visible-land-{i:02d}.webp',f'motion-view-{i:02d}.png']]
report['files']={n:hashlib.sha256((out/n).read_bytes()).hexdigest() for n in names}
(out/'motion-manifest.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,ensure_ascii=False))
