"""Report paired, side-swapped role-passive trials without treating repeated deployments as independent games."""
import argparse
import csv
import gzip
import json
from collections import Counter, defaultdict
from pathlib import Path
from statistics import mean
from random import Random

def read_games(folder, variant, partition):
    games=[]
    for path in sorted(folder.glob(f'{variant}-{partition}-*.jsonl.gz')):
        with gzip.open(path,'rt') as stream:
            games.extend(map(json.loads,stream))
    return sorted(games,key=lambda g:(g['pair'],g['leg']))

def bins(games, field):
    result=defaultdict(Counter)
    for g in games:
        for side,key in enumerate(g[field]):
            count=result[key]
            outcome='ties' if g['winner'] is None else 'wins' if g['winner']==side else 'losses'
            count[outcome]+=1
    return {k:dict(c,rate=round(c['wins']/(c['wins']+c['losses']),4) if c['wins']+c['losses'] else None) for k,c in sorted(result.items())}

def summarise(rows):
    duels=[g for g in rows if g['stage']<=9 and '트루퍼' not in g['formations']]
    sides=bins(duels,'teams')
    rates=[c['rate'] for c in sides.values() if c['rate'] is not None]
    role_counts=defaultdict(Counter);extra=Counter();seen=set()
    for g in rows:
        for id,r in g['passives'].items():role_counts[id].update({k:r[k] for k in ('count','total')})
        extra.update(g['tactics'].get('roles',{}))
        seen.update(u['id'] for u in g['study']['units'] if not u['boss'])
    return dict(games=len(rows),duels=len(duels),factions=sides,gap=round(max(rates)-min(rates),4),
                formations=bins(rows,'formations'),reasons=dict(Counter(g['reason'] for g in rows)),elites=len(seen),
                averageRounds=round(mean(g['round'] for g in rows),2),averageSeconds=round(mean(g['seconds'] for g in rows),1),
                roleMetrics={k:v for k,v in role_counts.items() if k in ('sacrifice','pursuit','splash','suppression','aid')},extra=dict(extra))

def paired_intervals(base,current):
    fields=['pair','leg','seed','stage','teams','decks','formations','policy','sites']
    assert len(base)==len(current) and all(all(a[k]==b[k] for k in fields) for a,b in zip(base,current))
    pairs=defaultdict(list)
    for a,b in zip(base,current):
        if a['stage']<=9 and '트루퍼' not in a['formations']:pairs[a['pair']].append((a,b))
    rng=Random(117);out={}
    for faction in ('union','black_comet','astra'):
        sample=[]
        for pair in pairs.values():
            if faction not in pair[0][0]['teams']:continue
            row=[]
            for game_idx in (0,1):
                result=[g[game_idx] for g in pair if g[game_idx]['winner'] is not None]
                row.extend((sum(g['teams'][g['winner']]==faction for g in result),len(result)))
            sample.append(row)
        diff=[]
        for _ in range(1500):
            values=list(map(sum,zip(*rng.choices(sample,k=len(sample)))))
            if values[1] and values[3]:diff.append(values[2]/values[3]-values[0]/values[1])
        diff.sort()
        out[faction]=[round(diff[int((len(diff)-1)*k)],4) for k in (.025,.975)]
    return out

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path);parser.add_argument('partition',choices=('train','holdout'))
    parser.add_argument('variants',nargs='+');parser.add_argument('--baseline');parser.add_argument('--units',type=Path)
    args=parser.parse_args()
    for variant in args.variants:
        rows=read_games(args.folder,variant,args.partition)
        if not rows:continue
        result=summarise(rows)
        if args.baseline:result['pairedChange95']=paired_intervals(read_games(args.folder,args.baseline,args.partition),rows)
        print(json.dumps({'variant':variant,**result},ensure_ascii=False))
        if args.units:
            field=defaultdict(Counter)
            for g in rows:
                for u in g['study']['units']:
                    if u['boss']:continue
                    t=field[u['id']];t['deployments']+=1
                    for k in ('dealt','taken','alive','crew','elites','cargo'):t[k]+=u[k]
                    for k,v in u['abilities'].items():t[k]+=v[1]
            names=sorted({k for t in field.values() for k in t})
            with args.units.open('w') as f:
                w=csv.writer(f,lineterminator="\n");w.writerow(['id',*names])
                for id,t in sorted(field.items()):w.writerow([id,*[round(t[k],3) for k in names]])
