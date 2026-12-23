// CORIUM unit art v1.313. Mature tactical proportions; original illustrated portrait is the reference.
// Geometry is authored in a common foot-origin rig, front = +Z, Y = up.
// Build one vertex-lit mesh per bone; no per-part draw calls, no random variants.
export function createUnitArt(T,catalog){
  if(catalog?.revision!=='unit-v1313'||catalog.units.length!==60||catalog.troopers.length!==3)throw Error('Unit art catalog');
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
        const shade=glow?1:.42+.53*Math.max(0,n.dot(light))+.14*Math.max(0,n.y);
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
    function mark(){return p.length;}
    function shift(from,x,y,z){for(let j=from;j<p.length;j+=3){p[j]+=x;p[j+1]+=y;p[j+2]+=z}}
    function reshape(fn){for(let j=0;j<p.length;j+=3){const v=fn(p[j],p[j+1],p[j+2]);p[j]=v[0];p[j+1]=v[1];p[j+2]=v[2]}}
    return {mesh,box,plate,crystal,sphere,rod,disc,ring,tri,quad,finish,mark,shift,reshape};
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
    // Angular adult cranial planes, smaller eyes, no chibi cheeks.
    sphere(0,.017,-.011,.101,.121,.092,skin);
    plate(0,-.055,.012,.167,.118,.153,skin);
    plate(0,-.112,.018,.094,.045,.095,shade);
    for(const s of [-1,1]){
      plate(s*.060,.006,.068,.062,.054,.035,shade,[0,s*.20,s*.12]);
      plate(s*.054,.024,.084,.065,.026,.024,hilite,[0,s*.17,0]);
      box(s*.045,.037,.099,.050,.013,.012,0x44342c,[0,0,s*.06]);
      box(s*.046,.037,.107,.033,.007,.006,F==='astra'?0xbdddc0:0xc8c4b6);
      box(s*.044,.037,.111,.012,.007,.004,F==='astra'?0x476c48:0x343a35);
      box(s*.045,.054,.103,.059,.015,.014,P.hair,[0,0,s*.14]);
      sphere(s*.099,-.006,.000,.017,.034,.022,skin);
    }
    plate(0,-.001,.105,.029,.062,.045,hilite,[.10,0,0]);
    box(0,-.045,.110,.042,.009,.008,shade);box(0,-.066,.099,.045,.006,.009,tone(skin,.60));
    if(/beard|mustache/.test(d.feature)||d.ageDetail)for(const side of [-1,1]){
      box(side*.068,-.017,.101,.010,.030,.007,shade,[0,0,side*.26]);
      box(side*.058,.018,.102,.013,.006,.006,shade);
    }
    if(['beard','mustache'].includes(d.feature)){
      box(0,-.049,.113,.073,.018,.010,P.hair);
      if(d.feature==='beard'){plate(0,-.095,.066,.153,.085,.103,P.hair);for(const s of [-1,1])plate(s*.079,-.045,.050,.035,.108,.096,P.hair,[0,s*.20,0]);}
    }
    sphere(0,.108,-.012,.107,.049,.099,P.hair);
    plate(0,.052,-.073,.188,.130,.057,P.hair);
    if(['bob','braids','pony'].includes(d.feature)){
      for(const s of [-1,1])plate(s*.103,.010,-.015,.040,.149,.133,P.hair);
      if(d.feature==='pony')rod([0,.07,-.10],[0,-.13,-.176],.039,P.hair);
      if(d.feature==='braids')for(const s of [-1,1])for(let j=0;j<4;j++)plate(s*(.095+.008*j),-.030-j*.043,-.085,.038,.050,.043,P.hair,[0,0,s*.15]);
    }else if(d.feature==='curls')for(let j=0;j<7;j++){const a=j*Math.PI/3.5; sphere(.075*Math.sin(a),.137,.058*Math.cos(a),.044,.034,.044,P.hair)}
    if(u.id==='T-astra'){
      plate(0,.018,.080,.172,.191,.080,P.iron,[.08,0,0]);plate(0,.054,.126,.143,.048,.033,P.trim);box(0,.041,.144,.105,.018,.011,P.dark);
      for(const side of [-1,1]){box(side*.038,.043,.152,.031,.009,.008,P.key,undefined,true);rod([side*.065,.09,.115],[side*.042,-.067,.125],.009,P.edge);}
    }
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
      if(H==='goggles')for(const s of [-1,1]){disc(s*.055,.101,.103,.034,.032,P.iron);disc(s*.055,.101,.124,.023,.016,0x9d784b,'z',true);}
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
  // Three bespoke hero sculptures. This path deliberately does NOT call
  // the parametric torso, head, limb, gear or weapon constructors.
  const signatureIDs=new Set(['U01','B08','A01']);
  function signatureSculpt(u){
    const body=batch(),head=batch(),arms=[batch(),batch()],legs=[batch(),batch()];
    const P=palette(u),id=u.id;
    // Eight-sided profile sections define the actual silhouettes, not an
    // assembly of boxes. The vertices may have different radii and centers.
    function loft(B,sections,colors){
      const profile=([y,x,z,w,d])=>[[-.65,-1],[.65,-1],[1,-.58],[1,.58],[.65,1],[-.65,1],[-1,.58],[-1,-.58]].map(([a,b])=>[x+a*w,y,z+b*d]);
      const rr=sections.map(profile);
      for(let j=0;j<rr.length-1;j++)for(let k=0;k<8;k++){
        const n=(k+1)%8;B.quad(rr[j][k],rr[j+1][k],rr[j+1][n],rr[j][n],colors[k%colors.length]);
      }
      for(const j of [0,rr.length-1]){
        const [y,x,z]=sections[j];
        for(let k=0;k<8;k++){const n=(k+1)%8;B.tri([x,y,z],rr[j][k],rr[j][n],colors[j?4:0]??colors[0]);}
      }
    }
    // Sculpted shield face with bevelled perimeter and deep side wall.
    function shield(B,polygon,cx,cy,z,depth,face,edge,dark){
      const outer=polygon.map(([x,y])=>[cx+x,cy+y,z]);
      const inner=polygon.map(([x,y])=>[cx+x*.89,cy+y*.94,z+depth*.42]);
      const rear=polygon.map(([x,y])=>[cx+x*.90,cy+y*.96,z-depth*.67]);
      for(let j=0;j<polygon.length;j++){
        const k=(j+1)%polygon.length;
        B.quad(rear[j],rear[k],outer[k],outer[j],dark);
        B.quad(outer[j],outer[k],inner[k],inner[j],edge);
        B.tri([cx,cy,z+depth*.48],inner[j],inner[k],face);
        B.tri([cx,cy,z-depth*.68],rear[k],rear[j],dark);
      }
    }
    function face(B,style,skin,hair){
      // Mature face, high cheekbones, deep-set eyes and individual jaw.
      // This is intentionally small in the field model; the illustrated
      // original portrait is the UI source, not this mesh.
      const dark=tone(skin,.63),light=tone(skin,1.14),mid=tone(skin,.87);
      const jaw=style==='comet'?.047:style==='astra'?.049:.057;
      loft(B,[[-.075,0,.006,jaw,.037],[-.044,0,.007,.064,.052],[.017,0,.001,.065,.057],[.061,0,-.007,.055,.049],[.079,0,-.01,.033,.033]],[dark,dark,mid,skin,light,skin,mid,dark]);
      for(const side of [-1,1]){
        B.plate(side*.039,.008,.051,.044,.025,.018,mid,[0,side*.15,side*.14]);
        B.box(side*.028,.029,.059,.036,.008,.008,0x332b26);
        B.box(side*.028,.029,.065,.019,.004,.003,0xb3b6a4);
        B.box(side*.029,.040,.062,.039,.008,.008,hair,[0,0,side*.17]);
      }
      B.plate(0,.007,.061,.019,.036,.022,light,[.08,0,0]);
      B.box(0,-.039,.055,.033,.005,.005,dark);
      if(style!=='comet'){
        loft(B,[[-.082,0,.022,.027,.029],[-.061,0,.027,.049,.035],[-.040,0,.016,.054,.040]], [hair,hair,hair,hair,tone(hair,1.35),hair,hair,hair]);
        B.box(0,-.027,.063,.040,.012,.006,hair);
        for(const side of [-1,1])B.rod([side*.052,-.025,.019],[side*.037,-.068,.050],.013,tone(hair,1.24));
      }
    }
    let origins,neckY,pose,anatomy,tag;
    if(id==='U01'){
      tag='bastion-shield-exosuit';
      const navy=0x2d416c,blue=0x455b8e,top=0x677da0,steel=0xa3adbb,black=0x252a34,key=0x59cce9,gold=0xbfa373;
      neckY=.923;origins=[{arm:[-.247,.742,.015],leg:[-.117,.438,.025]},{arm:[.247,.742,-.005],leg:[.117,.438,-.025]}];
      pose={lean:.034,twist:-.055,arms:[[-.28,-.12,.12],[-.35,.10,-.06]],legs:[[-.10,-.08,.075],[.13,.08,-.075]],stride:.23,attack:1.02};
      anatomy={headScale:.62,headHeight:.151,adultHeight:1.007,legRatio:.435};
      // Massive armored collar, tapered waist and wedge breastplate.
      loft(body,[[.405,0,0,.128,.082],[.492,0,-.003,.142,.111],[.593,0,.001,.192,.129],[.713,0,-.005,.204,.127],[.789,0,-.004,.116,.082]],[black,black,navy,blue,navy,top,blue,black]);
      loft(body,[[.517,0,.063,.12,.041],[.60,0,.080,.177,.078],[.728,0,.072,.181,.081],[.766,0,.054,.106,.064]],[black,navy,navy,top,blue,top,navy,black]);
      body.quad([-.173,.713,.119],[-.142,.623,.163],[-.021,.588,.169],[-.025,.731,.156],blue);
      body.quad([.173,.713,.119],[.142,.623,.163],[.021,.588,.169],[.025,.731,.156],navy);
      body.rod([-.168,.713,.125],[-.027,.733,.157],.009,steel);body.rod([.027,.733,.157],[.168,.713,.125],.009,top);
      body.plate(0,.589,.147,.16,.05,.032,black);body.box(0,.591,.169,.091,.014,.012,steel);
      body.box(-.119,.671,.159,.040,.025,.012,gold);body.box(-.119,.680,.167,.021,.010,.008,key,undefined,true);
      body.plate(0,.812,0,.226,.096,.195,navy);body.plate(0,.866,0,.126,.105,.111,black);
      for(const s of [-1,1]){
        body.plate(s*.105,.778,-.048,.12,.103,.157,blue,[0,0,s*.23]);
        body.rod([s*.142,.522,-.032],[s*.12,.651,-.094],.022,black);
        body.plate(s*.144,.456,-.015,.095,.112,.154,navy,[0,0,s*.15]);
        body.box(s*.142,.472,.067,.047,.021,.012,steel);
        body.plate(s*.09,.658,-.178,.125,.25,.15,navy);body.plate(s*.09,.747,-.214,.102,.087,.073,blue);
        body.box(s*.09,.651,-.261,.061,.018,.012,key,undefined,true);
      }
      body.plate(0,.475,.082,.244,.072,.071,black);body.plate(0,.474,.123,.092,.052,.021,steel);body.box(0,.474,.137,.035,.021,.009,gold);
      face(head,'union',P.skin,P.hair);
      // Armored helmet with open lower face, not a toy visor sphere.
      loft(head,[[.022,0,-.012,.079,.062],[.059,0,-.013,.089,.071],[.091,0,-.022,.073,.058],[.107,0,-.021,.037,.034]],[navy,navy,blue,blue,top,top,blue,navy]);
      head.plate(0,.047,.055,.161,.034,.042,black);head.plate(0,.071,.067,.158,.020,.030,steel);
      for(const s of [-1,1]){
        head.plate(s*.073,-.012,-.005,.047,.118,.126,navy,[0,0,s*.12]);
        head.plate(s*.091,.022,.028,.017,.038,.075,blue);
        head.box(s*.101,.023,.037,.009,.023,.044,gold);
      }
      for(let j=0;j<2;j++){
        const A=arms[j],L=legs[j],s=j?1:-1;
        // Layered pauldrons read as big angled military plates.
        loft(A,[[-.172,0,.006,.052,.058],[-.096,s*.012,0,.085,.087],[.015,s*.022,-.011,.111,.104],[.074,s*.002,-.012,.078,.077]],[black,navy,navy,blue,top,blue,navy,black]);
        A.plate(s*.037,-.030,.067,.13,.087,.075,blue,[.10,0,s*.20]);
        A.rod([s*.075,.020,.057],[s*.078,-.066,.067],.011,steel);
        A.plate(0,-.184,.003,.111,.081,.112,black);
        loft(A,[[-.324,0,.012,.054,.056],[-.27,s*.010,.014,.074,.075],[-.193,0,.013,.069,.071]],[black,navy,navy,blue,top,blue,navy,black]);
        A.plate(0,-.327,.042,.087,.068,.084,black);
        A.box(0,-.25,.094,.065,.032,.016,steel);A.box(0,-.25,.105,.035,.012,.009,key,undefined,true);
        // Heavy, tapered thighs and wedge boots.
        loft(L,[[-.206,0,.007,.059,.052],[-.109,s*.014,-.002,.077,.071],[-.012,0,-.005,.083,.073]],[black,navy,blue,navy,top,blue,navy,black]);
        L.plate(0,-.18,.075,.098,.082,.041,blue,[.10,0,0]);L.plate(0,-.215,.066,.103,.067,.048,steel);
        loft(L,[[-.388,0,.018,.076,.071],[-.323,0,.010,.079,.077],[-.235,0,.004,.064,.061]],[black,navy,navy,blue,top,blue,navy,black]);
        L.plate(0,-.303,.083,.094,.124,.043,navy,[.10,0,0]);L.box(0,-.273,.108,.049,.016,.012,key,undefined,true);
        L.plate(0,-.394,.049,.149,.076,.21,navy);L.plate(0,-.426,.049,.148,.023,.222,black);L.box(0,-.381,.132,.101,.018,.022,steel);
      }
      // The shield occupies roughly half of his height and is the primary
      // silhouette from the real isometric game camera.
      const A=arms[0],poly=[[-.152,-.262],[.134,-.262],[.180,-.214],[.180,.224],[.120,.288],[-.113,.288],[-.173,.233],[-.173,-.211]];
      shield(A,poly,-.012,-.172,.184,.083,navy,steel,black);
      shield(A,poly.map(([x,y])=>[x*.76,y*.82]),-.012,-.172,.232,.025,0x52688f,0x8194ae,navy);
      A.plate(-.012,-.172,.253,.098,.349,.026,navy);
      A.box(-.012,-.094,.271,.041,.068,.012,key,undefined,true);
      A.box(-.012,-.046,.271,.041,.013,.012,gold);A.box(-.012,-.292,.269,.066,.019,.009,steel);
      for(const x of [-.125,.105])for(const y of [-.374,.063])A.plate(x,y,.239,.027,.027,.018,steel);
      for(const y of [-.245,-.182,-.119])A.box(.099,y,.263,.028,.015,.008,black);
      arms[1].rod([0,-.345,.035],[0,-.345,.300],.037,black);arms[1].plate(0,-.345,.244,.081,.077,.15,navy);arms[1].disc(0,-.345,.322,.039,.032,steel);arms[1].box(0,-.301,.244,.045,.014,.068,key,undefined,true);
    }else if(id==='B08'){
      tag='asymmetric-twin-reactor-brawler';
      const red=0x8b3934,cloth=0x9f4940,coal=0x2c2a2b,iron=0x595756,rust=0x8f6547,bronze=0xb28b5c,hot=0xe97e70,heat=0xffb477;
      neckY=.913;origins=[{arm:[-.190,.714,.053],leg:[-.100,.430,.060]},{arm:[.205,.724,-.043],leg:[.100,.430,-.055]}];
      pose={lean:.105,twist:.115,arms:[[-.82,-.30,.16],[-.16,.30,-.22]],legs:[[-.14,-.10,.055],[.18,.12,-.07]],stride:.28,attack:1.18};
      anatomy={headScale:.61,headHeight:.149,adultHeight:1.001,legRatio:.43};
      // Human torso in a torn pressure harness, not a standard armored body.
      loft(body,[[.406,0,-.005,.096,.067],[.49,0,.009,.117,.086],[.601,0,.001,.149,.101],[.733,0,-.006,.159,.096],[.789,0,-.013,.081,.069]],[coal,coal,rust,cloth,red,cloth,rust,coal]);
      loft(body,[[.518,0,.046,.085,.044],[.632,0,.054,.116,.060],[.733,0,.023,.100,.064]],[coal,rust,red,P.skin,P.skin,P.skin,rust,coal]);
      body.plate(-.100,.646,.080,.13,.155,.073,red,[0,0,-.21]);
      body.quad([-.152,.738,.074],[-.113,.758,.074],[.080,.562,.124],[.046,.548,.125],0x40312b);
      body.plate(.10,.647,.072,.125,.139,.061,coal,[0,0,.18]);
      body.plate(.111,.621,.116,.093,.090,.033,rust,[0,0,.20]);
      body.plate(0,.469,.057,.21,.078,.091,coal);body.plate(.023,.477,.111,.078,.048,.025,bronze);
      for(const s of [-1,1]){
        body.plate(s*.096,.439,.011,.103,.105,.141,rust,[0,0,s*.20]);body.box(s*.10,.465,.087,.039,.022,.014,bronze);
        body.rod([s*.079,.53,-.11],[s*.14,.69,-.133],.027,coal);body.rod([s*.14,.69,-.133],[s*.17,.705,-.030],.023,bronze);
      }
      // Staggered, salvaged twin engine pack and red scarf.
      body.disc(-.091,.645,-.170,.082,.288,iron,'y');body.disc(-.091,.765,-.17,.091,.037,rust,'y');
      body.disc(.078,.605,-.166,.072,.236,coal,'y');body.disc(.078,.718,-.166,.081,.04,bronze,'y');
      body.disc(-.091,.790,-.17,.057,.019,heat,'y',true);body.disc(.078,.744,-.166,.044,.019,hot,'y',true);
      body.rod([-.091,.75,-.18],[-.17,.78,-.08],.031,rust);body.rod([.078,.71,-.18],[.185,.70,-.051],.027,bronze);
      body.plate(0,.798,.003,.166,.061,.141,cloth,[0,0,.13]);
      body.tri([-.073,.789,-.07],[-.144,.65,-.145],[-.037,.681,-.12],red);
      body.tri([-.073,.789,-.07],[-.037,.681,-.12],[.062,.77,-.08],cloth);
      body.plate(0,.853,0,.105,.116,.087,P.skin);
      face(head,'comet',P.skin,0x49362c);
      // Wild hair and goggles pushed onto the brow, exposed adult face.
      for(let j=0;j<8;j++){
        const angle=j*Math.PI/4;
        head.sphere(Math.cos(angle)*.053,.055+(j%3)*.013,-.013+Math.sin(angle)*.041,.025,.034,.026,0x48372b,[.08*j,0,.23*Math.cos(angle)]);
      }
      head.rod([-.061,.067,-.025],[.061,.057,.050],.012,red);
      for(const s of [-1,1]){head.disc(s*.035,.074,.048,.031,.027,bronze);head.disc(s*.035,.074,.064,.021,.010,coal);head.box(s*.035,.081,.071,.020,.005,.005,0xc3a277);}
      for(let j=0;j<2;j++){
        const A=arms[j],L=legs[j],s=j?1:-1;
        A.sphere(0,-.023,0,.060,.069,.064,P.skin);
        A.plate(s*.025,-.015,-.013,.12,.12,.132,j?red:iron,[0,0,s*.19]);
        A.rod([0,-.054,0],[0,-.169,.01],.046,P.skin);A.plate(0,-.163,.013,.102,.073,.103,coal);
        // Two actual large reciprocating engine cylinders. Different
        // diameter, collar layout, nozzle and pipes on each side.
        const r=j?.108:.127,zz=j?.157:.188,yy=-.225;
        A.disc(0,yy,zz-.105,r*.91,.18,coal);
        A.disc(0,yy,zz,r,.202,j?iron:rust);
        for(const z of [zz-.093,zz-.028,zz+.066]){A.disc(0,yy,z,r*1.04,.031,j?bronze:iron);A.ring(0,yy,z+.019,r*.84,j?rust:bronze);}
        A.disc(0,yy,zz+.114,r*.88,.067,coal);
        A.ring(0,yy,zz+.153,r*.76,bronze);A.disc(0,yy,zz+.157,r*.48,.017,j?hot:heat,'z',true);
        for(let k=0;k<4;k++){const a=k*Math.PI/2;A.box(Math.cos(a)*r,yy+Math.sin(a)*r,zz+.037,.041,.043,.061,red,[0,0,a]);}
        A.rod([s*.055,-.08,-.02],[s*.112,-.19,.045],.025,bronze);
        A.rod([s*.112,-.19,.045],[s*(r+.006),yy,zz+.07],.021,coal);
        A.plate(-s*.041,-.11,.077,.069,.115,.065,cloth,[0,0,s*.20]);
        A.box(0,yy+r+.008,zz,.061,.017,.073,hot,undefined,true);
        loft(L,[[-.203,0,.005,.049,.052],[-.105,s*.01,0,.068,.061],[-.005,0,0,.069,.068]],[coal,coal,rust,cloth,coal,red,rust,coal]);
        L.plate(s*.01,-.13,.062,.084,.104,.052,j?red:iron,[0,0,s*.17]);
        L.sphere(0,-.212,.012,.046,.047,.052,iron);
        L.rod([0,-.235,.012],[s*.023,-.365,.019],.046,coal);
        L.rod([s*.045,-.219,-.025],[s*.060,-.375,.016],.024,bronze);
        L.plate(0,-.293,.052,.108,.137,.082,j?iron:rust,[0,0,s*.09]);
        L.plate(0,-.392,.05,.129,.077,.190,coal);L.plate(0,-.421,.05,.134,.022,.202,iron);
        L.box(0,-.296,.098,.045,.027,.012,red);L.box(0,-.379,.129,.078,.018,.013,bronze);
      }
    }else{
      tag='living-bark-root-bulwark';
      const bark=0x59442e,wood=0x896640,edge=0xc9a66d,heart=0x3b4330,moss=0x647f40,green=0xa4e69d,light=0xcfe6a3;
      neckY=.927;origins=[{arm:[-.219,.744,.023],leg:[-.104,.447,.040]},{arm:[.223,.758,-.017],leg:[.104,.447,-.040]}];
      pose={lean:.022,twist:-.10,arms:[[-.19,-.11,.13],[-.41,.11,-.14]],legs:[[-.08,-.07,.060],[.08,.07,-.06]],stride:.21,attack:1.05};
      anatomy={headScale:.62,headHeight:.151,adultHeight:1.014,legRatio:.44};
      // Root-and-bark armor follows a broad, tapered organic breastplate.
      loft(body,[[.408,0,0,.117,.079],[.49,0,0,.135,.096],[.61,0,0,.181,.116],[.736,0,-.006,.194,.111],[.807,0,-.003,.099,.076]],[heart,bark,bark,wood,wood,edge,bark,heart]);
      // Individually sculpted overlapping irregular bark blades. Each is
      // tapered, not a cuboid plate. Strong grain ribs and clustered moss.
      function barkScale(B,x,y,z,w,h,col,sg=1){
        const a=[x-w*.55,y+h*.33,z],b=[x+w*.47,y+h*.50,z-.014],c=[x+w*.49,y-h*.12,z+.035],d=[x+sg*w*.19,y-h*.55,z+.052],e=[x-w*.47,y-h*.22,z+.03],m=[x,y,z+.063];
        B.tri(a,b,m,col);B.tri(b,c,m,tone(col,.86));B.tri(c,d,m,tone(col,.72));B.tri(d,e,m,tone(col,.76));B.tri(e,a,m,tone(col,1.10));
        B.rod([x-sg*w*.16,y+h*.27,z+.027],[x+sg*w*.07,y-h*.40,z+.058],.008,bark);
        B.rod(a,e,.008,edge);
      }
      for(const side of [-1,1]){
        for(let j=0;j<3;j++)barkScale(body,side*(.065+j*.014),.57+j*.066,.100+j*.001,.151,.144,j%2?wood:0x9e794e,side);
        barkScale(body,side*.133,.755,.009,.153,.142,wood,side);
        body.rod([side*.052,.745,.128],[side*.108,.671,.171],.018,moss);
        body.rod([side*.108,.671,.171],[side*.028,.532,.134],.011,green,true);
        for(let j=0;j<4;j++)body.sphere(side*(.108+j*.019),.754+.009*(j%2),.035-j*.018,.030,.022,.034,j%2?moss:0x82944c);
        body.rod([side*.092,.49,-.083],[side*.16,.70,-.137],.027,bark);
        body.rod([side*.16,.70,-.137],[side*.098,.804,-.06],.023,wood);
        body.crystal(side*.126,.671,-.147,.044,.077,.034,green,[.3,0,side*.16]);
        barkScale(body,side*.112,.449,.03,.113,.13,bark,side);
      }
      body.crystal(0,.622,.184,.040,.061,.028,green,[0,.32,0]);
      body.plate(0,.474,.075,.218,.067,.058,heart);body.rod([-.096,.474,.108],[.096,.474,.108],.014,wood);
      body.plate(0,.854,-.004,.105,.105,.103,P.skin);
      face(head,'astra',P.skin,0x554031);
      for(const side of [-1,1]){
        head.tri([side*.054,.024,-.015],[side*.136,.065,-.025],[side*.060,-.021,-.016],P.skin);
        head.rod([side*.046,.065,-.034],[side*.065,.007,-.057],.028,0x493b2c);
        const A=[side*.049,.054,-.006],B=[side*.092,.113,-.016],C=[side*.174,.158,-.029],D=[side*.238,.211,-.033],E=[side*.286,.256,-.039];
        head.rod(A,B,.026,bark);head.rod(B,C,.022,wood);head.rod(C,D,.017,edge);head.rod(D,E,.010,edge);
        head.rod(B,[side*.104,.191,.003],.016,wood);head.rod([side*.104,.191,.003],[side*.081,.234,.013],.009,edge);
        head.rod(C,[side*.174,.233,-.007],.014,edge);head.rod([side*.174,.233,-.007],[side*.199,.263,-.008],.008,edge);
        head.rod(D,[side*.266,.203,.015],.009,wood);
      }
      head.sphere(0,.061,-.024,.060,.033,.051,0x554031);
      head.plate(0,.058,.051,.072,.023,.017,bark);head.crystal(0,.071,.059,.018,.028,.012,green,[0,.2,0]);
      for(let j=0;j<2;j++){
        const A=arms[j],L=legs[j],s=j?1:-1;
        A.rod([0,-.008,-.006],[0,-.172,.01],.061,heart);
        for(let k=0;k<3;k++)barkScale(A,s*.026,-.012-k*.041,.009+k*.021,.144-k*.012,.121, k===1?wood:0x9b784e,s);
        A.sphere(0,-.175,.008,.045,.049,.05,heart);
        loft(A,[[-.319,0,.008,.050,.049],[-.262,s*.012,.01,.076,.069],[-.195,0,.005,.064,.06]],[heart,bark,bark,wood,edge,wood,bark,heart]);
        barkScale(A,0,-.240,.062,.103,.118,wood,s);
        A.rod([s*.03,-.195,.072],[-s*.02,-.301,.078],.010,green,true);A.plate(0,-.328,.034,.079,.067,.080,P.skin);
        loft(L,[[-.205,0,.005,.055,.05],[-.11,s*.012,0,.074,.066],[-.005,0,-.005,.080,.069]],[heart,bark,wood,bark,edge,wood,bark,heart]);
        barkScale(L,0,-.107,.065,.119,.163,wood,s);
        L.sphere(0,-.212,.014,.050,.05,.053,bark);L.plate(0,-.207,.061,.087,.075,.034,edge);
        loft(L,[[-.402,0,.025,.066,.061],[-.32,0,.010,.072,.074],[-.239,0,.003,.054,.053]],[heart,bark,bark,wood,edge,wood,bark,heart]);
        barkScale(L,0,-.308,.064,.103,.156,wood,s);
        L.rod([s*.036,-.238,.070],[-s*.023,-.366,.085],.009,green,true);
        L.plate(0,-.405,.054,.126,.077,.183,bark);L.rod([-s*.024,-.405,.081],[s*.04,-.423,.14],.015,wood);
      }
      // A gnarled vertical oak shield with irregular pointed grain profile.
      // Not a recolor of the Union rectangular shield.
      const A=arms[0],poly=[[-.120,-.281],[.014,-.335],[.129,-.266],[.179,-.107],[.177,.096],[.109,.259],[.001,.323],[-.116,.253],[-.178,.100],[-.176,-.092]];
      shield(A,poly,-.018,-.160,.178,.089,bark,wood,heart);
      for(let j=0;j<5;j++){
        const x=-.018+(j-2)*.057,hh=[.40,.52,.59,.52,.40][j];
        loft(A,[[-.160-hh/2,x,.224,.022,.022],[-.16-hh*.18,x+(j%2?.008:-.005),.235,.029,.032],[-.16+hh*.23,x-.008,.233,.029,.031],[-.16+hh/2,x+.005,.216,.019,.02]],[bark,wood,wood,edge,j%2?wood:0xa58251,edge,wood,bark]);
        A.rod([x-.014,-.16-hh*.40,.253],[x+.01,-.16-hh*.03,.267],.008,bark);
        A.rod([x+.01,-.16-hh*.03,.267],[x-.005,-.16+hh*.38,.255],.006,edge);
      }
      const a=[-.035,-.402,.264],b=[-.006,-.255,.277],c=[-.039,-.156,.280],d=[.024,.037,.270],e=[.003,.123,.253];
      for(const [x,y] of [[a,b],[b,c],[c,d],[d,e]]){A.rod(x,y,.019,bark);A.rod(x.map((v,k)=>k===2?v+.01:v),y.map((v,k)=>k===2?v+.01:v),.010,green,true);}
      A.rod(c,[-.107,-.051,.262],.009,green,true);A.rod(d,[.111,.073,.25],.009,green,true);
      for(let j=0;j<4;j++)A.sphere(-.112+j*.046,.104+.014*(j%2),.22,.034,.022,.030,moss);
      arms[1].rod([0,-.342,.018],[0,-.342,.227],.038,bark);arms[1].rod([0,-.342,.227],[.05,-.32,.318],.032,wood);arms[1].crystal(.05,-.32,.318,.027,.038,.037,green);
    }
    return {u,parts:[body.finish(),head.finish(),...arms.map(x=>x.finish()),...legs.map(x=>x.finish())],origins,scale:[1,u.design.height,1],weapon:u.design.weapon,mass:id==='B08'?1.04:1.27,trooper:false,neckY,anatomy,signaturePose:pose,sculpt:tag};
  }
  function sculptPose(row,time,move,strike,reduced){
    const a=row.art,p=a.signaturePose;
    const wave=reduced?0:Math.sin(time*(a.u.id==='B08'?13:10));
    const step=move?wave*p.stride:0;
    row.body.rotation.x=p.lean+(move?.03:0)+(a.u.id==='B08'?strike*.13:0);
    row.body.rotation.z=p.twist*(move?.35:1);
    row.body.position.y=move?Math.abs(wave)*.011:0;
    row.head.rotation.y=a.u.id==='B08'?-.10:.04;
    for(let j=0;j<2;j++){
      const l=row.limbs[j],s=l.s;
      const arm=p.arms[j],leg=p.legs[j];
      l.arm.rotation.set(arm[0]-s*step*.55-(j===1||a.u.id==='B08'?strike*p.attack:0),arm[1],arm[2]);
      l.leg.rotation.set(leg[0]+s*step,leg[1],leg[2]);
    }
  }
  function asset(id){
    if(cache.has(id))return cache.get(id);
    const u=byId.get(id);if(!u)throw Error('Unknown unit art '+id);
    if(signatureIDs.has(id))return finishModel(id,signatureSculpt(u));
    const d=u.design,P=palette(u),trooper=id.startsWith('T-'),F=u.faction,as=F==='astra',bc=F==='black_comet',guard=u.geometry?.guard??(u.role==='수호'),W=d.width;
    // Keep authored silhouette inputs independent from live balance.
    const shape=u.geometry??u.stats;
    const defense=shape?.defense??.12,hp=shape?.hp??100,mass=Math.max(.85,Math.min(1.27,.86+defense*.80+(hp-200)*.00038));
    const neckY=.916,hipY=.432,shoulderY=.728,headScale=trooper?.64:guard?.64:.61;
    const body=batch(),head=batch(),arms=[batch(),batch()],legs=[batch(),batch()];
    const A=P.armor,D=P.dark,I=P.iron,E=P.edge,K=P.key,S=P.support,T0=P.trim;
    body.plate(0,.43,0,.292*W,.294,.201*mass,D);
    body.plate(0,.46,.016,.315*W*mass,.238,.216*mass,A);
    body.plate(0,.265,0,.208*W,.120,.164,S);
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
    for(const side of [-1,1]){
      const x=side*.104*W;
      body.plate(x,.410,.119,.067,.118,.038,bc&&side<0?I:A,[0,0,side*.11]);
      body.rod([x,.367,.142],[x+side*.017,.452,.15],.009,E);
      body.plate(side*.138*W,.295,-.031,.070,.102,.147,as?A:I,[0,0,side*.12]);
      if(as){body.rod([side*.062,.524,.149],[side*.123*W,.463,.151],.010,T0);body.rod([side*.123*W,.463,.151],[side*.083*W,.39,.142],.008,K,true)}
      else if(bc){body.rod([side*.143*W,.53,-.035],[side*.162*W,.43,.043],.013,E);body.box(side*.105*W,.44,.16,.025,.016,.014,K)}
      else{body.box(side*.111*W,.52,.151,.041,.027,.013,T0);body.box(side*.111*W,.495,.151,.032,.010,.011,D)}
    }
    body.shift(0,0,.18,0);
    buildHead(head,u,P,mass);
    head.reshape((x,y,z)=>[x*(headScale+.025),y>.135&&as?.135*headScale+(y-.135)*.77:y*headScale,z*(headScale+.025)]);

    const weapons=armSet(u),origins=[];
    for(let j=0;j<2;j++){
      const s=j===0?-1:1,B=arms[j],L=legs[j],asym=bc?(s===1?1.14:.87):1,bulk=(guard?1.10:1)*mass*asym;
      // Adult silhouette: separated armored shoulders, elbows, forearms,
      // longer thighs and shins, compact boots and hands.
      B.plate(0,-.082,0,.103*bulk,.162,.112*bulk,D);
      B.plate(0,-.012,-.015,(guard?.174:.144)*bulk,.128,.162*bulk,bc&&j===0?I:A,[0,0,s*(as?.23:.12)]);
      B.plate(s*.009,-.055,.049,.120*bulk,.095,.065*bulk,as?A:S,[0,0,s*.16]);
      B.sphere(0,-.174,.005,.047*bulk,.051,.048*bulk,I);
      B.plate(0,-.239,.013,.098*bulk,.130,.105*bulk,as?I:S);
      B.plate(s*.007,-.23,.058,.090*bulk,.090,.044*bulk,bc&&j===0?I:A,[0,0,s*.08]);
      B.plate(0,-.323,.026,.079*bulk,.073,.086*bulk,as?P.skin:I);
      B.box(0,-.015,.070*bulk,.055*bulk,.018,.013,K,undefined,true);
      if(as){B.rod([-s*.042,-.052,.055],[s*.031,-.145,.064],.010,E);B.rod([s*.029,-.208,.084],[-s*.025,-.275,.084],.009,K,true);B.crystal(0,-.239,.093,.024,.037,.016,K)}
      if(bc){B.rod([s*.040,-.034,.028],[s*.057,-.177,.035],.015,E);B.rod([s*.057,-.177,.035],[s*.038,-.298,.065],.013,T0);B.box(s*.030,-.224,.093,.033,.021,.013,K)}
      if(!as&&!bc){B.box(0,-.232,.089,.048,.019,.013,T0);B.box(0,-.251,.090,.035,.012,.011,K,undefined,true);B.plate(0,-.293,.05,.088*bulk,.043,.09,D)}
      if(weapons[j]){const before=B.mark();weapon(B,weapons[j],P,s,u);B.shift(before,0,-.095,0)}
      L.plate(0,-.102,0,.120*mass,.204,.127,D);
      L.plate(s*.005,-.086,.041,.117*mass,.144,.082,as?A:S,[0,0,s*.045]);
      L.plate(s*.004,-.142,.071,.092*mass,.091,.054,bc&&j===0?I:A,[0,0,s*.08]);
      L.sphere(0,-.208,.013,.048*mass,.048,.054,I);
      L.plate(0,-.208,.075,.091*mass,.069,.044,as?E:I);
      L.plate(0,-.290,.013,.104*mass,.161,.121,as?A:S);
      L.plate(s*.005,-.299,.055,.087*mass,.133,.066,bc&&j===0?I:A,[0,0,s*.08]);
      L.plate(0,-.383,.045,.115*mass,.090,.182,bc&&j===0?I:A);
      L.plate(0,-.421,.055,.118*mass,.022,.194,D);
      L.box(0,-.207,.103,.041,.016,.011,K,undefined,true);
      if(as){L.rod([s*.03,-.040,.065],[-s*.029,-.170,.073],.010,E);L.rod([-s*.029,-.245,.089],[s*.031,-.346,.086],.010,E)}
      if(bc||d.gear==='boostboots'){
        L.rod([s*.052,-.035,.006],[s*.060,-.184,-.018],.020,E);L.rod([s*.06,-.239,-.038],[s*.050,-.353,.025],.019,I);
        if(/stiltlegs|spiderlegs/.test(d.gear)){L.rod([s*.058,-.050,-.025],[s*.089,-.207,-.065],.020,I);L.rod([s*.089,-.207,-.065],[s*.043,-.395,.06],.018,E)}
      }
      if(d.gear==='boostboots')L.disc(0,-.383,-.061,.038,.048,K,'z',true);
      origins.push({arm:[s*.202*W,shoulderY,0],leg:[s*.095*W,hipY,0]});
    }
    const model={u,parts:[body.finish(),head.finish(),...arms.map(a=>a.finish()),...legs.map(a=>a.finish())],origins,scale:[1,d.height,1],weapon:d.weapon,mass,trooper,neckY,anatomy:{headScale,headHeight:.244*headScale,adultHeight:neckY+.143*headScale,legRatio:hipY/(neckY+.143*headScale)}};
    return finishModel(id,model);
  }
  function finishModel(id,model){
    model.triangles=model.parts.reduce((sum,g)=>sum+g.triangles,0);
    model.partCount=model.parts.reduce((sum,g)=>sum+g.parts,0);
    // Geometry identity is based on actual vertex/face colors, not only the ID.
    let hash=2166136261;for(const part of model.parts)for(const name of ['position','color'])for(const v of part.g.attributes[name].array){hash^=Math.round(v*10000);hash=Math.imul(hash,16777619)}
    model.signature=(hash>>>0).toString(16).padStart(8,'0');
    if(model.triangles>14500||model.partCount<34)throw Error('Unit model envelope '+id+' '+model.triangles);
    cache.set(id,model);return model;
  }
  function instantiate(id,side=0){
    const external=catalog.monarch?.find(unit=>unit.id===id);
    const a=external?{u:external,trooper:false,scale:[1,1,1],weapon:external.role}:asset(id);
    const u=a.u,g=new T.Group(),body=new T.Group(),head=new T.Group(),limbs=[];
    if(external){
      g.name=id+' / '+u.name;g.add(body);
      g.userData.unitArt={id,revision:catalog.revision};
    }else{
    g.name=id+' / '+u.name;g.userData.unitArt={id,revision:catalog.revision,signature:a.signature,weapon:a.weapon,gear:u.design.gear,triangles:a.triangles,sculpt:a.sculpt||null};g.add(body);
    const mesh=j=>new T.Mesh(a.parts[j].g,mat);body.add(mesh(0));head.position.set(0,a.neckY,0);head.add(mesh(1));body.add(head);
    for(let j=0;j<2;j++){const arm=new T.Group(),leg=new T.Group();arm.position.set(...a.origins[j].arm);leg.position.set(...a.origins[j].leg);arm.add(mesh(2+j));leg.add(mesh(4+j));body.add(arm,leg);limbs.push({arm,leg,s:j===0?-1:1});}
    body.scale.y=a.scale[1];
    }
    const cg=new T.Mesh(gem(),new T.MeshBasicMaterial({color:0xb879ef,toneMapped:false}));cg.position.set(0,.60,-.25);cg.scale.set(.091,.127,.091);cg.visible=false;cg.userData.ownMaterial=true;body.add(cg);
    const outline=new T.Mesh(torus(),new T.MeshBasicMaterial({color:side?0xff9178:0x7ce6ef,transparent:true,opacity:.72,depthWrite:false,toneMapped:false}));outline.rotation.x=Math.PI/2;outline.position.y=.016;outline.scale.set(.205,.205,.060);outline.userData.ownMaterial=true;g.add(outline);
    const scale=a.trooper?.61:.96;g.scale.setScalar(scale);
    return {g,body,head,limbs,cargo:cg,outline,melee:u.attack_type==='근접',scale,art:a,weapon:a.weapon};
  }
  // Art-only motions use the same authoritative strike/movement cues as the
  // old placeholder. Art-specific equipment and weight change posing, not hits.
  function animate(row,u,p,time,reduced,showcase){
    const a=row.art,kind=row.weapon,F=a.u.faction,trooper=a.trooper;
    const phase=time*(p.moving?(F==='black_comet'?16:13):3)+(u.serial||0),osc=reduced?0:Math.sin(phase);
    const stride=p.moving?osc*(a.mass>1.12?.26:.36):0;
    const sa=time-(u.strike?.at??-100),strike=sa>=0&&sa<.38?Math.sin(Math.PI*sa/.38):0;
    const mining=trooper&&u.mode==='mining'&&!reduced?Math.sin(time*(F==='astra'?6.5:9.5)+(u.serial||0))*.66:0;
    row.body.position.y=reduced?0:p.moving?Math.abs(osc)*.015:osc*.005;
    row.body.rotation.z=(time-(u.impact?.at??-10)<.15)?.10:trooper&&F==='black_comet'?-.07:0;
    const hunched=F==='black_comet'&&['spiderlegs','stiltlegs','engine','boiler'].includes(a.u.design.gear);
    row.body.rotation.x=(p.moving?.065:0)+(trooper&&u.mode==='mining'?.12:hunched?.045:0);
    row.head.rotation.y=reduced?0:!p.moving&&strike===0?osc*.05:0;
    for(const l of row.limbs){
      const guard=['shield','scrapshield'].includes(kind)&&l.s===-1;
      const dual=['twin','shears','piston','knotfist','shotguns','dualstaff','bracelets'].includes(kind);
      l.leg.rotation.x=l.s*stride;
      const ranged=!row.melee&&!trooper,heavy=['sniper','scrapsniper','minigun','railgun','lance','shotguns','coilgun'].includes(kind);
      const rest=guard?-.24:trooper?(l.s===1?-.39:-.11):ranged?(l.s===1?-.55:heavy||dual?-.38:-.13):dual?-.30:-.12;
      l.arm.rotation.z=l.s*(guard?.065:heavy?.09:.035);
      l.arm.rotation.x=rest-l.s*stride*.68+((dual||l.s===1)?-strike*(row.melee?1.24:.48)-mining:0);
      if(!p.moving&&!reduced&&a.trooper&&u.mode==='mining'&&F==='astra')l.arm.rotation.z+=l.s*mining*.20;
    }
    if(a.signaturePose)sculptPose(row,time,p.moving,strike,reduced);
    row.cargo.visible=!!u.carry;row.outline.visible=!showcase;
  }
  function info(id){
    return (id?[byId.get(id)]:all).map(u=>{const a=asset(u.id);return {id:u.id,faction:u.faction,name:u.name,role:u.role,weapon:a.weapon,gear:u.design.gear,signature:a.signature,triangles:a.triangles,parts:a.partCount,revision:catalog.revision,sculpt:a.sculpt||null,skillIds:u.skills||[],stats:u.stats||null,anatomy:{...a.anatomy,headUnits:a.anatomy.adultHeight/a.anatomy.headHeight}}});
  }
  function dispose(){for(const a of cache.values())for(const b of a.parts)b.g.dispose();for(const g of geometries.values())g.dispose();mat.dispose();cache.clear();geometries.clear()}
  return {instantiate,animate,info,dispose,revision:catalog.revision,asset,byId};
}
