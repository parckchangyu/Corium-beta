// One tactical actor and one HUD for each formation. The per-member clocks,
// geometry and corpses below are display state only, never a battle input.
const Platoon=(()=>{
  const human=.72,heights=[0,human*.93,human*1.33,human*1.77],motion={
    union:      {drift:.55,lean:.040,kick:.059,rate:.97},
    black_comet:{drift:1.32,lean:.118,kick:.108,rate:1.04},
    astra:      {drift:1.05,lean:.058,kick:.062,rate:.94},
    monarch:    {drift:.28,lean:.026,kick:.044,rate:1.02}
  };
  const slots=[[],[[0,.235],[-.227,-.151],[.227,-.151]],[[-.252,0],[.252,0]],[[0,0]]];
  const templates=new Map(),records=new Map(),registry=new Map();
  const key=(f,r,t)=>f+'/'+r+'/'+t;
  const arc=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const fraction=n=>n-Math.floor(n);
  const hash=(n,k)=>fraction(Math.sin(n*27.123+k*348.18)*45971.142);
  let loader,ended=false;
  const skinHeight=new Map();
  function elite(row,faction){
    // Authored models have different hat and equipment heights. Normalize
    // the baseline once, before flight, locomotion and HUD projection.
    const factor=({astra:1.30,monarch:1.10})[faction]||1;
    const h=skinHeight.get(row.g.userData.unitArt?.id)||1;
    if(row.outline?.isMesh){
      row.outline.geometry=geom('elite:base',()=>new T.RingGeometry(.918,1,40));
      row.outline.rotation.x=-Math.PI/2;
    }
    row.eliteScale=factor;
    row.scale=human*factor/h;
    row.g.scale.setScalar(row.scale);
  }
  function catalog(){
    for(const spec of unitArt.externalEntries?.()||[])skinHeight.set(spec.id,spec.height);
    fetch(new URL('squads/manifest.json',root),{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(m=>{
      if(ended)return;
      for(const spec of m?.models||[]){
        if(!/^(?:squads\/)?[a-z0-9_.-]+\.glb$/i.test(spec.file))continue;
        registry.set(key(spec.faction,spec.role,spec.tier),spec);
        if(spec.role==='mining'&&spec.tier===1)request(spec.faction,spec.role,spec.tier);
      }
    }).catch(()=>{}); // The installed stock crew remain playable offline.
  }
  function discardAsset(scene){
    const geo=new Set(),mat=new Set(),maps=new Set();
    scene.traverse(m=>{
      if(m.geometry)geo.add(m.geometry);
      if(m.material)for(const k of Array.isArray(m.material)?m.material:[m.material]){
        mat.add(k);for(const t of Object.values(k))if(t?.isTexture)maps.add(t);
      }
    });
    for(const g of geo)g.dispose();
    for(const m of mat)m.dispose();
    for(const t of maps){t.dispose();t.source?.data?.close?.()}
  }
  function request(f,r,t){
    const id=key(f,r,t),spec=registry.get(id);
    if(!spec||ended)return null;
    if(records.has(id))return records.get(id).template;
    const rec={template:null,status:'loading'};records.set(id,rec);
    const url=new URL(spec.file.replace(/^squads\//,''),new URL('squads/',root));
    if(spec.sha256)url.searchParams.set('sha',spec.sha256);
    loader??=import(new URL('examples/jsm/loaders/GLTFLoader.js',root).href);
    loader.then(({GLTFLoader})=>new GLTFLoader().loadAsync(url.href)).then(model=>{
      if(ended||records.get(id)!==rec){discardAsset(model.scene);return}
      const a=new T.Group();a.add(model.scene);a.rotation.y=(spec.yaw||0)*Math.PI/180;
      let data;
      try{data=fit(a,id,f,r,t,spec)}
      catch(error){discardAsset(a);throw error}
      rec.template=data;rec.status='ready';templates.set(id,data);
    }).catch(error=>{rec.status='fallback';rec.error=String(error.message||error)});
    return null;
  }
  function fit(a,id,f,r,t,spec,fieldKit=false){
    a.updateMatrixWorld(true);
    const box3=new T.Box3().setFromObject(a,true),dims=box3.getSize(new T.Vector3());
    if(![dims.x,dims.y,dims.z].every(n=>n>0&&Number.isFinite(n)))throw Error('Invalid dimensions '+id);
    const locomotion=spec.locomotion??(spec.tank?(f==='union'?'track':'wheel'):
      f==='monarch'?'hover':f==='astra'&&t<3?'beast':'foot');
    const tracked=locomotion==='wheel'||locomotion==='track';
    // Keep three foot anchors in the tile. Length can use extra room in a pair.
    const w=[0,.453,.497,.951][t],d=[0,.432,.767,.95][t];
    const natural=Math.min(w/dims.x,d/dims.z,heights[t]/dims.y);
    const sy=Number.isFinite(spec.height)&&spec.height>0?spec.height/dims.y:
      tracked?(spec.tank?Math.min(natural,.623/dims.y):natural):heights[t]/dims.y;
    const sx=Math.min(sy,w/dims.x),sz=Math.min(sy,d/dims.z);
    const pivot=new T.Group();pivot.scale.set(sx,sy,sz);
    a.position.set(-.5*(box3.max.x+box3.min.x),-box3.min.y,-.5*(box3.max.z+box3.min.z));
    pivot.add(a);
    const data={pivot,id,users:0,tracked,locomotion,height:dims.y*sy,width:dims.x*sx,depth:dims.z*sz,fieldKit};
    FieldRig.bind(data,f,t,r);
    data.textured=data.bind.attachments.some(({geo,mat})=>geo.attributes.uv&&
      (Array.isArray(mat)?mat:[mat]).some(m=>m.map?.isTexture));
    return data;
  }
  function stock(f,r,t){
    const variant=f==='monarch'&&t>1?(r==='support'?'guard':r==='mining'?'fire':r==='guard'||r==='fire'?r:'line'):r==='guard'?r:'line';
    const base=key(f,variant,t)+'-field';
    if(!templates.has(base)){
      const locomotion=f==='monarch'?(t===1?'hover':'wheel'):f==='astra'?'beast':
        f==='black_comet'&&t>1?'wheel':f==='union'&&t===3?'track':'foot';
      const spec={locomotion,tank:t===3&&locomotion==='track',height:f==='monarch'&&t===1?.521:null};
      templates.set(base,fit(PlatoonGear.build(f,t,r,'body'),'field-kit',f,r,t,spec,true));
    }
    return templates.get(base);
  }
  function instance(faction,u,model,j){
    const t=u.tier,r=u.role,tank=model.tracked;
    const pivot=new T.Group(),deck=new T.Group(),swing=new T.Group();
    const index=u.members[j].index??j,seed=(u.serial+31*u.side+1)*17+index*331;
    const h=model.height;
    const jnt={pivot,deck,swing,index,seed,h,tank,model,delay:.1+.25*hash(seed,1),rate:.90+.20*hash(seed,2)};
    pivot.name=faction+' '+r+' '+u.serial+' / '+index;
    pivot.add(deck);deck.add(swing);
    const scene=FieldRig.create(model,jnt);deck.add(scene);
    const width=Math.min(h*.181,model.width*.32);
    const mount=PlatoonGear.sign(faction,width);
    if(model.fieldKit&&!(r==='guard'&&(faction!=='union'||t>1))&&!(faction==='monarch'&&t>1&&r==='fire')){
      const device=jnt.device=PlatoonGear.build(faction,t,r,'device');
      const scale=tank?Math.min(.77,model.width*.87):t===2?.67:.63;
      device.scale.set(scale*(t===2?.92:1),scale,scale);
      swing.add(device);
    }
    if(mount){
      if(r==='guard'&&jnt.device){
        mount.position.set(0,-.007,.122);jnt.device.add(mount);
      }else{
        const {badge}=model.bind;
        const anchor=jnt.skeleton.bones[badge.joint];
        mount.position.copy(badge.position).sub(anchor.position);
        anchor.add(mount);
      }
    }
    if(r==='mining'){
      const gem=jnt.cargo=part(deck,crystal(),mat(0xc682ff,true),0,h*.87,-model.depth*.32,.083,.13,.077);
      gem.visible=false;
    }
    const flash=jnt.flash=part(swing,crystal(),mat(r==='support'?0x87ffba:0xffc560,true),0,0,0,1,1,1);
    flash.visible=false;
    const shadow=jnt.shadow=part(pivot,geom('platoon:shadow',()=>new T.CircleGeometry(1,16)),shadowInk(),
      0,.013,0,model.width*.481,model.depth*.452,.15);
    shadow.rotation.x=-Math.PI/2;shadow.castShadow=false;shadow.receiveShadow=false;
    return jnt;
  }
  function shadowInk(){
    if(!materials.has('platoon:shadow'))materials.set('platoon:shadow',new T.MeshBasicMaterial({color:0x111725,transparent:true,opacity:.24,depthWrite:true}));
    return materials.get('platoon:shadow');
  }
  function build(i,u,faction,model){
    const g=new T.Group(),body=new T.Group();
    model.users++;model.wasUsed=true;
    if(!model.fieldKit){
      // A long campaign may see every house and tier. Leave room for the
      // active battle and discard older detached GLBs before the next one.
      const recent=records.get(model.id);records.delete(model.id);records.set(model.id,recent);
      const limit=globalThis.navigator?.maxTouchPoints?18:32;
      if(records.size>limit)for(const [id,r] of records){
        if(records.size<=limit)break;
        if(!r.template?.wasUsed||r.template.users>0)continue;
        discardAsset(r.template.pivot);templates.delete(id);records.delete(id);
      }
    }
    g.add(body);i.actors.add(g);
    const id='T-'+faction,rows=u.members.map((_,j)=>instance(faction,u,model,j));
    for(const member of rows)body.add(member.pivot);
    g.name='Platoon '+u.side+'/'+u.serial;g.userData.trooper=true;
    g.userData.unitArt={id,role:u.role,tier:u.tier,formation:rows.length,model:model?.id??'field-kit'};
    // Finale cargo and pack-fill effects expect a body-local transform.
    const cargo=new T.Object3D();cargo.visible=false;body.add(cargo);
    const row={g,body,cargo,platoon:rows,model,tier:u.tier,role:u.role,faction,scale:rows[0].h};
    i.actorsByUnit.set(u,row);return row;
  }
  function release(row){
    if(row.platoon.length)row.model.users--;
    for(const n of row.platoon)n.skeleton.dispose();
    row.platoon.length=0;
  }
  function reconcile(i,live){
    i.hasPlatoons=false;i.hasFieldElites=false;
    // The network projection creates new objects. Preserve the rig and the
    // animation cursor by side/serial across packets, never across variants.
    const roster=new Map(),cells=new Map();
    for(const [old,row] of i.actorsByUnit)if(row.platoon)roster.set(old.side+'/'+old.serial,old);
    for(const u of live){
      if(u.id&&u.live!==false)i.hasFieldElites=true;
      if(!u.members?.length)continue;
      i.hasPlatoons=true;
      const src=roster.get(u.side+'/'+u.serial);
      if(src&&src!==u&&!i.actorsByUnit.has(u)){
        const row=i.actorsByUnit.get(src);i.actorsByUnit.delete(src);i.actorsByUnit.set(u,row);
      }
      if(!u.hp)continue;
      const cell=u.x+'/'+u.y;
      if(!cells.has(cell))cells.set(cell,[]);
      cells.get(cell).push(u);
    }
    i.stack=new Map();
    for(const list of cells.values())if(list.length>1){
      list.sort((a,b)=>a.side-b.side||a.serial-b.serial);
      list.forEach((u,j)=>{const angle=(j+.5)*TAU/list.length;
        i.stack.set(u,{x:Math.sin(angle)*.156,y:Math.cos(angle)*.156})});
    }
  }
  function pose(n,row,u,m,p,e,time,current,exit,goal){
    const {h,deck,pivot,swing,device,seed,index,delay,tank,model}=n;
    const f=row.faction,profile=motion[f],role=u.role;
    const dead=!(m.hp>0)||!!exit,deathAt=m.fellAt??exit?.at;
    const fall=(time-deathAt)*n.rate;
    pivot.visible=!dead||(!e.reduced&&fall>=0&&fall<1.16);
    if(!pivot.visible){n.activity='down';return}
    const still=e.reduced,alive=!dead&&!still,walking=alive&&p.moving,loaded=!!u.carry;
    const strike=m.strike,elapsed=time-(strike?.at??-100),impact=time-(m.impact?.at??-100);
    const speed=n.rate*profile.rate,clock=still?0:((dead?deathAt:time)+delay)*speed;
    const loop=clock/3.15+seed*.217,beat=fraction(loop)*TAU;
    const idle=((Math.floor(loop)%3)+3)%3,inhale=Math.sin(beat),scan=Math.sin(beat*.5)**2;
    const rest=alive&&!walking&&u.mode!=='combat'&&u.mode!=='mining'&&u.mode!=='repair';
    const brace=alive&&role==='guard'&&(u.mode==='combat'||impact<.3);
    const weld=alive&&u.mode==='repair',mining=alive&&u.mode==='mining';
    const work=mining?((m.progress||0)+index*.19+Math.max(0,time-current.elapsed)*(u.workRate||0))/.86:0;
    const dig=mining?Math.cos(work*TAU):0;
    const interval=u.cadence??(role==='sniper'?3.4:role==='control'?2.7:2.35);
    const alternate=((Math.floor((strike?.at??0)/interval)+seed)&1)?1:-1;
    const ranged=!strike?.melee;
    const action=!dead&&elapsed>=0&&elapsed<(still?.12:.43/speed);
    const attack=action?(still?.25:Math.sin(Math.PI*Math.min(1,.21+elapsed*speed*1.83))):0;
    const kick=action&&!still&&ranged?Math.exp(-elapsed*speed*12):0;
    const hit=alive&&impact>=0&&impact*speed<.29?Math.sin(impact*speed/.29*Math.PI):0;
    const aim=alive&&u.mode==='combat'?smooth(1-Math.min(1,Math.max(0,((m.nextAt??Infinity)-time)/.39))):0;
    const cycle=(p.travel??p.progress??0),plant=Math.sin(cycle*Math.PI);
    // The squad's logical path is shared. Warp only each gait inside the
    // current crossing and return to the exact same endpoint at foot plant.
    const tempo=delay+(n.rate-1)*Math.cos(TAU*cycle);
    const stride=walking?Math.sin(Math.PI*(3*cycle+(u.ix||0)+(u.iy||0)+index+tempo*plant)):0;
    const drift=rest?profile.drift:0,sway=drift*(idle===0?.008*inhale:idle===1?.027*scan:-.016*inhale);
    const tip=dead?smooth(fall/.58):0,sink=dead?smooth((fall-.76)/.40):0;
    const lower=brace?.023:0;
    const deploy=alive&&u.crewSpawnAt!=null?1-smooth((time-u.crewSpawnAt)/delay):0;
    const weight=alive&&loaded?1:0;
    const recoil=action&&!still?(alternate>0?attack:(.67+.33*Math.cos(26*elapsed))*attack):0;
    n.activity=dead?'death':hit?'hit':action?alternate>0?'strike':'volley':weld?'repair':
      mining?'mine':walking?loaded?'haul':'walk':loaded?'carry':brace?'shield':u.mode==='combat'?'aim':'idle-'+idle;
    if(goal!=null){
      const desired=arc(goal-row.g.rotation.y);
      pivot.rotation.y=desired;
    }else pivot.rotation.y=0;
    deck.rotation.set((walking?profile.lean:0)+.11*dig-.119*hit+.13*attack*!ranged+.11*lower+
      (weld?.17+.035*Math.sin(6*clock):0)+(loaded?.031:0)+(dead?tip*1.34:0),
      (idle===2?-.153:idle===1?.20:.02)*scan*drift+alternate*attack*(ranged?.036:.21),
      .04*stride*profile.drift+sway+(index%2?-.09:.09)*hit+(dead?.26*tip:0));
    const wing=model.locomotion==='hover',beast=model.locomotion==='beast',raider=f==='black_comet';
    const bounce=walking&&!tank?(beast?.051:.023)*Math.abs(stride):0;
    const hover=wing&&!dead?.071+(still?0:.02*Math.sin(clock*3.2)):0;
    const form=alive&&raider?.071*Math.sin(clock*7.114+stride):0;
    if(wing&&!dead){
      deck.rotation.z=still?0:(.054*Math.sin(clock*2.28)+stride*.032+(hit-.48*attack)*.18);
      deck.rotation.x+=walking?.06+.032*plant:.06*attack-.052*hit;
      deck.rotation.y+=.052*inhale*Number(!still);
    }else if(wing){
      deck.rotation.y+=tip*1.35;deck.rotation.z+=tip*.48;
    }else if(beast){
      deck.rotation.x+=.079*Math.abs(stride)+(alive?.046*inhale:0)+.10*attack;
      deck.rotation.z+=.061*stride;
    }else if(raider){
      deck.rotation.z+=tank?.15*form:form;
      deck.rotation.x+=.07*Number(!tank)-.063*attack;
    }
    if(tank){
      const suspension=model.locomotion==='wheel'?.065:.024;
      deck.rotation.x=.36*deck.rotation.x+suspension*stride;
      deck.rotation.z*=.24;deck.rotation.y*=.44;
    }
    const gaze=idle===0?0:idle===1?.295*scan:-.192*inhale;
    FieldRig.sample(n,clock,stride,alive?inhale:0,drift*gaze,
      recoil,alternate,dig,hit,brace,Number(weld),tip,aim,weight);
    deck.position.set(sway,hover+(bounce+(rest?.007*inhale:0)-.024*hit-lower)*h,
      ranged?-profile.kick*kick:.085*attack);
    deck.scale.setScalar(Math.max(.001,1-sink-.47*deploy));
    n.shadow.visible=!dead||tip<.82;
    if(n.cargo){n.cargo.visible=loaded&&!dead;n.cargo.rotation.y=clock*.79}
    const sensor=tank?h*.72:h*.574;
    swing.rotation.y=alternate*attack*.085+drift*scan*(idle===1?.34:-.082);
    if(device){
      const side=role==='guard'?.025:role==='support'?.025:-.134;
      device.position.set(side,sensor+.03*aim-.042*lower+.021*stride,
        (tank?model.depth*.317:.202)+(brace?.045:0)-.037*kick);
      device.rotation.set((role==='mining'?.28+.283*dig:0)-aim*.104-kick*.21+.12*attack*alternate,
        .035*stride+attack*alternate*.076,-sway+.064*hit);
    }
    const flash=n.flash;
    const chipAge=time-m.chippedAt;
    flash.visible=!still&&!!(weld||action&&ranged&&elapsed<.092||mining&&chipAge>=0&&chipAge<.092||hit>.74);
    if(flash.visible){
      const k=Math.max(0,elapsed)/.092;
      const ignition=f==='union'?1-.34*k:f==='black_comet'?.94+.23*Math.sin(k*21+seed):
        f==='astra'?.74+.39*Math.sin(k*Math.PI):k<.48?1.17:.66;
      const radius=weld?.027+.018*Math.abs(Math.sin(14*clock)):
        (.042+.032*attack)*(action&&ranged?ignition:1);
      flash.scale.set(radius,radius,2.02*radius);
      flash.position.set(weld?.13*Math.sin(clock*7):device?.position.x??0,
        (tank?h*.72:mining?.176:h*.59)+(weld?.075*Math.sin(clock*11):0),
        model.depth*.49);
    }
  }
  function frame(i,e,current,u,faction,p,time,exit){
    const model=request(faction,u.role,u.tier)??stock(faction,u.role,u.tier);
    let row=i.actorsByUnit.get(u);
    const prior=row;
    if(row&&(row.model!==model||row.tier!==u.tier||row.role!==u.role||row.faction!==faction)){
      if(row.platoon)release(row);else unitArt.disposeRow?.(row);
      freeObject(row.g);i.actorsByUnit.delete(u);row=null;
    }
    row??=build(i,u,faction,model);
    if(prior?.faced&&prior!==row){
      // An arriving GLB replaces the offline body in its current turn.
      row.g.rotation.y=prior.g.rotation.y;
      for(const k of ['faced','from','target','start','lastTime'])row[k]=prior[k];
    }
    row.exit=exit;row.cargo.visible=!!u.carry;
    const top=i.stack.get(u),dx=top?.x||0,dz=top?.y||0;
    row.g.position.copy(pos(e,p.x+dx,p.y+dz));
    const mine=u.mode==='mining'&&current.mines[u.mine];
    let lead=null;
    for(const m of u.members)if(m.hp>0&&m.strike?.at<=time&&m.strike.at>time-1.20&&(!lead||m.strike.at>lead.at))lead=m.strike;
    let x=mine?mine[0]-u.x:lead?lead.tx-u.x:p.moving?u.x-u.ix:0;
    let y=mine?mine[1]-u.y:lead?lead.ty-u.y:p.moving?u.y-u.iy:0;
    if(!x&&!y&&!row.faced){
      x=current.mines[u.mine]?.[0]-u.x||0;
      y=current.mines[u.mine]?.[1]-u.y||0;
    }
    const heading=x||y?Math.atan2(x,y):row.faced?row.target:u.side?Math.PI:0;
    if(!row.faced||time<row.lastTime||e.reduced)row.g.rotation.y=heading;
    if(heading!==row.target||time<row.lastTime){row.start=time;row.from=row.g.rotation.y;row.target=heading}
    row.faced=true;row.lastTime=time;
    row.g.rotation.y=e.reduced?heading:row.from+arc(heading-row.from)*smooth((time-row.start)/.178);
    const c=Math.cos(row.g.rotation.y),s=Math.sin(row.g.rotation.y);
    const base=row.g.position.y,profile=motion[faction];
    for(const n of row.platoon){
      const at=u.members[n.index],m=at&&(at.index??n.index)===n.index?at:u.members.find(v=>v.index===n.index);
      if(!m){n.pivot.visible=false;continue}
      const spot=slots[u.tier][n.index],stagger=profile.drift*.016;
      const ox=spot[0]*(top?.79:1)+stagger*(hash(n.seed,6)-.5),
        oz=spot[1]*(top?.79:1)+stagger*(hash(n.seed,7)-.5);
      // Ease the visible followers into a step, along the same segment.
      // Zero at both foot plants. Do not carry an offset across teleports.
      const f=p.travel??p.progress??0;
      const lag=!e.reduced&&p.moving&&m.hp>0&&u.ix!=null&&u.iy!=null?
        n.delay*.22*Math.sin(Math.PI*f):0;
      const ax=(u.ix-u.x||0)*lag,az=(u.iy-u.y||0)*lag;
      const tx=c*ox+s*oz+ax,tz=c*oz-s*ox+az;
      n.pivot.position.set(ox+c*ax-s*az,height(e,p.x+dx+tx,p.y+dz+tz)-base,oz+s*ax+c*az);
      const shot=m.strike,recent=shot&&time>=shot.at&&time-shot.at<1.20;
      const goal=recent?Math.atan2(shot.tx-p.x-tx,shot.ty-p.y-tz):mine?Math.atan2(mine[0]-p.x-tx,mine[1]-p.y-tz):null;
      pose(n,row,u,m,p,e,time,current,exit,goal);
    }
    row.g.visible=row.platoon.some(n=>n.pivot.visible);
    const first=row.platoon.find(n=>n.pivot.visible&&n.activity!=='death')??row.platoon.find(n=>n.pivot.visible);
    if(first?.cargo){
      first.deck.updateMatrix();first.pivot.updateMatrix();
      row.cargo.position.copy(first.cargo.position).applyMatrix4(first.deck.matrix).applyMatrix4(first.pivot.matrix);
    }
    if(first)Object.assign(row.g.userData.unitArt,{motion:first.activity,visibleMembers:row.platoon.filter(n=>n.pivot.visible).length});
  }
  function info(i){
    return [...(i?.actorsByUnit||[])].flatMap(([u,row])=>row.platoon?[{
      side:u.side,serial:u.serial,faction:row.faction,role:row.role,tier:row.tier,asset:row.model.id,tracked:row.model.tracked,locomotion:row.model.locomotion,textured:row.model.textured,
      members:row.platoon.map(n=>({index:n.index,visible:n.pivot.visible,mode:n.activity,height:n.h,flash:n.flash.visible,
        bones:n.skeleton.bones.length,phase:n.deck.rotation.toArray().slice(0,3),
        offset:n.pivot.position.toArray(),delay:n.delay,rate:n.rate}))
    }]:[]);
  }
  function freeGpu(){
    records.clear();
    for(const a of templates.values())if(a.fieldKit){
      for(const part of a.bind.attachments)part.geo.dispose();
    }else discardAsset(a.pivot);
    templates.clear();PlatoonGear.dispose();
  }
  function dispose(){
    ended=true;registry.clear();skinHeight.clear();freeGpu();
  }
  return {catalog,elite,reconcile,frame,info,release,freeGpu,dispose};
})();
