"""Build CORIUM's original field sprite. No recordings or external services.

Run from the repository root with NumPy, SciPy and ffmpeg (libmp3lame).
Times in the Howler sprite table are integer milliseconds, including padding.
"""
import hashlib
import json
from pathlib import Path
import re
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

RATE = 32000
ROOT = Path(__file__).resolve().parents[2]
ASSET = 'dist/assets/audio/sfx/field-foley.mp3'
rng = np.random.default_rng(160415)


def noise(t, low, high):
    v = sosfilt(butter(2, [low, high], 'bandpass', fs=RATE, output='sos'), rng.standard_normal(len(t)))
    return v / (np.std(v) + 1e-9)


def envelope(t, start, rise, decay):
    d = np.maximum(0., t-start)
    return (1-np.exp(-d/rise))*np.exp(-d/decay)


def wash(t, start, rise, decay, low, high):
    return noise(t, low, high)*envelope(t, start, rise, decay)


def modes(t, start, frequencies, decay):
    # A set of inharmonic modes with high partials dying out first.
    d = np.maximum(0., t-start)
    x = np.zeros_like(t)
    for i, f in enumerate(frequencies):
        x += np.sin(2*np.pi*d*f*rng.uniform(.977, 1.023))*envelope(t, start, .0006, decay/(1+i*.27))/(1+i*.23)
    return x


def debris(t, start, count, spread, hard):
    x = np.zeros_like(t)
    for i in range(count):
        a = rng.random()**1.65
        f = rng.uniform(490, 1950) if hard else rng.uniform(160, 750)
        u = start+spread*a
        x += (1-.78*a)*rng.uniform(.22,.81)*(
            wash(t, u, .0004, .005, f, 5700) + .63*modes(t, u, [f, 1.61*f, 2.32*f], .028 if hard else .012))
    return x


def space(x, duration, gain):
    # Offline early reflections and diffuse, dark decay in the same space.
    t = np.arange(len(x))/RATE
    ir = noise(t, 105, 2600)*envelope(t,.022,.012,duration)
    ir *= gain/np.linalg.norm(ir)
    for d, a in ((.016,.16),(.031,-.12),(.066,.094),(.105,.063)):
        ir[int(d*RATE)] += a
    return x+fftconvolve(x,ir)[:len(x)]


def sound(name, ms, take):
    t = np.arange(ms*RATE//1000)/RATE
    def air(a,r,d,lo,hi):
        return wash(t,a,r,d,lo,hi)
    def weight(a, f=92, d=.084):
        return (modes(t,a,[f,f*1.49,f*2.31,f*3.91],d)
                +.92*air(a,.001,d*.81,f*.7,411)+.6*air(a,.0004,.013,640,4200))
    def metal(a):
        return (.56*modes(t,a,[392,627,951,1567,2314,3794],.078)
                +air(a,.0004,.011,1000,6400)+.39*air(a,.001,.046,440,2120))
    if name=='body':
        x=weight(.001,109+take*8)+.44*weight(.017,169,.036)+.25*debris(t,.008,6,.088,False)
    elif name=='plate':
        x=.87*weight(.001,140,.052)+metal(.001)+.5*metal(.033+take*.01)
    elif name=='crack':
        x=1.18*air(.001,.00025,.016,132,4860)+.85*weight(.002,118,.057)+.35*metal(.057)
        x+=.28*air(.036,.004,.076,180,1360)
    elif name=='cut':
        x=air(0,.027,.052,190,1510)+.44*air(.019,.008,.033,1000,5200)+.65*air(.029,.024,.057,80,391)
    elif name=='sweep':
        x=air(0,.077,.108,79,420)+.61*air(.056,.024,.084,200,1280)+.17*air(.081,.02,.09,1260,5200)
    elif name=='rise':
        x=(noise(t,70,280)+.45*noise(t,350,1530)+.13*noise(t,2020,5100))*np.sin(np.pi*(t/t[-1])**2)**1.65
    elif name=='latch':
        x=metal(.001)+.54*metal(.052)+.81*weight(.087,154,.065)+.39*air(.006,.019,.043,275,970)
    elif name=='links':
        x=.65*metal(.003)+.97*debris(t,.016,22,.26,True)+.58*metal(.171)
    elif name=='rock':
        x=weight(.003,132,.095)+debris(t,.014,27,.33,False)+.43*air(.029,.027,.119,140,1120)
    elif name=='bark':
        x=weight(.003,191,.063)+.77*debris(t,0,29,.24,False)+.61*air(.039,.012,.098,349,2800)
    elif name=='leaves':
        x=.68*air(.006,.054,.14,252,1560)+.6*air(.086,.026,.14,120,511)+.24*air(.048,.053,.15,2100,6120)
        x+=.085*debris(t,.033,32,.39,True)
    elif name=='choir':
        x=air(.005,.094,.204,131,312)+.47*air(.038,.071,.181,385,803)
        for f in [146,219,294,441,588]:
            x+=.17*air(.023,.093,.24,f*.98,f*1.02)
    elif name=='bronze':
        x=.75*weight(.002,82,.135)+.39*metal(.002)+.78*modes(t,.008,[139,246,313,515,744,1097],.32)
    elif name=='jet':
        x=.92*air(0,.15,.32,55,263)+.69*air(.086,.115,.25,155,954)+.27*air(.28,.07,.167,900,3780)
        x+=.4*air(.34,.008,.21,66,415)
    elif name=='engine':
        x=.95*air(.003,.075,.22,54,350)+.64*air(.012,.067,.236,221,828)+.23*air(.09,.08,.16,611,2904)
        x*=1+.16*np.sin(2*np.pi*(22*t+17*t*t))
    elif name=='blast':
        x=1.26*weight(.001,64,.17)+1.19*air(.002,.0004,.061,93,2130)+.29*air(.003,.0003,.049,1803,6740)
        for delay in [.033,.082,.141]:
            x+=.72*weight(delay,rng.uniform(62,99),.14)
        x+=.69*air(.018,.02,.31,53,394)+.33*debris(t,.058,32,.51,False)
    elif name=='rumble':
        x=air(.004,.041,.28,45,179)+.74*air(.07,.032,.24,144,455)+.23*air(.014,.015,.17,511,1610)
    elif name=='cloth':
        x=air(.001,.013,.06,205,1330)+.4*air(.046,.007,.044,744,3880)+.52*air(.013,.004,.058,72,389)
    else:
        raise ValueError(name)
    x=space(x,ms*.00012,.27 if ms>500 else .14)
    x=sosfilt(butter(2,42,'highpass',fs=RATE,output='sos'),x)
    # Controlled crest factor; retain audibility through a phone speaker.
    x=np.tanh(.61*x/(np.percentile(abs(x),98.5)+1e-7))
    x*=np.clip((t[-1]-t)/.046,0,1)*np.clip(t/.001,0,1)
    return x*(.69/np.max(abs(x)))


def main():
    index, data, offset = {}, [], 0
    for name,ms,count in [
        ('body',327,4),('plate',383,3),('cut',314,3),('crack',387,3),
        ('cloth',309,2),('sweep',490,1),('rise',253,1),('latch',400,2),
        ('links',440,1),('rock',571,2),('bark',518,1),('leaves',660,1),
        ('choir',926,1),('bronze',1180,1),('jet',1330,1),('engine',848,1),
        ('blast',1280,1),('rumble',1136,1)]:
        index[name]=[]
        for n in range(count):
            index[name].append([offset,ms])
            data.extend([sound(name,ms,n),np.zeros(RATE*85//1000)])
            offset+=ms+85
    path=ROOT/ASSET
    path.parent.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(RATE),'-ac','1',
                    '-i','pipe:0','-map_metadata','-1','-c:a','libmp3lame','-b:a','96k',str(path)],
                   check=True,input=np.concatenate(data).astype('<f4').tobytes())
    script=ROOT/'dist/territos/v17/sound.js'
    body,n=re.subn(r'  const fieldIndex=.*?;','  const fieldIndex='+json.dumps(index,separators=(',',':'))+';',script.read_text())
    assert n==1
    script.write_text(body)
    ledger=ROOT/'design/asset-provenance.json'
    registry=json.loads(ledger.read_text())
    group=next(g for g in registry['groups'] if g['id']=='field-foley')
    before=group['sha256'][ASSET]
    after=hashlib.sha256(path.read_bytes()).hexdigest()
    ledger.write_text(ledger.read_text().replace(before,after))
    print(offset, path.stat().st_size, after)


if __name__=='__main__':
    main()
