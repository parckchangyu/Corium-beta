from check import *
import glob
from impact import measure
import sys
def pack(label):
 a=validated(label)
 out={'hash':a['balance']}
 for name,g in a['groups'].items():
  d={k:g[k] for k in ('games','sites','first','seat0','outcomes','reasons','passives','skills')}
  def score(r):return [round(rate(r),4),int(2*r['n']),round(ci(r),4)]
  for key in ('factions','units','vs','duos','partners','matchups','captains','policies'):
   d[key]={i:score(r) for i,r in g[key].items()}
  d['field']={i:[v['games'],round(100*v['win']/v['games'],2)]for i,v in g['fieldPairs'].items()}
  d['raw']={i:{k:round(vv,3) for k,vv in v.items()} for i,v in g['factions'].items()}
  d['play']={i:[round(50*r['games']/g['units'][i]['n'],2),round(r['dealt']/r['deploys'],1),round(r['alive']/r['deploys'],1),round(r['crew']/r['deploys'],2),round(g['units'][i].get('carrier-destroyed',0)*50/g['units'][i]['n'],2)] for i,r in g['deployed'].items()}
  if name=='standard':
   d['opponents']={k:score(r) for k,r in g['opponents'].items()}
   d['threeActive']={k:[r['games'],round(100*r['win']/r['games'],2),round(r['phases']/r['games'],1)]for k,r in g['fieldTrios'].items()}
   assert len(d['opponents'])==4800 and len(d['threeActive'])==4560
   encoded=['']*62016
   for squad,r in g['squads'].items():
    i='UBAM'.index(squad[0])*15504+sum(math.comb(int(key[1:])-1,pos) for pos,key in enumerate(squad.split('+'),1))
    assert not encoded[i] and 0<=r['sum']<=5
    encoded[i]=chr(65+round(4*r['sum']))
   assert all(encoded)
   d['decks']=''.join(encoded)
  else:d['trios']={k:score(r)[:2]for k,r in g['squads'].items()}
  out[name]=d
 return out
def aggregate(preview):
 if preview:
  effect=measure({'data':[r for p in glob.glob('early/lab-*/*.json') for r in read(p)['data']]})
  start=end='base-train';tag='pilot'
 else:
  effect=read('effects.json')
  start='base-valid';end='trial-valid';tag='final'
  assert read(path('reach'))['total']==120000
  assert sum(2*validated(k)['count'] for k in [start,end,'base-train','trial-train'])==880000
  assert validated(start)['balance']==validated('base-train')['balance']
  assert validated(end)['balance']==read('final/beta-build.json')['balance']
 after=read(tag+'-meta.json')
 doc={'old':pack(start),'new':pack(end),'adjustment':differences(start,end),'prior':roster,'current':{x['id']:x for x in after['roster']},'effects':effect,
  'beforeSkills':{x['id']:x for x in meta['skills']},'skills':{x['id']:x for x in after['skills']},'runs':read('ids.json'),'preview':preview}
 if not preview:
  doc['train']={k:{g:{f:round(rate(r),3) for f,r in v['factions'].items()} for g,v in validated(k)['groups'].items()} for k in ['base-train','trial-train']}
 return doc
if __name__=='__main__':
 dest=sys.argv[1]; preview='--preview'in sys.argv
 assert not preview or dest=='preview.html'
 d=aggregate(preview)
 text=json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
 Path(dest).write_text(Path('lab.html').read_text().replace('__DATA__',text))
 print(dest,len(text))
