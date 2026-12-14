"""Merge the auxiliary first-action shards. Never count these as full LAB games."""
import sys, json
from collections import Counter, defaultdict
from pathlib import Path
source=Path(sys.argv[1])
prefix=Path(sys.argv[2])
for kind, n, width in [('one',2400,1),('two',216600,2)]:
    rows=defaultdict(Counter)
    cursor=0
    for path in sorted(source.rglob(kind+'*.json')):
        shard=json.loads(path.read_text())
        assert shard['kind']==kind and shard['first']==cursor
        cursor=shard['last']
        assert shard['actions']==4*shard['pairs']
        for k,d in shard['rows'].items():
            rows[k].update(d)
    assert cursor==n
    assert len(rows)==(80 if width==1 else 760)*3*2
    assert all(k.count('+')==width-1 and d['n']==(40 if width==1 else 380) for k,d in rows.items())
    assert sum(d['n'] for d in rows.values())==8*n
    (prefix/(kind+'.json')).write_text(json.dumps(dict(kind=kind,pairs=n,actions=4*n,rows=rows),separators=(',',':')))
    print(kind,4*n,len(rows))
for name in ['base','trial']:
    paths=sorted(source.rglob(name+'-*.json'))
    if not paths:
        continue
    merged=defaultdict(lambda:[0]*10)
    cursor=0
    builds=set()
    for path in paths:
        shard=json.loads(path.read_text())
        builds.add(shard['balance'])
        assert shard['begin']==cursor
        cursor=shard['end']
        for k,row in shard['combined'].items():
            for i,v in enumerate(row):
                merged[k][i]+=v
    assert cursor==20520 and len(merged)==9120 and len(builds)==1
    assert all(row[0]==18 for row in merged.values())
    (prefix/(name+'-trio.json')).write_text(json.dumps(dict(balance=builds.pop(),actions=cursor*4,rows=merged),separators=(',',':')))
    print(name,cursor*4,len(merged))
