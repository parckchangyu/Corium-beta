// CORIUM unit art v1.311. A model is the source of truth for both play and portrait.
// Geometry is authored in a common foot-origin rig, front = +Z, Y = up.
// Build one vertex-lit mesh per bone; no per-part draw calls, no random variants.
export function createUnitArt(T,catalog){
  if(catalog?.revision!=='unit-v1311'||catalog.units.length!==60||catalog.troopers.length!==3)throw Error('Unit art catalog');
  const all=[...catalog.units,...catalog.troopers],byId=new Map(all.map(u=>[u.id,u])),cache=new Map(),geometries=new Map(),mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const keyFor=f=>catalog.palettes[f]||catalog.palettes.union;
  const color=h=>Number.parseInt(h,16);
  const tone=(v,s)=>new T.Color(v).multiplyScalar(s);
  const primitive=(key,fn)=>{if(!geometries.has(key))geometries.set(key,fn());return geometries.get(key)};
  const cube=()=>primitive('cube',()=>new T.BoxGeometry(1,1,1));
  const gem=()=>primitive('gem',()=>new T.OctahedronGeometry(1));
  const round=()=>primitive('round',()=>new T.IcosahedronGeometry(1,1));
  const cyl=()=>primitive('cylinder',()=>new T.CylinderGeometry(1,1,1,8));
  const torus=()=>primitive('ring',()=>new T.TorusGeometry(1,.13,4,10));
  // Chamfered prism, a deliberately broad faceted face with real edge lights.
  function bevel(){
    return primitive('chamfer',()=>{
      const p=[],N=8,ring=(y,w)=>[[-.36*w,y,-.5*w],[.36*w,y,-.5*w],[.5*w,y,-.36*w],[.5*w,y,.36*w],[.36*w,y,.5*w],[-.36*w,y,.5*w],[-.5*w,y,.36*w],[-.5*w,y,-.36*w]];
      const rings=[ring(-.5,.80),ring(-.35,1),ring(.35,1),ring(.5,.80)];
      const tri=(a,b,c)=>p.push(...a,...b,...c);
      for(let j=0;j<3;j++)for(let k=0;k<N;k++){const n=(k+1)%N;tri(rings[j][k],rings[j+1][k],rings[j][n]);tri(rings[j][n],rings[j+1][k],rings[j+1][n]);}
      for(let k=0;k<N;k++){const n=(k+1)%N;tri([0,-.5,0],rings[0][k],rings[0][n]);tri([0,.5,0],rings[3][n],rings[3][k]);}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return g;
    });
  }
  const light=new T.Vector3(-.58,.83,.47).normalize();
  function batch(){
    const p=[],c=[],v=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),nm=new T.Matrix3();let parts=0;
    function mesh(g,col,pos,scale,rot=[0,0,0],glow=false){
      const a=g.attributes.position,no=g.attributes.normal,ix=g.index,clr=new T.Color(col);
      q.setFromEuler(new T.Euler(...rot));m.compose(new T.Vector3(...pos),q,new T.Vector3(...scale));nm.getNormalMatrix(m);
      for(let j=0;j<(ix?ix.count:a.count);j++){const k=ix?ix.getX(j):j;v.fromBufferAttribute(a,k).applyMatrix4(m);n.fromBufferAttribute(no,k).applyMatrix3(nm).normalize();
        const shade=glow?1:.58+.44*Math.max(0,n.dot(light))+.10*Math.max(0,n.y);
        p.push(v.x,v.y,v.z);c.push(clr.r*shade,clr.g*shade,clr.b*shade);}
      parts++;
    }
    function box(x,y,z,w,h,l,col,rot=[0,0,0],glow=false){mesh(cube(),col,[x,y,z],[w,h,l],rot,glow)}
    function plate(x,y,z,w,h,l,col,rot=[0,0,0],glow=false){mesh(bevel(),col,[x,y,z],[w,h,l],rot,glow)}
    function crystal(x,y,z,w,h,l,col,rot=[0,.32,0],glow=true){mesh(gem(),col,[x,y,z],[w,h,l],rot,glow)}
    function sphere(x,y,z,w,h,l,col,rot=[0,0,0],glow=false){mesh(round(),col,[x,y,z],[w,h,l],rot,glow)}
    function rod(a,b,r,col,glow=false){
      const v=new T.Vector3(...a),w=new T.Vector3(...b),d=w.clone().sub(v),len=d.length();if(len<.0001)return;
      const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
      mesh(cyl(),col,v.add(w).multiplyScalar(.5).toArray(),[r,len,r],[e.x,e.y,e.z],glow);
    }
    function disc(x,y,z,r,thickness,col,axis='z',glow=false){mesh(cyl(),col,[x,y,z],[r,thickness,r],axis==='z'?[Math.PI/2,0,0]:axis==='x'?[0,0,Math.PI/2]:[0,0,0],glow)}
    function ring(x,y,z,r,col,axis='z',glow=false){mesh(torus(),col,[x,y,z],[r,r,r],axis==='x'?[0,Math.PI/2,0]:axis==='y'?[Math.PI/2,0,0]:[0,0,0],glow)}
    function tri(a,b,d,col,glow=false){
      const N=new T.Vector3(...b).sub(new T.Vector3(...a)).cross(new T.Vector3(...d).sub(new T.Vector3(...a))).normalize(),cc=new T.Color(col);
      const s=glow?1:.6+.4*Math.abs(N.dot(light));for(const v of [a,b,d]){p.push(...v);c.push(cc.r*s,cc.g*s,cc.b*s)}parts++;
    }
    function quad(a,b,c,d,col,glow=false){tri(a,b,c,col,glow);tri(a,c,d,col,glow)}
    function finish(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeBoundingBox();g.computeBoundingSphere();return {g,parts,triangles:p.length/9}}
    return {mesh,box,plate,crystal,sphere,rod,disc,ring,tri,quad,finish};
  }
  function palette(u){
    const a=keyFor(u.faction),d=u.design;
    return {key:color(a.key),armor:color(a.armor),dark:color(a.dark),trim:color(a.trim),support:color(a.support),skin:color(d.skin),hair:color(d.hair),white:0xd9e7e0,black:0x20242a,
      iron:u.faction==='black_comet'?0x68636a:u.faction==='astra'?0x785335:0x526d84,edge:u.faction==='black_comet'?0xb67a54:u.faction==='astra'?0xd2ae76:0x94aaba,
      accent:u.faction==='black_comet'?0xffbd76:u.faction==='astra'?0xd5efb2:0xc4f4ff,
      cloth:u.faction==='black_comet'?0x763a35:u.faction==='astra'?0x41624b:0x31465d};
  }
  function buildHead(B,u,P,m){
    const {plate,box,sphere,rod,disc,crystal,tri}=B,d=u.design,H=d.head,F=u.faction,skin=P.skin,shade=tone(skin,.72),hilite=tone(skin,1.10);
    const w=.221,h=.253;
    plate(0,.012,0,w,h,.202,skin);
    plate(0,-.055,.015,.182,.115,.175,skin);plate(0,-.112,.001,.107,.048,.100,shade);
    // Cheek planes, eyes, brows and nose read in the actual bust render.
    for(const s of [-1,1]){
      plate(s*.061,.013,.084,.071,.061,.028,hilite,[0,s*.15,0]);
      box(s*.050,.037,.102,.061,.019,.012,P.black);
      box(s*.050,.038,.110,.037,.010,.008,F==='astra'?P.key:0xd7d8ce);
      box(s*.046,.038,.115,.016,.010,.006,F==='astra'?0x567c4c:0x383c35);
      box(s*.049,.063,.106,.066,.011,.011,P.hair,[0,0,s*.10]);
      sphere(s*.111,.004,.000,.023,.045,.030,skin);
    }
    plate(0,-.002,.111,.030,.060,.038,hilite);box(0,-.051,.109,.052,.012,.008,shade);
    if(['beard','mustache'].includes(d.feature)){
      box(0,-.049,.113,.073,.018,.010,P.hair);
      if(d.feature==='beard'){plate(0,-.095,.066,.153,.085,.103,P.hair);for(const s of [-1,1])plate(s*.079,-.045,.050,.035,.108,.096,P.hair,[0,s*.20,0]);}
    }
    plate(0,.122,-.009,.229,.073,.208,P.hair);
    plate(0,.055,-.087,.219,.160,.065,P.hair);
    if(['bob','braids','pony'].includes(d.feature)){
      for(const s of [-1,1])plate(s*.103,.010,-.015,.040,.149,.133,P.hair);
      if(d.feature==='pony')rod([0,.07,-.10],[0,-.13,-.176],.039,P.hair);
      if(d.feature==='braids')for(const s of [-1,1])for(let j=0;j<4;j++)plate(s*(.095+.008*j),-.030-j*.043,-.085,.038,.050,.043,P.hair,[0,0,s*.15]);
    }else if(d.feature==='curls')for(let j=0;j<7;j++){const a=j*Math.PI/3.5; sphere(.075*Math.sin(a),.137,.058*Math.cos(a),.044,.034,.044,P.hair)}
    if(F==='astra'){
      const antler=d.head,wide=/wide|fan/.test(antler)?1.3:/crown/.test(antler)?.78:1,tall=/tall/.test(antler)?1.34:/crown/.test(antler)?.76:1,sweep=/swept/.test(antler)?-.065:0;
      for(const s of [-1,1]){
        tri([s*.105,.045,-.020],[s*.190,.105,-.036],[s*.110,-.019,-.012],skin);
        const len=antler==='antlerasym'&&s===1?.70:1,A=[s*.061,.135,.010],B0=[s*.125*wide,.213*tall,sweep],C=[s*.162*wide*len,.323*tall,sweep-.018],D=[s*.126*wide*len,.271*tall,sweep+.046];
        rod(A,B0,.025,P.iron);rod(B0,C,.018,P.trim);rod(B0,D,.014,P.trim);rod(D,[s*.116*wide,.323*tall,sweep+.062],.009,P.edge);
        rod(B0,[s*.198*wide,.24*tall,sweep+.005],.012,P.trim);
        crystal(s*.063,.139,.076,.023,.036,.015,P.key,[0,0,s*.23]);
      }
      plate(0,.105,.098,.089,.025,.023,P.armor);crystal(0,.108,.121,.023,.024,.016,P.key);
      return;
    }
    if(H==='sealed'||H==='heavy'||H==='open'||H==='visor'||H==='scrap'||H==='officer'){
      const full=H==='sealed',heavy=H==='heavy',scrap=H==='scrap';
      plate(0,.110,-.014,.258,heavy?.142:.112,.241,P.armor,[0,0,scrap?.095:0]);
      for(const s of [-1,1]){
        plate(s*.122,.030,-.012,heavy?.073:.052,.145,.153,scrap&&s===1?P.iron:P.support,[0,0,s*.06]);
        box(s*.145,.071,.054,.018,.035,.060,P.key,undefined,true);
      }
      if(heavy||full||H==='visor'){
        plate(0,.051,.112,.224,full?.124:.073,.045,P.dark);
        box(0,.058,.139,.184,full?.046:.026,.010,full?P.key:0x81a8af,undefined,true);
        plate(0,.095,.142,.235,.028,.038,P.trim);
      }
      if(full){plate(0,-.054,.098,.199,.095,.073,P.support);box(0,-.044,.138,.093,.014,.015,P.trim);for(const s of [-1,1])box(s*.056,-.071,.135,.022,.030,.014,P.dark)}
      if(H==='officer'){plate(0,.127,.055,.258,.052,.212,P.dark);box(0,.098,.163,.186,.018,.079,P.iron);box(0,.135,.155,.046,.022,.013,P.trim)}
    }
    if(['optic','goggles','headset'].includes(H)){
      plate(-.123,.035,-.015,.048,.100,.091,P.dark);
      rod([-.132,.066,-.021],[-.11,.133,-.038],.014,P.trim);
      if(H==='optic'){disc(.058,.035,.126,.039,.036,P.dark);disc(.058,.035,.148,.026,.014,P.key,'z',true);rod([.07,.084,.115],[.126,.103,-.01],.013,P.trim)}
      if(H==='goggles')for(const s of [-1,1]){disc(s*.055,.041,.123,.038,.036,P.iron);disc(s*.055,.041,.145,.026,.016,0xdba062,'z',true);}
      if(H==='headset'){rod([-.139,.025,.018],[-.105,-.026,.098],.009,P.iron);sphere(-.105,-.026,.098,.013,.012,.012,P.key)}
    }
    if(H==='jaw'||(F==='black_comet'&&H==='scrap')){plate(.012,-.087,.065,.208,.058,.129,P.iron);rod([-.115,-.035,.037],[-.071,-.101,.084],.014,P.edge);box(.084,-.079,.136,.026,.022,.015,P.key,undefined,true)}
  }
  function gear(B,u,P,w){
    const {plate,box,rod,disc,ring,crystal,sphere,tri}=B,F=u.faction,G=u.design.gear,k=P.key,a=P.armor,t=P.trim,D=P.dark,I=P.iron;
    const x=.145*w,y=.49,z=-.17;
    function pack(width=.21,height=.25,depth=.13,col=a){plate(0,y,z,width*w,height,depth,col);box(0,y+.01,z-depth*.55,width*w*.66,.039,.014,k,undefined,true)}
    switch(G){
      case 'shield':case 'collar':case 'pouches':case 'brace':case 'pistons':pack(.18,.19,.11,I);break;
      case 'barrier':case 'buckler':pack(.23,.20,.14,P.support);for(const s of [-1,1])disc(s*x,y,z-.05,.055,.033,k,'z',true);break;
      case 'radiator':case 'branchfan':
        pack(.20,.23,.10,I);
        for(let j=0;j<5;j++){const s=j-2;rod([s*.030,y-.02,z],[s*.065,y+.19-Math.abs(s)*.032,z-.035],.024,F==='astra'?t:I);box(s*.065,y+.18-Math.abs(s)*.032,z-.035,.034,.042,.032,k,undefined,true)}break;
      case 'thruster':case 'boostboots':
        for(const s of [-1,1]){plate(s*.09,y,z,.103,.25,.135,P.support);disc(s*.09,y-.142,z,.048,.038,k,'y',true)}break;
      case 'scope':case 'antenna':case 'radio':case 'scanner':case 'lens':
        pack(.20,.24,.13,I);for(const s of [-1,1]){const h=G==='antenna'?.29:G==='radio'?.23:.16;rod([s*.08,y+.07,z],[s*.13,y+h,z-.028],.014,t);sphere(s*.13,y+h,z-.028,.023,.025,.023,k,undefined,true)}break;
      case 'ammo':pack(.25,.27,.16,I);for(let j=0;j<5;j++)plate(-.075+j*.035,y,z-.094,.022,.14,.024,t);break;
      case 'mortar':case 'scrapcannon':case 'woodcannon':
        pack(.24,.23,.13,I);rod([.06,y-.07,z],[.12,y+.32,.10],.075,a);rod([.12,y+.32,.10],[.14,y+.40,.15],.065,I);disc(.14,y+.40,.15,.046,.02,k,'z',true);
        for(let j=0;j<3;j++)disc(-.09,y+.03-j*.075,z-.085,.04,.032,t,'z');break;
      case 'battery':case 'engine':case 'boiler':case 'pump':
        pack(.24,.29,.17,I);for(const s of [-1,1]){rod([s*.092,y-.13,z-.037],[s*.092,y+.13,z-.037],.049,G==='pump'?0xb7c1a6:a);disc(s*.092,y+.137,z-.037,.051,.024,t,'y');box(s*.09,y,z-.095,.027,.105,.013,k,undefined,true);}
        if(F==='black_comet'){rod([-.11,y+.08,z],[.01,y+.18,z-.08],.023,P.edge);rod([.01,y+.18,z-.08],[.13,y+.12,z-.09],.022,t);}break;
      case 'coil':case 'halo':
        pack(.18,.20,.11,I);ring(0,y+.16,z-.035,.152,G==='halo'?t:P.edge);ring(0,y+.16,z-.042,.115,k,'z',true);crystal(0,y+.16,z-.02,.045,.052,.04,k);break;
      case 'medic':pack(.26,.28,.15,0xb9c4c0);box(0,y,z-.085,.109,.026,.014,k,undefined,true);box(0,y,z-.085,.031,.112,.014,k,undefined,true);for(const s of [-1,1])disc(s*.115,y-.07,z,.037,.10,t,'y');break;
      case 'repair':pack(.22,.24,.15,I);for(const s of [-1,1]){const A=[s*.10,y+.03,z],E=[s*.20,y+.23,z-.045],C=[s*.26,y+.12,.005];rod(A,E,.024,I);rod(E,C,.021,t);rod(C,[C[0],C[1]-.057,C[2]+.02],.013,k,true)}break;
      case 'coat':case 'cape':
        pack(.18,.18,.09,P.support);
        for(const s of [-1,1]){tri([s*.15*w,.59,-.09],[s*.17*w,.24,-.17],[s*.02,.19,-.18],P.cloth);tri([s*.15*w,.59,-.09],[s*.02,.19,-.18],[0,.56,-.12],P.cloth);rod([s*.15*w,.56,-.10],[s*.17*w,.24,-.17],.011,t)}break;
      case 'winch':case 'rootcable':pack(.18,.22,.12,I);disc(-.12,y+.08,z-.045,.09,.076,P.iron);ring(-.12,y+.08,z-.09,.074,P.edge);rod([-.12,y+.14,z-.10],[-.20,y-.10,-.05],.021,k);break;
      case 'speaker':pack(.18,.20,.12,D);disc(-.18,y+.10,.00,.078,.09,I,'x');disc(-.234,y+.10,.00,.055,.02,k,'x',true);break;
      case 'spiderlegs':case 'stiltlegs':case 'frame':pack(.19,.24,.13,I);for(const s of [-1,1]){rod([s*.08,y+.07,z],[s*.15,y-.11,z-.035],.024,t);rod([s*.15,y-.11,z-.035],[s*.13,.26,-.04],.018,P.edge)}break;
      case 'rootarmor':case 'leafmantle':case 'rootpods':case 'pipes':
        pack(.18,.23,.12,P.armor);for(const s of [-1,1]){rod([s*.05,.36,z],[s*.14,.55,z-.03],.033,P.iron);rod([s*.14,.55,z-.03],[s*.19,.67,z],.022,t);crystal(s*.13,.52,z-.09,.040,.065,.040,k);
          if(G==='rootpods'||G==='pipes')rod([s*.08,.39,z],[s*.115,.66,z-.09],.037,a);}
        break;
      case 'orepack':pack(.27,.30,.19,P.support);plate(0,y+.018,z-.112,.19,.20,.06,P.iron);box(0,y-.052,z-.15,.17,.025,.014,k,undefined,true);break;
      case 'scrapbasket':
        pack(.28,.23,.17,D);for(const s of [-1,1])rod([s*.125,y-.14,z-.10],[s*.135,y+.14,z-.10],.023,I);for(let j=0;j<3;j++)rod([-.13,y-.10+j*.095,z-.12],[.13,y-.10+j*.095,z-.12],.015,t);break;
      case 'seedpod':
        sphere(0,y,z,.14,.18,.12,a);for(const s of [-1,1])rod([s*.12,y+.095,z],[s*.07,y-.15,z-.08],.018,t);crystal(0,y,z-.12,.050,.100,.038,k);break;
      default:pack();
    }
  }
  // Individual weapons are assembled as coherent sculpted shapes with
  // distinct profile and focal accent; all use actual arm attachment.
  function weapon(B,type,P,side,u){
    const {box,plate,rod,disc,ring,crystal,sphere,tri,quad}=B,D=P.dark,I=P.iron,A=P.armor,K=P.key,E=P.edge,T0=P.trim,as=u.faction==='astra',bc=u.faction==='black_comet';
    const y=-.235,z=.085,sg=side;
    function handle(l=.11){rod([0,y-.04,z],[0,y+l,z],.024,I)}
    function rail(len=.32,thick=.065,col=A){
      plate(0,y+.017,z+len*.30,thick*1.45,thick*1.1,len*.67,col);
      rod([0,y+.02,z+len*.20],[0,y+.02,z+len],thick*.36,D);
      box(0,y+.052,z+len*.34,thick*.76,.022,len*.38,K,undefined,true);
      disc(0,y+.02,z+len,thick*.33,.026,E);
    }
    function blade(length=.28,bend=.05){
      handle();const a=[-.025,y+.05,z],b=[.025,y+.05,z],c=[bend,y+.05,z+length],d=[bend-.033,y+.09,z+length*.78];
      tri(a,b,c,I);tri(a,c,d,A);rod(b,c,.009,K,true);
    }
    function shield(scrap=false,small=false){
      const w=small?.155:.255,h=small?.205:.380,cx=sg*.023;
      plate(cx,-.12,.13,w,h,.067,scrap?I:A,[0,0,scrap?sg*.12:0]);plate(cx,-.12,.17,w*.76,h*.80,.023,scrap?A:P.support);
      for(const s of [-1,1])box(cx+s*w*.40,-.12,.176,.021,h*.81,.016,E);
      box(cx,-.12,.186,.040,h*.55,.014,K,undefined,true);
      if(scrap){box(cx+.032,-.18,.187,.087,.044,.014,0x52788d);rod([cx-.09,-.04,.19],[cx+.086,-.15,.19],.012,T0)}
      else if(as)for(const x of [-.055,0,.055])rod([cx+x,-.28,.188],[cx+x*.75,.04,.188],.012,P.iron);
    }
    function claw(shear=false,wide=.13){
      plate(0,y,.13,.112,.115,.131,I);disc(0,y,.197,.046,.018,E);for(const s of [-1,1]){rod([s*.032,y,.19],[s*wide*.50,y+.01,.31],.029,A);rod([s*wide*.50,y+.01,.31],[s*wide*.25,y,.405],.020,T0)}
      box(0,y+.035,.205,.053,.024,.046,K,undefined,true);
    }
    function staff(length=.55,head='gem'){
      rod([0,-.40,.085],[0,length-.40,.085],.024,as?I:E);rod([0,-.08,.087],[0,.13,.087],.014,K,true);
      const top=length-.40;
      if(head==='blade'){tri([-.04,top-.05,.085],[.045,top+.16,.085],[.04,top-.055,.16],E);rod([.04,top-.055,.16],[.045,top+.16,.085],.010,K,true)}
      else if(head==='hammer'){plate(0,top,.09,.21,.10,.16,A);box(0,top+.06,.09,.14,.020,.13,K,undefined,true)}
      else if(head==='halberd'){tri([0,top-.08,.08],[.18,top+.04,.08],[.07,top+.17,.08],A);tri([0,top-.08,.08],[.18,top+.04,.08],[.04,top+.04,.09],E);rod([.18,top+.04,.08],[.07,top+.17,.08],.012,K,true)}
      else crystal(0,top+.04,.09,.061,.095,.061,K);
    }
    switch(type){
      case 'shield':shield();break;
      case 'scrapshield':shield(true);break;
      case 'buckler':shield(false,true);break;
      case 'baton':handle(.22);plate(0,-.08,.08,.057,.35,.068,I);box(0,.05,.12,.032,.090,.014,K,undefined,true);break;
      case 'twin':blade(.29,sg*.032);break;
      case 'curvedblade':blade(.37,.10);break;
      case 'spear':staff(.73,'blade');break;
      case 'hammer':staff(.53,'hammer');break;
      case 'halberd':staff(.63,'halberd');break;
      case 'staff':case 'rootstaff':case 'tuner':case 'dualstaff':staff(type==='staff'?.54:.48);break;
      case 'fist':case 'rivet':case 'piston':case 'knotfist':
        plate(0,y,.064,type==='fist'?.150:.177,.17,.17,A);
        plate(0,y,.158,.16,.116,.115,I);for(let j=0;j<3;j++)box(-.052+j*.052,y,.225,.044,.083,.047,E);
        if(as){for(const s of [-1,1])rod([s*.06,y-.11,.055],[s*.072,y+.06,.20],.022,P.trim)}else{for(const s of [-1,1])rod([s*.065,y+.15,.035],[s*.065,y-.02,.11],.023,E)}
        box(0,y+.055,.20,.077,.020,.043,K,undefined,true);if(type==='rivet')rod([0,y,.18],[0,y,.31],.042,T0);break;
      case 'shears':case 'claw':case 'salvageclaw':claw(type==='shears',type==='shears'?.19:.14);break;
      case 'hook':plate(0,y,.085,.09,.13,.13,I);rod([0,y,.14],[0,y,.34],.037,A);rod([0,y,.34],[.09,y,.40],.031,E);rod([.09,y,.40],[.13,y,.32],.022,T0);ring(0,-.11,.07,.059,K,'z',true);break;
      case 'sniper':case 'scrapsniper':rail(.45,.067);rod([0,y+.09,.20],[0,y+.09,.35],.021,D);disc(0,y+.09,.35,.023,.022,K,'z',true);break;
      case 'railgun':case 'lance':rail(.40,.105);for(const s of [-1,1])rod([s*.048,y+.02,.14],[s*.036,y+.02,.43],.019,K,true);break;
      case 'minigun':rail(.36,.12);for(const s of [-1,0,1])rod([s*.037,y,.15],[s*.037,y,.39],.023,I);disc(0,y,.39,.073,.034,E);break;
      case 'shotguns':rail(.23,.095);rod([-.029,y,.13],[-.029,y,.32],.027,I);rod([.029,y,.13],[.029,y,.32],.027,I);break;
      case 'mortar':case 'radiator':rail(.20,.089);break;
      case 'coilgun':rail(.30,.11);for(let j=0;j<4;j++)ring(0,y,.17+j*.056,.067,j%2?K:E,'z',j%2===1);break;
      case 'magnet':case 'projector':case 'prism':case 'bracelets':
        plate(0,y+.02,.13,.155,.13,.15,A);disc(0,y+.02,.214,.066,.028,I);disc(0,y+.02,.232,.049,.016,K,'z',true);
        for(const s of [-1,1])rod([s*.055,y+.02,.18],[s*.089,y+.09,.24],.016,E);if(as)crystal(0,y+.09,.235,.027,.063,.027,K);break;
      case 'designator':rail(.19,.072);disc(0,y+.07,.23,.043,.025,K,'z',true);break;
      case 'detector':case 'trap':
        rod([0,y+.075,z],[0,y-.10,.28],.025,I);disc(0,y-.13,.28,.10,.045,A,'y');ring(0,y-.10,.28,.080,K,'y',true);if(type==='trap')for(let j=0;j<4;j++){const a=j*Math.PI/2;rod([.07*Math.cos(a),y-.10,.28+.07*Math.sin(a)],[.10*Math.cos(a),y-.05,.28+.10*Math.sin(a)],.016,T0)}break;
      case 'terminal':case 'radio':
        plate(0,y+.02,.14,.16,.116,.06,D,[-.20,0,0]);box(0,y+.039,.172,.12,.075,.014,K,[-.20,0,0],true);for(let j=0;j<3;j++)box(-.040+j*.040,y-.013,.178,.018,.014,.01,E);break;
      case 'medtool':case 'repairtool':case 'dart':rail(.18,.077);disc(0,y+.079,.17,.029,.10,type==='medtool'?0xd7ded0:K,'y',true);break;
      case 'bow':
        const A0=[0,y-.16,.10],B0=[-.08,y-.04,.26],C=[-.085,y+.16,.27],D0=[0,y+.31,.11];
        rod(A0,B0,.023,A);rod(B0,C,.022,E);rod(C,D0,.023,A);rod(A0,D0,.009,K,true);rod([0,y+.07,.08],[0,y+.07,.35],.012,K,true);break;
      case 'disc':disc(0,y+.04,.19,.107,.032,A);ring(0,y+.04,.211,.086,K,'z',true);crystal(0,y+.04,.232,.041,.044,.028,K);break;
      case 'seed':sphere(0,y+.11,.19,.083,.116,.072,A);crystal(0,y+.11,.248,.050,.085,.045,K);for(const s of [-1,1])rod([s*.070,y+.19,.18],[s*.030,y+.015,.24],.015,E);break;
      case 'lattice':plate(0,y+.045,.18,.19,.24,.055,I);for(const s of [-1,0,1]){rod([s*.065,y-.065,.216],[s*.065,y+.15,.216],.012,E);rod([-.081,y+.045+s*.074,.22],[.081,y+.045+s*.074,.22],.010,K,true)}break;
      case 'miningcutter':rail(.20,.11);disc(0,y+.035,.29,.06,.035,E);disc(0,y+.035,.315,.038,.012,K,'z',true);break;
      case 'rootdrill':rod([0,y,.05],[0,y,.26],.043,I);crystal(0,y,.30,.060,.063,.085,K);for(const s of [-1,1])rod([s*.042,y-.035,.16],[s*.027,y,.30],.015,T0);break;
      default:rail(.20,.061);
    }
  }
  function armSet(u){
    const w=u.design.weapon,g=u.design.gear;
    if(w==='shield'||w==='scrapshield')return [w,'baton'];
    if(w==='fist')return [g==='buckler'?'buckler':'fist','fist'];
    if(['piston','knotfist','shears','shotguns','bracelets','twin','dualstaff','disc','lattice','prism'].includes(w))return [w,w];
    if(w==='seed')return ['','seed'];
    if(w==='terminal'||w==='radio')return ['terminal','pistol'];
    if(w==='mortar')return ['terminal','pistol'];
    if(w==='detector'||w==='trap')return [w,'pistol'];
    if(g==='medic')return ['terminal',w];
    return ['',w];
  }
  function asset(id){
    if(cache.has(id))return cache.get(id);
    const u=byId.get(id);if(!u)throw Error('Unknown unit art '+id);
    const d=u.design,P=palette(u),trooper=id.startsWith('T-'),F=u.faction,as=F==='astra',bc=F==='black_comet',guard=u.role==='수호',W=d.width;
    // Actual defense and HP influence plate thickness in addition to the
    // bespoke body proportions. No changes to authoritative battle values.
    const defense=u.stats?.defense??.12,hp=u.stats?.hp??100,mass=Math.max(.85,Math.min(1.27,.86+defense*.80+(hp-200)*.00038));
    const body=batch(),head=batch(),arms=[batch(),batch()],legs=[batch(),batch()];
    const A=P.armor,D=P.dark,I=P.iron,E=P.edge,K=P.key,S=P.support,T0=P.trim;
    body.plate(0,.43,0,.292*W,.294,.201*mass,D);
    body.plate(0,.46,.016,.315*W*mass,.238,.216*mass,A);
    body.plate(0,.265,0,.235*W,.120,.175,S);
    body.plate(0,.315,.058,.246*W,.080,.135,I);
    body.plate(0,.575,0,.19*W,.056,.167,T0);
    body.plate(0,.616,0,.108,.092,.109,P.skin);
    // Split breastplate and large faction sign: readable even without face.
    if(as){
      for(const s of [-1,1]){
        body.plate(s*.081*W,.483,.095,.126*W,.197,.057,A,[0,0,s*.24]);
        body.rod([s*.023,.39,.132],[s*.105*W,.55,.124],.014,E);
        body.rod([s*.023,.39,.138],[s*.105*W,.55,.13],.007,K,true);
        body.tri([s*.10*W,.375,.11],[s*.165*W,.29,.13],[s*.045,.24,.12],S);
      }
      body.crystal(0,.49,.151,.044,.058,.025,K);
    }else if(bc){
      body.plate(-.075*W,.485,.108,.148*W,.190,.054,I,[0,0,-.13]);
      body.plate(.080*W,.465,.111,.151*W,.205,.064,A,[0,0,.16]);
      body.rod([-.145*W,.355,.13],[.145*W,.555,.13],.021,P.cloth);body.box(.06,.49,.150,.075,.047,.023,K,undefined,true);
      for(let j=0;j<3;j++)body.box(-.11*W,.43+j*.045,.148,.030,.014,.012,E);
    }else{
      body.plate(0,.492,.110,.259*W,.156,.070,S);
      body.plate(0,.483,.149,.216*W,.081,.027,A);
      body.box(0,.524,.169,.154*W,.026,.014,K,undefined,true);
      body.box(-.069*W,.463,.17,.041,.035,.012,T0);body.box(.052*W,.463,.17,.051,.022,.012,K);
      for(let j=0;j<3;j++)body.box(-.04+j*.04,.347,.134,.023,.024,.014,T0);
    }
    for(const s of [-1,1]){
      body.plate(s*.118*W,.27,.074,.075,.092,.074,as?S:I,[0,0,s*.16]);
      body.box(s*.104*W,.279,.120,.041,.022,.012,K);
    }
    if(d.gear==='collar')body.plate(0,.586,.03,.235,.090,.197,A);
    gear(body,u,P,W);
    buildHead(head,u,P,mass);
    const weapons=armSet(u),origins=[];
    for(let j=0;j<2;j++){
      const s=j===0?-1:1,B=arms[j],L=legs[j],asym=bc?(s===1?1.14:.87):1,bulk=(guard?1.10:1)*mass*asym;
      B.plate(0,-.075,0,.102*bulk,.145,.105*bulk,D);
      B.plate(0,-.012,-.012,.165*bulk,.123,.163*bulk,bc&&j===0?I:A,[0,0,s*(as?.22:.12)]);
      B.plate(0,-.157,.006,.103*bulk,.130,.115*bulk,as?I:S);
      B.plate(0,-.223,.021,.112*bulk,.084,.113*bulk,as?P.skin:I);
      B.box(0,-.011,.075*bulk,.075*bulk,.026,.016,K,undefined,true);
      if(as){B.rod([-s*.046,-.02,.055],[s*.034,-.15,.072],.013,E);B.crystal(0,-.115,.086,.029,.048,.020,K)}
      if(bc){B.rod([s*.043,-.035,.035],[s*.063,-.179,.06],.020,E);B.rod([s*.063,-.179,.06],[s*.035,-.22,.084],.013,T0)}
      if(weapons[j])weapon(B,weapons[j],P,s,u);
      L.plate(0,-.072,0,.115*mass,.155,.115,D);
      L.plate(0,-.151,.010,.127*mass,.147,.133,as?A:S);
      L.plate(0,-.215,.037,.140*mass,.087,.201,bc&&j===0?I:A);
      L.plate(0,-.128,.072,.088*mass,.065,.034,as?E:I);
      L.box(0,-.125,.095,.048,.018,.011,K,undefined,true);
      if(as){L.rod([s*.035,-.075,.035],[-s*.035,-.194,.07],.012,E)}
      if(bc||d.gear==='boostboots'){L.rod([s*.052,-.025,.006],[s*.060,-.178,-.015],.023,E);if(/stiltlegs|spiderlegs/.test(d.gear)){L.rod([s*.06,-.05,-.02],[s*.095,-.125,-.064],.025,I);L.rod([s*.095,-.125,-.064],[s*.052,-.231,.058],.023,E)}}
      if(d.gear==='boostboots')L.disc(0,-.212,-.061,.040,.048,K,'z',true);
      origins.push({arm:[s*.207*W,.54,0],leg:[s*.093*W,.248,0]});
    }
    const model={u,parts:[body.finish(),head.finish(),...arms.map(a=>a.finish()),...legs.map(a=>a.finish())],origins,scale:[1,d.height,1],weapon: d.weapon,mass,trooper};
    model.triangles=model.parts.reduce((sum,g)=>sum+g.triangles,0);
    model.partCount=model.parts.reduce((sum,g)=>sum+g.parts,0);
    // Geometry identity is based on actual vertex/face colors, not only the ID.
    let hash=2166136261;for(const part of model.parts)for(const name of ['position','color'])for(const v of part.g.attributes[name].array){hash^=Math.round(v*10000);hash=Math.imul(hash,16777619)}
    model.signature=(hash>>>0).toString(16).padStart(8,'0');
    if(model.triangles>14500||model.partCount<34)throw Error('Unit model envelope '+id+' '+model.triangles);
    cache.set(id,model);return model;
  }
  function instantiate(id,side=0){
    const a=asset(id),u=a.u,P=palette(u),g=new T.Group(),body=new T.Group(),head=new T.Group(),limbs=[];
    g.name=id+' / '+u.name;g.userData.unitArt={id,revision:catalog.revision,signature:a.signature,weapon:a.weapon,gear:u.design.gear,triangles:a.triangles};g.add(body);
    const mesh=j=>new T.Mesh(a.parts[j].g,mat);body.add(mesh(0));head.position.set(0,.749,0);head.add(mesh(1));body.add(head);
    for(let j=0;j<2;j++){const arm=new T.Group(),leg=new T.Group();arm.position.set(...a.origins[j].arm);leg.position.set(...a.origins[j].leg);arm.add(mesh(2+j));leg.add(mesh(4+j));body.add(arm,leg);limbs.push({arm,leg,s:j===0?-1:1});}
    body.scale.y=a.scale[1];
    const cg=new T.Mesh(gem(),new T.MeshBasicMaterial({color:0xb879ef,toneMapped:false}));cg.position.set(0,.42,-.25);cg.scale.set(.091,.127,.091);cg.visible=false;cg.userData.ownMaterial=true;body.add(cg);
    const outline=new T.Mesh(torus(),new T.MeshBasicMaterial({color:side?0xff9178:0x7ce6ef,transparent:true,opacity:.72,depthWrite:false,toneMapped:false}));outline.rotation.x=Math.PI/2;outline.position.y=.016;outline.scale.set(.205,.205,.060);outline.userData.ownMaterial=true;g.add(outline);
    const scale=a.trooper?.62:1;g.scale.setScalar(scale);
    return {g,body,head,limbs,cargo:cg,outline,melee:u.attack_type==='근접',scale,art:a,weapon:a.weapon};
  }
  // Art-only motions use the same authoritative strike/movement cues as the
  // old placeholder. Art-specific equipment and weight change posing, not hits.
  function animate(row,u,p,time,reduced,showcase){
    const a=row.art,kind=row.weapon,F=a.u.faction,trooper=a.trooper;
    const phase=time*(p.moving?(F==='black_comet'?16:13):3)+(u.serial||0),osc=reduced?0:Math.sin(phase);
    const stride=p.moving?osc*(a.mass>1.12?.39:.55):0;
    const sa=time-(u.strike?.at??-100),strike=sa>=0&&sa<.38?Math.sin(Math.PI*sa/.38):0;
    const mining=trooper&&u.mode==='mining'&&!reduced?Math.sin(time*(F==='astra'?6.5:9.5)+(u.serial||0))*.66:0;
    row.body.position.y=reduced?0:p.moving?Math.abs(osc)*.028:osc*.009;
    row.body.rotation.z=(time-(u.impact?.at??-10)<.15)?.10:trooper&&F==='black_comet'?-.07:0;
    row.body.rotation.x=p.moving?-.055:trooper&&u.mode==='mining'?.13:0;
    row.head.rotation.y=reduced?0:!p.moving&&strike===0?osc*.05:0;
    for(const l of row.limbs){
      const guard=['shield','scrapshield'].includes(kind)&&l.s===-1;
      const dual=['twin','shears','piston','knotfist','shotguns','dualstaff','bracelets'].includes(kind);
      l.leg.rotation.x=l.s*stride;
      l.arm.rotation.z=l.s*(guard?.10:kind==='minigun'?.15:.055);
      l.arm.rotation.x=-l.s*stride+(guard?-.17:0)+((dual||l.s===1)?-strike*(row.melee?1.40:.74)-mining:0);
      if(!p.moving&&!reduced&&a.trooper&&u.mode==='mining'&&F==='astra')l.arm.rotation.z+=l.s*mining*.20;
    }
    row.cargo.visible=!!u.carry;row.outline.visible=!showcase;
  }
  function info(){
    return all.map(u=>{const a=asset(u.id);return {id:u.id,faction:u.faction,name:u.name,role:u.role,weapon:a.weapon,gear:u.design.gear,signature:a.signature,triangles:a.triangles,parts:a.partCount,revision:catalog.revision,skillIds:u.skills||[],stats:u.stats||null}});
  }
  function dispose(){for(const a of cache.values())for(const b of a.parts)b.g.dispose();for(const g of geometries.values())g.dispose();mat.dispose();cache.clear();geometries.clear()}
  return {instantiate,animate,info,dispose,revision:catalog.revision,asset,byId};
}
