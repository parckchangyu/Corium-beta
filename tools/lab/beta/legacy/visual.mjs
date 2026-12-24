// The same three hues identify the knight on the dock, their footprints,
// their planted standard and eligible places on the route preview.
const palette=['#39f2da','#ffcb51','#c68aff'];

function royalCells(scene,walker){
  const tiles=new Map();
  const priority=m=>m.kind==='standard'?3:m.follow||m.kind&&m.kind!=='move'?2:1;
  for(const m of scene.royalMarks||[]){
    if(!(m.round<=scene.round)||!Number.isInteger(m.x)||!Number.isInteger(m.y)||
        m.x<0||m.x>7||m.y<0||m.y>7)continue;
    if(walker&&(m.side!==walker.side||m.owner===walker.id))continue;
    const k=m.side*64+m.y*8+m.x,old=tiles.get(k);
    if(!old||priority(m)>priority(old))tiles.set(k,m);
  }
  return tiles;
}

// One instanced ground mesh per team. Dark rims hold the colour against
// the sand. A diamond distinguishes the rival without borrowing a fourth hue.
function royalStamp(T,rival){
  const xyz=[],colors=[];
  const vertex=(p,ink)=>{
    xyz.push(p[0],0,p[1]);colors.push(ink,ink,ink);
  };
  function quad(a,b,c,d,ink){
    for(const p of [a,b,c,c,d,a])vertex(p,ink);
  }
  const n=rival?4:20;
  const polar=(i,r)=>[Math.cos(i*2*Math.PI/n)*r,Math.sin(i*2*Math.PI/n)*r];
  for(let i=0;i<n;i++){
    for(const [lo,hi,c] of [[.188,.222,.025],[.222,.28,1],[.28,.31,.025]]){
      quad(polar(i,lo),polar(i+1,lo),polar(i+1,hi),polar(i,hi),c);
    }
  }
  for(const sign of [-1,1]){
    quad([0,-.106],[sign*.138,.011],[sign*.138,.102],[0,-.015],1);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,
    transparent:true,opacity:.89,depthWrite:false});
  mat.forceSinglePass=true;
  return new T.InstancedMesh(geom,mat,64);
}

export async function installLegacyVisual(patch,one){
  const inks=JSON.stringify(palette);
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,'    const key=[u?.deployment,u?.id,u?.live,health,mark,symbol,u===selection,',
      `    const royalInk=u?.live&&u.faction==='monarch'?${inks}[u.royalTint??Succession.tint(u)]:null;
    const key=[u?.deployment,u?.id,u?.live,health,mark,symbol,royalInk,u===selection,`);
    return one(s,'    b.dataset.slotHealth=health;',`    b.dataset.slotHealth=health;
    b.toggleAttribute('data-royal-dot',!!royalInk);
    if(royalInk)b.style.setProperty('--royal-ink',royalInk);
    else b.style.removeProperty('--royal-ink');`);
  });
  await patch('beta-portal.css',s=>s+`
#app #left .slotWrap>button[data-royal-dot]{position:relative}
#app #left .slotWrap>button[data-royal-dot]::after{
  content:"";position:absolute;pointer-events:none;top:2px;right:2px;
  width:clamp(6px,1.6dvh,9px);aspect-ratio:1;border-radius:50%;
  background:var(--royal-ink);box-shadow:0 0 0 1.5px #071924,0 0 3px #00131ee0
}
`);
  await patch('territos/v17/three-renderer.js',s=>{
    // The ground stamp now shares the skill renderer's existing instance
    // buffers and lifecycle. Keep the temporary inherited-speed rings.
    const start=s.indexOf('  const seen=new Set();\n  for(const m of current.royalMarks||[]){');
    const end=s.indexOf('  for(const u of current.captains||[]){',start);
    if(start<0||end<start)throw Error('Missing royal ground cues');
    return one(s,s.slice(start,end),'');
  });
  await patch('assets/three/skill-objects.js',s=>{
    const head='export function createSkillObjects(T,group){';
    s=one(s,head,royalCells+'\n'+royalStamp+'\n'+head+
      '\n  const royalColors='+inks+'.map(hex=>new T.Color(hex));');
    s=one(s,'function put(name,p,size=1,yaw=0,pitch=0,roll=0){',
      'function put(name,p,size=1,yaw=0,pitch=0,roll=0,tint=null){');
    s=one(s,'    if(!m&&Object.hasOwn(lights,name)){',
      "    if(!m&&(name==='royalTrail'||name==='royalRival'))m=royalStamp(T,name==='royalRival');\n    else if(!m&&Object.hasOwn(lights,name)){");
    s=one(s,'      m=new T.InstancedMesh(sculpture(T,name),material,count);',
      `      m=new T.InstancedMesh(sculpture(T,name),material,tint!=null?128:count);
      if(tint!=null){
        // Keep the existing woven crest and its shading, tinting only
        // the bright metal and stitching using the same instance colour.
        const c=m.geometry.attributes.color;
        for(let j=0;j<c.count;j++){
          const value=Math.max(c.getX(j),c.getY(j),c.getZ(j));
          c.setXYZ(j,value,value,value);
        }
      }`);
    s=one(s,'    tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix);',
      '    if(tint!=null)m.setColorAt(m.count,royalColors[tint]||royalColors[0]);\n    tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix);');
    s=one(s,'          m.instanceMatrix.needsUpdate=true;',
      '          m.instanceMatrix.needsUpdate=true;\n          if(m.instanceColor)m.instanceColor.needsUpdate=true;');
    const start=s.indexOf('  for(const m of state.royalMarks||[]){');
    const end=s.indexOf('  function equipment(u,scale){',start);
    if(start<0||end<start)throw Error('Missing standard prop');
    return one(s,s.slice(start,end),`  if(state.royalMarks?.length){
    const marks=royalCells(state);
    for(const [key,m] of marks){
      const shared=marks.has(key^64),tint=m.tint??0;
      const p=point(m.x,m.y,.08);
      if(shared)p.x+=m.side?.205:-.205;
      put(m.side?'royalRival':'royalTrail',p,shared?.65:1,0,0,0,tint);
      if(m.kind&&m.kind!=='standard')continue;
      const cue=cues.find(c=>c.id==='FM01'&&c.phase==='release'&&c.side===m.side&&c.x===m.x&&c.y===m.y&&time>=c.at);
      if(cue)seen.set(m,cue.at);
      if(m.kind!=='standard'&&!seen.has(m))continue;
      const age=seen.has(m)?time-seen.get(m):1,k=grow(age,.22);
      if(age<0)continue;
      p.y-=.053;
      put('mast',p,[1,k,1],.46,0,0,tint);
      put('standard',lift(p,.955*(k-1)),[grow(age,.4),k,1],.46+.19*sin(clock*5),.053*sin(clock*7),.055*cos(clock*4),tint);
    }
  }

`);
  });
  await patch('territos/v16/world.js',s=>{
    const head='  function companyHints(g,e,scene,u){';
    s=one(s,head,royalCells+'\n  const royalInk='+inks+';\n'+head);
    const start=s.indexOf('      const routes=moveHighlights(u).routes,seen=new Set();');
    const end=s.indexOf('        for(const y of [-.5,.35]){',start);
    if(start<0||end<start)throw Error('Missing royal route preview');
    return one(s,s.slice(start,end),`      const routes=moveHighlights(u).routes;
      for(const m of royalCells(scene,u).values()){
        if(!routes.has(cellKey(m)))continue;
        const ink=royalInk[m.tint]||royalInk[0];
        tileLine(g,e,m.x,m.y,ink,ink+'29');
        const p=e.gridPoint(m.x,m.y),k=4.2*e.scale;
        g.save();g.strokeStyle=ink;g.lineWidth=1.7;
`);
  });
}
