// T-monarch / 시종. Local +Z is the prow. The hull, engine nacelles, sensor,
// clamps and ore have independent pivots. Small engraved panels share a draw.
import {crewReaction} from './crew-motion.js';

function restCycle(id,u,time){
 const seed=(u.serial??u.deployment??0)*.371+(u.side||0)*.527+
   (parseInt(id.slice(1),10)||id.length)*.618+id.charCodeAt(0)*.139;
 const loop=x=>x-Math.floor(x);
 const cycle=time/(3.04+loop(seed*.61)*1.15)+seed;
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const breath=f=>ease(f/.36)-ease((f-.412)/.51);
 const pulse=(t,a,b,c)=>ease((t-a)/(b-a))-ease((t-b)/(c-b));
 const f=loop(cycle),scan=loop(cycle*.472+seed*.25);
 const look=(ease((scan-.14)/.083)-ease((scan-.32)/.14))-
   .61*(ease((scan-.69)/.047)-ease((scan-.79)/.09));
 return {air:breath(f),late:breath(loop(cycle-.052)),look,
   drift:Math.sin(2*Math.PI*scan),core:pulse(f,.02,.21,.68),
   lens:pulse(f,.42,.50,.66)+.57*pulse(f,.71,.755,.85)};
}

function mineBeat(u,time,battle){
 const progress=Number.isFinite(u.progress)
   ?u.progress+Math.max(0,time-(battle?.elapsed??time))*(u.workRate||0):time;
 const cycles=battle?.cycles??(progress+((u.variant||0)%3)*.12);
 const phase=cycles-Math.floor(cycles),i=(Math.floor(cycles)+(u.serial||0))%4;
 const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 const c=battle?.contact??.64,peak=[.35,.41,.28,.38][i];
 const draw=ease(phase/peak)*(1-ease((phase-peak)/(c-peak)));
 const hit=ease((phase-peak)/(c-peak))*(1-ease((phase-c-.028)/(.972-c)));
 const pull=Math.sin(Math.PI*Math.min(1,Math.max(0,(phase-c)/(1-c))));
 return {phase,i,draw,hit,pull};
}

const pi=Math.PI,sin=Math.sin,cos=Math.cos;
const steel=0x8795aa,silver=0xcdced1,white=0xede9dc,ink=0x162033,
  navy=0x304668,edge=0x596a7d,brass=0x96602f,gold=0xdaad5f,sun=0xffe3a2;
const patterns=new WeakMap();
function forge(T,signal){
  const parts=[],tint=new T.Color(),vertices=[],rgb=[];
  // Author at 1000 units per cell. The part-local origin is the hinge.
  function panel(a,b,c,col,shade=1){
    tint.setHex(col).multiplyScalar(shade);
    for(const p of [a,b,c]){
      vertices.push(...p);rgb.push(tint.r,tint.g,tint.b);
    }
  }
  function seal(name,x=0,y=0,z=0,light=false){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.translate(-x,-y,-z).scale(.001,.001,.001);
    geometry.computeVertexNormals();
    parts.push({name,geometry,x:x*.001,y:y*.001,z:z*.001,light});
    vertices.length=rgb.length=0;
  }
  // Connect counterclockwise profiles. Colours are ordered along the bevels.
  function loft(sections,cols,cap=cols[0]){
    const start=sections[0],end=sections.at(-1),n=start.length;
    for(let j=1;j<n-1;j++){
      panel(start[0],start[j+1],start[j],cap,.72);
      panel(end[0],end[j],end[j+1],cap);
    }
    for(let j=1;j<sections.length;j++){
      const a=sections[j-1],b=sections[j];
      for(let k=0;k<n;k++){
        const l=(k+1)%n,col=cols[k%cols.length],tone=1-.037*((k*7+j*3)%4);
        panel(a[k],a[l],b[l],col,tone);panel(b[l],b[k],a[k],col,tone);
      }
    }
  }
  const shell=(rows,cols,cap)=>loft(rows.map(([z,w,y,h,x=0])=>
    [[1,.17],[.78,.71],[.41,.91],[0,1],[-.41,.91],[-.78,.71],[-1,.17],[-.94,-.53],[-.58,-1],[.58,-1],[.94,-.53]]
      .map(([a,b])=>[x+a*w,y+h*b,z])),cols,cap);
  const ring=(n,fn)=>Array.from({length:n},(_,j)=>fn(j*2*pi/n,j));
  function spindle(x,y,z,profiles,col,vertical=false,n=12){
    loft(profiles.map(([d,r])=>ring(n,a=>vertical?[x+r*cos(a),y+d,z-r*sin(a)]:[x+r*cos(a),y+r*sin(a),z+d])),[col],col);
  }
  // Raised, bevel-cut shield/fletching, in plan view. Reflect winding as well.
  function plaque(outline,y,h,col,s=1){
    const x0=outline.reduce((a,p)=>a+p[0],0)/outline.length,z0=outline.reduce((a,p)=>a+p[1],0)/outline.length;
    const contour=outline.map(([x,z])=>[s*x,z]);
    if(contour.reduce((v,[x,z],i)=>v+x*contour[(i+1)%contour.length][1]-z*contour[(i+1)%contour.length][0],0)>0)contour.reverse();
    loft([[1,0],[1,h*.5],[.91,h]].map(([k,d])=>contour.map(([x,z])=>[s*x0+(x-s*x0)*k,y+d,z0+(z-z0)*k])),[col]);
  }
  const bright=[steel,silver,white,white,silver,steel,edge,navy,ink,navy,edge];
  const gild=[brass,gold,sun,sun,gold,brass,brass,brass,brass,brass,brass];
  // Interlocking keel, dark optical belt, two-tone vaulted foredeck.
  shell([[-301,68,-4,56],[-218,118,-6,84],[-55,146,-21,101],[155,130,-16,89],[241,79,-19,61],[264,52,-19,45]], [navy,edge,ink,edge,navy,edge,ink,navy,edge,navy,ink]);
  shell([[-247,105,-24,51],[-91,156,-26,75],[75,147,-36,78],[195,117,-36,67],[254,65,-36,43]],bright);
  shell([[-88,154,6,16],[92,155,-4,19],[196,122,-6,13],[257,58,-6,11]],gild);
  shell([[-121,144,54,42],[74,147,36,48],[205,112,24,33],[251,72,26,30],[267,26,25,22]],[ink,navy,ink,navy,ink,navy,ink,ink,ink,ink,ink],ink);
  shell([[-82,158,77,27],[72,159,67,24],[202,128,55,13],[261,78,48,11],[285,10,41,6]],gild);
  shell([[-165,118,76,30],[-78,155,97,58],[33,160,87,104],[123,147,76,86],[212,119,61,57],[271,56,51,24],[284,9,45,9]],bright);
  shell([[-104,34,135,16],[32,60,162,36],[121,54,143,29],[205,36,110,18],[273,6,72,8]],[gold,navy,navy,navy,navy,gold,brass,ink,ink,ink,brass]);
  shell([[-69,4,165,4],[32,11,196,6],[120,9,170,6],[217,5,122,6],[265,3,84,5]],gild);
  function bearing(x,y,z,r,sign){
    for(const [k,deep,tone] of [[1,0,navy],[.86,3,steel],[.695,6,ink],[.49,8,gold],[.355,11,navy],[.19,13,signal]]){
      const start=z+sign*deep;
      spindle(x,y,start,[[-3,r*k],[3,r*k]],tone,false,10);
    }
    for(let j=0;j<6;j++){
      const a=j*pi/3;
      spindle(x+r*.77*cos(a),y+r*.77*sin(a),z+sign*6,[[-2,3],[2,3]],sun,false,6);
    }
  }
  // Crown points flow back into the central spine.
  for(const s of [-1,1]){
    shell([[29,3,171,5,54*s],[81,11,156,9,57*s],[153,3,136,6,16*s]],gild);
    shell([[85,3,143,6,87*s],[129,10,130,7,75*s],[187,4,117,5,34*s]],gild);
    shell([[158,4,15,12,s*129],[208,11,15,18,s*112],[274,2,13,8,s*57]],bright);
    shell([[115,30,-68,28,s*107],[193,23,-66,25,s*90],[238,10,-45,12,s*66]],gild);
    for(let j=0;j<3;j++){
      const z=93+23*j,x=(125-j*7)*s;
      shell([[z,9,110-j*8,4,x],[z+11,6,106-j*8,3,x]], [navy]);
    }
  }
  for(const [z,r,length,c] of [[230,61,30,ink],[254,55,13,gold],[266,45,14,edge],[279,40,7,ink],[286,25,4,brass]])
    spindle(0,-50,z,[[0,r],[length,r-2]],c);
  bearing(0,-50,290,32,1);
  // A recessed cargo well and a stepped stern nozzle.
  for(const [y,r,h,c] of [[54,132,31,edge],[81,132,9,gold],[90,115,10,navy],[99,95,6,ink],[104,68,5,brass]])
    spindle(0,y,-188,[[0,r],[h,r-3]],c,true);
  for(const [z,r,c] of [[-328,65,navy],[-334,54,gold],[-341,43,ink],[-344,33,signal]])
    spindle(0,0,z,[[0,r],[12,r+1]],c);
  bearing(0,0,-346,29,-1);
  for(const s of [-1,1]){
    // Gilded brows, inset fluted cheek plates, raised enamel crown.
    shell([[-25,3,146,4,s*94],[41,14,163,8,s*85],[125,9,133,8,s*78],[211,4,102,6,s*50]],gild);
    for(let j=0;j<3;j++){
      const z=28+27*j,x=121-2*j,y=144-6*j;
      shell([[z-13,2,y+10,5,s*(x-11)],[z,16,y,8,s*x],[z+8,9,y-5,6,s*(x+6)]],[navy,edge,navy,navy,edge,navy]);
    }
    shell([[68,2,196,6,s*25],[108,10,183,7,s*29],[158,3,150,6,s*10]],gild);
  }
  shell([[18,2,201,4],[69,17,195,8],[118,2,182,3]],gild);
  shell([[39,2,205,4],[68,9,202,7],[101,2,191,4]],[navy]);
  seal('Keel');
  for(const s of [-1,1]){
    shell([[174,3,24,3,s*125],[226,8,23,5,s*99],[263,17,22,6,s*43],[270,2,22,4,s*21]],[signal]);
  }
  shell([[259,17,21,13],[271,13,21,13],[278,6,21,7]],[sun]);
  seal('Optic',0,21,266,true);
  for(const s of [-1,1]){
    const tag=s<0?'Port':'Starboard';
    // A curved engine pod under a swept heraldic wing with inset blue shield.
    shell([[-258,41,-14,43,s*219],[-135,77,-12,78,s*211],[48,68,-13,70,s*190],[142,28,-5,32,s*174]], [edge,steel,navy,navy,edge,ink,navy,steel,ink,edge,navy]);
    for(const [y,r,c] of [[-107,52,ink],[-96,62,gold],[-82,68,edge],[-66,67,navy],[-44,70,silver]])
      spindle(s*216,y,-54,[[0,r],[17,r+3]],c,true);
    for(const [z,r,c] of [[-255,55,edge],[-264,51,gold],[-268,43,ink],[-271,32,signal]])
      spindle(s*220,-21,z,[[0,r],[13,r+3]],c);
    bearing(s*220,-21,-274,29,-1);
    bearing(s*174,-5,144,27,1);
    shell([[149,3,11,4,s*175],[161,12,6,8,s*175],[166,3,0,5,s*175]],[gold]);
    const wing=[[165,160],[245,86],[306,-57],[369,-283],[263,-205],[142,-104],[123,70]];
    plaque(wing,20,24,navy,s);plaque(wing,43,14,gold,s);
    shell([[-268,3,60,5,s*356],[-182,38,65,22,s*291],[-57,79,65,41,s*222],[48,70,66,59,s*195],[129,25,60,22,s*177],[161,3,53,6,s*165]],bright);
    shell([[-201,3,86,5,s*308],[-62,48,102,15,s*226],[42,44,115,16,s*195],[108,3,99,7,s*181]],gild);
    shell([[-179,2,93,5,s*299],[-54,37,111,12,s*223],[40,35,120,14,s*195],[94,2,108,7,s*183]],[navy]);
    shell([[-88,2,116,5,s*235],[5,17,133,5,s*207],[60,2,128,5,s*193]],gild);
    for(let j=0;j<3;j++){
      const x=180+j*19,z=-155-j*15;
      shell([[z-86,3,49,5,s*(x+41)],[z,16,62,19,s*x],[z+63,7,64,17,s*(x-13)]],j===2?gild:bright);
    }
    for(let j=0;j<3;j++){
      const x=266-j*7,z=-69+29*j;
      shell([[z-8,11,90+j*3,4,s*x],[z+7,9,89+j*3,5,s*x]],[navy]);
    }
    for(let j=0;j<4;j++)spindle(s*(279-9*j),59,-49+23*j,[[0,5],[6,4]],brass,true,7);
    spindle(s*216,-113,-54,[[0,45],[9,51]],edge,true);
    spindle(s*216,-116,-54,[[0,32],[5,39]],signal,true);
    seal(tag+'Wing',s*135,26,0);
    // Counter-rotating cargo jaws. The tip remains above the socket lip.
    shell([[-309,6,88,16,s*74],[-263,25,104,42,s*87],[-191,33,112,48,s*101],[-99,21,111,43,s*89],[-66,4,109,18,s*79]],bright);
    shell([[-284,5,135,8,s*82],[-202,13,157,12,s*96],[-100,6,148,8,s*89]],gild);
    seal(tag+'Clamp',s*98,94,-188);
  }
  for(const [x,z,r,h] of [[-46,-208,39,90],[38,-187,42,121],[0,-168,45,164]]){
    loft([[0,.77],[.25,1],[.76,.82],[1,.045]].map(([f,k])=>ring(6,a=>[x*(1+f*.53)+k*r*cos(a),103+h*f,z-f*25-k*r*sin(a)])),
      [0x7a46cc,0xbb83fa,0xf7caff,0xb995ff,0x6144bd,0x965dff],0xf7ddff);
  }
  seal('Corium',0,102,-188);
  return parts;
}

export function makeSquire(T,row,side){
  let cache=patterns.get(T);
  if(!cache)patterns.set(T,cache=[]);
  const parts=cache[side]??=forge(T,side?0xff937a:0x7aedff);
  const s=row.squire={wings:[],clamps:[]};
  if(row.monarch){
    const shadow=new T.Mesh(new T.CircleGeometry(.27,18),
    new T.MeshBasicMaterial({color:0x171323,transparent:true,opacity:.23,depthWrite:false}));
  shadow.rotation.x=-pi*.5;shadow.position.y=.012;shadow.scale.y=.79;
  Object.assign(shadow.userData,{ownGeometry:true,ownMaterial:true});
    row.g.add(shadow);
  }
  const surface=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.4});
  const lens=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  let triangles=0;
  for(const part of parts){
    const {name,x,y,z,light}=part,mesh=new T.Mesh(part.geometry.clone(),light?lens:surface);
    mesh.name=name;mesh.position.set(x,y,z);
    Object.assign(mesh.userData,{ownGeometry:true,ownMaterial:true});
    triangles+=mesh.geometry.attributes.position.count/3;
    (name==='Corium'?row.cargo:row.body).add(mesh);
    if(name.endsWith('Wing'))s.wings.push(mesh);
    if(name.endsWith('Clamp'))s.clamps.push(mesh);
    if(name==='Optic')s.eye=mesh;
  }
  row.body.name='Squire';row.cargo.name='Hold';row.cargo.visible=false;
  s.socket=new T.Group();s.socket.name='CrownSocket';s.socket.position.set(0,-.05,.284);row.body.add(s.socket);
  Object.assign(row.g.userData.unitArt,{signature:'T-monarch-squire-01',revision:'squire-01',triangles,sculpt:'squire',motion:'idle'});
}

export function poseSquire(row,u,p,time,reduced,exit){
  const {body,cargo,squire:s}=row,info=row.g.userData.unitArt;
  const reacting=crewReaction(u,time,reduced),loaded=!!u.carry;
  const mining=!exit&&!reacting&&u.mode==='mining',flying=!exit&&!mining&&!!p?.moving;
  const motion=exit?.name||reacting?.name||(mining?'mine':loaded?'haul':flying?'walk':'idle');
  const now=reduced?0:time,phase=(u.serial||0)*.85+now*3.23;
  const {look,lens}=restCycle(info.id,u,now),hover=reduced?0:sin(phase);
  const {i,draw,hit,pull}=mining&&!reduced?mineBeat(u,time,row.mineClock):{i:0,draw:0,hit:0,pull:0};
  const bank=[.23,-.32,.14,-.18][i],lift=[1,.77,1.32,.84][i];
  const drive=flying&&!reduced?(loaded?.72:1):0,drift=cos(phase*.67)*drive;
  const braking=drive*Math.max(0,((p.progress??0)-.71)/.29)**2;
  const shock=reacting?sin(pi*reacting.progress):0;
  const knock=motion==='hit'?shock:0,bump=motion==='attack'?shock:0;
  const roll=bank*(draw-.25*hit)+.12*drift+.31*knock;
  body.position.set(.016*drift,.365+.023*hover+.072*lift*draw-.047*hit-.026*loaded+.015*drive,.091*hit-.045*draw-.062*knock+.049*bump);
  body.rotation.set(.176*drive-.25*braking+.19*hit-.15*draw-.087*pull-.25*knock+.17*bump,
    .07*drift+(motion==='idle'&&!reduced?.145*look:0),roll);
  s.eye.position.x=motion==='idle'&&!reduced?.009*look:0;
  s.eye.material.color.setScalar(.83+(!reduced?lens:0)*.75);
  for(let j=0;j<2;j++){
    const sign=j?1:-1,wing=s.wings[j];
    wing.rotation.set(-.11*drive+.165*draw-.15*hit+.26*braking,-sign*(.13*drive+.11*knock),
      sign*(.034*hover-.153*drive+.28*draw-.19*hit-.34*knock)-roll*.52);
    wing.position.x=sign*(.135+.028*draw-.023*drive+.016*hit);
    s.clamps[j].rotation.z=sign*((loaded?.13:.46)-.59*draw-.24*pull);
  }
  cargo.visible=loaded&&!exit;
  cargo.rotation.z=-roll*.21;
  cargo.position.y=loaded&&!reduced?.005*hover:0;
  info.motion=motion;info.mineVariant=mining?i:null;
}

// The live tool sits beside the hull so extending it cannot move the health bar.
// All transforms are local to this shuttle, even if several share a mining cell.
function equipment(T,row){
  const mount=new T.Group(),head=new T.Group();
  row.g.add(mount);mount.add(head);
  function part(parent,geometry,color,lit=false){
    const material=lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,metalness:.34,roughness:.45});
    const mesh=new T.Mesh(geometry,material);
    Object.assign(mesh.userData,{ownGeometry:true,ownMaterial:true});
    parent.add(mesh);return mesh;
  }
  const barrel=(parent,z,r,h,c)=>{
    const mesh=part(parent,new T.CylinderGeometry(r,r,h,10),c);
    mesh.position.z=z;mesh.rotation.x=pi*.5;return mesh;
  };
  barrel(mount,.048,.051,.105,navy);barrel(mount,.076,.054,.022,gold);
  barrel(mount,.096,.052,.013,silver);
  const slider=barrel(mount,0,.03,1,steel);
  const rail=part(mount,new T.BoxGeometry(.014,.01,1),0x89eeff,true);
  rail.position.y=.029;
  barrel(head,-.134,.044,.035,brass);
  barrel(head,-.118,.051,.014,gold);
  const core=part(head,new T.OctahedronGeometry(.045),0xffd274,true);
  core.position.z=-.058;core.scale.z=1.26;
  for(let j=0;j<4;j++){
    const a=j*pi*.5;
    const tine=part(head,new T.TubeGeometry(new T.CatmullRomCurve3(
      [[.035,-.12],[.062,-.087],[.057,-.045],[.016,-.009]].map(([r,z])=>new T.Vector3(r*cos(a),r*sin(a),z))
    ),7,.011,5,false),j%2?gold:white);
    tine.name='Crown';
  }
  return {mount,head,slider,rail,ray:new T.Raycaster()};
}

export function workSquire(T,row,u,time,vein){
  const s=row.squire,info=row.g.userData.unitArt;
  if(s.tool)s.tool.mount.visible=false;
  info.toolExtended=false;
  if(!vein||info.motion!=='mine'||!row.mineClock)return;
  const {mount,head,slider,rail,ray}=s.tool??=equipment(T,row);
  const {i,draw,hit,pull}=mineBeat(u,time,row.mineClock);
  const start=s.socket.getWorldPosition(new T.Vector3()),big=vein.userData.mineTier==='large';
  vein.updateWorldMatrix(true,true);
  const target=vein.getWorldPosition(new T.Vector3());
  target.y+=(big?.32:.19)+[0,-.025,.042,.019][i];
  ray.set(start,target.sub(start).normalize());
  const mark=ray.intersectObjects(vein.children.filter(o=>o.userData.vein),false)[0]?.point;
  if(!mark)return;
  const dir=mark.sub(start),gap=dir.length();
  if(gap<.001)return;
  const across=new T.Vector3(dir.z,0,-dir.x).normalize();
  dir.multiplyScalar(hit+(1-hit)*Math.min(.8,.265/gap));
  dir.addScaledVector(across,([-.079,.096,.012,-.107][i]*draw+.055*pull)*(1-hit));
  dir.y+=(draw*[.138,.052,.216,.085][i]-.046*pull)*(1-hit);
  const local=row.g.worldToLocal(start.clone().add(dir));
  row.g.worldToLocal(start);local.sub(start);
  const length=local.length(),k=Math.min(1,length/.32);
  if(k<.01)return;
  mount.position.copy(start);mount.scale.setScalar(k);
  mount.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),local.normalize());
  head.position.z=length/k;head.rotation.z=row.mineClock.cycles*7;
  const span=head.position.z-.184;
  slider.scale.y=rail.scale.z=span;
  slider.position.z=rail.position.z=.064+span/2;
  mount.visible=info.toolExtended=true;
}
