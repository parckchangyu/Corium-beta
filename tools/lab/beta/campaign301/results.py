"""Compare the two planning orders as one pair, with an independent check of each game's inputs."""
from pathlib import Path
import sys
import statistics
import math
import hashlib
import json
from collections import defaultdict, Counter

def engine(root):
    p=Path(root)
    src=(p/'campaign-study.js').read_text()
    shell=(p/'territos/v17/shell.js').read_text()
    a=shell.index('const CampaignMissions=')
    block=shell[a:shell.index('function launchCampaign()',a)]
    src=src.replace('"engineVersion":"1.743"','"engineVersion":"1.742"')
    return hashlib.sha256((src+'\n;'+block).encode()).hexdigest()

def check(data, before, after):
    assert data['shards']==16 and data['variants']==['base','candidate']
    assert [engine(before),engine(after)]==data['digests']
    expected={}
    for f in range(4):
        for s in range(1,21):
            n=256 if s%5==4 or f==0 and 11<=s<=13 else 64 if 11<=s<=13 else 16
            for i in range(n):
                loc=(i%16+i//16+s+f)%4
                seed=80400000+(i*80+f*20+s-1)*4
                expected[seed]=(f,s,loc)
    groups=defaultdict(list)
    seen=set()
    assert len(data['data'])==2*len(expected)
    for f,s,loc,seed,order,old,new in data['data']:
        assert expected[seed]==(f,s,loc) and order in (0,1) and (seed,order) not in seen
        seen.add((seed,order))
        for g in [old,new]:
            assert g[0] in (0,1,2) and g[1]>0 and all(math.isfinite(x) for x in g[:6])
        key='UBAM'[f]
        labels=[key+str(s)]
        if 11<=s<=13 and f==0:
            labels+=['union-forest']
        elif s%5==4:
            labels+=[key+'-convoy']
        else:
            assert new==old, (seed,old,new)
            labels+=['controls']
        if s%5==0:
            labels+=['boss']
        for label in labels:
            groups[label].append((seed,loc,order,old,new))
    return groups

def stats(rows):
    changes=defaultdict(list)
    totals=[Counter(),Counter()]
    for seed,loc,order,a,b in rows:
        changes[seed].append(int(b[0]==0)-int(a[0]==0))
        for group,g in zip(totals,[a,b]):
            group.update(win=int(g[0]==0),draw=int(g[0]==2),deposit=g[4],enemyDeposit=g[5],ore=int(g[0]==0 and g[6]=='ore-goal'),spent=g[2])
    assert all(len(v)==2 for v in changes.values())
    assert len(set(Counter(r[1] for r in rows).values()))==1
    delta=[50*sum(v) for v in changes.values()]
    d=statistics.mean(delta)
    half=1.96*statistics.stdev(delta)/math.sqrt(len(delta))
    rates=[100*t['win']/len(rows) for t in totals]
    return [len(rows),*rates,d,d-half,d+half,sum(t['draw'] for t in totals),*[t['deposit']/len(rows) for t in totals],*[t['enemyDeposit']/len(rows) for t in totals]]

if __name__=='__main__':
    _,summary,before,after=sys.argv
    data=json.loads(Path(summary).read_bytes())
    groups=check(data,before,after)
    print('matches:',2*len(data['data']))
    print('group, n per version, win % old and new, delta pp, approximate 95% bounds, draws, mean deposits old/new for pilot and rival')
    for label,values in sorted(groups.items()):
        if len(label)>3 or label in ('U11','U12','U13','A4','A9','A14','A19'):
            print(label,*[round(v,3) for v in stats(values)])
