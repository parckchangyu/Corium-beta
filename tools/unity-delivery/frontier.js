// One mesh of district-specific landmarks shares the cell projection. This
// geometry is decorative only. It has no colliders, picking or path costs.
;globalThis.CoriumFrontier=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,floor}=Math;
  const rgb=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
  function sculpt(stage,low=false){
    const points=[],tones=[],motion=[],region=floor((stage-1)/5);
    // Build the small growths in a local frame at each rock's waterline.
    // No instanced nodes, separate materials or per-frame geometry uploads.
    function face(k,a,b,c,ca,cb=ca,cc=ca){
      points.push(...a,...b,...c);
      tones.push(...rgb(ca),...rgb(cb),...rgb(cc));
      motion.push(k,k,k);
    }
    const v=(stage-1)%5,bank=v%2?1:-1;
    function shelf(sx,sz,swap,along,depth,scale,id){
      const seed=stage*2.031+id*4.17;
      const at=(u,y,w)=>{
        const a=along+scale*u,d=depth+scale*w;
        return [sx*(swap?a:d),scale*y,sz*(swap?d:a)];
      };
      const coast=region===0,fire=region===3;
      if(coast||region===2){
        // Fold each blade around a curved midrib. The seaward blades
        // stream together, while the broader woodland leaves arch down.
        const n=low?5:9,steps=low?3:5;
        const shade=coast?0x155055:0x163e43,light=coast?0x89b87b:0x99bf5d;
        for(let j=0;j<n;j++){
          const a=seed+j*2.4,h=(coast?.47:.83)+.19*sin(a*1.31);
          const reach=.31+.15*cos(a*1.82),x=reach*cos(a),z=reach*sin(a)*.78;
          let l,m,r;
          for(let i=0;i<=steps;i++){
            const t=i/steps,bow=sin(PI*t);
            const w=(coast?.045:.105)*bow*(1.2-.46*t);
            const u=x*(.16+t*t)+(coast?((id===0?-.19:.25)*t*t+.065*sin(6*t+a)*t):0);
            const y=-.093+h*t+(coast?.064:.29)*bow,d=z*(.13+t*t);
            const L=at(u-w*sin(a),y-w*.41,d+w*cos(a)),M=at(u,y,d);
            const R=at(u+w*sin(a),y-w*.62,d-w*cos(a));
            const tint=i===1?shade:i===steps?0xc9d890:light;
            if(i){
              if(i>1){
                face(1,l,m,L,shade,light,shade);
                face(1,m,r,R,light,shade,0x38785b);
              }
              if(i<steps){
                face(1,L,m,M,shade,tint,light);
                face(1,m,R,M,tint,0x38785b,light);
              }
            }
            l=L;m=M;r=R;
          }
          if(!coast&&j%3===0){
            // Hanging blossom clusters share the exact tip and wind field.
            let p=m;
            for(let i=1;i<=4;i++){
              const w=.054-.007*i,u=x*1.16+.023*sin(a+i),y=h-.093-i*.086;
              const L=at(u-w,y+.01,z*1.13),R=at(u+w,y-.01,z*1.13);
              const q=at(u,y-.066,z*1.13+.033);
              face(1,p,L,R,0x712d74,0xce70b3,0xfab2d8);
              face(1,L,q,R,0xce70b3,0x8d458e,0xfab2d8);
              p=q;
            }
          }
        }
        if(coast){
          // Broken crescents of foam wrapping around the windward foot.
          for(let j=0;j<(low?1:3);j++){
            let l,r;
            for(let i=0;i<=10;i++){
              const t=i/10,a=(t-.5)*1.87+.22*sin(seed+3*j);
              const d=.22+j*.17+.34*cos(a)+.034*sin(5*i+seed);
              const w=.066*sin(t*PI)**2*(1+.5*cos(3*i+seed));
              const u=sin(a)*(id===0?.61:.85);
              const L=at(u,.006,d),R=at(u,.019,d+w);
              if(i>1)face(4,l,r,L,0x428f94,0x92d3ca,0x428f94);
              if(i&&i<10)face(4,L,r,R,0x428f94,0x92d3ca,0xcbf0db);
              l=L;r=R;
            }
          }
        }
        return;
      }
      // Broken tilted sandstone shelves and steep glassy obsidian spines.
      // The cut faces expose a narrow mineral seam just below the lip.
      const skin=fire?[0x281e37,0x422e46,0x3a304a,0x71607c]:[0x7d3840,0xad583e,0xb96547,0xebaa70];
      for(let j=0;j<(low?3:6);j++){
        const a=seed+j*2.4,x=.27*cos(a),z=.17*sin(a);
        const h=(fire?.84:.4)*(1-j*.115)*(.93+.15*cos(a*1.3));
        const w=(fire?.14:.305)*(1-.1*j),lean=(fire?.28:.15)*cos(a);
        const crown=at(x+lean,h,z+.04);
        let last;
        for(const [k,t] of [-.27,.37,.45,.8].entries()){
          const ring=[];
          for(let i=0;i<5;i++){
            const theta=i*1.256637+a,r=w*(.93+.17*sin(i*3+a))*(1-(fire?.6:.1)*t);
            ring.push(at(x+t*lean+r*cos(theta),h*(t-.23*cos(theta)),z+.04*t+r*.66*sin(theta)));
          }
          if(k)for(let i=0;i<5;i++){
            const next=(i+1)%5,vein=k===2;
            const c=vein?(fire?0xe26339:0xd28a52):skin[(i+k)%3];
            face(vein&&fire?2:0,last[i],last[next],ring[i],c);
            face(vein&&fire?2:0,last[next],ring[next],ring[i],c);
            if(k===3)face(0,ring[i],ring[next],crown,skin[2],skin[3],skin[3]);
          }
          last=ring;
        }
        if(fire){
          const spark=at(x,.08,z);
          face(6+.48*(1+sin(a)),spark,at(x+.026,.153,z+.028),at(x+.046,.11,z),0xad3b27,0xffd07a,0xf79049);
        }else if(j%2===0){
          const tip=at(x+lean*1.6,h+.21,z),base=at(x,h*.51,z);
          const L=at(x+lean-.094,h,z-.047),R=at(x+lean+.065,h+.04,z+.049),M=at(x+lean,h,z-.06);
          face(2,L,M,tip,0x26616b,0x48b7ad,0xb9e2d1);
          face(2,M,R,tip,0x398f91,0x286473,0x82d5c9);
          face(2,L,base,M,0x397881,0x254b58,0x48b7ad);
          face(2,M,base,R,0x48b7ad,0x254b58,0x26616b);
        }
      }
    }
    shelf(bank,-bank,false,2.97+.048*v,5.53,.99,0);
    shelf(-bank,bank,true,3.56-.086*v,5.53,.89,1);
    shelf(bank,-bank,false,6.03+.064*v,5.47,.88,2);
    if(!low)shelf(-bank,bank,false,3.08+.08*v,5.48,.76,3);
    globalThis.CoriumLandmarks?.(stage,low,points,tones,motion);
    return {points,tones,motion};
  }
  // A closed perimeter below the tactical plane. Adjacent faces use the
  // identical column at each corner, including the undercut and waterline.
  // A negative drift carries the outward normal index. In particular the
  // rear wall can never project through the board at a grazing angle.
  function escarpment(stage,low=false,data={points:[],tones:[],motion:[]},dress){
    const {points,tones,motion}=data,region=max(0,min(3,floor((stage-1)/5)));
    const [cap,lip,bed,ridge,recess,base,light]=[
      [0x949742,0xdfc78a,0x80745e,0x948878,0x443d3f,0x152c39,0x3bdbd0],
      [0xc68042,0xffd180,0xb76742,0xe28b53,0x632f2c,0x301d2c,0xf59642],
      [0x558543,0xafd663,0x455847,0x788278,0x273039,0x0d1b2a,0x2dd3a5],
      [0x644555,0xc5704a,0x4d3749,0x6b505a,0x241d34,0x250e27,0xff5722]
    ][region].map(rgb);
    const n=low?26:48,count=4*n,columns=[];
    const hash=(k,j)=>{const v=sin((k%count)*1.817+j*37.13+stage*11.23)*7232.21;return v-floor(v)};
    const tint=(c,s)=>c.map(x=>min(1,x*s));
    const blend=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
    const mul=[1.06,1.15,1.08,1.19][region];
    for(let k=0;k<count;k++){
      const edge=floor(k/n),i=k%n;
      const u=(i+(i?(hash(k,2)-.5)*.65:0))/n*2-1;
      const shape=sin(k*PI*18/count+stage)+.52*sin(k*PI*42/count);
      const block=hash(k,5),joint=hash(k,16)>.71,indent=joint?.06+block*.099:0;
      // A natural flat shelf under either carrier, independent of occupancy.
      const t=max(0,min(1,(.64-Math.abs(u))*3.85)),apron=t*t*(3-2*t);
      // The four sections share watertight corners, not a common profile.
      // Sheltered coves, stepped ore, hanging banks and basalt pipes.
      const w=k*4*PI/count;
      const fold=sin(w*4+stage*1.26)+.47*cos(w*12+stage);
      const column=hash(floor(k/2)*2,14);
      const crest=[.114*fold,.065*fold,.135*fold,.047*fold+.08*column][region];
      const crown=5.328+crest+.052*shape+.122*block+.174*apron;
      const h=min(1.514,max(1.046,mul*(1.06+.069*shape+.094*hash(k,6))
        +[.036*fold,.071*fold,.038*fold,.28*(column-.36)][region]));
      const bowl=.066*shape+.064*(hash(k,7)-.5)+.026*fold;
      const shelf=[-.097-.082*fold,.055+.107*fold,-.15+.09*fold,.21*(column-.29)][region];
      const foot=crown+shelf-.042-indent+.22*hash(k,1);
      const p=(r,y,s=0)=>{
        r=max(5.022,r);const a=5.37*u+(r-5.37)*u**9+s*(1-Math.abs(u)),b=r;
        return [[b,y,a],[-a,y,b],[-b,y,-a],[a,y,-b]][edge];
      };
      const lean=(region===3?.032:.096)*sin(k*PI*10/count+stage);
      const jag=hash(k,3),wet=hash(k,8);
      const rib=.978-.347*joint+.18*block;
      const ridgeOut=[-.048,.168,-.035,.032][region]*(1.+.46*fold);
      const capDepth=region===2?.094*hash(k,6):region===3?.128*column:0.;
      const moss=region===2?blend(cap,bed,.34*block):ridge;
      // Each entry stores a shared rock vertex, pigment and occlusion.
      columns.push([
        [p(crown-.202,0),cap,.91+.2*jag],
        [p(crown-.053,-.018-.036*jag),lip,.89+.18*wet],
        [p(crown,-.113-.073*wet-capDepth),blend(lip,bed,region===3?.806:.53),1.04],
        [p(crown-.037-indent*.42,-.231-.046*jag-capDepth*.87),recess,.89],
        [p(crown+.014-indent,-.362+bowl*.58-capDepth*.51),moss,rib*1.1],
        [p(foot+.055+ridgeOut,-.54+bowl*.77,lean),bed,rib],
        [p(foot+.067+ridgeOut,-.627+bowl*.83,lean),blend(bed,ridge,.61),rib*.92],
        [p(foot-.038,-.715+bowl*.77,lean),recess,rib],
        [p(foot,-.842+bowl*.5,lean*.73),bed,rib*.79],
        [p(foot+.034,-h+.124,lean*.57),base,.87],
        [p(foot+.085,-h+.036,lean*.48),blend(base,light,wet*.35),.98],
        [p(foot+.175+.093*wet,-h,lean*.42),base,.66]
      ]);
    }
    function face(edge,a,b,c,shade){
      for(const [p,t,l] of [a,b,c]){
        points.push(...p);tones.push(...tint(t,l*shade));motion.push(-1-edge);
      }
    }
    for(let k=0;k<count;k++){
      const edge=floor(k/n),a=columns[k],b=columns[(k+1)%count];
      const shadow=[.83,1.02,1.13,.92][edge];
      for(let j=0;j<a.length-1;j++){
        const s=shadow*(.79+.34*hash(k,13+j));
        if(hash(k,25+j)<.5){
          face(edge,a[j],b[j],a[j+1],s);
          face(edge,b[j],b[j+1],a[j+1],s*.84);
        }else{
          face(edge,a[j],b[j],b[j+1],s*.86);
          face(edge,a[j],b[j+1],a[j+1],s);
        }
      }
    }
    dress?.(data,stage,columns,n,low);
    return data;
  }
  // Extend the actual strata at selected joints. Liquid ribbons follow a
  // ballistic arc from the lip, and the cove foam spreads out at the foot.
  // These share one draw with the cliff and never enter a tactical cell.
  function outflows(data,stage,columns,n,low){
    const region=floor((stage-1)/5),{points,tones,motion}=data;
    const coast=region===0,iron=region===1,fire=region===3;
    const bright=rgb([0xacf2e9,0x91f7ee,0xb1fff8,0xffda68][region]);
    const mid=rgb([0x358da2,0x268393,0x29979e,0xe44c15][region]);
    const dark=rgb([0x0c4e6a,0x103e53,0x164a56,0x9b2024][region]);
    const variant=(stage-1)%5;
    for(let edge=0;edge<4;edge++){
      const wing=(edge<2?1:-1)*(variant%2?-1:1);
      const seed=stage*1.61+edge*5.49;
      const site=floor(n*(.5+wing*(.307+.048*cos(seed))));
      const head=columns[edge*n+site],origin=head[1][0],toe=head[11][0];
      const ax=[1,0,-1,0][edge],az=[0,1,0,-1][edge];
      const shift=(p,u,h,r)=>[p[0]-az*u+ax*r,h,p[2]+ax*u+az*r];
      const tri=(group,a,b,c,A,B,C)=>{
        points.push(...a,...b,...c);tones.push(...A,...B,...C);
        const kind=-(5+group*4+edge);
        motion.push(kind,kind,kind);
      };
      if(iron){
        // Cyan glints on individual ore crystals within the ochre seams.
        const m=low?3:7;
        for(let j=0;j<m;j++){
          const a=seed+2.39*j,w=.077+.045*cos(a*1.71),h=.18+.25*(.5+.5*sin(a));
          const p=columns[edge*n+site+(j%3)-1][j%2?7:6][0];
          const u=.18*cos(a),l=shift(p,u-w,p[1]-.075,.072);
          const r=shift(p,u+w,p[1]-.045,.077),b=shift(p,u,p[1]-.124,.018);
          const m=shift(p,u+.033,p[1]+h*.46,.19);
          const top=shift(p,u+.19*cos(a),p[1]+h,.25+.08*sin(a));
          tri(0,l,m,top,dark,mid,bright);
          tri(0,m,r,top,mid,dark,mid);
          tri(0,b,l,m,dark,dark,mid);tri(0,r,b,m,dark,dark,mid);
        }
        continue;
      }
      if(fire){
        // Lava clings to the basalt and widens on the sloped shelves.
        // Follow the actual profile down to the glowing waterline.
        for(let j=0;j<(low?1:3);j++){
          const rock=columns[edge*n+site+j],start=j?4+(j%2):2;
          let L,R;
          for(let k=start;k<=11;k++){
            const p=rock[k][0],u=.051*sin(k*1.97+seed+j);
            const width=(j?.024:.057)*(.84+.4*sin(k+seed)+(k>9?.77:0));
            const l=shift(p,u-width,p[1],.035),r=shift(p,u+width,p[1],.046);
            if(L){
              tri(1,L,R,l,mid,bright,dark);
              tri(1,R,r,l,bright,bright,mid);
            }
            L=l;R=r;
          }
        }
        continue;
      }
      const size=(edge+variant)%2?.57:1.;
      if(!coast){
        const runs=low?2:size<.8?3:6,rows=low?4:7;
        for(let j=0;j<runs;j++){
          const offset=j-(runs-1)*.5,a=seed+1.94*j;
          const w=(low?.147:.084)*(.95+.31*sin(a))*Math.sqrt(size);
          let L,R;
          for(let k=0;k<=rows;k++){
            const v=k/rows,h=origin[1]+.009+(toe[1]-origin[1])*v*v;
            const u=offset*(low?.23:.14)*Math.sqrt(size)+.059*v*cos(a);
            const r=(.29+.13*size+.064*sin(a))*v+.022;
            const width=w*(1.-.39*v+.51*v**7);
            const l=shift(origin,u-width,h,r),b=shift(origin,u+width,h,r);
            if(k){
              tri(1,L,R,l,mid,bright,mid);
              tri(1,R,b,l,bright,mid,dark);
            }
            L=l;R=b;
          }
        }
      }
      // Shallow broken fans at the bed of the falls or the surf line.
      const count=low?1:coast?4:2;
      for(let j=0;j<count;j++){
        const span=coast?.89:.54*size,pos=coast?toe:shift(origin,0,toe[1],.244+.108*size);
        const shiftY=j*.007+pos[1]+.044;
        let l,r;
        for(let i=0;i<=10;i++){
          const a=i*PI/10,u=(span+.074*j)*cos(a)+(coast?.52*(j-1):0);
          const d=(.167+.11*j+.06*sin(seed+i*4.2))*sin(a);
          const width=(.14+.071*cos(i*2.03+j))*sin(a);
          const A=shift(pos,u,shiftY+.036*sin(a),d),B=shift(pos,u,shiftY,d+width);
          if(i>1)tri(2,l,r,A,mid,bright,mid);
          if(i&&i<10)tri(2,r,B,A,bright,bright,mid);
          l=A;r=B;
        }
      }
    }
    return data;
  }
  // The eye's horizontal projection times cot(pitch) gives the exact offset
  // to the pick plane. Keep each silhouette at its original height and
  // reject overlap behind the camera-facing lip and both ship footprints.
  const vertexShader=`
    attribute vec3 paint;
    attribute float drift;
    uniform float clock;
    uniform vec2 parallax;
    varying vec3 pigment,world;
    varying vec2 flatPos;
    varying float kind;
    void main(){
      vec3 p=position;
      if(drift<-.5){
        flatPos=p.xz-parallax*p.y;
        pigment=paint;world=p;kind=drift;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);return;
      }
      if(drift==1.){
        float gust=sin(clock*1.56+dot(p.xz,vec2(1.13,.63)));
        float tip=clamp(p.y+.12,0.,1.3);
        p.x+=tip*(.039*gust+.011*sin(clock*3.32+p.z*4.3));
        p.z+=.016*tip*sin(clock*1.31+p.x);
      }else if(drift==3.){
        p.y+=.066*sin(clock*1.54+sign(p.z)*1.9+sign(p.x)*.8);
      }else if(drift==4.){
        float phase=clock*1.84+dot(p.xz,vec2(2.7,1.81));
        p.xz+=sign(p.xz)*.058*sin(phase);
        p.y+=.017*cos(phase);
      }else if(drift>=6.){
        float age=fract(clock*.54+drift);
        p.y+=.89*age;
        p.xz+=vec2(.14*age+.063*sin(7.*age+drift),.086*age);
      }
      // The fixed silhouette is clipped against the tactical plane in
      // the fragment pass. Its height never changes during orbit.
      flatPos=p.xz-parallax*p.y;
      pigment=paint;world=p;kind=drift;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
  const fragmentShader=`
    uniform float clock;
    uniform vec4 hullA,hullB;
    uniform vec2 keelA,keelB;
    uniform vec2 parallax;
    uniform float district;
    uniform sampler2D mineral;
    uniform vec3 bounce;
    varying vec2 flatPos;
    varying vec3 pigment,world;
    varying float kind;
    float clearOf(vec4 h,vec2 axis){
      vec2 gap=flatPos-h.xy;
      vec2 q=abs(vec2(dot(gap,axis),dot(gap,vec2(-axis.y,axis.x))))/h.zw;
      return mix(max(q.x,q.y),length(q),.34);
    }
    float grain(vec3 p){
      p=fract(p*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yxz+33.33);
      return fract((p.x+p.y)*p.z);
    }
    void main(){
      float gap=max(abs(flatPos.x),abs(flatPos.y))-5.;
      if(gap<.012)discard;
      float ships=min(clearOf(hullA,keelA),clearOf(hullB,keelB));
      if(kind<-.5){
        float side=mod(floor(-kind+.5)-1.,4.);
        vec2 normal=side<.5 ? vec2(1.,0.) : side<1.5 ? vec2(0.,1.) :
                    side<2.5 ? vec2(-1.,0.) : vec2(0.,-1.);
        if(dot(normal,parallax)<=.001)discard;
        // Guard both carrier projections including the level shelf
        // beneath a hull during approach, recoil and transit.
        float dock=smoothstep(.90,1.055,ships);
        if(dock<.01)discard;
        float w=dot(world.xz,vec2(1.,1.)),d=-world.y;
        if(kind< -4.5){
          float glint=sin(w*22.+sin(w*7.5)+clock*2.1);
          vec3 flow=pigment;
          float density=dock;
          if(kind< -12.5){
            float foam=sin(w*8.4+clock*1.94+.6*sin(w*12.3-clock));
            density*=.47+.36*foam;
            flow+=vec3(.16,.135,.086)*max(glint,0.);
          }else if(kind< -8.5){
            float speed=district>2.5?2.7:9.6;
            float pulse=sin(sqrt(max(.001,d))*17.-speed*clock+1.35*sin(13.*w));
            float core=smoothstep(.19,.96,.65*pulse+.49*glint);
            flow+=district>2.5?vec3(.39,.27,.035)*core:vec3(.39,.41,.44)*core;
            density*=district>2.5?.97:.78+.16*pulse;
          }else{
            flow+=vec3(.35,.42,.34)*smoothstep(.89,1.,glint)*smoothstep(.19,.69,pigment.g);
          }
          gl_FragColor=vec4(flow,density);return;
        }
        vec2 uv=vec2(.49*w,.84*d+.068*sin(w*2.2));
        float rock=sqrt(texture2D(mineral,uv).g);
        float pores=grain(floor(world*vec3(24.,49.,24.)));
        float split=sin(d*36.+.93*sin(w*5.+rock)+sin(w*.83)*3.2+rock);
        vec3 stone=pigment*(.703+.58*rock+.074*pores+.062*split);
        float tide=.5+.5*sin(5.1*w+1.45*clock+1.74*sin(3.18*w-clock*.77));
        float band=smoothstep(.81,1.38,d+.057*tide);
        float stratum=smoothstep(.84,.993,split);
        stone+=vec3(.054,.043,.032)*stratum*rock;
        stone*=1.-.27*smoothstep(.46,1.15,d);
        if(district<.5){
          float breaker=smoothstep(.7,1.,.65*tide+.55*rock);
          stone+=vec3(.014,.31,.34)*band*(.38+.83*tide);
          stone+=vec3(.49,.68,.64)*breaker*band*band;
          float kelp=smoothstep(.53,.84,rock+.18*sin(8.43*w)-d*.37);
          stone=mix(stone,vec3(.191,.323,.18)*(.51+.72*rock),.53*kelp);
          float spray=1.-smoothstep(.014,.087,abs(d-.982-.09*tide-.078*rock));
          stone+=vec3(.31,.65,.63)*spray*breaker;
        }else if(district<1.5){
          float ore=smoothstep(.52,.82,rock)*smoothstep(.28,.64,d);
          float seam=.5+.5*sin(51.*d+1.83*w+6.*rock+2.1*sin(w*1.7));
          stone*=.87+.183*seam;
          stone+=vec3(.21,.113,.053)*stratum*(.42+ore);
          stone+=vec3(.12,.41,.45)*ore*stratum*(.75+.25*tide);
        }else if(district<2.5){
          float hanging=sin(13.8*w+.74*sin(4.8*d+w*2.2));
          float moss=smoothstep(.22,.75,rock+.18*hanging-d*.67);
          float root=smoothstep(.905,.99,hanging)*(1.-smoothstep(.23,.81,d+.23*sin(3.8*w)));
          stone=mix(stone,vec3(.24,.432,.115)*(.64+rock),.82*moss);
          stone=mix(stone,vec3(.144,.193,.062)+vec3(.08,.13,.02)*rock,.68*root);
          stone+=bounce*band*(.58+.39*tide);
        }else{
          float fire=smoothstep(.45,.82,rock+.21*tide)*smoothstep(.25,.91,d);
          float fissure=1.-smoothstep(.006,.079,abs(sin(3.04*w+rock+d*.46+.08*split)));
          stone+=vec3(1.,.24,.018)*(fire*(.49*stratum+fissure)+band*(.45+fire));
          stone+=vec3(.4,.38,.04)*band*fire;
        }
        float edgeAA=smoothstep(.0,.16,gap);
        gl_FragColor=vec4(stone,dock*edgeAA);return;
      }
      if(ships<1.)discard;
      vec3 c=pigment;
      float opacity=1.;
      float n=grain(floor(world*vec3(11.,24.,11.)))*.055-.026;
      float seam=sin(16.*world.y+world.z*1.7+sin(world.x*3.));
      if(kind<.5){
        vec2 uv=vec2(dot(world.xz,vec2(.48,-.36)),.28*(world.z+world.x)+world.y*.43);
        float textureLight=sqrt(texture2D(mineral,uv).g);
        c*=.72+.61*textureLight+n+.062*seam;
        c+=vec3(.084,.045,.014)*max(0.,sin(world.x*1.73-world.z*.65+world.y*1.7))*.9;
        c+=vec3(.04,.038,.039)*smoothstep(.92,1.,seam);
      }else if(kind<1.5){
        c*=1.+.06*sin(dot(world.xz,vec2(.5,1.3))+clock)+n;
      }else if(kind>=6.){
        float age=fract(clock*.54+kind);
        opacity=sin(age*3.141593);
        c*=1.32-.53*age;
      }else if(kind>3.5){
        opacity=.68+.26*sin(clock*1.84+dot(world.xz,vec2(2.7,1.81)));
        c*=1.14;
      }else{
        float t=clock*(kind>2.5?3.6:1.8);
        float spark=.5+.5*sin(t+world.y*6.+dot(world.xz,vec2(1.4,2.7)));
        c+=spark*spark*vec3(.18,.104,.043);
      }
      float foot=smoothstep(-.32,.12,world.y+.036*seam);
      float air=smoothstep(6.6,10.2,max(abs(world.x),abs(world.z)));
      // Colour reflected by surf, ferric dust, moss or lava, strongest on
      // the exposed underside and kept off the playable ground.
      float rimLight=(.6+.4*sin(world.z*3.3+world.y+.86*clock))*(1.-smoothstep(-.83,.58,world.y));
      c+=bounce*rimLight*.37;
      c+=vec3(.08,.13,.14)*(1.-foot);
      c*=.67+.33*smoothstep(-.08,.45,world.y);
      c=mix(c,vec3(.081,.123,.218),air*.52);
      float alpha=opacity*smoothstep(.012,.116,gap)*smoothstep(1.,1.32,ships)*foot;
      if(alpha<.025)discard;
      gl_FragColor=vec4(c,alpha);
    }`;
  function mount(T,i,e,ownMesh,mineral){
    const low=globalThis.CORIUM_VIEW?.quality==='low',data=escarpment(e.stage,low,sculpt(e.stage,low),outflows);
    const geometry=new T.BufferGeometry();
    for(const [key,values,n] of [['position',data.points,3],['paint',data.tones,3],['drift',data.motion,1]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,n));
    const bounce=rgb([0x168e97,0xc95d2e,0x225239,0xff5314][floor((e.stage-1)/5)]);
    const uniforms={district:{value:floor((e.stage-1)/5)},mineral:{value:mineral},bounce:{value:bounce},clock:{value:0},parallax:{value:new T.Vector2()},
      hullA:{value:new T.Vector4()},hullB:{value:new T.Vector4()},
      keelA:{value:new T.Vector2()},keelB:{value:new T.Vector2()}};
    const mat=new T.ShaderMaterial({uniforms,
      vertexShader:globalThis.CoriumLandmarks?.vertex?.(vertexShader)??vertexShader,
      fragmentShader:globalThis.CoriumLandmarks?.fragment?.(fragmentShader)??fragmentShader,
      transparent:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
    const mesh=ownMesh(i.ground,geometry,mat);
    mesh.name='CORIUM / outer relief';
    mesh.scale.set(1/i.ground.scale.x,1,1/i.ground.scale.z);
    mesh.visible=false;mesh.renderOrder=-32;
    mesh.userData.noCast=true;
    function step(view){
      const a=(view.rotation||0)*PI/2,c=cos(a),s=sin(a),k=Math.sqrt((42/23)**2-1)/Math.SQRT2;
      uniforms.parallax.value.set((c-s)*k,(c+s)*k);
      uniforms.clock.value=view.reduced||low?0:view.airTime??view.time;
      for(let j=0;j<2;j++){
        const h=(j?uniforms.hullB:uniforms.hullA).value;
        const visual=i.ships[j]?.visual,hull=visual?.hull;
        const axis=(j?uniforms.keelB:uniforms.keelA).value;
        const yaw=visual?.rotation?.[1]||0,dx=sin(yaw),dy=cos(yaw);
        axis.set(dx,dy);
        if(!hull?.length){h.set(100,100,1,1);continue}
        const origin=view.plane(4.5,4.5);
        let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
        for(const p of hull){
          const x=(p.x-origin.x)/(42*view.scale),y=(p.y-origin.y)/(23*view.scale);
          const u=(x*(c+s)+y*(c-s))*.5,v=(x*(s-c)+y*(c+s))*.5;
          const along=u*dx+v*dy,across=v*dx-u*dy;
          x0=min(x0,along);y0=min(y0,across);x1=max(x1,along);y1=max(y1,across);
        }
        h.set(((x0+x1)*dx-(y0+y1)*dy)*.5,((x0+x1)*dy+(y0+y1)*dx)*.5,
          (x1-x0)*.5+.033,(y1-y0)*.5+.033);
      }
    }
    return {mesh,step};
  }
  // Catch lights are projected on the camera plane beyond the four corners.
  // No particle can wander onto an order, a ship, or a unit's silhouette.
  const glints=['#a1fef6','#ffe1a8','#e4ff9d','#ffab48'];
  function atmosphere(g,e){
    if(e.reduced||e.preview||!e.scale||globalThis.CORIUM_VIEW?.particles===false||
       globalThis.CORIUM_VIEW?.quality==='low'||e.stage<1||e.stage>20)return;
    const zone=floor((e.stage-1)/5),t=e.airTime??e.time??0,glow=glints[zone];
    const k=e.scale,cloud=zone===2,fire=zone===3;
    g.save();
    try{
      g.fillStyle=glow;
      for(let j=0;j<64;j++){
        const i=j+e.stage*7,delta=i*2.39996;
        const age=(i*.618034+t*(fire?.32:cloud?.12:.18))%1;
        const r=5.63+sin(delta*3.41)*1.68;
        const d=6.05+.72*cos(delta*4.17)+age*(cloud?.27:.73);
        const dx=j%2?-1:1,dz=j%4<2?-1:1;
        const a=d+.19*sin(delta+t),b=r+.13*cos(delta+t*1.32);
        const p=e.plane(4.5+dx*(j%8<4?a:b),4.5+dz*(j%8<4?b:a));
        const alpha=sin(age*PI)**2;
        const w=(.84+.53*sin(i))*k*(fire?.96:1.36);
        g.globalAlpha=alpha*.16;
        g.fillRect(p.x-w*1.6,p.y-w*1.6,w*3.2,w*3.2);
        g.globalAlpha=alpha*.91;
        g.fillRect(p.x-w*.5,p.y-w*.5,w,fire?w*2:w);
        if(j%3===0&&alpha>.63){
          g.globalAlpha=alpha*.65;
          g.fillRect(p.x-2.2*w,p.y-.24*w,w*4.4,w*.48);
          g.fillRect(p.x-.24*w,p.y-2.2*w,w*.48,w*4.4);
        }
      }
    }finally{g.restore()}
  }
  return Object.freeze({mount,sculpt,escarpment,outflows,atmosphere});
})();
