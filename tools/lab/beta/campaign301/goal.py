"""Recheck 1.744 against the paired 8,000 target experiment from the release files."""
from pathlib import Path
import sys
import statistics
import hashlib
import json
from collections import Counter

def engine(root,goal):
    p=Path(root)
    src=(p/'campaign-study.js').read_text()
    shell=(p/'territos/v17/shell.js').read_text()
    start=shell.index('const CampaignMissions=')
    block=shell[start:shell.index('function launchCampaign()',start)]
    assert src.count(f'goal:{goal},tokenSwapCost:200,')==1
    src=src.replace('"engineVersion":"1.745"','"engineVersion":"1.744"')
    return src.replace('"engineVersion":"1.744"','"engineVersion":"1.742"')+'\n;'+block

def check(data,before,after):
    assert data['shards']==16 and data['variants']==['campaign-5000','campaign-8000','prior-ai-8000']
    old,new=engine(before,5000),engine(after,8000)
    sources=[new.replace('goal:8000,tokenSwapCost:200,','goal:5000,tokenSwapCost:200,'),
             new,old.replace('goal:5000,tokenSwapCost:200,','goal:8000,tokenSwapCost:200,')]
    assert [hashlib.sha256(v.encode()).hexdigest() for v in sources]==data['digests']
    expected=set()
    for f in range(4):
        for s in range(1,21):
            for i in range(64):
                seed=88500000+(i*80+f*20+s-1)*4
                for order in (0,1):
                    expected.add((f,s,(i%16+i//16+s+f)%4,seed,order))
    for f,s,site,seed,order,a,b,c in data['data']:
        expected.remove((f,s,site,seed,order))
        for g in (a,b,c):
            assert g[0] in (0,1,2) and 1<=g[1]<=50 and len(g)==9
        if s%5!=4 and not (f==0 and 11<=s<=13):
            assert b==c
    assert not expected

if __name__=='__main__':
    _,summary,before,after=sys.argv
    data=json.loads(Path(summary).read_bytes())
    check(data,before,after)
    for idx,name in enumerate(data['variants'],5):
        print(name)
        for group,select in [('all',lambda f,s:True),('U11–13',lambda f,s:f==0 and 11<=s<=13),
                             ('A4/9/14/19',lambda f,s:f==2 and s%5==4)]:
            games=[row[idx] for row in data['data'] if select(*row[:2])]
            print(group,len(games),'win %.2f%%'%(100*statistics.mean(g[0]==0 for g in games)),
                  'mean rounds %.2f'%statistics.mean(g[1] for g in games),
                  'draws',sum(g[0]==2 for g in games),dict(Counter(g[6] for g in games)))
