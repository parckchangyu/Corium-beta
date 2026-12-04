"""Master the five complete Artlist performances at native speed, using local source files."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
from master_artlist import RATE, PCM, decode, ffmpeg, volume

tracks=[('beyond-the-unknown','Beyond the Unknown',100),('violet-horizon','Violet Horizon',105),
        ('red-machinery','Red Machinery',125),('living-resonance','Living Resonance',95),
        ('beneath-the-core','Beneath the Core',115)]
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def master(src,dest,title,menu,bpm):
    # Remove inaudible lead/tail only, keeping 45 ms of breathing room.
    raw=decode(['-i',str(src),'-af','highpass=f=28'])
    nb=len(raw)//882
    blocks=raw[:nb*882].reshape(nb,882,2)
    audible=np.flatnonzero(np.mean(blocks**2,axis=(1,2))>10**(-55/10))
    start=max(0,int(audible[0]*882-.045*RATE));end=min(len(raw),int((audible[-1]+1)*882+.045*RATE))
    pcm=raw[start:end].copy()
    overlap=round(RATE*min(.32,60/bpm*(.25 if menu else .5)))
    phase=np.linspace(0,np.pi/2,overlap,dtype=np.float32)[:,None]
    pcm[:overlap]=pcm[:overlap]*np.sin(phase)+pcm[-overlap:]*np.cos(phase)
    samples=pcm[:-overlap].tobytes();desired=-20 if menu else -21
    loud,peak=volume([*PCM,'-i','pipe:0'],samples)
    gain=min(desired-loud,-2.7-peak)
    ffmpeg([*PCM,'-i','pipe:0','-map_metadata','-1','-af',f'volume={gain:.4f}dB',
            '-c:a','aac','-b:a','128k','-ar',str(RATE),'-ac','2','-metadata','title='+title,
            '-movflags','+faststart',str(dest)],samples)
    integrated,truepeak=volume(['-i',str(dest)])
    duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nk=1:nw=1',str(dest)]))
    assert -22<=integrated<=-19 and truepeak<=-2 and 155<duration<185
    return dict(title=title,path='assets/audio/'+dest.name,seconds=round(duration,3),bytes=dest.stat().st_size,
                lufs=integrated,truePeakDbtp=truepeak,sourceSha256=sha(src),sha256=sha(dest),crossfadeSamples=overlap,
                trimStartSamples=start,trimEndSamples=len(raw)-end)
if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('input',type=Path);parser.add_argument('output',type=Path);parser.add_argument('report',type=Path)
    args=parser.parse_args();report=[]
    for i,(file,title,bpm) in enumerate(tracks):
        report.append(master(args.input/(file+'.master'),args.output/(file+'.m4a'),title,i==0,bpm))
        print(title,report[-1]['seconds'],report[-1]['lufs'],flush=True)
    args.report.write_text(json.dumps(report,indent=2)+'\n')
