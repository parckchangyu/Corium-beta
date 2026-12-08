"""GLB structural contract; works on raw and Meshopt GLB JSON."""
import json,struct,hashlib,sys
from pathlib import Path
def info(p):
    p=Path(p);b=p.read_bytes()
    magic,ver,size=struct.unpack_from('<4sII',b);assert magic==b'glTF' and ver==2 and size==len(b)
    n,t=struct.unpack_from('<I4s',b,12);assert t==b'JSON'
    j=json.loads(b[20:20+n]);acc=j.get('accessors',[])
    tris=0
    for m in j.get('meshes',[]):
        for q in m['primitives']:
            if q.get('mode',4)==4:tris+=acc[q['indices'] if 'indices' in q else q['attributes']['POSITION']]['count']//3
    return {'file':p.name,'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'triangles':tris,'materials':len(j.get('materials',[])),'images':len(j.get('images',[])),'skins':len(j.get('skins',[])),'joints':[len(s['joints']) for s in j.get('skins',[])],'clips':sorted(a.get('name','') for a in j.get('animations',[])),'extensions':j.get('extensionsRequired',[])}
if __name__=='__main__':
    p=Path(sys.argv[1]);report={x:info(p/(x+'.glb')) for x in ['source','lossless','meshopt']}
    for name in ['lossless','meshopt']:
        s,c=report['source'],report[name]
        for k in ['triangles','skins','joints','clips']:assert s[k]==c[k],(name,k,s[k],c[k])
    (p/'asset-contract.json').write_text(json.dumps(report,indent=2))
