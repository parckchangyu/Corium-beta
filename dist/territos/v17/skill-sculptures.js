// Miniatures for active skills. One board cell = 1. The moving parts of each
// sculpture have their own pivots. Static detail is baked into vertex colours.
// All assets are authored in this module, independent of the elite GLBs.
const tau=Math.PI*2, {cos,sin}=Math;
const ink=0x1c2232,steel=0x526576,silver=0xbaced5,ivory=0xfff5cc,
  navy=0x213962,azure=0x3283b4,ice=0x73ffff,brass=0xc07b30,gold=0xffc849,
  ember=0xff5c14,rust=0x813527,red=0xda3823,bark=0x674130,honey=0xb6824d,
  jade=0x2a8871,mint=0x82ffd1,leaf=0x72b945,sun=0xe2ff81;
const both=[-1,1];
const around=(n,fn)=>{for(let j=0;j<n;j++)fn(tau*j/n,j)};
const polar=(a,r,y)=>[r*sin(a),y,r*cos(a)];

function workshop(T){
  const xyz=[],rgb=[],uv=[],v=new T.Vector3(),tint=new T.Color();
  function vertex(p,c,k=1){
    xyz.push(...p);uv.push(p[0]*2+p[2],p[1]);tint.set(c).multiplyScalar(k);rgb.push(tint.r,tint.g,tint.b);
  }
  function face(a,b,c,col,k=1){vertex(a,col,k);vertex(b,col,k);vertex(c,col,k)}
  function quad(a,b,c,d,col,k){face(a,b,c,col,k);face(c,d,a,col,k)}
  function part(g,p,c,s=[1,1,1],rot=[0,0,0]){
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot,'YXZ'));
    const a=g.attributes.position,ix=g.index;
    for(let i=0;i<(ix?.count??a.count);i++){
      v.fromBufferAttribute(a,ix?ix.getX(i):i);
      v.set(v.x*s[0],v.y*s[1],v.z*s[2]).applyMatrix4(m);
      vertex([v.x+p[0],v.y+p[1],v.z+p[2]],c);
      const j=ix?ix.getX(i):i;
      uv[uv.length-2]=g.attributes.uv.getX(j);uv[uv.length-1]=g.attributes.uv.getY(j);
    }
    g.dispose();
  }
  const box=(p,s,c,r)=>part(new T.BoxGeometry(),p,c,s,r);
  const gem=(p,s,c,r)=>part(new T.OctahedronGeometry(),p,c,s,r);
  const stone=(p,s,c,r)=>part(new T.DodecahedronGeometry(),p,c,s,r);
  const drum=(y,r,h,c,top=r,n=12,x=0,z=0)=>part(new T.CylinderGeometry(top,r,h,n),[x,y,z],c);
  const ring=(p,r,w,c,rot=[Math.PI/2,0,0],s=[1,1,1],n=16)=>part(new T.TorusGeometry(r,w,5,n),p,c,s,rot);
  // Parallel-transport a fluted cross section along a branching centreline.
  // Radius, twist and the highlight on each bark ridge vary along the growth.
  function branch(points,colors,n=7,twist=.16){
    const path=points.map(p=>new T.Vector3(...p.slice(0,3)));
    let prev,axis=new T.Vector3(0,0,1);
    for(let i=0;i<path.length;i++){
      const t=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize();
      if(Math.abs(axis.dot(t))>.97)axis.set(1,0,0);
      const orth=t.clone().cross(axis).normalize();axis=orth.clone().cross(t).normalize();
      const row=[];
      around(n,(a,j)=>{
        const r=points[i][3]*(1+sin(17*j+i*.5)*.093),b=a+i*twist;
        row.push(path[i].clone().addScaledVector(axis,r*cos(b)).addScaledVector(orth,r*sin(b)).toArray());
      });
      if(prev)for(let j=0;j<n;j++){
        const next=(j+1)%n,lo=(i-1)/(path.length-1),hi=i/(path.length-1),u=j/n,w=(j+1)/n;
        quad(prev[j],prev[next],row[next],row[j],colors[j%colors.length],.76+.24*i/(path.length-1));
        uv.splice(uv.length-12,12,u,lo,w,lo,w,hi,w,hi,u,hi,u,lo);
      }
      prev=row;
    }
  }
  function blade(p,a,len,w,rise,c,edge){
    const point=(f,y,d=0)=>[p[0]+len*f*sin(a)+d*cos(a),p[1]+y,p[2]+len*f*cos(a)-d*sin(a)];
    const tip=point(1,rise),vein=point(.51,rise*.58+w*.65);
    for(const s of both){
      const l=point(.36,rise*.43,w*s),r=point(.76,rise*.87,w*.68*s);
      face(p,l,vein,c,s<0?.67:1);face(l,r,vein,c,s<0?.8:1.15);face(vein,r,tip,edge);
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  return {box,gem,stone,drum,ring,branch,blade,quad,face,part,finish};
}

function wildwood(B,key){
  const {branch,stone,blade,gem}=B;
  const grain=[0x4a2c25,honey,bark,0x8c5633,0x4c3029,0x95582e,0xc59259,0x66432a,0x352321];
  if(key==='earth'){
    around(11,(a,j)=>{
      const r=.36+.052*cos(j*13),h=.087+.04*sin(j*14);
      stone(polar(a,r,.028),[.13,h,.104],j%3===1?0x897453:0x493b34,[.4,a,j*.25]);
      branch([[0,.06,0,.095],[.27*sin(a-.16),.106,.27*cos(a-.16),.077],[...polar(a,r+.073,.012),.014]],grain,6);
    });
  }else if(key==='root'){
    // Distinct forks, crooked tips and an exposed luminous cambium.
    branch([[.29,-.06,.06,.16],[.27,.13,.012,.145],[.19,.27,-.055,.127],
      [.105,.38,-.071,.13],[.09,.51,-.02,.091],[.15,.66,.064,.077],[.138,.79,.122,.046],[.056,.93,.16,.003]],grain,9,.21);
    branch([[.145,.305,-.06,.089],[.235,.485,-.046,.077],[.34,.57,-.093,.051],
      [.37,.697,-.062,.03],[.32,.79,-.007,.002]],grain,8,-.21);
    branch([[.355,-.06,.16,.078],[.338,.135,.118,.065],[.22,.29,.044,.047],
      [.193,.44,.017,.036],[.27,.505,.026,.018],[.385,.52,.092,.001]],[0x36442a,0x70833c,bark,jade,honey],7);
    branch([[.338,.056,.18,.013],[.25,.249,.10,.018],[.204,.33,.084,.013],[.23,.44,.061,.003]],[jade,mint,leaf],5);
    for(const [x,y,z,a] of [[.13,.749,.11,.42],[.319,.56,-.08,2.2],[.31,.153,.09,-.25]]){
      for(const s of both)blade([x,y,z],a+s*.84,.134,.042,.099+s*.044,s>0?jade:leaf,s>0?mint:sun);
      gem([x,y+.043,z],[.028,.075,.031],sun,[.24,0,-.37]);
    }
  }else if(key==='heart'){
    branch([[0,-.04,0,.14],[-.08,.265,.024,.115],[.012,.46,-.045,.103],[-.05,.65,-.11,.062],[-.191,.849,-.113,.046],[-.171,1.015,-.035,.001]],grain,9);
    gem([0,.64,0],[.12,.255,.117],jade);gem([0,.795,0],[.078,.184,.078],mint);
    around(5,a=>blade(polar(a,.035,.895),a,.12,.031,.098,leaf,sun));
  }else if(key==='petal'){
    blade([0,0,0],0,.33,.103,.24,jade,mint);
    blade([0,.032,0],0,.21,.077,.32,leaf,sun);
  }else if(key==='bud'){
    branch([[0,-.015,0,.089],[-.053,.138,.011,.05],[0,.287,0,.037],[0,.373,0,.008]],[jade,leaf,0x267256],7);
    around(6,(a,j)=>blade([0,j%2?.08:.13,0],a,.29,.077,.08+(j%2)*.03,0x247455,leaf));
    gem([0,.51,0],[.096,.193,.096],mint);
    around(5,a=>gem(polar(a,.101,.47),[.034,.116,.036],sun,[.38,a,0]));
  }else if(key==='sprig'){
    blade([0,0,0],0,.179,.05,.046,jade,mint);blade([0,0,0],1.06,.12,.04,.086,leaf,sun);
  }else return false;
  return true;
}

function foundry(B,key){
  const {drum,ring,box,stone,gem,branch}=B;
  if(key==='bomb'||key==='mine'){
    const mine=key==='mine',h=mine?.073:.181,R=mine?.208:.145;
    drum(0,R*.82,h*2,ink,R*.82,10);
    around(10,(a,j)=>{
      const b=polar(a,R*.84,0);
      box(b,[R*.48,h*1.46,.044],j%3===0?brass:j%2?red:rust,[0,a,0]);
      box(polar(a,R*.97,0),[R*.29,.033,.013],j%2?ember:gold,[0,a,-.24]);
      for(const k of both){
        stone(polar(a,R*.98,k*h*.56),[.012,.012,.01],silver,[0,a,.11]);
        if(!mine)box(polar(a+.153,R*.96,k*.077),[.008,.081,.011],ink,[0,a,0]);
      }
      if(j%2===0)box(polar(a,R*.98,0),[.018,h*.74,.013],ink,[0,a,.54]);
      if(mine&&j%2===0)box(polar(a,.22,-.021),[.081,.067,.137],steel,[-.36,a,0]);
    });
    for(const s of both){
      drum(s*h*.78,R,.031,steel,R*.99,10);
      ring([0,s*h*.86,0],R*.94,.009,brass);
      drum(s*h*.96,R*.75,.042,ink,R*.61,10);
    }
    drum(h+.019,R*.46,.041,brass);drum(h+.042,R*.31,.02,ember);
    if(!mine){
      for(const k of both)drum(k*.117,R*1.015,.018,ink,R*1.015,10);
      ring([0,-.211,0],.068,.013,steel);
      drum(-.213,.049,.019,red);
      branch([[0,h+.05,0,.012],[.026,h+.085,0,.013],[.067,h+.094,.01,.009]],[ink,steel],5);
      gem([.071,h+.093,.01],[.022,.025,.022],ivory);
    }
  }else if(key==='motor'){
    drum(0,.088,.24,ink,.109,8);drum(.056,.105,.094,rust,.12,8);
    for(const h of [-.103,.014,.11])ring([0,h,0],.097+h*.084,.01,brass);
    around(6,a=>box(polar(a,.098,-.024),[.026,.075,.01],ember,[0,a,0]));
    drum(-.147,.103,.07,steel,.071,9);drum(-.186,.08,.011,ember);
  }else if(key==='jet'){
    drum(-.084,.004,.179,ember,.072,8);
    around(6,a=>gem(polar(a,.05,-.036),[.018,.071,.015],gold,[.21,a,0]));
  }else if(key==='link'){
    ring([0,0,0],.037,.011,steel,[0,0,0],[1.72,1,1],10);
    box([.041,0,0],[.018,.089,.018],brass);
  }else if(key==='hook'){
    drum(0,.057,.126,steel,.054,7);
    for(const s of both){
      branch([[0,-.069,0,.065],[.084*s,-.121,0,.046],[.152*s,-.052,0,.043],[.172*s,.106,0,.025],[.085*s,.203,0,.001]],[silver,steel,ink,rust,brass],7);
      gem([.116*s,.109,0],[.062,.033,.03],brass,[0,0,s*.34]);
    }
    ring([0,-.158,0],.056,.018,brass,[0,0,0]);
  }else return false;
  return true;
}

function union(B,key){
  const {drum,ring,box,gem,stone}=B;
  if(key==='scanner'||key==='lift'){
    const wide=key==='lift';
    stone([0,0,0],[.14,.08,.122],ink);
    box([0,.045,0],[.143,.072,.16],silver,[-.19,0,0]);
    ring([0,-.009,.105],.048,.013,azure,[0,0,0]);
    gem([0,-.009,.111],[.035,.037,.04],wide?ice:0xff4e25);
    for(const s of both){
      box([.103*s,.005,-.014],[.087,.082,.17],navy,[.23,0,-s*.43]);
      box([s*.137,.027,.029],[.022,.027,.074],ice,[.3,0,-s*.43]);
      box([s*.104,.086,-.025],[.042,.023,.085],steel,[.34,0,-s*.41]);
      box([s*.065,.081,-.031],[.015,.028,.089],azure,[.25,0,0]);
      if(wide){
        box([s*.199,0,0],[.216,.041,.068],steel);
        for(const k of both){
          const x=s*.238,z=.099*k;
          ring([x,0,z],.096,.014,silver);drum(-.015,.068,.028,navy,.081,8,x,z);
          ring([x,-.036,z],.058,.008,ice);
        }
        box([s*.16,-.074,0],[.025,.198,.037],gold,[0,0,s*.21]);
        box([s*.176,-.19,0],[.021,.073,.04],steel,[0,0,-s*.44]);
      }else{
        box([s*.163,.059,-.06],[.046,.163,.088],silver,[.41,0,-s*.58]);
        box([s*.185,.096,-.042],[.048,.027,.091],ink,[.41,0,-s*.58]);
        box([s*.202,.124,-.029],[.048,.039,.088],azure,[.41,0,-s*.58]);
      }
    }
  }else if(key==='warningCell'){
    // One square on the ground. The outer gold corners stay visible when
    // a standing unit hides the middle of the warning.
    B.quad([-.466,0,-.466],[.466,0,-.466],[.466,0,.466],[-.466,0,.466],0xf13e20);
    for(const s of both){
      box([s*.456,.004,0],[.029,.006,.92],0xff8054);
      box([0,.004,s*.456],[.92,.006,.029],0xff8054);
    }
  }else if(key==='warningCorners'){
    for(const x of both)for(const z of both){
      for(const [offset,hue,y] of [[.051,0x752215,0],[.025,0xffda96,.013]]){
        box([x*.351,y,z*.431],[.213,.009,offset],hue);
        box([x*.431,y,z*.351],[offset,.009,.213],hue);
      }
    }
  }else if(key==='reticle'){
    for(const s of both){
      box([s*.066,0,-.013],[.14,.034,.034],ink,[0,s*.21,0]);
      box([s*.067,.022,-.015],[.138,.021,.034],0xff5234,[0,s*.21,0]);
    }
    gem([0,.049,0],[.032,.042,.017],ivory);
  }else if(key==='mantlet'){
    box([0,.117,0],[.257,.214,.064],navy);
    box([0,.144,.019],[.21,.167,.067],steel);
    box([0,.224,.02],[.241,.031,.077],silver);
    box([0,.181,.059],[.161,.022,.014],ice);
    for(const s of both){
      box([s*.117,.111,.03],[.038,.207,.059],azure,[0,0,-.13*s]);
      box([s*.045,.085,.059],[.074,.027,.012],silver,[0,0,.48*s]);
    }
  }else if(key==='beacon'){
    drum(.068,.07,.136,navy,.043,6);drum(.145,.038,.047,ice,.026,6);
    box([0,.022,0],[.167,.04,.107],silver);
    box([0,.035,.112],[.029,.036,.122],azure);
  }else if(key==='orbiter'){
    drum(0,.077,.56,steel,.092,8);drum(-.36,.003,.166,ice,.082,8);
    for(const h of [-.269,.169,.26])drum(h,.097,.028,h>0?gold:silver,.097,8);
    around(4,a=>{
      box(polar(a,.102,.077),[.057,.402,.047],silver,[.17,a,0]);
      box(polar(a,.13,.152),[.032,.171,.027],azure,[.17,a,0]);
      gem(polar(a,.142,.253),[.047,.199,.052],ice,[.29,a,0]);
    });
  }else return false;
  return true;
}

function regalia(B,key){
  const {box,drum,gem,ring,part,quad,face,stone}=B;
  if(key==='mast'){
    drum(.51,.023,1.05,brass,.016,8);drum(.059,.087,.106,navy,.055,8);
    for(const y of [.105,.527,.965])drum(y,.037,.026,gold);
    gem([0,1.054,0],[.047,.112,.047],gold);
    box([.149,.972,0],[.368,.026,.028],gold);
  }else if(key==='standard'){
    // Hand-cut swallowtail. Cloth vertices are pre-curved across the crest.
    const cloth=(u,v)=>[.014+u*.363+.07*v*v,.963-.384*v-.038*sin(u*Math.PI)+Math.max(0,v-.72)*.41*(1-Math.abs(u*2-1)),.05*sin(u*5+v*2.9)+.064*v];
    for(let j=0;j<10;j++)for(let k=0;k<11;k++){
      const p=(x,y)=>cloth((j+x)/10,(k+y)/11);
      quad(p(0,0),p(1,0),p(1,1),p(0,1),!j||j===9||!k||k===10?gold:navy);
    }
    for(const s of both){
      const p=(x,y)=>cloth(.5+s*x,y);
      face(p(0,.63),p(.31,.224),p(.075,.347),gold);
      face(p(0,.603),p(.103,.353),p(0,.178),ivory);
    }
  }else if(key==='bell'){
    const profile=[[.014,-.05],[.146,-.096],[.208,-.168],[.228,-.334],[.269,-.458],[.338,-.52],[.345,-.568],[.292,-.568],[.246,-.491],[.168,-.324],[.016,-.183]];
    const T=B.T;
    part(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),20),[0,0,0],0xd08d3c);
    for(const [y,r,col] of [[-.532,.338,gold],[-.46,.272,ink],[-.427,.263,gold],[-.173,.206,gold],[-.128,.178,navy]])ring([0,y,0],r,.014,col);
    ring([0,-.05,0],.072,.026,gold,[0,0,0]);
    around(10,(a,j)=>{
      gem(polar(a,.232,-.308),[.051,.103,.02],j%2?gold:navy,[-.147,a,0]);
      gem(polar(a,.25,-.308),[.021,.056,.012],ivory,[-.147,a,0]);
    });
    box([0,0,0],[.519,.039,.039],navy);for(const s of both)gem([.275*s,0,0],[.056,.036,.041],gold);
  }else if(key==='clapper'){
    drum(-.365,.019,.516,ink);stone([0,-.606,0],[.09,.079,.09],brass);
  }else if(key==='aegis'){
    for(const s of both){
      const panel=(r,z,c)=>{
        const a=[0,.29*r,z+.057],b=[s*.171*r,.215*r,z],d=[s*.136*r,-.091*r,z],e=[0,-.299*r,z+.041];
        face(a,b,d,c);face(a,d,e,c);
      };
      panel(1,0,gold);panel(.87,.019,navy);
      for(let j=0;j<3;j++)box([s*(.169-j*.003),.12-j*.064,.04],[.182-j*.029,.031,.026],j?gold:ivory,[0,0,s*.55]);
    }
    gem([0,.024,.081],[.057,.162,.041],gold);gem([0,.045,.114],[.024,.088,.023],ice);
  }else if(key==='wing'||key==='wingLeft'){
    for(let j=0;j<5;j++){
      const d=key==='wing'?1:-1,x=d*(.05+j*.056);
      gem([x,.183+j*.012,-.112-j*.062],[.043,.086,.246-j*.024],j%2?gold:ivory,[.58,-.34*d,0]);
      gem([x,.117,-.026-j*.066],[.036,.049,.176-j*.013],navy,[.58,-.34*d,0]);
    }
  }else return false;
  return true;
}

function common(B,key){
  const {box,stone,gem,ring,branch,blade,quad,face}=B;
  if(key==='impeller'){
    ring([0,0,0],.093,.009,ink);ring([0,0,0],.086,.005,ice);
    around(4,a=>blade([0,.012,0],a,.084,.014,.008,silver,azure));
    gem([0,.012,0],[.027,.016,.027],brass);
  }else if(key==='glint'||key==='cinder'){
    const h=key==='glint';
    gem([0,0,0],h?[.029,.066,.029]:[.013,.043,.012],h?gold:ember);
    gem([0,.007,.009],[.012,.038,.009],ivory);
  }else if(key==='resonance'){
    around(32,(a,j)=>{
      const next=a+tau*.029,edge=(b,r,h)=>polar(b,r,h);
      quad(edge(a,.984,0),edge(a,1.018,.018),edge(next,1.018,.018),edge(next,.984,0),j%4?gold:ivory);
      if(j%4===0)gem(edge(a,.928,.033),[.022,.041,.073],gold,[0,a,0]);
    });
  }else if(key==='chain'){
    around(22,(a,j)=>ring(polar(a,.31,.184+.073*sin(2*a)),.05,.014,j%2?brass:steel,[j%2?1.21:.29,a,.37*cos(2*a)],[1.32,.86,1],8));
    around(4,a=>{
      box(polar(a,.352,.124),[.074,.26,.091],ink,[.27,a,0]);
      gem(polar(a,.389,.233),[.068,.084,.052],brass,[.27,a,0]);
    });
  }else if(key==='shell'||key==='rib'){
    const edge=(a,y,r)=>polar(a,r,y);
    const rows=[[.036,.278],[.262,.422],[.57,.439],[.809,.342],[.96,.16],[.991,.012]];
    for(let j=1;j<rows.length;j++){
      const [y0,r0]=rows[j-1],[y1,r1]=rows[j];
      if(key==='shell')quad(edge(-.37,y0,r0),edge(.37,y0,r0),edge(.37,y1,r1),edge(-.37,y1,r1),j%2?0x5ed4ff:azure);
      else if(j===1||j===4){
        for(const s of both)quad(edge(.39*s,y0,r0),edge(.334*s,y0,r0),edge(s*.342,y1,r1),edge(s*.39,y1,r1),ice);
      }
    }
    if(key==='rib')gem([0,.121,.349],[.048,.082,.023],ice,[.58,0,0]);
  }else if(key==='fire'){
    branch([[0,0,0,.012],[.026,.123,0,.068],[-.042,.24,.02,.048],[.011,.329,.02,.031],[-.019,.493,0,.001]],[ember,red,ember,gold],6);
    gem([0,.143,.041],[.041,.147,.037],gold,[0,0,.17]);
  }else if(key==='slab'){
    const p=[[-.09,0,-.14],[.071,0,-.15],[.145,.06,.151],[-.104,.09,.18]];
    const q=p.map(([x,y,z])=>[x*.92,y-.123,z*.91]);
    face(p[0],p[1],p[2],0xaa8d6c);face(p[0],p[2],p[3],0xe0c7a3);
    around(4,(_,j)=>quad(p[j],q[j],q[(j+1)%4],p[(j+1)%4],j%2?0x403536:0x76513e));
  }else if(key==='shock'){
    for(const s of both)blade([0,0,0],s*2.4,.42,.078,.08,steel,ice);
    gem([0,0,0],[.068,.26,.128],silver);
  }else if(key==='feather'){
    for(let j=0;j<5;j++)blade([0,j*.023,-j*.043],2.33,.205-j*.02,.023,.036,azure,ice);
  }else if(key==='rock'||key==='soot'||key==='flare'||key==='plasma'||key==='dust'){
    const fire=key==='flare',plasma=key==='plasma';
    const c=plasma?0x4aaaff:fire?0xff6931:key==='dust'?0xb59572:key==='rock'?0x5e4940:0x474051;
    stone([0,0,0],[.98,.97,.93],c,[.53,.35,.37]);
    if(key!=='rock')around(4,(a,j)=>stone(polar(a,.61,j%2?.27:-.21),[.541,.515,.613],plasma?(j%2?ice:0xd7ffff):fire?(j%2?0xffd25f:0xff9929):c,[a,.43,-a]));
  }else if(key==='shadow'){
    around(14,(a,j)=>face([0,0,0],polar(a,1,0),polar(tau*(j+1)/14,1,0),0x171323));
  }else return false;
  return true;
}

// Black Comet's detachable twin cans and
// Astra's counter-rotating inlay. Pivots match deployment.js in world units.
function arrival(B,key){
  const {drum,ring,box,gem,blade,quad}=B;
  if(key==='pack'){
    box([0,0,.027],[.34,.192,.103],ink);
    box([0,.041,-.052],[.218,.161,.098],rust);
    for(const s of both){
      const x=.167*s;
      drum(.008,.086,.248,ink,.099,8,x);
      drum(.044,.097,.147,s>0?rust:red,.103,8,x);
      drum(.145,.101,.057,steel,.064,8,x);
      drum(.181,.061,.019,brass,.051,8,x);
      for(const y of [-.095,-.055,.109])drum(y,.104,.019,y>0?brass:steel,.104,9,x);
      drum(-.158,.099,.084,steel,.061,8,x);
      drum(-.206,.079,.017,ember,.074,8,x);
      box([x*1.51,.061,-.037],[.036,.22,.086],rust,[.09,0,-s*.33]);
      for(let i=0;i<3;i++)box([x,.079-.043*i,-.098],[.09,.017,.017],ink,[0,0,.24*s]);
    }
    gem([0,.052,-.117],[.065,.081,.026],gold);
    box([0,.036,-.144],[.025,.055,.01],red,[0,0,.41]);
  }else if(key==='sigil'){
    for(const radius of [.43,.478])ring([0,0,0],radius,.009,radius>.45?mint:jade,undefined,undefined,48);
    around(12,(a,i)=>{
      const b=a+.13;
      quad(polar(a,.41,0),polar(b,.454,0),polar(a,.54,0),polar(a-.13,.454,0),i%2?mint:sun);
      box(polar(a+.26,.455,0),[.019,.01,.092],ivory,[0,a,0]);
    });
  }else if(key==='rosette'){
    around(6,a=>{
      ring(polar(a,.19,0),.184,.009,mint,[Math.PI/2,a,0],[.51,1,1],18);
      blade(polar(a+.52,.19,.008),a+.52,.21,.033,.015,jade,sun);
    });
  }else if(key==='stabilizer'){
    // Retracting brake vane, not an independent vehicle.
    box([0,0,0],[.094,.246,.135],navy);
    box([0,.046,-.012],[.11,.173,.145],steel);
    box([0,.122,0],[.126,.104,.15],silver,[.33,0,0]);
    for(const y of [-.03,.016,.062])box([0,y,.067],[.103,.024,.022],ink,[.21,0,0]);
    box([0,.101,.079],[.092,.023,.026],ice);
    drum(-.125,.076,.062,ink,.053,8);drum(-.158,.058,.016,ice,.061,9);
  }else if(key==='exhaust'){
    drum(-.076,.011,.169,0xbdebff,.057,8);
    drum(-.127,.001,.237,0x46bbff,.035,7);
  }else if(key==='vapor'){
    B.stone([0,0,0],[.86,.76,.8],0xc3c9cf);
    B.stone([.39,.24,.14],[.59,.59,.61],0xe0e3e1);
    B.stone([-.44,-.02,-.24],[.67,.49,.72],0xa3acb9);
  }else return false;
  return true;
}


// Extend only the slider between the fixed cuff and the moving crown.
// Local +Z points down the tool. Every cutting head ends at z = 0.
function tooling(B,key){
  const {box,gem,ring}=B;
  const band=(z,r,w,c)=>ring([0,0,z],r,w,c,[0,0,0]);
  if(key==='oreCuff'){
    box([0,0,.043],[.084,.079,.133],ink);
    box([0,.032,.04],[.066,.024,.102],steel);
    for(const x of both)box([x*.042,0,.036],[.012,.067,.078],silver);
    band(.088,.046,.012,brass);band(.115,.038,.009,silver);
  }else if(key==='oreSlide'){
    box([0,0,.5],[.044,.043,1],steel);
    for(const x of both)box([x*.024,.01,.5],[.012,.017,1],ivory);
    box([0,.023,.5],[.019,.007,1],ice);
  }else if(key==='oreAuger'){
    band(-.128,.049,.014,navy);band(-.108,.041,.01,ice);
    gem([0,0,-.065],[.046,.046,.065],silver);
    around(3,a=>{
      for(let i=0;i<5;i++){
        const b=a+i*.48,r=.041-i*.006;
        box([r*sin(b),r*cos(b),-.107+i*.021],[.035,.016,.026],i%2?azure:ivory,[0,.34,-b]);
      }
    });
  }else if(key==='oreJaw'){
    box([0,0,-.102],[.084,.083,.074],rust);
    band(-.113,.052,.013,brass);
    for(const s of both){
      box([s*.04,0,-.059],[.032,.07,.078],ember,[0,-s*.17,0]);
      box([s*.031,0,-.021],[.025,.076,.032],silver,[0,-s*.29,0]);
    }
    gem([0,0,-.044],[.027,.024,.044],ivory);
  }else if(key==='oreLeaf'||key==='oreCrown'){
    const royal=key==='oreCrown';
    band(-.13,.037,.012,royal?brass:jade);
    gem([0,0,-.076],[.041,.041,.076],royal?gold:mint);
    around(royal?4:3,a=>{
      const chain=[[.032,-.15,.01],[.06,-.093,.018],[.048,-.054,.013],[.015,-.014,.004]];
      B.branch(chain.map(([r,z,w])=>[sin(a)*r,cos(a)*r,z,w]),[royal?gold:leaf,ivory,royal?brass:jade],5);
    });
  }else return false;
  return true;
}

// Folded, two-sided chips catch light on different edges as they tumble.
// Origin at the centre of mass for the small ballistic arcs in impact-art.
function fragment(B,key){
  const {quad,face,blade,branch}=B;
  if(key==='spentBrass'){
    // Visible under zoom. The rear rim and the dark end of the spent case
    // distinguish a tumbling casing from a second projectile.
    B.drum(0,.027,.108,gold,.023,7);
    B.drum(-.046,.032,.017,brass,.032,7);
    B.drum(.055,.019,.003,ink,.019,7);
  }else if(key==='leafChip'){
    blade([0,-.12,-.84],0,1.72,.42,.32,0x50cf99,0xe5ffae);
    branch([[0,-.16,-.95,.05],[0,.29,-.05,.058],[0,.2,.74,.01]],[mint,jade],4);
  }else if(key==='alloyChip'){
    for(const k of both){
      const a=[-.8,-.03,0],b=[.96,.12,0],c=[.48,-.03,.31*k],d=[-.51,-.19,.36*k];
      quad(a,b,c,d,k<0?steel:silver);
      quad(c,d,[-.51,-.26,.36*k],[.48,-.10,.31*k],ice);
      face(a,d,[-1,-.28,.43*k],navy);
    }
  }else if(key==='cinderChip'){
    branch([[0,0,-.98,.01],[.04,.08,-.19,.16],[-.07,0,.51,.23],[0,.03,.92,.02]],
      [0xff7634,0xffd067,0xff3d12,0x9d2919,0xffcc72],5,.35);
  }else if(key==='giltChip'){
    for(const k of both)for(const j of both){
      const a=[0,.27*j,0],b=[.38*k,0,.04];
      face(a,b,[0,0,.94],j===k?ivory:gold);
      face(b,a,[0,0,-.9],j===k?brass:gold);
    }
  }else return false;
  return true;
}

export function sculpture(T,key){
  const B=workshop(T);B.T=T;
  if(!commandPieces(B,key)&&!fragment(B,key)&&!tooling(B,key)&&!arrival(B,key)&&!wildwood(B,key)&&!foundry(B,key)&&!union(B,key)&&!regalia(B,key)&&!common(B,key))
    throw Error('Unknown skill mesh '+key);
  return B.finish();
}

// Small repeating material maps. No downloaded textures or random frames.
// Wood UVs follow each fork's centreline. Rolled metal gets worn edges,
// mottled oxide and hairline scratches. The fire map grades hot folds to ash.
export function surface(T,kind){
  const w=128,bytes=new Uint8Array(w*w*4);
  const tile=(x,y)=>{const h=sin(x*17.371+y*91.421)*4785.932;return h-Math.floor(h)};
  function noise(x,y,n){
    const i=Math.floor(x*n),j=Math.floor(y*n),u=x*n-i,v=y*n-j;
    const row=k=>(1-u)*tile(i%n,k%n)+u*tile((i+1)%n,k%n);
    return row(j)*(1-v)+row(j+1)*v;
  }
  for(let j=0;j<w;j++)for(let i=0;i<w;i++){
    const u=i/w,v=j/w,r=tile(i,j),n=noise(u,v,6),f=noise(u,v,17),grain=noise(u,v,42);
    let l=.67+.16*n+.09*grain+.08*r,g=1,b=1;
    if(kind==='wood'){
      const x=u+.049*n+.016*f+.003*grain;
      const ridge=sin(tau*x*13)+.59*sin(tau*29*x)+.36*sin(tau*43*x);
      l=.74+.093*ridge+.12*f+.07*r;
      if(ridge<-.64&&n<.78)l*=.61;
      if(ridge<-.91&&f<.48)l*=.52;
      if(1-v>.75)l*=.8+v*.8;
      g=.9+.10*f;b=.82+.17*n;
    }else if(kind==='metal'){
      const d=Math.min(u,v,1-u,1-v);
      l=.67+.23*n+.086*f+.064*r;
      if(grain+r*.37<.25||sin(tau*(31*v+u+f*.08))<-.978&&n<.55)l*=.58;
      if(d<.027)l=1;else if(d<.063&&r>.14)l*=.56;
      if(d<.15&&f+r*.19>.8){g=.76;b=.52}
    }else if(kind==='plasma'){
      l=.28+.49*n+.22*f+.01*grain;g=1.22;b=1.47;
    }else if(kind==='fire'){
      const heat=.6*n+.26*f+.12*grain+.02*r;
      l=Math.min(1,heat*2.63);g=.16+.84*Math.min(1,heat**2*2.6);
      b=heat>.63?.93:heat*.38;
    }
    bytes.set([Math.min(255,l*255),Math.min(255,l*g*255),Math.min(255,l*b*255),255],4*(j*w+i));
  }
  const map=new T.DataTexture(bytes,w,w);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;return map;
}

// Command pieces are split at the moving joints. Vertex tints keep the
// silver/blue, oxidized red, mint wood and enamel/gold silhouettes legible.
function commandPieces(B,key){
 const {gem,box,drum,ring,branch,blade,face,quad}=B;
 if(key==='vane'){
   const a=[0,-.061,0],tip=[0,.491,-.054],ridge=[0,.238,.071];
   for(const d of both){
     const outside=[d*.079,.225,-.012],heel=[d*.041,.035,0];
     face(a,heel,ridge,steel);face(heel,outside,ridge,d<0?navy:silver);
     face(outside,tip,ridge,d<0?ivory:silver);face(a,outside,tip,navy);
     quad([d*.024,.11,.037],[d*.072,.23,.019],[d*.014,.404,-.019],[d*.032,.238,.055],gold);
   }
   gem([0,.241,.069],[.029,.093,.021],ice);
 }else if(key==='escort'){
   const a=[0,0,.42],b=[0,.12,-.12],c=[0,-.046,-.32];
   for(const s of both){
     const tip=[s*.524,-.048,-.31],mid=[s*.104,0,.016];
     face(a,b,mid,ivory);face(a,c,mid,ink);
     face(mid,tip,b,azure);face(b,tip,c,steel);
     quad(mid,[s*.513,-.039,-.29],tip,[s*.151,.021,-.057],ice);
     box([s*.062,.038,-.212],[.081,.068,.24],navy);
     box([s*.081,.04,-.318],[.063,.034,.041],ice);
   }
 }else if(key==='scar'){
   around(12,(a,j)=>{
     const l=.32+.073*sin(j*11);
     face([0,0,0],polar(a,l,.001),polar(a+tau/12,.32+.073*sin((j+1)%12*11),.002),j%2?0x59382a:0x492f29);
     face(polar(a,l*.49,.005),polar(a+.064,l,.006),polar(a+.7,.08,.006),j%3?0x7f4630:ember);
   });
 }else if(key==='clampBand'){
   ring([0,0,0],.321,.023,ink);
   around(8,(a,j)=>{
     box(polar(a,.312,0),[.209,.068,.047],j%2?steel:rust,[0,a,0]);
     box(polar(a,.341,.005),[.076,.039,.018],j%2?ember:gold,[0,a,0]);
   });
 }else if(key==='splinter'){
   const tip=[0,.153,.015],heel=[.027,-.068,-.014];
   around(5,(a,j)=>{
     const l=polar(a,.064,0),r=polar(a+tau/5,.064,0);
     face(l,r,tip,[0xca87ff,0x6540a2,0xe9cafc,0x895efa,0x4f327b][j]);
     face(l,r,heel,j%2?0x2d1841:0x793fa0);
   });
 }else if(key==='bough'){
   const line=[[0,0,0,.066],[.12,.27,0,.052],[.161,.51,.016,.035],[.39,.79,.017,.019],[.44,.93,.012,.003]];
   branch(line,[bark,honey,jade],6);
   for(let j=0;j<4;j++){
     const [x,y,z]=line[j+1];
     blade([x,y,z],j%2?.94:2.19,.17,.055,.088,jade,mint);
     if(j===2)gem([x,y+.016,z],[.045,.092,.04],sun);
   }
 }else if(key==='steelwing'){
   const nose=[0,.015,.57],ridge=[0,.114,.093],tail=[0,.033,-.265];
   for(const s of both){
     const a=[s*.138,0,.1],tip=[s*.79,-.103,-.4],b=[s*.49,-.038,-.392];
     face(nose,ridge,a,s>0?ivory:silver);face(ridge,tail,a,navy);
     face(nose,a,[0,-.09,.02],steel);face([0,-.09,.02],a,tail,ink);
     quad(a,tip,b,[s*.132,0,-.205],s>0?steel:navy);
     quad(a,[s*.138,.018,.03],[s*.755,-.081,-.388],tip,silver);
     quad([s*.304,.004,-.084],[s*.565,-.037,-.252],[s*.59,-.04,-.309],[s*.343,-.012,-.162],ice);
     box([s*.135,0,-.14],[.153,.144,.412],navy,[0,-.163*s,0]);
     box([s*.147,0,-.345],[.101,.081,.065],ice);
     box([s*.234,.056,-.297],[.031,.199,.203],azure,[.38,0,-s*.43]);
   }
   gem([0,.099,.148],[.089,.082,.176],ice);
 }else if(key==='breaker'){
   box([0,.017,0],[.151,.22,.196],ink);
   for(const s of both)box([s*.069,.028,-.012],[.028,.17,.166],rust);
   drum(.136,.079,.084,brass,.063,8);
   box([0,.128,.104],[.116,.058,.198],red,[-.24,0,0]);
   for(const x of [-.041,.041]){
     const a=[x-.025,.139,.17],b=[x+.025,.139,.17];
     face(a,b,[x,.02,.25],silver);
     face(a,[x,.02,.25],[x,.17,.205],steel);
   }
   for(let i=0;i<3;i++)box([0,-.04+.05*i,-.099],[.101,.02,.018],i===1?ivory:ember,[0,0,.19]);
 }else if(key==='freight'){
   for(const [x,z,h,r] of [[0,.015,.215,.101],[-.081,.011,.133,.063],[.079,-.038,.161,.069]]){
     drum(h*.51,r,h*.84,0x8557db,r*.91,5,x,z);drum(h,r*.91,h*.29,0xd69aff,0,5,x,z);
   }
   drum(.029,.135,.047,ink,.151,8);
   for(const s of both)box([s*.109,.077,0],[.028,.107,.065],gold,[0,0,-.28*s]);
 }else if(key==='arbor'){
   for(const s of both){
     const curve=[];
     for(let i=0;i<=8;i++){
       const a=2.92*i/8;curve.push([s*.438*sin(a),.57*(1-cos(a)),.04*sin(a*3),.045-.0034*i]);
     }
     branch(curve,[bark,honey,0x80512e,gold,bark,honey,ink],7,.26);
     for(let j=1;j<=5;j++){
       const [x,y,z]=curve[j+1];
       blade([x,y,z],s*(1.2+.25*j),.123,.045,.129,j%2?jade:leaf,mint);
       if(j%2)gem([x,y,z+.03],[.031,.071,.046],mint,[0,0,-.47*s]);
     }
   }
   gem([0,1.15,0],[.07,.12,.066],sun);
   ring([0,1.147,0],.095,.012,honey,[0,0,0]);
 }else if(key==='diadem'){
   ring([0,.013,0],.229,.026,brass);ring([0,.04,0],.228,.013,ivory);
   around(8,(a,j)=>{
     const h=j%2?.13:.215,tip=polar(a,.298,h),left=polar(a-.37,.231,.03),right=polar(a+.37,.231,.03);
     const joint=polar(a,.267,.057);
     face(left,joint,tip,gold);face(joint,right,tip,j%2?brass:ivory);
     face(left,right,tip,navy,.55);gem(polar(a,.265,h*.58),[.028,.054,.021],j%2?navy:ice,[0,a,0]);
   });
 }else if(key==='pauldron'){
   const a=[-.064,.17,-.071],b=[.126,.306,-.042],c=[.192,.104,.026],d=[.047,-.131,.094];
   const k=[.078,.129,.132];
   face(a,b,k,ivory);face(b,c,k,silver);face(c,d,k,navy);face(a,k,d,steel);
   face(b,c,d,ink);face(a,b,d,ink);
   for(const z of [0,.042])box([.068,.067+z,.133],[.153,.022,.014],gold,[0,0,.44]);
 }else if(key==='winch'){
   drum(.023,.119,.076,navy,.091,8);ring([0,0,0],.089,.017,ice);
   for(const s of both){
     box([s*.136,0,0],[.171,.081,.091],silver);
     box([s*.193,-.063,0],[.046,.143,.104],steel,[0,0,-s*.27]);
     box([s*.178,-.111,0],[.063,.034,.117],azure);
   }
 }else if(key==='medic'){
   box([0,0,0],[.133,.088,.119],navy);
   for(const s of both){
     box([s*.098,0,0],[.083,.047,.111],silver);
     ring([s*.131,.012,0],.06,.014,ice);
   }
   box([0,.047,0],[.036,.014,.098],ivory);box([0,.048,0],[.1,.012,.033],ivory);
 }else if(key==='coronet'){
   // A hollow articulated rim. No spokes through the torso or face.
   ring([0,0,0],.175,.006,silver);
   around(8,(a,j)=>{
     const lo=a-.26,hi=a+.26,r=.182,h=j%2?.013:.021;
     const t=polar(a,r+.013,h+.013);
     face(polar(lo,r,0),polar(hi,r,0),t,j%2?ivory:gold);
     face(polar(lo,r,0),polar(hi,r,0),polar(a,r,-h),steel);
     gem(polar(a+.39,.177,.002),[.011,.02,.012],ice,[0,a,0]);
   });
 }else if(key==='ratchet'){
   ring([0,0,0],.152,.026,steel);
   around(8,a=>box(polar(a,.167,0),[.066,.046,.081],brass,[0,a,0]));
   around(4,a=>box(polar(a,.094,0),[.033,.031,.109],silver,[0,a,0]));
   drum(0,.061,.039,red,.062,8);
 }else return false;
 return true;
}
