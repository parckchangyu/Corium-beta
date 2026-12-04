"""Summarise paired field trials. Each bootstrap draw keeps both seats and both builds."""
from collections import Counter, defaultdict
from pathlib import Path
from statistics import fmean
import argparse
import gzip
import json
import random

def load(folder, variant, partition):
    rows = []
    for file in sorted(folder.glob(f'{variant}-{partition}-*.jsonl.gz')):
        with gzip.open(file, 'rt') as stream:
            rows.extend(map(json.loads, stream))
    return rows

def pairing(rows):
    pairs = defaultdict(list)
    for r in rows:
        pairs[r['pair']].append(r)
    for legs in pairs.values():
        legs.sort(key=lambda r: r['leg'])
        assert len(legs) == 2 and legs[0]['teams'] == legs[1]['teams'][::-1]
        assert legs[0]['decks'] == legs[1]['decks'][::-1] and legs[0]['seed'] == legs[1]['seed']
    return pairs

def counts(rows, team):
    return Counter('cap' if r['winner'] is None else 'win' if r['teams'][r['winner']] == team else 'loss' for r in rows)

def rate(c):
    n = c['win'] + c['loss']
    return c['win'] / n if n else None

def stats(rows):
    duels = defaultdict(list)
    factions = defaultdict(list)
    for r in rows:
        if r['mode'] in ('boss','mirror'):
            continue
        for f in r['teams']:
            factions[f].append(r)
        duels['/'.join(sorted(r['teams']))].append(r)
    def group(t, games):
        c = counts(games, t)
        return dict(n=len(games), wins=c['win'], losses=c['loss'], unresolved=c['cap'], rate=rate(c))
    by_faction = {t: group(t,g) for t,g in sorted(factions.items())}
    by_duel = {k: group(k.split('/')[0],g) for k,g in sorted(duels.items())}
    rates = [v['rate'] for v in by_faction.values() if v['rate'] is not None]
    return dict(games=len(rows), reasons=dict(Counter(r['reason'] for r in rows)),
                factions=by_faction, duels=by_duel,
                gap=max(rates)-min(rates) if rates else None,
                maxDuelDeviation=max((abs(v['rate']-.5) for v in by_duel.values() if v['rate'] is not None),default=None))

def uncertainty(base, candidate):
    old, new = pairing(base), pairing(candidate)
    assert old.keys() == new.keys()
    strata = defaultdict(list)
    for key, (r, _) in old.items():
        for b,a in zip(old[key],new[key]):
            assert all(b[field]==a[field] for field in ('seed','stage','teams','decks','mode','policy','sites','first'))
        matchup = '/'.join(sorted(r['teams']))
        t = matchup.split('/')[0]
        strata[matchup,r['stage'],r['mode']].append([counts(old[key],t),counts(new[key],t)])
    rng = random.Random(14913)
    samples = defaultdict(list)
    for _ in range(2000):
        totals = defaultdict(lambda:[Counter(),Counter()])
        for (matchup,_,_), bucket in strata.items():
            for a,b in rng.choices(bucket,k=len(bucket)):
                totals[matchup][0].update(a)
                totals[matchup][1].update(b)
        for k,(a,b) in totals.items():
            before,after=rate(a),rate(b)
            if before is not None and after is not None:
                samples[k].append((after,after-before))
    result = {}
    for k, values in samples.items():
        interval = lambda i:[round(sorted(v[i] for v in values)[int((len(values)-1)*q)],4) for q in (.025,.975)]
        result[k] = dict(rate95=interval(0),change95=interval(1))
    return result

if __name__ == '__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('partition',choices=['train','holdout','control'])
    p.add_argument('variants',nargs='+')
    p.add_argument('--baseline',default='base')
    p.add_argument('--paired-ci',action='store_true')
    a=p.parse_args()
    base=load(a.folder,a.baseline,a.partition)
    for name in a.variants:
        rows=load(a.folder,name,a.partition)
        if not rows:continue
        pairing(rows)
        r=stats(rows)
        r['modes']={m:stats([g for g in rows if g['mode']==m]) for m in sorted({g['mode'] for g in rows})}
        r['meanSeconds']=round(fmean(g['seconds'] for g in rows),2)
        if a.partition=='control':
            r['byControlMode']={}
            for mode in ('boss','mirror'):
                games=[g for g in rows if g['mode']==mode]
                r['byControlMode'][mode]=dict(games=len(games),firstSeatWins=sum(g['winner']==0 for g in games),
                    secondSeatWins=sum(g['winner']==1 for g in games),reasons=dict(Counter(g['reason'] for g in games)))
        if a.paired_ci:r['pairedIntervals']=uncertainty(base,rows)
        print(json.dumps(dict(variant=name,partition=a.partition,**r),ensure_ascii=False))
