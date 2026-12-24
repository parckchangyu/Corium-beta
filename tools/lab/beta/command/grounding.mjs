// The shadow mesh already belongs to a row. Personalise its uniforms but
// retain one shared geometry, one compiled program and one existing draw.
export function contactLight(s,one){
  s=one(s,'const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,',
    'const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,\n'+
    '   uniforms:{soleL:{value:new T.Vector3()},soleR:{value:new T.Vector3()},slope:{value:new T.Vector2()}},');
  s=one(s,'vec3 delta=mat3(modelMatrix)*position;',
    'solePos=position.xz;\n       vec3 delta=mat3(modelMatrix)*position;');
  s=one(s,'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
    'gl_Position=projectionMatrix*modelViewMatrix*vec4(position+vec3(0.,dot(slope,solePos),0.),1.);');
  s=one(s,'vertexShader:`varying vec2 q;',
    'vertexShader:`varying vec2 q,solePos;uniform vec2 slope;');
  s=one(s,'fragmentShader:`varying vec2 q;',
    'fragmentShader:`varying vec2 q,solePos;uniform vec3 soleL,soleR;\n'+
    '     float underBoot(vec3 p){\n'+
    '       vec2 d=(solePos-p.xy)*vec2(1.,.72);\n'+
    '       return p.z*(1.-smoothstep(.016,.114,length(d)));\n'+
    '     }');
  s=one(s,'gl_FragColor=vec4(.025,.033,.045,.232*contact+.137*penumbra);',
    'float weight=max(underBoot(soleL),underBoot(soleR));\n'+
    '       gl_FragColor=vec4(.025,.033,.045,.232*contact+.137*penumbra+.34*weight);');
  s=one(s,'const shadow=new T.Mesh(geometry,shadowMat);',
    'const shadow=new T.Mesh(geometry,row.art.trooper?shadowMat:shadowMat.clone());');
  s=one(s,'x.shadow.removeFromParent();row.external=null;',
    'if(x.shadow.material!==shadowMat)x.shadow.material.dispose();\n   x.shadow.removeFromParent();row.external=null;');
  s=one(s,'const dissolve={value:0},bounce={value:new T.Vector3()},',
    'const ore={value:new T.Vector4(0,0,0,0)},dissolve={value:0},bounce={value:new T.Vector3()},');
  s=one(s,'shader.uniforms.groundBounce=bounce;','shader.uniforms.ore=ore;\n       shader.uniforms.groundBounce=bounce;');
  s=one(s,"shader.vertexShader='varying float groundMask,crHeight;",
    "shader.vertexShader='uniform vec4 ore;varying float veinGlow,groundMask,crHeight;");
  s=one(s,'crHeight=position.y;groundMask=1.-smoothstep(.04,.48,transformed.y);',
    'crHeight=position.y;groundMask=1.-smoothstep(.04,.48,transformed.y);\n'+
    '          veinGlow=0.;\n'+
    '          if(ore.w>0.){\n'+
    '            #if defined(STANDARD) || defined(LAMBERT) || defined(PHONG)\n'+
    '              float faced=dot(normalize(transformedNormal),mat3(viewMatrix)*ore.xyz);\n'+
    '            #else\n'+
    '              float faced=dot(normalize(mat3(modelMatrix)*normal),ore.xyz);\n'+
    '            #endif\n'+
    '            veinGlow=ore.w*max(0.,faced)*(.24+.76*(1.-smoothstep(.08,.92,transformed.y)));\n'+
    '          }');
  s=one(s,"shader.fragmentShader='uniform vec3 groundBounce,enamel;",
    "shader.fragmentShader='varying float veinGlow;uniform vec3 groundBounce,enamel;");
  s=one(s,'diffuseColor.rgb+=enamel*mask*smoothstep(.62,.98,panel)*.042;',
    'diffuseColor.rgb+=enamel*mask*smoothstep(.62,.98,panel)*.042;\n'+
    '          diffuseColor.rgb+=veinGlow*(vec3(.077,.025,.158)+vec3(.31,.09,.46)*originalPigment);');
  return one(s,'row.external={scene,skins,shadow,dissolve,bounce,drift,materials,',
    'row.external={scene,skins,shadow,dissolve,bounce,ore,drift,materials,');
}

// Resolve the scanned soles in bind space once. Feet with wide armour are
// often off-axis, so ankle position alone would leave the shadow floating.
function bindSoles(r){
  const soles=[];
  for(const name of ['left_foot','right_foot']){
    const node=r.nodes.get(name);
    for(const {mesh,bounds} of r.feet){
      const b=bounds?.[name],index=mesh.skeleton.bones.indexOf(node);
      if(index<0||!Number.isFinite(b?.ground))continue;
      const at=new T.Vector3((b.x0+b.x1)*.5,b.ground,(b.z0+b.z1)*.5);
      at.applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[index]);
      soles.push({node,at,left:name==='left_foot'});
      break;
    }
  }
  return soles;
}

function groundActor(row,e,u,current,showcase,p){
  const {shadow,polish:r,ore}=row.external;
  if(!r||!ore)return;
  const {soleL,soleR,slope}=shadow.material.uniforms;
  soleL.value.z=0;soleR.value.z=0;slope.value.set(0,0);
  shadow.position.y=.012;ore.value.set(0,0,0,0);
  if(!shadow.visible||showcase||e.preview||!row.g.visible||u.hidden||row.exit||
    globalThis.CORIUM_VIEW?.quality==='low'||!(row.g.scale.y>.01&&shadow.scale.x>.1))return;
  // The tangent plane follows the standing surface through turns. Reuse
  // the walk solve if available. Do not change the actor's contact height.
  const relief=e.surface?.standingHeight?p.footRelief||footRelief(e,row.g):null;
  const dx=relief?clamp((relief(.15,0)-relief(-.15,0))/.30,-.42,.42):0;
  const dz=relief?clamp((relief(0,.15)-relief(0,-.15))/.30,-.42,.42):0;
  slope.value.set(dx*shadow.scale.x/shadow.scale.y,dz*shadow.scale.z/shadow.scale.y);
  shadow.position.y+=dx*shadow.position.x+dz*shadow.position.z;
  const soles=r.contactSoles??=bindSoles(r);
  r.inverse.copy(row.g.matrixWorld).invert();
  for(const {node,at,left} of soles){
    const v=r.v.copy(at).applyMatrix4(node.matrixWorld).applyMatrix4(r.inverse);
    const lift=v.y-dx*v.x-dz*v.z;
    const pressure=1-smooth((lift-.014)/.111);
    const contact=left?soleL.value:soleR.value;
    contact.set((v.x-shadow.position.x)/shadow.scale.x,(v.z-shadow.position.z)/shadow.scale.z,pressure);
  }
  // Weight all nearby crystals to avoid a visible flip at the bisector.
  // This is local reflected colour, independent of combat and camera yaw.
  let x=0,z=0,total=0;
  for(const m of current.mines||[]){
    const a=m[0]-3.5-row.g.position.x,b=m[1]-3.5-row.g.position.z;
    const d2=a*a+b*b;
    if(!(d2<4))continue;
    const energy=(1-smooth((d2-.56)/3.44));
    x+=a*energy;z+=b*energy;total+=energy;
  }
  if(total>0){
    const down=-.29*total,len=Math.hypot(x,down,z);
    ore.value.set(x/len,down/len,z/len,Math.min(1,total));
  }
}

// Secondary contact only. This runs after shots, cues and tactical marks,
// on the existing strip pool. Up to five visible contacts, two strips each.
function weaponEdges(actors,paint,time){
  let budget=5;
  for(const [u,row] of actors){
    const e=u.impact;
    if(!e?.weaponId||u.hidden||!row.g.visible||row.exit||e.result==='intercept')continue;
    const r=row.g.userData.unitArt?.motionPolish?.response;
    if(r?.kind!=='contact'||r.at!==e.at)continue;
    const t=(time-e.at)/(e.result==='predicted'?.264:.186);
    if(!(t>=0&&t<1))continue;
    const dx=e.sx-e.x,dz=e.sy-e.y,len=Math.hypot(dx,dz);
    if(!(len>.01&&Number.isFinite(len)))continue;
    const ax=dx/len,az=dz/len,q=1-(1-t)**2;
    const tint=e.result==='graze'?resultTints.graze:e.result==='predicted'?0xffa9df:0xffdda2;
    const alpha=.89*(1-t*t),w=.052*(1-.55*t);
    const root=paint.point(e.x,e.y,.465);
    const at=(along,across,lift)=>shift(root,ax*along+az*across,lift,az*along-ax*across);
    const line=(a,b,size=1,rise=0,bend=0,ink=tint)=>
      stroke(paint.ribbon,a,b,w*size,ink,alpha,rise,ax*bend,az*bend);
    const side=r.edge,kind=r.weapon;
    if(kind==='sweep'){
      line(at(.17,side*(q*.30-.31),-.19+.13*q),at(.20,side*(.11+.32*q),.06+.16*q),1.15,.038,.11);
      line(at(.20,side*(q*.35-.19),-.22+.17*q),at(.20,side*(.12+.25*q),.09*q),.55,.024,.066);
    }else if(kind==='slam'||kind==='lob'){
      for(const s of sides){
        line(at(.12,s*.081,-.36),at(.096,s*(.22+.25*q),-.36-.018*q),1.18,.066*(1-q),.062);
      }
    }else if(kind==='thrust'||kind==='pole'){
      line(at(.16+.12*q,0,0),at(.34+.25*q,0,.066*q),1.16,.014);
      line(at(.18+.15*q,.04*side,.014),at(.24+.25*q,.089*side,.14*q),.64);
    }else if(kind==='spell'){
      for(const s of sides){
        line(at(.18,s*(.25-.08*q),-.22+.37*q),at(.26,s*.22,.01+.35*q),.88,.041,.083,0x89ffdb);
      }
    }else if(kind==='shield'||kind==='close'){
      const d=kind==='shield'?.31:.2;
      line(at(.17,-d,-.08+.12*q),at(.17,d,-.08+.12*q),1.23,.12,.14*q);
    }else{
      const span=kind==='aim'?.38:kind==='bow'?.19:.265;
      for(const s of sides){
        line(at(.19,s*.046,.045),at(.25+q*span*.5,s*(.068+span*q),s*side*.23*q+.075),.84,.031);
      }
    }
    if(!--budget)return;
  }
}

export function lightField(s,one){
  const actor='  function worldFoot(e,p,lane=null){',field='  function field(state,time,paint,actors){';
  s=one(s,actor,bindSoles.toString()+'\n'+groundActor.toString()+'\n'+actor);
  const visible='if(row.external?.shadow)row.external.shadow.visible=!(row.g.userData.dropHeight>.08||row.appearance?.size<.3);';
  s=one(s,visible,visible+'\n      if(row.external?.polish)groundActor(row,e,u,current,showcase,p);');
  s=one(s,field,weaponEdges.toString()+'\n'+field);
  s=one(s,'Object.freeze({articulate,pose,shot,props,field})','Object.freeze({articulate,pose,shot,props,field,weaponEdges})');
  return one(s,'    i.trails.end();',
    '    if(!e.preview&&!showcase&&!low&&!e.reduced&&paint.particles&&paint.ribbon&&current.phase===\'action\')\n'+
    '      globalThis.CoriumBattleArt?.weaponEdges(i.actorsByUnit,paint,time);\n    i.trails.end();');
}
