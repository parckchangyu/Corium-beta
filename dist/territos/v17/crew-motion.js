// Season one Tripo crews. The backpack is part of the source mesh.
// Their worker simulation, board position and cargo count stay authoritative.
const crewIds=['T-union','T-black_comet','T-astra'];
export function crewEntries(manifest,catalog){
 const rows=manifest.troopers;
 if(rows==null)return [];
 if(manifest.style!=='miniature-5'||!Array.isArray(rows)||rows.length!==3||
    !crewIds.every(id=>rows.some(m=>m.id===id)&&catalog.troopers.some(m=>m.id===id))||
    new Set([...manifest.models,...rows].map(m=>m.sha256)).size!==manifest.models.length+3)
   throw Error('Invalid crew roster');
 return rows;
}

const profiles={
 'T-union':[1.68,.09,-.246],
 'T-black_comet':[1.34,.16,-.30],
 'T-astra':[1.21,.055,-.255]
};
export function poseCrew(row,u,p,time,reduced,terminal,pose){
 const a=row.external,d=a.durations;
 const [tempo,lean,depth]=profiles[row.art.u.id];
 const loaded=!!u.carry,working=u.mode==='mining',phase=time+(u.serial||0)*.127;
 let state='idle',clip='idle',t=phase%d.idle;
 if(terminal){
   state=clip=terminal.name;t=reduced?d[clip]:time-terminal.at;
 }else if(working){
   state='mine';clip='attack';t=(phase*tempo%1)*d.attack;
 }else if(p.moving||loaded){
   state=loaded?'haul':'walk';
   if(p.moving){clip='walk';t=(phase*(loaded?.88:1.12))%d.walk}
 }
 if(reduced&&!terminal)pose(row,'idle',0);
 else pose(row,clip,t);
 row.g.userData.unitArt.motion=state;
 row.body.rotation.x=loaded&&!terminal&&!reduced?lean:0;
 row.cargo.visible=loaded&&!terminal;
 row.cargo.position.set(0,.72,depth);
 row.cargo.rotation.y=reduced?0:phase*1.7;
}
