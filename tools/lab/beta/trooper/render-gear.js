// Composite field equipment. Reuse the renderer's vertex-color batcher so
// bolts, treads, vents and the breech of each weapon cost no extra draws.
const PlatoonGear=(()=>{
  const cache=new Map(),seals=new Map();
  const livery={
    union:[0x315da6,0xf2eee1,0x59cce9],
    black_comet:[0x9d3929,0xf9ac30,0xe97e70],
    astra:[0x407b46,0xe5c789,0xa4e69d],
    monarch:[0xe0e1e3,0x8565db,0xe3cea0]
  };
  function stamp(faction){
    if(seals.has(faction))return seals.get(faction);
    const cv=document.createElement('canvas');cv.width=cv.height=96;
    const c=cv.getContext('2d'),seal=globalThis.CoriumHouseSeal?.(faction);
    if(!seal)return null;
    c.scale(1.5,1.5);
    const plaque=new Path2D('M1 1H63V41L32 63 1 41Z');
    c.fillStyle='#101e2c';c.fill(plaque);
    c.strokeStyle=FactionRegistry.get(faction).color;c.lineWidth=2.35;c.stroke(plaque);
    c.translate(6.4,4.2);c.scale(.8,.8);
    c.fillStyle=FactionRegistry.get(faction).color;c.fill(new Path2D(seal),'evenodd');
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    const ink=new T.MeshBasicMaterial({map,alphaTest:.43,toneMapped:false});
    seals.set(faction,ink);return ink;
  }
  function build(faction,tier,role,section){
    const key=[faction,tier,role,section].join('/');
    if(cache.has(key))return cache.get(key).clone();
    const b=carrierBuilder(),[shell,trim,light]=livery[faction],black=0x172332,steel=0x8391a1;
    const {armor,block,pipe,tube,face}=b;
    const pirate=faction==='black_comet',grove=faction==='astra',knight=faction==='monarch';
    const rail=grove?0x754629:knight?0x46507d:black,accent=knight?0xe5ba56:trim;
    const gem=(x,y,z,r,c)=>b.mesh(crystal(),c,[x,y,z],[r,.14,r],[0,0,0]);
    const g=new T.Group();g.name='Kit '+key;
    if(section==='body'){
      // Small kit for offline play. These bodies never depend on a different
      // house's vehicle or palette. Feet at 0, crowns near 1, facing +Z.
      const medium=tier===2,large=tier===3;
      const stone=(x,y,z,w,h,d,c,roll=0)=>b.mesh(rock(),c,[x,y,z],[w,h,d],[0,0,roll]);
      const tooth=(x,y,z,w,h,d,c,roll=0)=>b.mesh(crystal(),c,[x,y,z],[w,h,d],[0,0,roll]);
      if(grove){
        // A fleet hare, a stag and a woolly mastodon. Their moving paws
        // and muzzles use a quadruped layout, even for the largest mount.
        const fur=large?0x704125:medium?0x975c2e:0xbe8558;
        const hips=large?.295:medium?.138:.184,spine=medium?.499:.391;
        stone(0,spine,-.042,hips*1.42,large?.336:.213,.415,fur);
        stone(0,spine+.12,-.083,hips*1.369,.17,.326,shell);
        const crown=medium?.697:.572;
        pipe([0,spine,.12],[0,crown,.248],large?.21:.114,fur);
        stone(0,crown,.285,large?.265:.169,large?.273:.153,.166,fur);
        stone(0,crown-.066,.392,.122,.097,.126,trim);
        for(const s of [-1,1]){
          stone(.082*s,crown+.03,.41,.033,.033,.034,black);
          for(const z of [-1,1]){
            const knee=[s*hips,.189,z*.252];
            pipe([s*hips,spine,z*.202],knee,large?.111:medium?.041:.062,fur);
            pipe(knee,[s*hips,.066,z*.223],large?.094:.035,fur);
            stone(s*hips,.053,z*.228,large?.109:.063,.06,.11,rail);
          }
          if(large){
            stone(s*.229,.626,.16,.157,.214,.081,fur,s*.24);
            pipe([s*.097,.488,.324],[s*.174,.297,.476],.054,trim);
            tooth(s*.194,.371,.529,.049,.16,.059,trim,-s*.26);
          }else if(medium){
            pipe([s*.081,crown+.064,.241],[s*.258,.948,.157],.027,trim);
            for(let j=0;j<3;j++)pipe([s*(.13+j*.045),.799+.054*j,.213],[s*(.124+j*.05),.88+.054*j,.245],.015,trim);
            tooth(.17*s,crown,.252,.036,.115,.058,shell,-.96*s);
          }else{
            stone(.107*s,.773,.231,.063,.215,.074,fur,-.212*s);
            stone(.107*s,.783,.267,.035,.158,.05,trim,-.212*s);
            stone(.127*s,.289,-.284,.149,.217,.16,fur);
          }
        }
        if(large)pipe([0,.477,.415],[0,.157,.477],.083,fur);
        else if(!medium)stone(0,.48,-.422,.111,.123,.137,trim);
      }else if(knight){
        const gold=0xe8b857;
        if(!large&&!medium){
          // Polished porcelain helper, central lens, two tool arms and aerial.
          b.mesh(sphere(),shell,[0,.434,0],[.351,.36,.361]);
          b.mesh(sphere(),rail,[0,.474,.175],[.316,.179,.227]);
          b.rim(0,.486,.391,.084,gold);tube(0,.486,.39,.061,.047,light);
          tube(0,.16,0,.186,.119,gold,'y');
          tube(0,.108,0,.116,.094,trim,'y');
          pipe([0,.692,0],[.046,.922,-.047],.021,rail);
          stone(.046,.926,-.047,.059,.059,.059,gold);
          for(const s of [-1,1]){
            tube(.325*s,.443,0,.126,.122,gold,'x');
            pipe([.35*s,.379,0],[.404*s,.224,.071],.042,rail);
            stone(.397*s,.22,.101,.085,.099,.091,shell);
          }
        }else{
          // Brass siege engine. A wheeled undercarriage supports a real
          // counterweight arm, a battlement or a torsion bow.
          const tower=role==='guard'||role==='support',thrower=role==='fire'||role==='mining';
          const x=large?.348:.267;
          armor(0,.191,0,x*1.77,.187,.786,rail,gold);
          for(const s of [-1,1])for(const z of [-1,1]){
            tube(s*x,.144,z*.284,.15,.119,rail,'x');
            b.rim(s*(x+.067),.144,z*.284,.125,gold,'x');
            tube(s*(x+.067),.144,z*.284,.054,.04,shell,'x');
          }
          if(tower){
            const top=large?1.011:.647;
            for(const s of [-1,1])for(const z of [-1,1]){
              pipe([s*.171,.259,z*.246],[s*.158,top,z*.209],.041,gold);
              block(s*.156,top+.106,z*.195,.128,.188,.126,shell);
            }
            armor(0,top*.645,0,.323,top*.628,.416,shell,rail);
            armor(0,top,0,.496,.119,.564,shell,gold);
            block(0,top-.113,.225,.217,.047,.047,trim);
          }else if(thrower){
            for(const s of [-1,1])for(const z of [-1,1])
              pipe([s*.132,.247,z*.298],[s*.121,.608,0],.045,gold);
            tube(0,.608,0,.069,.411,rail,'x');
            pipe([0,.359,.202],[0,.964,-.264],.053,shell);
            stone(0,.353,.217,.148,.115,.127,rail);stone(0,.964,-.264,.124,.101,.118,gold);
          }else{
            tube(0,.39,0,.143,.273,gold,'y');
            block(0,.558,0,.111,.116,.832,shell);
            for(const s of [-1,1]){
              pipe([0,.52,.251],[s*.369,.52,.121],.048,gold);
              pipe([s*.369,.52,.121],[0,.54,-.302],.014,trim);
            }
            tooth(0,.598,.428,.083,.08,.127,trim);
          }
        }
      }else if(pirate&&!large&&!medium){
        // Patchwork shirt, weathered boots, rolled trousers, rough wooden lid.
        const skin=0xb67959;
        stone(0,.535,0,.179,.215,.119,0x814734,-.109);
        stone(0,.805,.036,.126,.145,.129,skin);
        stone(0,.895,.019,.14,.079,.145,shell,-.142);
        block(0,.794,.146,.136,.027,.017,rail);
        tooth(-.164,.766,-.008,.047,.126,.04,shell,-.412);
        pipe([-.128,.658,.104],[.156,.391,.111],.024,rail);
        for(const s of [-1,1]){
          pipe([s*.144,.617,0],[s*.217,.418,s*.062+.104],.052,skin);
          pipe([s*.086,.379,0],[s*.121,.191,s*.075],.066,0x503329);
          pipe([s*.12,.184,s*.075],[s*.126,.06,s*.057],.048,skin);
          stone(s*.121,.049,s*.063+.032,.073,.051,.092,rail);
        }
        if(role==='guard')for(const j of [-1,0,1])
          block(j*.128,.452,.238,.117,.367+j*.062,.047,j?0x70442a:shell,[.08,.028,j*.092]);
      }else if(pirate){
        // Improvised boiler, exposed cylinders, odd wheel sizes and a bent stack.
        const bronze=0xc0853a;
        block(0,.19,.018,.486,.104,.831,0x6f3921);
        tube(-.047,.35,-.047,.188,.615,0x57402e);
        for(const z of [-.29,.079,.219])tube(-.047,.354,z,.197,.032,bronze);
        tube(-.047,.348,.266,.156,.041,rail);
        for(const s of [-1,1]){
          for(const z of [-1,1]){
            const r=z<0?.197:.121;
            tube(s*.302,r,z*.274,r,.137,rail,'x');
            b.rim(s*.381,r,z*.274,r*.73,bronze,'x');
            tube(s*.38,r,z*.274,r*.294,.061,steel,'x');
          }
          pipe([s*.22,.29,-.243],[s*.274,.296,.176],.056,steel);
        }
        pipe([.148,.307,-.228],[.177,.621,-.25],.069,rail);
        tube(.182,.624,-.252,.085,.061,bronze,'y');
        tube(-.081,.576,-.163,.067,.148,shell,'y');
        if(large){
          pipe([-.212,.273,-.074],[-.258,.778,-.23],.081,rail);
          tube(-.257,.789,-.227,.093,.065,bronze,'y');
          for(const s of [-1,1])pipe([s*.208,.37,-.072],[s*.193,.694,-.106],.026,steel);
          block(0,.687,-.106,.469,.028,.299,shell,[.08,0,-.132]);
        }
        if(role==='guard')for(let k=-3;k<=3;k++)tooth(k*.089,.194,.374,.054,.197,.076,k%2?trim:steel);
      }else if(large){
          armor(0,.236,-.019,.68,.313,.785,shell,rail);
          armor(0,.411,-.062,.56,.135,.513,rail,steel);
          armor(0,.509,-.02,.471,.171,.36,shell,trim);
          for(const s of [-1,1]){
            block(s*.362,.128,0,.197,.252,.837,black);
            for(let k=-2;k<=2;k++)tube(.397*s,.124,k*.156,.081,.164,steel,'x');
            block(s*.364,.254,0,.18,.106,.824,shell);
            block(s*.359,.286,.402,.113,.067,.063,light);
            block(s*.324,.315,.096,.048,.015,.431,trim);
          }
      }else{
        armor(0,.553,0,medium?.444:.322,medium?.414:.297,.297,shell,rail);
        const hood=medium?.843:.88;
          armor(0,hood,.023,medium?.31:.264,.221,.237,shell,trim);
          block(0,hood,.132,.223,.077,.041,rail);
          block(0,hood,.149,.181,.044,.021,0xffb859);
          pipe([-.159,.541,-.172],[-.167,.998,-.177],.015,steel);
        for(const s of [-1,1]){
          const hip=s*(medium?.141:.093),shoulder=s*(medium?.287:.212);
          const z=0;
          pipe([hip,.406,0],[hip,.119,z],medium?.084:.058,rail);
          block(hip,.169,z,medium?.151:.119,.219,.139,shell);
          block(hip,.051,z+.025,.143,.102,.225,black);
          stone(shoulder,.656,0,.114,.141,.167,shell);
          pipe([shoulder,.606,0],[shoulder,.422,.134],medium?.081:.054,rail);
          block(shoulder,.677,.129,.125,.041,.039,trim);
          if(medium&&role==='guard'){
            block(shoulder,.472,.185,.224,.536,.129,shell,[0,-s*.23,0]);
            block(shoulder,.439,.246,.068,.416,.028,trim);
          }
        }
      }
    }else if(section==='device'){
      if(role==='guard'){
        const width=tier===3?.759:.521;
        armor(0,0,.028,width,.681,.119,rail,steel);
        armor(0,0,.081,width-.06,.603,.048,shell,accent);
        for(const s of [-1,1]){
          block(s*(width/2-.067),0,.109,.029,.524,.02,accent);
          block(s*(width/2-.069),s*.279,.084,.117,.085,.073,steel);
        }
        block(0,.146,.119,.253,.038,.021,light);
      }else if(role==='rush'){
        for(const s of [-1,1]){
          tube(s*.172,-.016,.134,.075,.232,rail);
          tube(s*.172,-.016,.239,.088,.083,shell);
          const a=[s*.119,.031,.264],b=[s*.232,.027,.248],c=[s*.19,.119,.478],d=[s*.176,-.103,.264];
          face(a,b,c,trim);face(c,b,d,steel);face(d,a,c,light);face(a,d,b,steel);
        }
      }else if(role==='control'){
        tube(0,0,.123,.117,.241,rail);
        for(const s of [-1,1]){
          block(.109*s,0,.18,.076,.14,.297,shell);
          block(.101*s,0,.325,.044,.073,.081,light);
        }
        for(const z of [.175,.232])tube(0,0,z,.14,.025,trim);
      }else if(role==='support'){
        armor(0,.011,.053,.347,.274,.213,shell,rail);
        block(0,.016,.174,.19,.065,.028,0xdfffc6);
        block(0,.016,.177,.064,.191,.027,0xdfffc6);
        for(const s of [-1,1]){
          tube(s*.178,.147,0,.042,.32,steel,'y');
          tube(s*.178,.306,0,.046,.089,light,'y');
        }
      }else if(role==='mining'){
        tube(0,0,.072,.073,.177,rail);
        for(let j=0;j<4;j++)tube(0,0,.164+.041*j,.108-.022*j,.054,j%2?trim:steel);
        for(const s of [-1,1])pipe([s*.107,0,.05],[s*.097,.079,.247],.023,rail);
      }else{
        const rifle=role==='sniper';
        armor(0,0,.045,rifle?.136:.215,.149,.228,shell,rail);
        tube(0,.008,.221,rifle?.031:.051,rifle?.457:.26,rail);
        tube(0,.008,rifle?.41:.34,rifle?.047:.072,.078,steel);
        if(rifle){
          tube(0,.101,.061,.039,.176,rail);
          tube(0,.101,.152,.025,.031,light);
        }else for(const s of [-1,1])tube(s*.081,0,.222,.027,.207,accent);
      }
    }
    const data=b.finish({attachment:true});
    const geometry=data.geometry[0];data.geometry[1].dispose();
    geometry.computeVertexNormals();
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.17,side:T.DoubleSide});
    g.add(new T.Mesh(geometry,material));
    cache.set(key,g);return g.clone();
  }
  function sign(faction,size){
    const ink=stamp(faction);if(!ink)return null;
    const plate=new T.Mesh(geom('unit:crest',()=>new T.PlaneGeometry(1,1)),ink);
    plate.name='Regimental seal';plate.scale.setScalar(size);
    return plate;
  }
  function dispose(){
    for(const g of cache.values())for(const part of g.children){part.geometry.dispose();part.material.dispose()}
    for(const m of seals.values()){m.map.dispose();m.dispose()}
    cache.clear();seals.clear();
  }
  return {build,sign,dispose};
})();
