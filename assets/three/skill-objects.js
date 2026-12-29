export {crewTraffic,crewAwareness} from './crew-motion.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {makeSquire,poseSquire} from './monarch-squire.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
import {finishField} from './field-finish.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {returnPath} from './field-finish.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
import {drawImpacts} from './impact-art.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
import {restCycle,mineBeat,crewReaction} from './crew-motion.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
import {fitting} from './armament.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
import {stageArrivals} from './deployment.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
export {flight} from './deployment.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';
import {sculpture,surface} from './skill-sculptures.js?rev=751dd88d307ce210188cd84eeefbde800b72ea05';

// Camera-facing, depth-tested falloff within the same instance pool. A
// feathered flash never occludes an entire tile with a solid crystal face.
const lights={ivoryFlash:0xe6f5ff,contactRed:0xff5252,rupture:0xff87cf,sunburst:0xff842c,frost:0x51cfff,pollen:0x4cf5a6,gilt:0xffc447,
  signal:0xff3e24,ash:0x494459,veil:0xb4a18c};
function atmosphere(T,name){
 const smoke=name==='ash'||name==='veil';
 const geometry=new T.PlaneGeometry(2,2);
 const material=new T.ShaderMaterial({
   uniforms:{tint:{value:new T.Color(lights[name])},haze:{value:smoke?1:0}},
   transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
   blending:smoke?T.NormalBlending:T.CustomBlending,
   blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
   blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
   vertexShader:`
     varying vec2 uvLocal;
     varying float alpha;
     void main(){
       vec4 v=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
       vec2 size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
       v.xy+=position.xy*size;
       uvLocal=position.xy;
       alpha=clamp(length(instanceMatrix[2].xyz),0.,1.);
       gl_Position=projectionMatrix*v;
     }`,
   fragmentShader:`
     uniform vec3 tint;
     uniform float haze;
     varying vec2 uvLocal;
     varying float alpha;
     void main(){
       vec2 q=uvLocal;
       float r=dot(q,q);
       float grain=sin(11.*q.x+sin(9.*q.y))*sin(9.*q.y-4.*q.x);
       float cloud=1.-smoothstep(.12,1.,r*(1.13+.26*grain));
       float glow=exp(-5.6*r)*(1.-smoothstep(.48,1.,r));
       float core=exp(-24.*r);
       vec3 c=mix(mix(tint,vec3(1.,.97,.84),core),tint*(.93+.16*grain-.31*q.y),haze);
       gl_FragColor=vec4(c,alpha*mix(glow,cloud,haze));
       #include <colorspace_fragment>
     }`
 });
 return {geometry,material};
}

// One draw per moving part type, including repeated links, petals and debris.
// Geometry and instance buffers belong to this view (field or skill theatre).
function royalCells(scene,walker){
  const tiles=new Map();
  const priority=m=>m.kind==='standard'?3:m.follow||m.kind&&m.kind!=='move'?2:1;
  for(const m of scene.royalMarks||[]){
    if(!(m.round<=scene.round)||!Number.isInteger(m.x)||!Number.isInteger(m.y)||
        m.x<0||m.x>=(scene.boardSize??8)||m.y<0||m.y>=(scene.boardSize??8))continue;
    if(walker&&(m.side!==walker.side||m.owner===walker.id))continue;
    const k=m.side*128+m.y*10+m.x,old=tiles.get(k);
    if(!old||priority(m)>priority(old))tiles.set(k,m);
  }
  return tiles;
}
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
export function createSkillObjects(T,group){
  const royalColors=["#39f2da","#ffcb51","#c68aff"].map(hex=>new T.Color(hex));
  const meshes=new Map(),maps=new Map(),tmp=new T.Object3D(),seen=new WeakMap(),returns=new Set();
  const ray=new T.Raycaster();
  function put(name,p,size=1,yaw=0,pitch=0,roll=0,tint=null){
    if(!size)return;
    let m=meshes.get(name);
    if(!m&&(name==='royalTrail'||name==='royalRival'))m=royalStamp(T,name==='royalRival');
    else if(!m&&Object.hasOwn(lights,name)){
      const {geometry,material}=atmosphere(T,name);
      m=new T.InstancedMesh(geometry,material,256);
      m.renderOrder=name==='ash'||name==='veil'?3:4;
    }else if(!m){
      const opacity=({warningCell:.54,vapor:.49,shadow:.26,shell:.23,dust:.46,soot:.75,feather:.76})[name]??1;
      const finish=name==='cinderChip'?null:['leafChip','heart','root','earth','bud','petal','sprig'].includes(name)?'wood':
        name==='plasma'?'plasma':['flare','fire','jet'].includes(name)?'fire':['stone','rock','dust','soot','slab'].includes(name)?'rock':
        ['exhaust','vapor','sigil','rosette','shadow','warningCell','warningCorners','reticle','shell','rib','feather'].includes(name)?null:'metal';
      if(finish&&!maps.has(finish))maps.set(finish,surface(T,finish));
      const props={map:maps.get(finish)??null,vertexColors:true,side:T.DoubleSide,opacity,transparent:opacity<1,depthWrite:opacity===1};
      const lit=['cinderChip','exhaust','sigil','rosette','shadow','flare','plasma','jet','fire','rib','feather','shell','warningCell','warningCorners','reticle'].includes(name);
      const material=lit?new T.MeshBasicMaterial({...props,toneMapped:false}):
        new T.MeshStandardMaterial({...props,flatShading:true,roughness:.69,metalness:.12});
      material.forceSinglePass=true;
      const count=['vapor','rock','dust','link','slab','flare','plasma','soot','sprig','feather','shell','rib'].includes(name)?256:96;
      m=new T.InstancedMesh(sculpture(T,name),material,tint!=null?128:count);
      if(tint!=null){
        // Keep the existing woven crest and its shading, tinting only
        // the bright metal and stitching using the same instance colour.
        const c=m.geometry.attributes.color;
        for(let j=0;j<c.count;j++){
          const value=Math.max(c.getX(j),c.getY(j),c.getZ(j));
          c.setXYZ(j,value,value,value);
        }
      }
    }
    if(!meshes.has(name)){
      m.name='skill:'+name;m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      meshes.set(name,m);group.add(m);
    }
    if(m.count===m.instanceMatrix.count)return;
    tmp.position.copy(p);tmp.rotation.set(pitch,yaw,roll,'YXZ');
    if(Array.isArray(size))tmp.scale.set(...size);else tmp.scale.setScalar(size);
    if(tint!=null)m.setColorAt(m.count,royalColors[tint]||royalColors[0]);
    tmp.updateMatrix();m.setMatrixAt(m.count++,tmp.matrix);
  }
  return {
    crowding:effectCrowding,
    clearArrivals(){returns.clear()},
    draw(state,time,paint,actors){
      for(const m of meshes.values())m.count=0;
      // Depth-test the entire warning against the terrain, bodies and mines.
      // One slow contraction marks the final approach. No periodic flashing.
      for(const strike of state.wings||[]){
        const left=strike.at-time;
        if(left<=0||left>2.001)continue;
        const r=paint.reduced?1:.50+.56*Math.min(1,left/.94);
        for(const p of strike.tiles){
          put('warningCell',paint.point(p.x,p.y,.024),1);
          put('warningCorners',paint.point(p.x,p.y,.046),r);
        }
      }
      drawImpacts(state,time,paint,put,actors);
      stageSkills(state,time,paint,actors,put,seen);
      stageArrivals(time,paint,actors,put,returns);
      finishField(state,time,paint,actors,put);
      globalThis.CoriumBattleArt?.props(state,time,paint,actors,put);
      if(!paint.reduced&&actors)for(const [unit,row] of actors){
        if(!row.g?.visible||unit.live===false||unit.hp<=0)continue;
        const info=row.g.userData.unitArt;
        if(row.squire)standby(unit,row,time,put);
        if(row.mineClock?.vein&&unit.mode==='mining'&&
            (row.monarch?!crewReaction(unit,time,false):info.motion==='mine'))
          extract(unit,row,time,paint,put,ray);
        else if(!row.monarch&&info.motion==='idle'&&info.motionPolish?.phase==='idle'&&info.id?.startsWith('M'))
          standby(unit,row,time,put);
      }
      for(const m of meshes.values()){
        m.visible=m.count>0;
        if(m.visible){
          m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);
          m.instanceMatrix.needsUpdate=true;
          if(m.instanceColor)m.instanceColor.needsUpdate=true;
        }
      }
    },
    info(){return Object.fromEntries([...meshes].filter(([,m])=>m.count).map(([k,m])=>[k,m.count]))},
    dispose(){returns.clear();for(const m of meshes.values()){group.remove(m);m.dispose();m.geometry.dispose();m.material.dispose()}meshes.clear();for(const map of maps.values())map.dispose();maps.clear()}
  };
}

const {sin,cos,PI}=Math,TAU=2*PI,clamp=x=>Math.max(0,Math.min(x,1));
const ease=t=>1-(1-clamp(t))**3, smooth=t=>clamp(t)**2*(3-2*clamp(t));
const ice=0x81eaff,amber=0xffbd4a,jade=0x91ffbf,red=0xff6040;
const sidePair=[-1,1],valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);

// Measure overlap once in board space. Only actual releases, contacts and
// visible passive events contribute. A reserved target or a hidden mine must
// never dim another player's effects. Ignore the damage receipt of an action
// here: it shares that action's contact and keeps its own result silhouette.
const privateTrap=c=>(c.effect==='trap'||c.id==='SB02'||c.effect==='snare'||c.id==='FA05')&&c.side&&c.phase!=='impact';
export function effectCrowding(state,time,reduced,shots){
  if(reduced)return null;
  const events=[];
  for(const c of state.skillCues||[]){
    if((c.phase!=='release'&&c.phase!=='impact')||privateTrap(c)||!valid(c))continue;
    const t=(time-c.at)/(c.phase==='impact'?.76:c.id==='C09'?.36:.53);
    if(t>=0&&t<1)events.push({cue:c,x:c.x,y:c.y,weight:1-smooth(t),load:0});
  }
  for(const c of state.passiveCues||[]){
    const t=(time-c.at)/.66;
    if(t>=0&&t<1&&valid(c))events.push({cue:c,x:c.x,y:c.y,weight:.26*(1-t),load:0});
  }
  for(const sh of shots||[]){
    if(sh.life>0&&Number.isFinite(sh.tx)&&Number.isFinite(sh.ty))
      events.push({cue:sh,x:sh.tx,y:sh.ty,weight:clamp(sh.life/(sh.duration||.35)),load:0});
  }
  if(events.length<2)return null;
  // At one cell only the outer fringes meet. Beyond the diagonal each
  // exchange keeps its own light budget, regardless of camera angle.
  const density=new Map();
  // Each pair shares one distance. Earlier neighbours have already added
  // their weight to a.load, so both sums stay in the original cue order.
  for(let i=0;i<events.length;i++){
    const a=events[i];
    let load=a.load;
    for(let j=i+1;j<events.length;j++){
      const b=events[j],d2=(a.x-b.x)**2+(a.y-b.y)**2;
      if(d2>=2)continue;
      const overlap=(1-.5*d2)**2;
      load+=b.weight*overlap;
      b.load+=a.weight*overlap;
    }
    if(load>0)density.set(a.cue,load/(.75+load));
  }
  return density;
}
// Locate surface points in bind space once per shared mesh. Sampling the
// actual deformed vertices keeps the tiny lights depth-tested against armour.
const lamps=new WeakMap();
function standby(u,row,t,put){
  const {g,body,squire}=row,id=g.userData.unitArt.id;
  const {core,lens}=restCycle(id,u,t);
  const glow=(pos,r,f,hue)=>{
    if(f<.01)return;
    put(hue,pos,[r,r*.85,f*.68]);
    put(hue,pos,[r*.67,r*.18,f]);
  };
  if(squire){
    const moving=['walk','haul'].includes(g.userData.unitArt.motion);
    const eye=squire.eye.getWorldPosition(g.position.clone());
    glow(eye,.07,.24+core*.56,'gilt');
    for(const [j,wing] of squire.wings.entries()){
      const loc=(x,y,z)=>wing.localToWorld(g.position.clone().set((j?1:-1)*x,y,z));
      glow(loc(.081,-.151,-.054),.067,.32+core*.24,'frost');
      glow(loc(.085,-.047,-.29),moving?.11:.068,(moving?.48:.15)+lens*.4,u.side?'sunburst':'frost');
    }
    put('shadow',g.localToWorld(g.position.clone().set(0,.012,0)),[.207,.1,.173]);
    return;
  }
  const mesh=row.external?.polish?.feet[0]?.mesh;
  if(!mesh)return;
  const geo=mesh.geometry;
  let slots=lamps.get(geo);
  if(!slots){
    const {position:p,skinWeight:w,skinIndex:b}=geo.attributes;
    const bones=mesh.skeleton.bones;
    slots=[[.724,1,'chest'],[.895,1,'head'],[.709,-1,'chest']].map(([h,side,key])=>{
      let index=-1,best=Infinity;
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),y=p.getY(j)-h,z=p.getZ(j)*side;
        if(z<.036||z>.26||Math.abs(x)>.065||Math.abs(y)>.1)continue;
        const cost=2*x*x+y*y-.025*z;
        if(cost>=best)continue;
        for(let k=4*j;k<4*j+4;k++)if(w.array[k]>.51&&bones[b.array[k]].name===key){
          best=cost;index=j;break;
        }
      }
      return index;
    });
    lamps.set(geo,slots);
  }
  slots.forEach((index,i)=>{
    if(index<0)return;
    const v=mesh.getVertexPosition(index,g.position.clone());
    v.z+=(i===2?-1:1)*.012;
    glow(mesh.localToWorld(v),i===1?.113:.143,i===1?lens:.09+.91*core,i===1?'frost':'gilt');
  });
}

// Solve the nearest visible crystal face, not a fixed fraction of a grid cell.
// Each worker has its own ray, even when multiple lanes share the same tile.
function extract(u,row,time,paint,put,ray){
  const {mineClock:clock,g,monarch}=row,ore=clock.vein;
  const socket=monarch?row.squire?.socket.getWorldPosition(g.position.clone()):
    row.external?.joints?.get('right_hand')?.getWorldPosition(g.position.clone());
  if(!socket)return;
  const {i,phase,draw,hit,pull}=mineBeat(u,time,clock);
  const big=ore.userData.mineTier==='large';
  const centre=ore.getWorldPosition(g.position.clone());
  centre.y+=big?.32:.19;
  const axis=centre.clone().sub(socket).normalize(),side=axis.clone().set(axis.z,0,-axis.x).normalize();
  const lane=((u.variant||0)%3-1)*(big?.061:.024);
  centre.addScaledVector(side,lane);centre.y+=[0,-.025,.042,.019][i];
  ore.updateWorldMatrix(true,true);
  ray.set(socket,centre.clone().sub(socket).normalize());
  const face=ray.intersectObjects(ore.children.filter(o=>o.userData.vein),false)[0]?.point;
  if(!face)return;
  if(!row.oreMark||row.oreMark.at!==u.chippedAt||row.oreMark.mine!==u.mine)
    row.oreMark={point:face.clone(),at:u.chippedAt,mine:u.mine};
  const id=g.userData.unitArt.id;
  const [head,hue,spin]=monarch?['oreCrown','gilt',7]:id==='T-astra'?['oreLeaf','pollen',-2]:
    id==='T-black_comet'?['oreJaw','sunburst',0]:['oreAuger','frost',24];
  const range=face.distanceTo(socket),base=Math.min(.8,.265/Math.max(.01,range));
  const tip=socket.clone().lerp(face,base+(1-base)*hit);
  tip.addScaledVector(side,([-.079,.096,.012,-.107][i]*draw+.055*pull)*(1-hit));
  tip.y+=(draw*[.138,.052,.216,.085][i]-.046*pull)*(1-hit);
  const dir=tip.clone().sub(socket),len=dir.length();
  if(len<.01)return;
  dir.normalize();
  const yaw=Math.atan2(dir.x,dir.z),pitch=-Math.asin(Math.max(-1,Math.min(1,dir.y)));
  const s=Math.min(1,len/.255);
  put('oreCuff',socket,s,yaw,pitch);
  put('oreSlide',socket.clone().addScaledVector(dir,.095*s),[s,s,len-.173*s],yaw,pitch);
  put(head,tip,s,yaw,pitch,spin*clock.cycles);
  const age=phase-clock.contact;
  if(paint.particles){
    const lamp=tip.clone().addScaledVector(dir,-.109*s);
    put(hue,lamp,[.074,.073,.25+.47*draw]);
  }
  if(age>=0&&age<.18&&paint.particles){
    const f=1-smooth(age/.18);
    put(hue,tip,[.235,.205,f]);put(hue,tip,[.314,.046,f]);
    if(age<.07)put('veil',tip,[.15,.115,.43*f]);
  }
}
function offset(p,x,y,z){const q=p.clone();q.x+=x;q.y+=y;q.z+=z;return q}
const lift=(p,y)=>offset(p,0,y,0),radial=(p,a,r,h)=>offset(p,sin(a)*r,h,cos(a)*r);
const around=(n,fn)=>{for(let j=0;j<n;j++)fn(j*TAU/n,j)};
const active=(v,state,t)=>v.expiresRound!=null?state.round<v.expiresRound:v.until>t;

// Zones and live statuses own persistent models. Cues are only one-shot
// animation events and may have already aged out of the battle's short queue.

function skillTravel(age){
  const u=clamp(age/.28),r=.09;
  return u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)**2/(2*r*(1-r)):(u-r*.5)/(1-r);
}
function skillBank(id,v){
  return (id==='SA02'?.456:id==='FB03'?.173:.078)*Math.sin(Math.PI*v);
}
export function stageSkills(state,time,paint,actors,put,seen){
  const {point,reduced,particles,pulse,spark,ribbon}=paint;
  const motion=!reduced,detail=motion&&particles,clock=motion?time:0;
  const cues=state.skillCues||[],floor=p=>point(p.x,p.y,.027);
  const ageOf=o=>{
    const start=seen.get(o);
    if(start==null||start>time){seen.set(o,time);return 0}
    return time-start;
  };
  const grow=(age,span)=>motion?.08+.92*ease(age/span):1;
  const shadow=(p,r)=>put('shadow',p,r);
  // Latch a world point on release. The caster can immediately turn, leave
  // the field or begin a new order without steering a prop that is in flight.
  const caster=c=>state.captains?.find(u=>u.side===c.side&&u.live!==false&&
    (c.caster!=null?u.deployment===c.caster:u.x===c.src?.x&&u.y===c.src?.y));
  const grip=(unit,free=true)=>{
    const actor=unit&&actors?.get(unit),rig=actor?.external?.polish;
    if(!rig||actor.g.visible===false)return null;
    const hand=fitting(rig.id,0).hand*(free?-1:1);
    const wrist=rig.nodes.get(hand<0?'right_hand':'left_hand');
    return wrist?.getWorldPosition(actor.g.position.clone())??null;
  };
  function origin(key,actor,base,free=true){
    const previous=seen.get(key);
    if(previous?.point&&previous.at<=time)return previous.point;
    const at=grip(actor,free)||base;
    seen.set(key,{at:time,point:at});
    return at;
  }
  const shine=(key,p,r,o=1)=>{if(detail&&r>.001&&o>.001)put(key,p,[r,r,o])};
  function debris(p,t,r){
    if(!detail||t>=1)return;
    around(10,(a,j)=>{
      const v=clamp(t*(1+.19*sin(j*37)));
      put('rock',radial(p,a+.24,r*(.25+.7*v),4*v*(1-v)*(.19+.27*(j%3))),
          (.049+.028*sin(j*9))*(1-v*v),a+8*v,5*v);
    });
  }
  function wall(p,age){
    const k=grow(age,.24);
    shadow(p,.49*k);put('earth',p,[k,k,k]);
    around(5,(a,j)=>{
      const h=grow(age-j*.046,.43),r=.75+.21*sin(j*13+1);
      put('root',lift(p,-.16*(1-h)),[.78+.22*h,h*r,.78+.22*h],a+.29*(1-h),.09*cos(j*3));
    });
    put('heart',p,grow(age-.16,.48),-.61);
    if(detail&&age<.9){
      shine('pollen',lift(p,.18+.58*ease(age/.76)),.44,.82*sin(PI*age/.9));
      around(5,(a,j)=>put('veil',radial(p,a,.31+.29*ease(age/.9),.06+.052*sin(a)),[.27,.16,.58*sin(PI*age/.9)]));
    }
    if(age<.73){
      debris(p,age/.73,.65);
      if(detail)around(6,(a,j)=>put('sprig',radial(p,a,.47*age,.22+sin(age*4)*(.51+j*.08)),sin(PI*age/.73),a+age*4,age*3));
    }
  }
  function burst(p,age,r,blue,overlap){
    const t=age/.76,q=ease(t),col=blue?ice:amber,heat=blue?'plasma':'flare';
    const hue=blue?'frost':'sunburst';
    // Keep the full ground footprint and the first contact. Narrow the
    // airborne light and open gaps between smoke plumes for nearby actors.
    const glow=1-.72*overlap,body=1-.43*overlap;
    const fringe=1-smooth((overlap-.18)/.34);
    pulse(lift(p,.036),col,.11+r*q,.71*(1-t));
    if(!motion)return;
    const core=1-smooth(t/.45);
    if(core>0){
      const a=lift(p,.19+q*.21),w=r*(.45+.36*ease(t/.19));
      put(hue,a,[1.9*w*body,1.4*w*body,core*glow]);
      put(hue,a,[w*1.92,w*.16,core*.89*glow]);
      put(heat,a,[.147*r*core*body,.226*r*core*body,.147*r*core*body],q);
    }
    if(blue){
      if(t<.43)put('frost',lift(p,.65),[.44*r*body,1.25*r,(1-smooth(t/.43))*.93*glow]);
      if(detail&&t<.54)around(5,(a,j)=>{
        if(j%2&&!fringe)return;
        const size=.75+.25*sin(j*13);
        ribbon(u=>radial(p,a+.84*u,.11+.21*sin(u*PI)*q,.034+u*size*(1.48-t*1.61)),.088*(1-t)*body,ice,.86*(1-t/.54)*(j%2?fringe:body));
      });
    }
    if(detail){
      // Lit dust lifts at the expanding rim. The last fragments cool and
      // settle well after the flash instead of popping out with the core.
      const front=ease(t/.62),warm=1-smooth((t-.07)/.67);
      if(warm>0)put(hue,lift(p,.068),[r*(.66+.77*front),.18*r,warm*.63*glow]);
      around(8,(a,j)=>{
        const visibility=j%2?fringe:body;
        if(!visibility)return;
        const k=clamp((t-j*.012)/(.75+.045*(j%4)));
        if(k<=0||k>=1)return;
        const h=sin(PI*k),at=radial(p,a+.16*k,r*(.16+(.59+.17*sin(j*4))*ease(k)),.048+r*(.19+.071*(j%5))*h);
        const s=(1-k*k)*r*visibility;
        put(hue,at,[.082*s,.146*s,.71*(1-k)]);
        put('soot',at,.036*s,a+8*k,5*k);
        if(k>.52)put('ash',lift(at,.044),[.143*r,.16*r,.33*h*visibility*glow]);
      });
      const peels=1-smooth(t/.67);
      if(peels>0)around(7,(a,j)=>{
        const visibility=j%2?fringe:body;
        if(!visibility)return;
        const k=.76+.23*sin(j*13);
        const flight=x=>radial(p,a+.118*x,r*(.096+x*.81)*k,.098+4*x*(1-x)*(.23+.33*k));
        const f=clamp(t*(1.36+.3*k));
        ribbon(u=>flight(f*(.52+.48*u)),.027*peels,col,peels*visibility);
        spark(flight(f),blue?ice:0xffe781,.038*peels,peels*visibility);
      });
    }
    around(detail?9:4,(a,j)=>{
      const visibility=detail&&j%2?fringe:body;
      if(!visibility)return;
      const u=clamp((t-.027*(j%4))/(.53+.047*(j%3)));
      const rise=sin(PI*u),random=.76+.24*sin(j*7+.42);
      const front=radial(p,a+.24+u*.23,r*(.08+(.57-.24*blue)*ease(u))*random,
        .13+(.26+.19*blue)*ease(u)+.17*rise*cos(41*j));
      if(u>0&&u<1){
        const s=r*rise*random*(blue?.116:.161)*visibility;
        put(heat,front,[s,s*(blue?1.77:1.16),s],a+u*3,u*4);
        if(detail)put(hue,front,[s*2.7,s*2.8,.79*rise*glow]);
      }
      if(!detail)return;
      const v=clamp((t-.083-.036*(j%4))/.809),size=r*sin(PI*v)*random;
      if(v>0&&v<1){
        const smoke=radial(p,a+.15+.32*v,(blue?.35:.61)*r*ease(v),.164+v*(.44+.45*random));
        put('ash',smoke,[size*.377,size*.32,(blue?.34:.64)*glow*visibility]);
        put('soot',smoke,size*(blue?.063:.096)*visibility,a,v*2);
      }
      const drift=ease(t/.87);
      if(drift<1)put('veil',radial(p,a,.75*r*drift,.085+.06*drift),
        [.32*r,.157*r,sin(PI*t/.87)*.45*glow*visibility]);
    });
    debris(p,t,r);
  }

  function chime(p,tilt,size){
    const pivot=lift(p,1.13);
    put('bell',pivot,size,.32,.22*tilt,tilt);
    put('clapper',pivot,size,.32,0,-tilt*.62);
  }
  for(const z of state.zones||[]){
    if(!valid(z)||!active(z,state,time))continue;
    const side=z.side??z.source?.side;
    if((z.effect==='trap'||z.effect==='snare')&&side)continue;
    const p=floor(z),duration=z.s?.duration;
    const start=z.createdAt??(z.until-duration);
    const age=Number.isFinite(start)?Math.max(0,time-start):ageOf(z);
    const t=duration>0?clamp(age/duration):1;
    switch(z.effect){
    case 'flash':
    case 'fuse':{
      const attached=z.effect==='fuse',host=attached&&valid(z.host)&&z.host.live?z.host:null;
      const tile=host||z,center=floor(tile),ink=attached?red:ice;
      for(const cell of paint.dangerCells?.(tile,z.s?.radius??1)||[tile]){
        const at=floor(cell);
        if(side)put('warningCell',at,.95);
        put('warningCorners',lift(at,.025),motion?.94-.27*t:.93);
      }
      const head=host&&actors?.get(host)?.g;
      const goal=host?radial(head?.position||center,head?.rotation?.y??0,.317,.61):lift(center,.157);
      const from=origin(z,z.source,lift(valid(z.source)?floor(z.source):center,.53));
      const travel=motion?clamp(age/(attached?.22:.29)):1;
      const arc=f=>lift(from.clone().lerp(goal,f),(attached?1.68:2.9)*f*(1-f));
      const at=arc(travel);
      if(detail&&travel<1)ribbon(v=>arc(Math.max(0,travel-.37*(1-v))),.051,ink,.84);
      if(attached){
        // Lit end of the fuse burns towards its socket, never a strobe.
        put('bomb',at,.74,.16+travel*PI,0,-.17);
        const tip=lift(at,.129+.216*(1-t));
        paint.beam(lift(at,.128),tip,amber,.019,.92);
        shine('sunburst',tip,.142+.05*t,.86);
        put('cinder',tip,1.36,.7);
      }else{
        put('beacon',at,1.23,travel*PI,.4*sin(PI*travel));
        shine('frost',lift(at,.19),.15+.19*t,.47+.41*t);
      }
      pulse(lift(center,.053),ink,.44,.63);
      const countdown=motion?.44-.34*t:.26;
      around(4,a=>put('reticle',radial(center,a,countdown,.082),.84,a+PI));
      break;
    }
    case 'snare':{
      const v=grow(age,.27);
      shadow(p,.31*v);
      put('sigil',lift(p,.029),v*.81);
      around(4,a=>{
        put('root',p,[v*.71,v*.27,v*.71],a+.22);
        put('sprig',radial(p,a,.19,.08),.94*v,a,-.34);
      });
      shine('pollen',lift(p,.17),.18,.39+.12*sin(clock*3));
      break;
    }
    case 'wall':
      if(!state.wallCells||state.wallCells.has(z.y*(state.boardSize??8)+z.x))wall(p,age);
      break;
    case 'bomb':{
      const cue=cues.findLast(c=>c.phase==='release'&&c.id==='FB02'&&c.side===side&&c.x===z.x&&c.y===z.y&&c.at<=time);
      const fallback=valid(cue?.src)?lift(floor(cue.src),.57):lift(p,.57);
      const a=origin(z,actors?.has(z.source)?z.source:cue&&caster(cue),fallback);
      const travel=f=>lift(a.clone().lerp(lift(p,.21),f),(2.36+Math.min(.62,a.distanceTo(p)*.21))*f*(1-f));
      const v=motion?clamp(t/.69):1,bounce=motion&&v===1?Math.abs(sin((t-.69)*19))*(1-t)*.52:0;
      const at=lift(travel(v),bounce);
      shadow(p,.236);
      put('bomb',at,.49+.51*ease(v*2),.34+v*1.67,.87*sin(PI*v),-v*TAU-.21-bounce*4);
      if(detail){
        const tip=lift(at,.202);
        shine('sunburst',tip,.142+.053*sin(v*17),.82);
        if(t>.69)put('veil',lift(p,.065),[.33,.105,(1-t)*1.45]);
      }
      if(v<1&&detail)ribbon(f=>travel(Math.max(0,v-.25+f*.25)),.066,amber,.69);
      if(motion&&v===1)spark(lift(at,.26),red,.046+(motion?.024*sin(t*53):0),.92);
      break;
    }
    case 'trap':
      shadow(p,.308);put('mine',lift(p,.096),grow(age,.19),.17);
      shine('signal',lift(p,.222),.113+.03*sin(clock*7),.76);
      if(detail&&age<.27)around(4,a=>put('dust',radial(p,a,.22+.17*ease(age/.27),.04),.075*sin(PI*age/.27),a));
      break;
    case 'orbital':{
      const r=z.s?.radius||1;
      around(4,a=>put('beacon',radial(p,a,r*.79,0),grow(age,.12),a+PI));
      const f=motion?smooth((t-.56)/.44):1;
      if(detail)around(4,a=>{
        const at=radial(p,a,r*.79,.19);
        shine('signal',at,.107+.055*sin(t*20),.83);
        if(t<.89)ribbon(v=>at.clone().lerp(lift(p,.055),v*(.31+.6*t)),.018,red,.61);
      });
      if(f>0){
        const at=lift(p,.431+2.34*(1-f));
        put('orbiter',at,1,clock*4);shine('frost',lift(at,.26),.36,.81);
        if(detail)for(const s of sidePair)ribbon(u=>radial(at,.9+s*PI/2,.1+u*.04,u*1.02+.21),.088,ice,.81);
      }
      if(detail)around(4,a=>put('reticle',radial(p,a+PI/4,.68-.51*t,.042),1,a+PI/4));
      break;
    }
    case 'grove':{
      const k=grow(age,.43);
      put('bud',p,k);shadow(p,.31*k);
      shine('pollen',lift(p,.26),.47*k,.68+.19*sin(clock*6));
      if(detail)around(3,(a,j)=>{
        const f=(age*.86+j/3)%1;
        put('sprig',radial(p,a+f*2,.22+.24*f,.29+.41*f),.59*sin(PI*f),a+f,f*3);
      });
      around(7,(a,j)=>put('petal',lift(p,.292*k),grow(age-.09,.54),a,-.23+.21*sin(clock*3+j)));
      break;
    }
    case 'bell':
      chime(p,.46*sin(t*PI*2.6)*(motion?1:0),grow(age,.2));
      shine('gilt',lift(p,.71),.49,.35+.45*t);
      if(detail)around(6,a=>put('glint',radial(p,a+.24*t,.57-.26*t,.15+.29*t),.53+.35*t,a+t));
      break;
    }
  }
  // A succession trail and a planted standard share a tile record. Remember
  // which marks came from FM01 after the short release cue disappears.
  if(state.royalMarks?.length){
    const marks=royalCells(state);
    for(const [key,m] of marks){
      const shared=marks.has(key^128),tint=m.tint??0;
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

  function equipment(u,scale){
    if(!u.activeEffects||!valid(u))return;
    const actor=actors?.get(u)?.g;
    if(actor?.visible===false)return;
    const p=actor?.position||floor(u),yaw=actor?.rotation?.y??0;
    for(const [kind,v] of Object.entries(u.activeEffects)){
      if(!v||!active(v,state,time)||(kind==='shield'&&v.strength<=0))continue;
      const age=ageOf(v),k=grow(age,.23),s=k*scale;
      switch(v.id){
      case 'FU04':
        // The tow completes in .28s; the guard remains on the rescued ally.
        around(4,a=>{
          const turn=a+PI/4;
          put('mantlet',radial(p,turn,.36*scale,.06*scale),[.79*scale,s,.74*scale],turn,-.32);
        });
        break;
      case 'FU05':{
        // A crossed sight and a short orbit, clear of the HP bar.
        const hub=lift(p,.81*scale);
        for(const dir of sidePair){
          const a=clock*1.45+dir*PI/2,tip=radial(hub,a,.382*scale,.013);
          put('glint',tip,1.33,a,.2,dir*.1);
          const tail=radial(hub,a-.69,.365*scale,.013);
          paint.beam(lift(tail,.077),lift(tip,-.077),ice,.023,.89);
          paint.beam(lift(tail,-.077),lift(tip,.077),ice,.026,.92);
        }
        break;
      }
      case 'FA05':
        around(4,a=>{
          put('root',p,[.9*scale,.44*s,.9*scale],a);
          put('sprig',radial(p,a,.23*scale,.31*s),s,a+.57);
        });
        break;
      case 'C05':{
        const cinch=motion?smooth(age/.32):1,slack=1-cinch;
        const rad=scale*(.87+.62*slack+.055*sin(PI*age*10)*slack);
        put('chain',p,[rad,scale*(1+slack*.53),rad],.28+slack*1.58);
        if(detail&&age<.5)around(4,a=>{
          const tip=radial(p,a+.28,.33*rad,.138*scale);
          shine('gilt',tip,.123,sin(PI*age/.5));
          const count=5;
          for(let i=0;i<count;i++){
            const v=i/count;
            put('link',radial(p,a+.28+slack*v,.33*rad+v*slack*.29,.109+slack*v*.32),
              (1-smooth((age-.18)/.22))*.81,a+PI/2,i%2?1.38:0);
          }
        });
        break;
      }
      case 'C07':
        around(8,(a,j)=>{
          const h=grow(age-.019*(j%4),.23),r=a+clock*.28+(1-h)*.5;
          for(const name of ['shell','rib'])put(name,p,[scale,scale*h,scale],r);
          if(detail&&age<.42)shine('frost',radial(p,r,.365*scale,h*.62*scale),.13,1-age/.42);
        });break;
      case 'C08':
        shine('sunburst',lift(p,.23*scale),.42*scale,.39+.18*sin(clock*12));
        if(detail)around(6,(a,j)=>{
          const f=(age*1.26+j/6)%1;
          put('cinder',radial(p,a+f,.26*scale,.046+.69*f),sin(PI*f)*scale,a,f);
        });
        around(4,(a,j)=>{
          const r=a+clock*1.92,sz=.72+.21*sin(clock*9+j*2.31);
          put('fire',radial(p,r,.275*scale,.09*scale),[s,s*sz,s],r,.18);
        });break;
      case 'FU01':{
        const lock=motion?ease(age/.41):1;
        for(const d of sidePair){
          const a=d*PI/2+.39+.31*sin(clock*2);
          const at=radial(p,a,(.396+.28*(1-lock))*scale,.737*scale+.05*cos(clock*4+d));
          const bank=d*(.18+.56*(1-lock)),size=s*.80;
          at.y+=.26*(1-lock)*scale;
          put('scanner',at,size,a+PI,.57,bank);
          if(detail){
            const lens=radial(at,a,-.081*size,-.058*size);
            shine('signal',lens,.118*scale,.87);
            for(const j of sidePair){
              const hub=radial(at,a+j*PI/2,.207*size,.047*size);
              put('impeller',hub,size,a+d*clock*25);
            }
            if(lock>.22)paint.beam(lens,lift(p,(.41+.14*sin(age*9))*scale),red,.006,.66);
          }
        }
        around(4,a=>put('reticle',radial(p,a+.4,(.36+.23*(1-lock))*scale,.079*scale),s,a+.4));
        break;
      }
      case 'FU02':
        around(4,a=>put('mantlet',radial(p,a+yaw,.34*scale,0),[scale,s,scale],a+yaw,-.13));break;
      case 'SB01':
        for(const d of sidePair){
          const a=yaw+d*2.05,at=radial(p,a,.286*scale,.463*scale);
          put('motor',at,s,a,-.51);
          shine('sunburst',radial(at,a,.12*s,-.22*s),.24*s,.66+.17*sin(clock*21));
          put('jet',radial(at,a,.093*s,-.156*s),[s,s*(1.09+.33*sin(clock*27+d)),s],a,-.51);
        }break;
      case 'SM01':
        put('aegis',radial(p,yaw,.351*scale,(.39+.25*(1-k))*scale),s,yaw+.67*(1-k));
        shine('gilt',radial(p,yaw,.414*scale,.421*scale),.31*scale,.31+.19*sin(clock*4));
        break;
      }
    }
  }
  for(const u of state.captains||[])if(u.live!==false)equipment(u,1);
  for(const u of state.troops||[])if(u.hp>0)equipment(u,.72);

  for(const c of cues){
    const age=time-c.at;
    if(!(age>=0&&age<.76)||!valid(c))continue;
    if(privateTrap(c))continue;
    if(c.phase==='cast'){
      const queued=state.castQueue?.findLast(x=>x.id===c.id&&x.at>time&&x.unit?.side===c.side&&
        (c.caster!=null?x.unit.deployment===c.caster:!valid(c.src)||x.unit.x===c.src.x&&x.unit.y===c.src.y));
      if(!queued||!motion)continue;
      const hand=grip(queued.unit,c.id!=='FB01');
      if(!hand)continue;
      const v=clamp(age/Math.max(.001,queued.at-c.at));
      if(c.id==='FU05')put('beacon',hand,ease(v*3),.34,0,-.21);
      else if(c.id==='FB02'||c.id==='FB05')put('bomb',hand,.49*ease(v*3),.34,0,-.21);
      else if(c.id==='FB01')put('hook',hand,.68*ease(v*3),0,.89);
      const hue=({U:'frost',B:'sunburst',A:'pollen',M:'gilt'})[c.id[1]]||'frost';
      shine(hue,hand,.166*ease(v*2),v*.78);
      if(detail&&v>.18){
        const gather=clamp((v-.18)/.82);
        around(3,(a,j)=>{
          const s=sin(PI*gather),orb=radial(hand,a+2.4*gather,.17*(1-gather),(.092+j*.014)*s);
          shine(hue,orb,.064*s,.83*s);
        });
      }
      continue;
    }
    const p=floor(c),overlap=paint.crowding?.get(c)||0;
    if(c.phase==='impact'){
      if(c.id==='SM01'&&c.riposte&&motion&&valid(c.src)&&age<.4){
        const src=floor(c.src),yaw=Math.atan2(p.x-src.x,p.z-src.z);
        const parry=1-smooth((age-.06)/.16),attack=clamp((age-.168)/.228);
        if(parry>0){
          const guard=radial(src,yaw,.34+.13*(1-parry),.42);
          // The flash is a reflection on the shield. Its arc can outlive
          // the shield itself if the blow consumed the last hit point.
          shine('gilt',guard,.39,parry*.71);
          if(detail)for(const d of sidePair)put(d>0?'wing':'wingLeft',guard,.88*parry,yaw,0,d*(.66-.51*parry));
        }
        if(attack>0&&attack<1){
          const power=1-attack,at=lift(p,.39),glow=c.inherited?'ivoryFlash':'gilt';
          shine(glow,at,.35,power*.71*(1-.52*overlap));
          if(detail&&overlap<.48)around(c.inherited?5:3,(a,j)=>{
            const chip=radial(p,a+yaw,.16+.25*ease(attack),.36+.21*sin(PI*attack)+.06*(j%2));
            put('giltChip',chip,.089*power,a+attack*3,attack*6);
          });
        }
      }
      if(c.id==='FU05'){
        const f=1-smooth(age/.29);
        shine('ivoryFlash',lift(p,.43),.58,f*.73*(1-.5*overlap));
        shine('frost',lift(p,.21),.93,f*.49);
      }
      if(c.id==='FA05')shine('pollen',lift(p,.26),.42,1-smooth(age/.53));
      if(c.id==='FB05'||c.id==='FB02'||c.id==='SB02'||c.id==='SU01')burst(p,age,c.radius||.64,c.id==='SU01',overlap);
      if(c.id==='SM02'){
        if(age<.47)chime(p,motion?-.438*cos(age*24)*(1-age/.47):0,motion?1-smooth(age/.47):1);
        shine('gilt',lift(p,.46),.84,(1-smooth(age/.59))*(1-.68*overlap));
        if(detail)for(let j=0;j<3;j++){
          const f=(age-j*.097)/.54;
          if(f>0&&f<1){
            const r=.165+.876*ease(f);
            put('resonance',lift(p,.056+.46*(1-f)**2),[r,1-f,r],j*1.26+f*.57);
          }
        }
      }
      if(c.id==='FA01'&&detail)around(7,(a,j)=>put('sprig',radial(p,a+3*age,.221+age*.59,.11+age*(.82+.56*cos(j))),sin(age*PI/.76),a,age*4));
      continue;
    }
    if(c.phase!=='release')continue;
    if(reduced&&age>.19)continue;
    const src=valid(c.src)?floor(c.src):p,end=valid(c.arrival)?floor(c.arrival):p;
    const yaw=Math.atan2(p.x-src.x,p.z-src.z),t=clamp(age/.53),q=ease(t);
    const f=motion?smooth(age/.28):1;
    if(detail&&age<.225){
      const arm=grip(caster(c),c.id!=='FB01');
      if(arm){
        const hue=({U:'frost',B:'sunburst',A:'pollen',M:'gilt'})[c.id[1]]||'frost';
        const open=ease(age/.225);
        shine(hue,arm,.174+.122*open,.79*(1-open));
      }
    }

    // A short kick at the starting foot, a separate plant at the landing.
    // The latter remains visible if the skill takes a new order immediately.
    if(detail&&overlap<.55&&(c.id==='FM05'||c.id==='FB03'||c.id==='FU04'||c.id==='SA02')){
      const swap=c.id==='SA02',tow=c.id==='FU04';
      const from=tow?p:src,to=valid(c.landing)?floor(c.landing):p;
      const aim=Math.atan2(to.x-from.x,to.z-from.z);
      const kick=age/.18,plant=(age-.228)/.218;
      if(kick<1&&!swap)for(const d of sidePair){
        const dust=radial(from,aim+PI+d*.65,.1+.26*ease(kick),.045+.036*kick);
        put('veil',dust,[.115+.075*kick,.075,.52*sin(PI*kick)]);
      }
      if(plant>0&&plant<1){
        const gain=sin(PI*plant),tint=swap?'pollen':tow?'frost':c.id==='FM05'?'gilt':'sunburst';
        for(const d of sidePair){
          const at=radial(to,aim+d*1.12,.17+.25*ease(plant),.045);
          put(tint,at,[.18,.082,gain*.68]);
          if(swap){
            const opposite=radial(src,aim+PI+d*1.12,.17+.25*ease(plant),.045);
            put('gilt',opposite,[.18,.082,gain*.66]);
          }else if(!paint.low)put('veil',at,[.141+.073*plant,.084,.45*gain]);
        }
      }
    }
    switch(c.id){
    case 'FU04':{
      if(age>.43)break;
      const landing=valid(c.landing)?floor(c.landing):end;
      const anchor=grip(caster(c))||lift(src,.48);
      const latch=lift(p.clone().lerp(landing,f),.43);
      const gain=1-smooth((age-.28)/.15);
      const at=anchor.clone().lerp(latch,gain);
      if(gain>0){
        put('hook',at,.61*gain,yaw,PI/2,.35);
        paint.beam(anchor,at,ice,.019,gain*.92);
        shine('frost',at,.18,.68*gain);
        if(detail)for(let j=1;j<5;j++)put('link',anchor.clone().lerp(at,(j-.9*f)/5),.71*gain,yaw-PI/2,j%2?PI/2:0);
      }
      break;
    }
    case 'FB03':{
      const landing=valid(c.landing)?floor(c.landing):src;
      if(motion&&c.amount>0&&age<.421){
        const reach=age/.421;
        const chip=lift(p.clone().lerp(landing,reach),.41+.29*sin(PI*reach));
        put('oreJaw',chip,1.55*sin(PI*reach),yaw+q*PI);
        shine('gilt',chip,.24,sin(PI*reach)*.72);
      }else if(!c.amount&&age<.15){
        shine('sunburst',grip(caster(c),false)||lift(src,.42),.31,.73*(1-age/.15));
      }
      break;
    }
    case 'FM05':
      if(age<.54){
        const power=1-smooth((age-.28)/.26);
        put('resonance',lift(src,.048),[.46*power,power,.46*power],PI/4);
        shine('gilt',lift(src,.12),.36,power*.38);
        if(motion)for(const d of sidePair){
          const v=skillTravel(age),wing=sin(PI*clamp(age/.382));
          const flank=radial(src.clone().lerp(p,v),yaw+d*PI/2,.19-skillBank(c.id,v)*d,.14);
          put(d>0?'wing':'wingLeft',flank,.93*wing,yaw+PI,0,d*(.62-.48*wing));
        }
      }
      break;
    case 'C01':
      if(t===1)break;
      shine('gilt',lift(p,.168),.51,1-smooth(t/.54));
      around(7,(a,j)=>{
        const s=motion?sin(PI*(.16+.84*t)):.49;
        put('slab',radial(p,a,.16+.21*q,.049*s),s*(.96+.18*sin(j)),a,-.74*s);
      });
      debris(p,t,.69);break;
    case 'C03':case 'FM02':{
      if(age>.43)break;
      const at=src.clone().lerp(p,f),s=1-smooth((age-.21)/.22);
      for(const d of sidePair){
        if(c.id==='FM02')put(d>0?'wing':'wingLeft',radial(at,yaw+d*PI/2,.16,.145),s,yaw,0,d*(.21+.65*sin(PI*f)));
        else put('shock',radial(at,yaw+d*1.2,.192,.25),s*.71,yaw,0,d*.53);
        if(detail){
          const tip=radial(at,yaw+d*1.69,.21,.21);
          ribbon(x=>lift(radial(src.clone().lerp(at,x),yaw+d*1.57,.24+.09*(1-x),0),.09+.20*x),
            .048*s,c.id==='FM02'?0xffcf55:ice,.86*s);
          shine(c.id==='FM02'?'gilt':'frost',tip,.264*s,.63);
        }
        if(detail)for(let j=0;j<4;j++){
          const u=(age-j*.052)/.263;
          if(u>0&&u<1)put('dust',radial(src.clone().lerp(p,j*.224),yaw+d*1.66,.19+.118*u,.062+u*.09),.094*sin(PI*u),u,j);
        }
      }break;
    }
    case 'C04':
      if(t<1){
        put('shock',radial(p.clone().lerp(end,f),yaw,-.14,.328),1-q*.69,yaw);
        if(detail&&f===1){
          debris(end,(age-.28)/.26,.53);
          shine('gilt',lift(end,.124),.32,1-smooth((age-.28)/.25));
        }
      }break;
    case 'C09':
      if(age<.36){
        const h=age/.36;
        if(detail&&age>.14){
          const land=clamp((age-.14)/.21);
          around(5,a=>put('veil',radial(p,yaw+a,.14+.27*land,.056),[.18,.083,.53*sin(PI*land)]));
        }
        for(const d of sidePair)for(let j=0;j<3;j++){
          const u=motion?clamp(age/.19-j*.15):1;
          put('feather',radial(src.clone().lerp(p,u),yaw+d*1.59,.17+.15*h,.11+j*.103),1-h*h,yaw+d*.29);
          if(detail)put('dust',radial(src,yaw+d*(1.43+j*.6),h*.31,.091+j*.027),.112*sin(PI*h),h*3,j);
        }
      }break;
    case 'FB01':{
      if(age>.4)break;
      const a=grip(caster(c),false)||lift(src,.47),b=lift(p.clone().lerp(end,f),.391);
      const n=Math.max(1,Math.round(a.distanceTo(b)/.099)),s=1-smooth((age-.29)/.11);
      for(let j=1;j<n;j++)put('link',lift(a.clone().lerp(b,j/n),-.062*sin(PI*j/n)),s,yaw-PI/2,j%2?1.57:0);
      put('hook',b,s,yaw,PI/2,.23+f*.46);
      break;
    }
    case 'SU02':{
      const size=grow(age,.07)*(1-smooth((age-.31)/.22));
      if(t<1){
        const base=p.clone().lerp(end,f),hub=lift(base,1.023+.126*sin(PI*f));
        put('lift',hub,size,yaw,-.21*sin(PI*f));
        if(detail)for(const d of sidePair){
          const a=yaw+d*PI/2;
          const q=radial(hub,a,.241*size,0);
          put('impeller',q,size,yaw+d*age*35);
          paint.beam(q,radial(base,a,.15,.55),ice,.009,size*.77);
        }
      }
      break;
    }
    case 'SA01':
      if(age<.59)for(let j=0;j<(detail?8:3);j++){
        const v=clamp((age-j*.025)/.407),s=sin(PI*v);
        const hand=grip(caster(c))||lift(src,.41);
        const pos=radial(lift(p,.39).lerp(hand,v),v*8+j*2,s*.145,.39*s);
        shine('pollen',pos,.13,s*.64);
        if(v>0&&v<1)put('sprig',pos,s*1.25,yaw+PI+v*3,v*4);
      }break;
    case 'SA02':
      if(detail&&t<1)for(const d of sidePair){
        const base=d>0?p:src,angle=yaw+(d<0?PI:0);
        const gain=sin(PI*t)*(1-.47*overlap);
        around(3,a=>{
          const turn=a+angle+1.36*f;
          put('petal',radial(base,turn,.294,.02),.67*gain,turn,-.74+.33*f);
        });
        shine(d>0?'pollen':'gilt',lift(base,.14),.36,.56*gain);
      }break;
    }
  }
}
