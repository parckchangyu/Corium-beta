// Decorative silhouettes outside all four approaches. Positions are in
// world cells, independent of the simulation, picking and the match RNG.
// Each corner is built in positive local coordinates and then reflected.
const turn=2*Math.PI;
const {cos,sin}=Math;
function ease(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}

// Match the broad shell in region-art.
// The coastal details sit at sea level, outside the native rock mesh.
function bed(id,x,z){
  if(!id)return -1.08;
  const d=Math.max(Math.abs(x),Math.abs(z))-4;
  return ease((Math.min(Math.abs(x),Math.abs(z))-2.25)/1.55)*ease(d/1.6)*(.12+.07*cos(3*x+2*z))+
    (id===1?-.98:.23)*ease((d-1.75)/4);
}

export function mountLandmarks(T,ground,{stage,profile}){
  const id=Math.floor((stage-1)/5);
  const positions=[],colors=[],motion=[],shade=[],ink=[];
  let sx=1,sz=1,seed=0,mode=0,phase=0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const palette=new Map();
  function tri(a,b,c,hex,l=1){
    if(!palette.has(hex))palette.set(hex,new T.Color(hex));
    const col=palette.get(hex);
    for(const p of [a,b,c]){
      positions.push(sx*p[0],p[1],sz*p[2]);
      colors.push(col.r*l,col.g*l,col.b*l);
      motion.push(mode,phase);
    }
  }
  function quad(a,b,c,d,hex,l){
    tri(a,b,c,hex,l);tri(a,c,d,hex,l);
  }
  // Soft contact is drawn in one depth-tested layer. Shadows stay on the
  // ground, including beneath the floating pieces in the basin.
  function shadow(x,z,rx,rz){
    const edge=a=>[x+rx*cos(a),z+Math.min(rz,z-2.82)*sin(a)];
    for(let j=0;j<10;j++){
      for(const [u,v,opacity=0] of [[x,z,.63],edge(j*turn/10),edge((j+1)*turn/10)]){
        const h=bed(id,sx*u,sz*v);
        shade.push(sx*u,h+(id ? .018 : .004),sz*v);
        ink.push(.012,.009,.027,opacity);
      }
    }
  }
  // Irregular, layered cross sections. A common fracture runs through
  // every band of each stone, so the strata share the same outline.
  function pillar(x,z,rx,rz,rings,cap,n=6,tilt=0){
    const a=rand()*.7,outline=Array.from({length:n},(_,j)=>{
      const t=a+j*turn/n,r=.78+rand()*.26;
      return [cos(t)*rx*r,sin(t)*rz*r,rand()*.13,.47+.47*cos(t+.55)**2];
    });
    let last;
    for(const [y,k,hex,lean=0] of rings){
      const row=outline.map(([u,v])=>[x+k*u+lean,y+u*tilt,z+k*v]);
      if(last)for(let j=0;j<n;j++){
        const b=(j+1)%n;
        quad(last[j],last[b],row[b],row[j],hex,outline[j][2]+outline[j][3]);
      }
      last=row;
    }
    for(let j=1;j<n-1;j++)tri(last[0],last[j],last[j+1],cap,.89+rand()*.20);
  }
  // Swept, tapered branches, rope and cut beams. Project each next ring
  // against the previous binormal to keep the bark from twisting at bends.
  function strand(path,hex,sides=5){
    let prev,normal;
    for(let k=0;k<path.length;k++){
      const p=path[k],r=p[3],next=path[k+1]||p,last=path[k-1]||p;
      const v=new T.Vector3(next[0]-last[0],next[1]-last[1],next[2]-last[2]).normalize();
      if(!normal)normal=Math.abs(v.y)<.92?new T.Vector3(0,1,0):new T.Vector3(1,0,0);
      const bin=v.clone().cross(normal).normalize();
      normal=bin.clone().cross(v).normalize();
      const row=[];
      for(let j=0;j<sides;j++){
        const a=(j+(sides===4 ? .5 : 0))*turn/sides;
        const u=r*cos(a),w=r*sin(a);
        row.push([p[0]+u*normal.x+w*bin.x,p[1]+u*normal.y+w*bin.y,p[2]+u*normal.z+w*bin.z]);
      }
      if(prev)for(let j=0;j<sides;j++){
        const b=(j+1)%sides;
        quad(prev[j],prev[b],row[b],row[j],hex,.74+.34*cos((j+.45)*turn/sides));
      }
      if(!k||k===path.length-1)for(let j=1;j<sides-1;j++)tri(row[0],row[j],row[j+1],hex,1.15);
      prev=row;
    }
  }

  function shoal(corner){
    // Isolated wreck timber, never a berth or a deck. Placement follows
    // the wet edge of the coastal-shore-v1303 signed-distance map.
    const x=[6.12,6.52,6.61,6.29][corner],z=[3.16,3.92,3.27,4.41][corner];
    if(corner===0||corner===3)wreck(x,z,corner);
    const count=[4,3,7,2][corner];

    for(let k=0;k<count;k++){
      const u=x-.12+rand()*.47,v=z+.38+.89*rand(),w=.09+.205*rand();
      const h=-1.04+w*(.42+rand()*.65);
      shadow(u,v,w*1.36,w*1.46);
      pillar(u,v,w,w*1.23,[[-1.105,1.2],[-1.033,1,0x37545b],[h-.033,.85,0x4d6160],
        [h,.65,k%2?0x979279:0x60846d]],k%2?0xb5a993:0x7b9171,6,.29);
    }
    // Broken crescent of foam on the seaward side only.
    for(let k=0;k<6;k++){
      const a=-1.2+.41*k,pts=[];
      for(let j=0;j<=2;j++){
        const b=a+j*.162;
        pts.push([x+.69*cos(b),-1.063,z+.75+.94*sin(b),j===1 ? .025 : .007]);
      }
      mode=1;phase=a;strand(pts,0xa3dad2,3);
    }
    mode=0;
  }

  function wreck(x,z,corner){
    const high=[-.27,-.53,-.44,-.34][corner],lean=corner%2 ? -.14 : .10;
    shadow(x,z,.32,.35);
    pillar(x,z,.118,.125,[[-1.1,1.1],[-.95,1.04,0x414644],[-.86,1.03,0x586658],
      [high-.045,1,0x815139,lean],[high,.83,0xb48761,lean]],0xcb9b6b,8,lean*1.7);
    // The salt bleached bindings break into two loose fibres.
    const rope=[];
    for(let j=0;j<=16;j++){
      const t=turn*j/8;
      rope.push([x+lean*.79+.126*cos(t),high-.19+j*.005,z+.127*sin(t),.021]);
    }
    const end=x+lean*.79+.126;
    rope.push([end+.06,high-.18,z+.04,.022],[end+.07,high-.28,z+.08,.013]);
    strand(rope,0xd8be8e,4);
    for(const d of [-1,1])strand([[end+.07,high-.28,z+.08,.013],[end+.07+.03*d,high-.41,z+.1,.005]],0xd3bc8d,3);
    strand([[x-.04,-1.09,z+.39,.113],[x-.13,high-.34,z+.27,.104],[x-.12,high-.26,z+.24,.024]],0x85654c,4);
  }

  function quarry(corner){
    // Stay on the cut lip visible in all four baked views. The seam
    // dips into the rock underneath the cart, then breaks into scree.
    const count=[7,0,5,0][corner];
    const track=u=>[4.791+.101*sin(u*2.8+corner*.35),.113+.007*sin(u*3.5),3.03+u];
    for(let j=0;j<[7,4,10,6][corner];j++){
      const x=4.42+rand()*.33,z=3.12+rand()*.97,r=.057+rand()*.11;
      const h=.025+r*(.55+rand()*.36);
      shadow(x,z,r*1.72,r*1.72);
      pillar(x,z,r,r*.83,[[-.035,1.1],[h*.58,.98,0x713831],[h,.56,0x88402f]],
        j%3?0xbf7851:0xb66346,5,-.26);
    }
    if(!count)return;
    // Broken ballast under the rails, tapering into the lip rather than
    // extending a horizontal ribbon over the painted precipice.
    for(let j=0;j<count-1;j++){
      const [x,y,z]=track(j*.194+.101);
      pillar(x-.055,z,.43+rand()*.057,.226,[[-.09,1.09],[y-.086,.92,0x6f3831],
        [y-.055,.66,0x854431]],j%2?0x703932:0x815141,6,-.063);
    }
    for(let j=0;j<count;j++){
      if(j===count-2)continue;
      const [x,y,z]=track(j*.194),tilt=.07*rand();
      shadow(x,z,.45,.18);
      strand([[x-.34,y-.048,z-tilt,.069],[x+.28+rand()*.09,y-.045,z+tilt,.069]],j%2?0x684536:0x583b32,4);
    }
    for(const side of [-1,1]){
      const rail=[];
      for(let j=0;j<count;j++){
        const [x,y,z]=track(j*.194);
        rail.push([x+side*.196+(j===count-1?.08*side:0),y+.021+(j===count-1?.09:0),z,.041]);
      }
      strand(rail,0x483a38,4);
      strand(rail.map(([u,h,v])=>[u,h+.032,v,.022]),0xa28065,4);
    }
    if(corner===0){
      const [x,y,z]=track(.56);
      // A battered ore hopper with two axles, exposed rim and iron ore.
      const at=(i,j,h)=>[x+i*(h ? .20 : .163)+.033*h,y+.105+h*.131+j*.016,z+j*(h ? .318 : .242)];
      for(const j of [-1,1]){
        for(const i of [-1,1]){
          const p=x+i*.193,v=z+j*.176;
          strand([[p-.036,y+.115,v,.089],[p+.036,y+.115,v,.089]],0x302629,8);
          strand([[p-.046,y+.115,v,.039],[p+.046,y+.115,v,.039]],0xa77248,6);
        }
        quad(at(j,-1,0),at(j,1,0),at(j,1,1),at(j,-1,1),0x974f32);
        quad(at(-1,j,0),at(1,j,0),at(1,j,1),at(-1,j,1),0x60362c);
        strand([[...at(j,-1,1),.032],[...at(j,1,1),.032]],0xc0885d,4);
        strand([[...at(-1,j,1),.032],[...at(1,j,1),.032]],0x946244,4);
        strand([[...at(j,1,0),.026],[...at(j,1,1),.026]],0x51413b,4);
      }
      quad(at(-1,-1,0),at(-1,1,0),at(1,1,0),at(1,-1,0),0x38272c);
      for(let j=0;j<4;j++)pillar(x-.05+rand()*.085,z-.18+.12*j,.122,.117,
        [[y+.13,1],[y+.218,1,0x492833],[y+.232+rand()*.053,.55,0x67413b]],0x784c45);
    }
  }

  function grove(corner){
    // Fluted buttress roots twist through the edge of the forest. A narrower
    // ridge follows each root's crest, with torn bark exposing the sap.
    const flip=corner===1||corner===2;
    const a=flip?3.19:4.94,b=flip ? .98 : -.96;
    const bend=.08*rand(),base=5.37+bend;
    const root=[[6.07,-.06,a,.28],[5.84,.42,a+b*.15,.31],
      [5.50,.44+bend,a+b*.42,.26],[base,.33,a+b*.81,.217],
      [4.93,.274,a+b*1.09,.154],[4.74,.16,a+b*1.48,.115],
      [4.42,.084,a+b*1.56,.074],[4.23,-.01,a+b*1.72,.03]];
    const branch=[root[3],[5.36,.25,a+b*1.26,.146],
      [5.39,.17,a+b*1.6,.105],[5.13,.12,a+b*1.89,.068],[5.09,.01,a+b*1.98,.02]];
    for(const [i,path] of [root,branch].entries()){
      for(const [x,,z,r] of path)shadow(x,z,r*1.7,r*1.8);
      strand(path,i?0x3f3946:0x483849,7);
      const bark=path.map(([x,y,z,r])=>[x-.16*r,y+.81*r,z+.12*r,r*.266]);
      strand(bark,0x42675a);
      strand(path.map(([x,y,z,r])=>[x-r*.73,y+r*.49,z,r*.18]),0x7b5861);
      mode=2;
      strand(path.map(([x,y,z,r])=>[x-r*.60,y+r*.755,z+r*.24,.008+.081*r]),0xb098ff,4);
      mode=0;
    }
    // Boughs spring directly from the buttresses, breaking their silhouette
    // with two overlapping tiers of fern fans. Resin buds sit between leaves.
    for(let j=0;j<9;j++){
      const [x,y,z,r]=root[j%3];
      const angle=turn*j*.3819+corner;
      const cx=x+.07+cos(angle)*r*.54,cz=Math.max(3.215,z+sin(angle)*r*.58),cy=y+r*(j<3 ? .56 : .72);
      for(let k=0;k<6;k++){
        const a=turn*k/6+j*.2,len=.16+.219*rand();
        const u=cos(a)*len,v=sin(a)*len;
        const p=[cx,cy,cz],q=[cx+.45*u,cy+.13,cz+.45*v];
        const tip=[Math.max(cx+u,4.09+1.54*(cy+.13)),cy+.023+.1*rand(),cz+v];
        for(const side of [-1,1]){
          const m=[q[0]+side*.25*v,q[1]-.048,q[2]-side*.25*u];
          tri(p,m,q,side===1?0x1e4045:0x325857);
          tri(q,m,tip,side===1?0x39767a:0x568d86);
        }
      }
      if(j===1||j===5||j===7){
        mode=2;
        pillar(cx,cz,.048,.07,[[cy,.82],[cy+.09,1,0x8955b8],[cy+.147,.57,0xc891ee]],0xffe8ff,5);
        mode=0;
      }
    }
    // Fine buttress strands cradle both sides of the main root. Attach
    // one luminous knot to the outer bark where it meets the forest bed.
    for(const side of [-1,1]){
      const z=a+side*.21;
      const tail=[[5.58,.426,z+b*.32,.081],[5.87,.317,z+.057*b,.075],
        [6.09,.253,z,.06],[6.28,.19,z+.21,.041],[6.49,.032,z+.28,.015]];
      strand(tail,side===1?0x515058:0x564659,5);
      mode=2;
      strand(tail.map(([x,y,z,r])=>[x+.37*r,y+.85*r,z+.26*r,.013]),0x9670c9,3);
      mode=0;
      for(let k=0;k<5;k++){
        const x=6.06+.09*rand(),t=turn*k/5;
        const u=.281*cos(t),v=.176*sin(t);
        const anchor=[x,.21,z+.082],tip=[x+u,.30+rand()*.167,z+.082+v];
        for(const sign of [-1,1]){
          const mid=[x+u*.47+sign*.069,.39,z+.093+v*.47-sign*.04];
          tri(anchor,mid,tip,sign>0?0x487279:0x335557);
        }
      }
    }
    // Fanned leaves and translucent-looking resin buds in the crevices.
    for(let j=0;j<5;j++){
      const x=4.87+rand()*.56,z=a+b*(.55+rand()*1.12),h=bed(id,x*sx,z*sz);
      shadow(x,z,.245,.224);
      for(let k=0;k<7;k++){
        const r=.147+rand()*.20,t=turn*k/7+j*.3,dx=r*cos(t),dz=r*sin(t);
        const p=[x,h,z],q=[x+dx*.43,h+r*.56,z+dz*.43],tip=[x+dx,h+r*.66,z+dz];
        for(const d of [-1,1]){
          const m=[q[0]+dz*d*.19,q[1]-.026,q[2]-dx*d*.19];
          tri(p,q,m,d===1?0x244854:0x256066);
          tri(q,m,tip,d===1?0x337073:0x5f9990);
        }
      }
      if(j%2){
        mode=2;
        pillar(x,z,.064,.072,[[h,1],[h+.14,1,0x7956be],[h+.23,.22,0xd998ff]],0xffebfd,5,.22);
        mode=0;
      }
    }
  }

  function core(corner){
    // Cleaved basalt with a hot fracture beneath a cold cap.
    for(let j=0;j<[7,4,9,3][corner];j++){
      const x=5.16+rand()*.53,z=3.21+rand()*1.2,r=.13+rand()*.173;
      const h=.21+.205*rand()+.13*sin(corner*2+j*.65);
      shadow(x,z,1.28*r,1.47*r);
      pillar(x,z,r,r*1.17,[[-.03,1.13],[h*.51,1,0x7b343d],[h*.58,.97,0xff713c],[h*.66,.97,0x3e2638],
        [h-.028,1.02,0x271f32],[h,.91,0x514459]],0x41384f,6,-.18);
      const lip=h*.6;
      mode=3;
      strand([[x-r*.94,lip,z-r*.47,.012],[x-r,lip-.036,z+.06*r,.024],
        [x-r*.81,lip-.015,z+r*.52,.013],[x-r*.27,lip+.016,z+r*.93,.009]],0xfe7234,4);
      mode=0;
    }
    for(let j=0;j<[3,6,2,4][corner];j++){
      const x=5.9+rand()*.49,z=3.43+.28*j,r=.077+rand()*.095,h=.58+rand()*.23;
      shadow(x,z,1.23*r,1.23*r);
      // The same phase drives every vertex of a suspended boulder.
      phase=turn*rand();mode=4;
      pillar(x,z,r,r*.88,[[h-r,.13],[h-r*.51,.77,0xff7234],[h,1,0x763839],
        [h+r*.68,.67,0x2f263c]],0x4d3d54,5,.3);
      mode=0;
    }
  }

  for(let k=0;k<4;k++){
    sx=k===0||k===3?1:-1;sz=k<2?-1:1;
    seed=272832+k*314159+id;
    [shoal,quarry,grove,core][id](k);
  }
  const uniforms={
    time:{value:0},energy:{value:profile?.strength??.5},heat:{value:0},
    tint:{value:new T.Vector3(...(profile?.tint??[1,1,1]))},
    source:{value:new T.Vector2()}
  };
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('pigment',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('effect',new T.Float32BufferAttribute(motion,2));
  const mat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      uniform float time,energy,heat;
      uniform vec3 tint;
      uniform vec2 source;
      attribute vec3 pigment;
      attribute vec2 effect;
      varying vec3 paint,stone;
      void main(){
        vec3 p=position;
        stone=p;
        paint=pigment*tint;
        if(effect.x==1.){
          float wave=sin(time*1.7+effect.y*3.);
          p.x+=wave*.065*sign(p.x);paint*=.6+wave*.32;
        }else if(effect.x==2.){
          float wave=max(0.,cos(length(source-p.xz)*2.6+time*2.2));
          paint=pigment*(.60+(.57+energy)*wave*wave*wave);
        }else if(effect.x==3.){
          paint=pigment*(.78+energy*.75+.26*sin(p.x*4.+time*1.4)+heat);
        }else if(effect.x==4.){
          float angle=effect.y+time*.68;
          p+=vec3(.098*sin(angle),.08*sin(angle*1.6)+heat*.039,.123*cos(angle));
          paint.r+=heat*.09;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 paint,stone;
      void main(){
        // Chipped edges and flecks locked to the surface at two dot sizes.
        vec3 grid=floor(stone*vec3(34.,51.,34.));
        float fine=fract(dot(grid,vec3(.4231,.8132,.3321)));
        float flake=fract(dot(floor(grid*.37),vec3(.712,.293,.429)));
        gl_FragColor=vec4(paint*(.68+.28*fine+.32*flake+.16*step(.925,fine)),1.);
        #include <colorspace_fragment>
      }`
  });
  const body=new T.Mesh(geo,mat);
  body.name=['Tide pools and wreckage','Ironstone haulage','Sapwood buttresses','Basalt vents'][id];
  const floor=new T.BufferGeometry();
  floor.setAttribute('position',new T.Float32BufferAttribute(shade,3));
  floor.setAttribute('color',new T.Float32BufferAttribute(ink,4));
  const soot=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
  soot.forceSinglePass=true;
  const contact=new T.Mesh(floor,soot);
  contact.name=body.name+' / contact';
  ground.add(body,contact);
  return {
    step({time,scene,low,reduced}){
      const env=scene?.environment;
      uniforms.time.value=reduced?0:low?Math.floor(time*12)/12:time;
      if(id===2){
        const mine=scene?.mines?.[env?.current];
        uniforms.source.value.set(mine?mine[0]-3.5:0,mine?mine[1]-3.5:0);
      }
      if(id===3)uniforms.heat.value=env?.warning ? .6 : 0;
    },
    dispose(){
      body.removeFromParent();contact.removeFromParent();
      geo.dispose();mat.dispose();floor.dispose();soot.dispose();
    }
  };
}
