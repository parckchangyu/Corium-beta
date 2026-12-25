// All dimensions are in the original world cells. Local X follows the rim,
// +Z points away from the board. Every detail is a box in one instance batch.
// No terrain edits, collision/picking state, timers, image or simulation RNG.
export function districtPlan(stage){
  if(!Number.isInteger(stage)||stage<1||stage>20)throw new RangeError('Expected S1 stage 1–20');
  const region=Math.floor((stage-1)/5),variant=(stage-1)%5;
  const title=[
    '통발 어선','표류 등부표','은빛 돛단배','그물 인양선','황혼의 순시선',
    '궤도 굴착기','광석 덤프차','수직 착암기','선별 컨베이어','쌍축 파쇄기',
    '이끼 우산버섯','등불 초롱꽃','청록 나선초','금빛 수액송이','자수정 겹꽃',
    '현무암 분기공','용암 계단','쌍둥이 분화구','부유 화산탄','흑요석 화맥'
  ][stage-1];
  const blocks=[];
  const {sin,cos,PI}=Math;
  const sea=1,foam=2,lamp=3,piston=4,rubble=5,bud=6,pollen=7,melt=8,cinder=9,slag=10;
  const ink=0x262936,steel=0x4b5864,bone=0xe6d7ac,gold=0xfba743;
  let side,radial,along,bed,phase;
  function block(x,y,z,w,h,d,color,motion=0,angle=0,tilt=0,offset=0){
    const a=side*PI/2;
    // World placement and rotation use the same transform, even on the back.
    const X=x+along,Z=z+radial;
    blocks.push({x:X*cos(a)+Z*sin(a),y:bed+y,z:Z*cos(a)-X*sin(a),
      w,h,d,color,yaw:a+angle,tilt,motion,phase:phase+offset,side});
  }
  function rod(x,y,u,v,z,r,color,motion=0){
    block((x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y)+r*.33,r,r,color,motion,0,Math.atan2(v-y,u-x));
  }
  function shore(small){
    // Detached, floating silhouettes with a dark keel and broken waterline.
    const paint=[0x398b91,0xe26538,0x3b6991,0x9b4330,0x536474][(variant+side)%5];
    const buoy=small||variant===1;
    if(buoy){
      block(0,.025,0,.42,.14,.42,ink,sea,.25);
      block(0,.112,0,.37,.10,.37,paint,sea,.25);
      block(0,.21,0,.216,.14,.216,bone,sea,.25);
      block(0,.35,0,.16,.17,.16,paint,sea,.25);
      block(0,.49,0,.10,.115,.10,0xffe08a,lamp,.25);
      block(0,.57,0,.18,.05,.18,ink,sea,.25);
      if(!small){
        for(const end of [-1,1]){
          rod(.08*end,.49,.23*end,.95,0,.043,steel,sea);
          block(end*.21,1,0,.09,.09,.09,0xff9937,lamp);
        }
        rod(-.24,.88,.24,.88,0,.047,bone,sea);
      }
    }else{
      block(0,.045,0,1.02,.20,.38,ink,sea);
      block(.04,.163,0,1.08,.12,.45,paint,sea);
      block(.57,.217,0,.26,.125,.31,paint,sea,0,.20);
      block(-.02,.248,0,.99,.05,.465,bone,sea);
      block(-.17,.36,0,.38,.20,.34,steel,sea);
      block(-.17,.474,0,.41,.045,.36,bone,sea);
      for(const end of [-1,1]){
        for(let j=0;j<2;j++){
          block(-.25+j*.16,.391,.173*end,.12,.093,.014,0x72b4bc,sea);
          block(-.35+j*.6,.164,.235*end,.113,.145,.05,ink,sea,.16);
        }
      }
      rod(.08,.24,.08,1.08,0,.04,steel,sea);
      if(variant===2){
        for(let j=0;j<6;j++){
          const w=.49-j*.076;
          block(.095+w*.5,.445+.112*j,0,w,.112,.04,j===1?paint:bone,sea);
        }
      }else if(variant===3){
        rod(.084,.78,.59,1,0,.046,bone,sea);
        rod(.59,1,.59,.61,0,.019,steel,sea);
        block(.59,.52,0,.21,.18,.19,0x78926f,sea,.24);
        for(const x of [.535,.635])block(x,.52,0,.032,.19,.206,ink,sea);
      }else if(variant===4){
        block(.08,.89,0,.48,.066,.119,bone,sea);
        block(.3,.352,0,.21,.128,.254,ink,sea);
        rod(.34,.41,.63,.56,0,.041,steel,sea);
      }else{
        for(const x of [.21,.39,-.42])block(x,.334,0,.15,.126,.26,0xb2784b,sea);
        rod(.08,1.02,-.44,.55,0,.019,steel,sea);
      }
      block(.08,1.105,0,.073,.084,.073,0xffdf85,lamp);
    }
    for(let j=0;j<10;j++){
      const a=j*.6283;
      block((buoy?.375:.704)*cos(a),.033,.39*sin(a),.19+.073*sin(j),.021,.046,
        j%3?0x82c9c4:0xe1f5db,foam,-a-PI/2,0,j*1.91);
    }
  }
  function quarry(small){
    const paint=[0xe58f38,0xd46639,0xe2a94f,0xb87950,0xd79649][(variant+side)%5];
    if(!small){
      for(const end of [-1,1]){
        block(0,.094,.18*end,.94,.236,.171,ink);
        for(let k=0;k<5;k++)block(k*.19-.38,.097,.272*end,.125,.132,.034,k%2?steel:0x826451,0,0,.34);
      }
      block(0,.26,0,1.02,.117,.481,paint);
      block(-.31,.434,0,.326,.253,.39,steel);
      block(-.31,.485,0,.34,.107,.402,0x68a5a4);
      block(-.31,.587,0,.402,.084,.444,paint);
      block(-.31,.67,0,.085,.086,.085,gold,lamp);
      for(const sign of [-1,1])block(-.31,.462,sign*.205,.03,.188,.024,ink);
      if(variant===0){
        rod(.05,.33,.392,.702,0,.124,paint);
        rod(.397,.706,.712,.31,0,.098,paint);
        rod(.195,.353,.45,.584,-.078,.046,bone);
        block(.69,.219,0,.22,.18,.30,steel,piston,0,.4);
        block(.615,.126,0,.19,.059,.30,ink,piston,0,.29);
      }else if(variant===1){
        block(.199,.437,0,.69,.255,.52,paint,0,0,-.18);
        for(const sign of [-1,1]){
          rod(.188,.254,.339,.354,sign*.275,.053,steel);
          rod(.339,.354,.458,.441,sign*.275,.037,bone,piston);
        }
        for(let j=0;j<5;j++){
          block(j*.122-.06,.563-j*.015,0,.188,.14+.052*cos(j),.32,j%2?ink:0x914434,0,j*.34);
          block(j*.122-.06,.446-j*.021,0,.043,.21,.539,0x914434,0,0,-.18);
        }
      }else if(variant===2){
        block(.369,.46,0,.262,.473,.30,paint);
        block(.56,.46,0,.095,.67,.15,ink);
        block(.606,.67,0,.236,.16,.272,steel);
        block(.641,.345,0,.09,.443,.101,bone,piston);
        block(.641,.176,0,.146,.166,.151,ink,piston);
      }else if(variant===3){
        rod(-.07,.36,.645,.64,0,.163,ink);
        for(let j=0;j<6;j++)block(j*.13,.47+j*.052,0,.1,.101,.25,j%2?steel:paint,piston,0,.4);
      }else{
        for(const s of [-1,1]){
          block(.242+s*.21,.512,0,.098,.42,.35,paint,0,0,-s*.28);
          block(.242+s*.079,.449,0,.159,.15,.384,steel,piston,0,s*.65);
        }
        block(.231,.607,0,.197,.155,.186,0x984b3e,piston,.33,.4);
      }
    }else{
      for(let j=0;j<5;j++)block(.12*j-.36,.09,.1*sin(j),.22,.23+.16*cos(j),.25,j%2?0x874231:0x663637,0,j*.47,.18);
    }
    for(let j=0;j<5;j++)block((small?.35:.64)+.064*cos(j*5),.025,.183*sin(j),.08,.079,.067,
      j%2?0xa96347:0xeaa152,rubble,j,j*.57,1.34*j);
  }
  function grove(small){
    const petal=[0x4285ae,0x9575d6,0x36aa9d,0xdb824d,0x9a6bd2][variant];
    const sap=[0xaaefff,0xffcbaa,0xabffd9,0xffd572,0xf1c8ff][variant];
    const size=small?.62:(side%2?.89:1),h=size*(variant===1?.69:.49);
    for(let j=0;j<7;j++){
      const a=j*2.399,d=.17+.071*sin(j*6);
      block(d*cos(a),.094,d*sin(a),.454,.085,.116,j%2?0x255154:0x448574,0,-a,.41+.42*cos(j));
    }
    block(0,h*.42,0,.095,h*1.15,.103,0x496850);
    if(variant===0){
      for(let j=0;j<3;j++){
        const r=(.59-.135*j)*size;
        block(0,h+.089*j,0,r,.113,r,j===0?sap:petal,bud,.59);
      }
      for(const x of [-.12,.12])block(x*size,h+.239,0,.065,.047,.087,sap,bud,.59);
    }else if(variant===1){
      for(const sign of [-1,1]){
        rod(0,h*.73,sign*.24,h+.026,0,.05,0x536542);
        block(sign*.24,h-.11,0,.175,.18,.175,petal,bud,.49);
        block(sign*.24,h-.228,0,.133,.116,.132,sap,bud,.49);
      }
    }else if(variant===2){
      for(let j=0;j<9;j++){
        const a=j*1.43;
        block(.104*cos(a),.17+j*h*.123,.104*sin(a),.262,.062,.133,j%3?petal:sap,bud,-a,.26);
      }
    }else if(variant===3){
      for(let j=0;j<7;j++){
        const a=j*2.388;
        block(.152*cos(a),h*.4+j*.064,.152*sin(a),.17,.234,.183,j%3?petal:sap,bud,a,.153*cos(a));
      }
    }else{
      for(let j=0;j<8;j++){
        const a=j*.785398;
        block(.147*cos(a),h-.036*(j%2),.147*sin(a),.32,.079,.16,petal,bud,-a,j%2?.85:.34);
      }
      block(0,h+.07,0,.171,.148,.18,sap,bud,.51);
    }
    for(let j=0;j<5;j++)block(.39*cos(j*5),.377,.297*sin(j),.047,.058,.042,sap,pollen,j,.55,1.2*j);
  }
  function basin(small){
    const basalt=[0x2b2339,0x473249,0x674052],bright=variant===4?0xff9265:0xffb63d;
    function vent(x,r){
      block(x,.14,0,r*1.76,.37,r*1.4,basalt[0],0,.31);
      for(let j=0;j<8;j++){
        const a=PI*j/4,h=.193+.132*(.5+cos(a*3)*.5);
        block(x+r*cos(a),h*.49,.84*r*sin(a),r*.69,h+.15,r*.85,basalt[j%3],0,-a,.11*sin(a));
      }
      block(x,.332,0,r*1.4,.043,r*1.17,0xe45128,melt,.25);
      block(x,.363,0,r*.83,.03,r*.71,bright,melt,.16);
    }
    if(variant===2&&!small){
      vent(-.292,.225);vent(.291,.235);
    }else vent(0,small?.239:.344);
    if(variant===1||variant===4){
      for(let j=0;j<5;j++){
        const x=.14+j*.111,h=.27-j*.056;
        block(x,h*.36,0,.152,h+.136,.238,basalt[j%3]);
        block(x,h+.068,.026*cos(j),.145,.06,.111-.009*j,bright,melt);
      }
    }
    if(variant===3||variant===4){
      for(const s of [-1,1]){
        block(s*.236,.519,0,.177,.198,.188,basalt[1],slag,.24,s*.343,s);
        block(s*.236,.434,0,.191,.057,.189,0xff6731,slag,.24,s*.343,s);
      }
    }
    for(let k=0;k<6;k++)block(.219*cos(k),.284,.21*sin(k),.044,.09,.037,k%2?bright:0xff7639,cinder,k,.32,k*1.22);
  }
  // Alternate a feature and a smaller satellite around each corner. Inner
  // edges clear both approaches even when looking along a side mid-turn.
  for(side=0;side<4;side++){
    for(const small of [false,true]){
      phase=side*1.73+variant*2.48+(small?.77:0);
      // The four shores are asymmetric. The furthest exposed sandstone
      // lies at 6.00, 6.05, 6.35 and 6.30 cells along the four normal axes.
      along=region===0?(small?-3.12:3.34)+.039*cos(phase):(small?-1:1)*(3.48+.118*cos(phase));
      radial=region===0?[6.51,6.56,6.86,6.81][side]+.022*sin(phase):5.92+.098*sin(phase);
      const t=Math.min(1,Math.max(0,(Math.abs(along)-2.25)/1.55));
      bed=region===0?-1.08:t*t*(3-2*t)*(.12+.07*cos((side%2?2:3)*along+(side%2?-3:2)*radial));
      // A soft contact at the actual rim height. There is no extra terrain.
      if(region){
        const size=small?.78:1;
        block(0,0,0,(region===1?1.55:1.03)*size,.008,.84*size,0x120f20,11);
      }
      [shore,quarry,grove,basin][region](small);
    }
  }
  return {blocks,title,region,variant};
}

// Matrix and colour buffers never change in the render loop. Time drives the
// local piston stroke, bob, wingbeats and wind, with no integrator or timers.
export function mountDistrict(T,i,stage){
  const {blocks,title,region,variant}=districtPlan(stage);
  const geo=new T.BoxGeometry(1,1,1);
  geo.setAttribute('action',new T.InstancedBufferAttribute(
    Float32Array.from(blocks.flatMap(b=>[b.motion,b.phase])),2));
  const uniforms={clock:{value:0},activeCue:{value:0},driftOn:{value:0},safeGlow:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:true,toneMapped:false,forceSinglePass:true,
    vertexShader:`
      attribute vec2 action;
      uniform float clock,activeCue,driftOn,safeGlow;
      varying vec3 tone;
      varying vec2 corner;
      varying float contact;
      void main(){
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(instanceMatrix)*normal);
        float bright=.57+.26*max(n.y,0.)+.41*max(dot(n,vec3(-.63,.72,.27)),0.);
        float m=action.x, phase=action.y, t=clock;
        float sway=sin(1.8*t+phase);
        float light=0.;
        if(m==1.||m==3.){
          // Keep the entire boat rigid, even its signal lamp.
          #if DISTRICT == 0
            p.y+=.037*sway;
          #endif
          if(m==3.)light=.50+.36*sin(2.9*t+phase);
        }else if(m==2.){
          float phaseWave=sin(3.1*t+phase);
          p.xz+=.058*phaseWave*normalize(p.xz);
          bright*=.8+.3*phaseWave;
        }else if(m==4.){
          p.y+=.041*sin(6.1*t+phase)*(1.-activeCue);
        }else if(m==5.){
          float f=fract(t*.53+phase);
          p.y+=(.18+.14*activeCue)*(1.-f*f)*driftOn;
          p.xz+=.073*vec2(f,sway)*driftOn;
        }else if(m==6.){
          p.x+=.023*sway;
          light=.18+.084*sway+.45*activeCue;
        }else if(m==7.){
          p.y+=.206*abs(sway);
          p.xz+=.071*vec2(cos(1.5*t+phase),sin(1.1*t+phase));
          light=1.05+.56*sway+activeCue;
        }else if(m==8.){
          p.y+=.017*sway;
          light=(.44+.17*sin(4.1*t+phase)+activeCue)*safeGlow;
        }else if(m==9.){
          float f=fract(t*.58+phase);
          p.y+=(.241+.085*activeCue)*f;
          p.xz+=.062*f*vec2(sway,sin(phase));
          light=(.89+.22*sway)*safeGlow;
        }else if(m==10.){
          p.y+=.069*sway;
          light=.09+.088*sway;
        }
        if((m==7.||m==9.)&&driftOn==0.){
          gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        corner=uv*2.-1.;
        contact=0.;
        if(m==11.){
          if(normal.y<.5){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          contact=1.;
          vec2 land=abs(p.xz);
          float rim=max(land.x,land.y)-4.;
          float bank=smoothstep(2.25,3.80,min(land.x,land.y));
          p.y=.018+bank*smoothstep(0.,1.6,rim)*(.12+.07*cos(3.*p.x+2.*p.z));
          #if DISTRICT == 1
            p.y-=.98*smoothstep(1.75,5.75,rim);
          #else
            p.y+=.23*smoothstep(1.75,5.75,rim);
          #endif
        }
        tone=instanceColor*(bright+light);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 tone;
      varying vec2 corner;
      varying float contact;
      void main(){
        float alpha=1.;
        vec2 cell=floor(corner*8.)/8.;
        float grain=fract(dot(cell,vec2(13.73,17.77)));
        float edge=max(abs(corner.x),abs(corner.y));
        vec3 rgb=tone*(.91+.15*grain-.19*step(.943,edge));
        if(contact>.5){
          alpha=.54*(1.-smoothstep(.28,1.,dot(cell,cell)));
          if(alpha<.022)discard;
        }
        gl_FragColor=vec4(rgb,alpha);
        #include <colorspace_fragment>
      }`,
    defines:{DISTRICT:region}
  });
  const mesh=new T.InstancedMesh(geo,material,blocks.length);
  mesh.name='S1 / '+title;
  mesh.userData.ownGeometry=true;
  mesh.userData.ownMaterial=true;
  mesh.userData.noCast=true;
  const transform=new T.Object3D(),color=new T.Color();
  blocks.forEach((b,k)=>{
    transform.position.set(b.x,b.y,b.z);
    transform.scale.set(b.w,b.h,b.d);
    transform.rotation.set(0,b.yaw,b.tilt,'YXZ');
    transform.updateMatrix();
    mesh.setMatrixAt(k,transform.matrix);
    mesh.setColorAt(k,color.setHex(b.color));
  });
  i.ground.add(mesh);
  function step(view,scene,time,low,showcase){
    const moving=!view.reduced&&!low&&!showcase&&!(i.pacing?.step>0);
    const air=moving&&globalThis.CORIUM_VIEW?.particles!==false;
    uniforms.clock.value=moving?Math.floor(time*15)/15:0;
    uniforms.driftOn.value=air?1:0;
    uniforms.safeGlow.value=region===3&&scene.environment?.warning ? .41 : 1;
    const kind=region===1?'fall':region===2?'bloom':'pulse';
    let response=0;
    if(region&&moving)for(const cue of scene.environment?.cues||[]){
      const age=time-cue.at;
      if(cue.type===kind&&age>=0&&age<1)response=Math.max(response,Math.sin(age*Math.PI));
    }
    uniforms.activeCue.value=response;
  }
  return {step,info:()=>({title,region,variant,instances:mesh.count,batches:1,
    clock:uniforms.clock.value,drift:!!uniforms.driftOn.value,response:uniforms.activeCue.value})};
}
