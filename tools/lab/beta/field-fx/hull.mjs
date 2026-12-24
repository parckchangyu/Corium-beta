// The released Comet GLB is a single rigid mesh. Classify its existing
// triangles in the normalized ship frame once at fracture. Reuse the hull
// material, allocate just two temporary geometries and restore the original
// mesh on view reset, match replacement, rewind or renderer disposal.
function fractureComet(g,tint,t){
  if(!tint)return;
  if(!tint.breakup){
    const part=tint.parts.find(x=>x.source.map&&x.part.geometry?.attributes.position)?.part;
    if(!part)return;
    const local=new T.Matrix4().copy(g.matrixWorld).invert().multiply(part.matrixWorld);
    const source=part.geometry,index=source.index,position=source.attributes.position;
    const z=local.elements,depth=k=>z[2]*position.getX(k)+z[6]*position.getY(k)+z[10]*position.getZ(k)+z[14];
    const bins=[[],[]];
    for(let j=0,n=index?.count??position.count;j<n;j+=3){
      const a=index?index.getX(j):j,b=index?index.getX(j+1):j+1,c=index?index.getX(j+2):j+2;
      bins[depth(a)+depth(b)+depth(c)>0?1:0].push(a,b,c);
    }
    if(!bins.every(b=>b.length))return;
    const halves=bins.map((ids,j)=>{
      const geometry=source.clone();
      geometry.applyMatrix4(local);geometry.setIndex(ids);
      const mesh=new T.Mesh(geometry,part.material);
      mesh.name=j?'Wreck / bow':'Wreck / stern';
      g.add(mesh);
      return mesh;
    });
    tint.breakup={part,halves,visible:part.visible};
    part.visible=false;
  }
  const a=clamp((t-.19)/.87),separate=a*a*(3-2*a);
  for(let j=0;j<2;j++){
    const h=tint.breakup.halves[j],sign=j?1:-1;
    h.position.set(sign*.094*separate,.106*Math.sin(Math.PI*a)-a*a*(j?.12:.24),sign*.24*separate);
    h.rotation.set(-sign*.18*separate,sign*.105*separate,sign*.18*separate);
  }
}

export function hull(s,one){
  // The preceding adapter emits this code inside createFinaleCarriers.
  s=one(s,'  function restore(side){\n    const tint=tints[side];if(!tint)return;',
    fractureComet+'\n  function releaseWreck(tint){\n'+
    '    const w=tint?.breakup;if(!w)return;w.part.visible=w.visible;\n'+
    '    for(const h of w.halves){h.removeFromParent();h.geometry.dispose()}\n'+
    '    tint.breakup=null;\n  }\n  function restore(side){\n'+
    '    const tint=tints[side];if(!tint)return;releaseWreck(tint);');
  s=one(s,'      fadeHull(side,sunk?row.g:null,age,row?.faction);',
    `      fadeHull(side,sunk?row.g:null,age,row?.faction);
      if(sunk&&row.faction==='black_comet'&&age>.19){
        row.g.updateWorldMatrix(true,true);
        fractureComet(row.g,tints[side],age);
      }else releaseWreck(tints[side]);`);
  s=one(s,'return {update,dispose,info:()=>({count,tiers:tiers.slice()})};',
    'return {update,dispose,info:()=>({count,tiers:tiers.slice(),split:tints.map(t=>!!t?.breakup)})};');
  // Timed to the existing engine bursts, drifting foliage and core shutdown.
  s=one(s,'const bob=e.reduced?0:Math.sin(e.time*(flight?',
    `const keel=sink&&!e.reduced?keelLoss(faction,sink):null;
    const bob=e.reduced?0:Math.sin(e.time*(flight?`);
  s=one(s,'+bob-sink*.48+(trim?.lift||0);','+bob-sink*.48+(trim?.lift||0)+(keel?.lift||0);');
  s=one(s,'const rotation=[sink*.22+(trim?.pitch||0),Math.atan2(radialX,radialZ)+Math.PI/2,(p.roll||0)+(trim?.roll||0)]',
    'const rotation=[sink*.22+(trim?.pitch||0)+(keel?.pitch||0),Math.atan2(radialX,radialZ)+Math.PI/2,(p.roll||0)+(trim?.roll||0)+(keel?.roll||0)]');
  return one(s,'  function carrierVisual(e,side,p){',keelLoss+'\n  function carrierVisual(e,side,p){');
}

function keelLoss(faction,t){
  const chord=(a,b)=>{const q=clamp((t-a)/(b-a));return q*q*(3-2*q)};
  const arc=Math.sin(Math.PI*t);
  switch(faction){
    case 'union':return {roll:.17*(chord(.04,.33)-chord(.34,.71)),pitch:-.085*arc,lift:.08*arc};
    case 'astra':return {roll:-.095*arc,pitch:-.165*arc,lift:.152*arc};
    case 'monarch':return {lift:.145*(chord(0,.42)-chord(.46,.63))-.08*(chord(.63,.71)-chord(.75,.88)),pitch:.085*chord(.46,.63)*arc};
    default:return null;
  }
}
