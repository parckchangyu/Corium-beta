// Runs only inside the encyclopedia frame. Coordinates 1..5 × 3..7 are a closed window of the stock board.
const FieldSound={play:(kind,pan)=>SkillDemo.sound(kind,pan)};
globalThis.SkillDemo=(()=>{
  const activeTypes=new Set('standard breakthrough oath bell damage burst dash evade push bind heal shield boost mark cover pull bomb grove wall orbital evac overdrive trap drain swap'.split(' '));
  const passiveTypes=new Set('succession sacrifice pursuit splash suppression aid cooperation plunder resonance screen brace shell linked drill charge sight cargo finish lone mine rage medic workshop root'.split(' '));
  const frames=new Map();
  let customTrigger=null;
  let spec,actor,ally,enemy,target,skill,phase='idle',raf=0,previous=0,remainder=0,releaseAt,end,events=[],result='',lastMessage='',attempted=false;
  const point=(x,y)=>({x,y});
  const hp=u=>u.id?u.curhp:u.hp;
  const describe=u=>u.name||(u.side?'적 트루퍼':'아군 트루퍼');
  const number=n=>Number(n.toFixed(1));
  const type=()=>spec.template;
  const all=()=>[...state.captains,...state.troops];
  const send=(p,msg)=>{if(phase!==p||msg!==lastMessage){phase=p;lastMessage=msg;spec.onStatus(p,msg)}};
  function unit(id,side,x,y){
    const u=makeCaptain(id,side,x,y);u.order={};state.captains.push(u);return u;
  }
  function crew(side,x,y){
    const u={side,x,y,hp:70,maxhp:100,variant:2,serial:1,lane:1,carry:0,mode:'to',faction:state.teams[side]};
    state.troops.push(u);return u;
  }
  function route(u,path){u.route=path;u.motion=motionPlan(u);u.walkSlots=[]}
  function schedule(at,fn){events.push({at,fn})}
  function strike(from,to){
    if(!targetAlive(from)||!targetAlive(to)||!basicAttackInRange(from,to,FieldAbilities.stat(from,'rng'))||!lineOfSight(from,to))return;
    const hits=[];from.order??={};orderedStrike(from,{result:'hit',target:to},tilePosition(to),hits,volleyPower(from,attackCount(from)));settleHits(hits);
  }
  function scenario(){
    const economy=structuredClone({...defaultTrooperEconomy(),...globalThis.CORIUM_RELEASE?.economy});
    state={captains:[],troops:[],teams:[unitById(spec.holder).faction,'union'],elapsed:0,time:0,round:1,phase:'action',winner:null,
      economy,factionBalance:economy.factions||FactionRegistry.defaults(),site:[0,2],voyages:[],mines:[],mineSelection:[[],[]],obstacles:[],
      castQueue:[],cooldowns:{},zones:[],wallCells:new Set(),skillCues:[],skillMetrics:{},passiveCues:[],passiveMetrics:{},fallen:[],motionCues:[],
      corium:[0,0],plundered:[0,0],lostCargo:0,lastPlunder:[null,null],damageCues:new Map(),upgrades:[[0,0,0],[0,0,0]],stepTime:.28,report:{moved:0,blocked:0,loot:0,kills:0,losses:0}};
    for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(x<1||x>5||y<3)state.obstacles.push([x,y]);
    customTrigger=null;shots=[];particles=[];effectSeed=8542;events=[];result='';lastMessage='';attempted=false;remainder=0;previous=0;
    actor=unit(spec.holder,0,2,5);skill=spec.kind==='active'?FieldAbilities.skillFor(actor,spec.id):null;
    const t=type(),active=spec.kind==='active';
    const friend=()=>unit(actor.id==='U06'?'U07':'U06',0,2,4);
    const foe=(x,y,id='U06')=>unit(id,1,x,y);
    ally=null;enemy=null;target=actor;
    if(active){
      if(!skill||!activeTypes.has(t)&&!frames.has(t))return false;
      if(skill.target==='ally'||['grove','cover'].includes(t)){ally=friend();ally.curhp=Math.ceil(ally.hp*.35)}
      if(!['standard','breakthrough','oath','dash','evade','swap','evac','heal','grove','wall','overdrive'].includes(t)){
        enemy=foe(t==='pull'||t==='trap'?4:3,5);
      }
      if(['bell','burst','orbital','bomb'].includes(t))foe(4,4,'U07');
      if(t==='grove'||t==='drain')actor.curhp=Math.floor(actor.hp*.55);
      target={self:actor,enemy,ally,tile:point(t==='dash'?4:3,5),area:tilePosition(ally||enemy||actor)}[skill.target];
      
      if(t==='standard'){
        ally=unit(actor.id==='M05'?'M07':'M05',0,3,4);
        route(ally,[point(3,5)]);schedule(1,()=>stepElites([ally]));
      }
      if(t==='breakthrough'){
        target=point(4,5);state.round=2;
        state.royalMarks=[{...target,owner:'M02',round:2,side:0}];
      }
      if(t==='oath'){
        state.captains.splice(state.captains.indexOf(ally),1);
        target=ally=unit('M05',0,3,4);enemy=foe(4,4);
        ally.inheritedAt=state.round;ally.inheritedSpeed=20;
        schedule(1,()=>strike(enemy,ally));
      }
      if(t==='evade'){enemy=foe(4,5);target=point(2,4);schedule(.78,()=>strike(enemy,actor))}
      if(t==='trap'){route(enemy,[target]);schedule(1.1,()=>stepElites([enemy]))}
      if(t==='bind'){
        route(enemy,[point(enemy.x,enemy.y-1)]);schedule(.7,()=>stepElites([enemy]));schedule(skill.duration+skill.castTime+.7,()=>stepElites([enemy]));
      }
      if(t==='boost')schedule(.85,()=>strike(actor,enemy));
      if(t==='mark')schedule(.85,()=>strike(actor,enemy));
      if(t==='shield'||t==='cover')schedule(.85,()=>strike(enemy,t==='shield'?actor:ally));
      releaseAt=.35;end=releaseAt+skill.castTime+Math.max(1.4,skill.duration||0)+(t==='bind'?.8:.25);
    }else{
      if(!passiveTypes.has(t)&&!frames.has(t))return false;
      if(['sacrifice','aid','linked','screen','cooperation','medic'].includes(t))ally=friend();
      if(t==='workshop')ally=crew(0,2,4);
      if(['mine','root'].includes(t))state.mines.push([1,5]);
      if(['aid','medic','resonance','root','rage'].includes(t)){const u=ally||actor;u.curhp=Math.floor(u.hp*.4)}
      
      if(t==='succession'){
        state.round=2;
        state.royalMarks=[{x:4,y:5,owner:actor.id==='M02'?'M01':'M02',round:2,side:0}];
        route(actor,[point(3,5),point(4,5)]);
        schedule(.4,()=>stepElites([actor]));schedule(.95,()=>stepElites([actor]));
      }
      if(!['succession','aid','medic','workshop','root','resonance','cooperation'].includes(t)){
        enemy=['plunder','cargo'].includes(t)?crew(1,3,5):foe(t==='sight'?5:t==='shell'?4:3,5,t==='drill'?(UNITS.find(u=>u.defense>=.28)?.id||'U01'):t==='shell'?'U10':'U06');
        target=enemy;
      }else target=ally||actor;
      if(t==='suppression'){
        enemy.y=4;
        actor.order={kind:'attack',to:point(3,5),occupied:false};
        route(enemy,[actor.order.to]);schedule(.65,()=>stepElites([enemy]));
      }
      if(t==='splash')foe(3,4,'U07');
      if(t==='pursuit')foe(actor.rng>=2?4:3,actor.rng>=2?5:4,'U07');
      if(t==='finish'||t==='pursuit')enemy.curhp=t==='pursuit'?1:Math.ceil(enemy.hp*.35);
      if(t==='plunder'||t==='cargo'){enemy.carry=40;if(t==='plunder')enemy.hp=1}
      if(t==='charge'){actor.x=1;actor.y=4;route(actor,[point(1,5),point(2,5)]);schedule(.3,()=>stepElites([actor]));schedule(.7,()=>stepElites([actor]))}
      releaseAt=1.25;end=2.75;
    }
    if(frames.has(t)){
      const custom=frames.get(t)({state,actor,ally,enemy,skill,schedule,unit,crew,point})||{};
      target=custom.target??target;end=custom.end??end;releaseAt=custom.releaseAt??releaseAt;
      customTrigger=custom.trigger||null;
    }
    return true;
  }
  function trigger(){
    if(customTrigger){attempted=customTrigger()!==false;return}
    if(type()==='evade'){attempted=FieldAbilities.playerSkill(0,actor,target,spec.id);return}
    if(skill){attempted=FieldAbilities.request(0,actor,target,spec.id);return}
    const t=type();attempted=true;
    if(['aid','medic','workshop','resonance','root'].includes(t)){FieldAbilities.emit('actionEnd',actor);return}
    if(t==='succession')return;
    if(t==='cooperation'){
      const before=actor.atk;FieldAbilities.emit('formation',actor);result='공격력 '+before+' → '+number(FieldAbilities.stat(actor,'atk'));return;
    }
    if(['screen','sacrifice','brace','shell'].includes(t)){strike(enemy,ally||actor);return}
    if(t==='pursuit')actor.pursuitMark=enemy;
    if(t==='suppression'){
      const hits=[];
      orderedStrike(actor,resolveTile(actor),actor.order.to,hits,volleyPower(actor,attackCount(actor)));
      settleHits(hits);
    }else strike(actor,enemy);
    if(t==='pursuit')schedule(state.elapsed+.4,()=>{RolePassives.pursuit(actor);if(actor.pursuitMark!==enemy)strike(actor,actor.pursuitMark)});
    if(t==='suppression'&&enemy.suppressedRound){
      schedule(state.elapsed+.55,()=>{state.round++;result='다음 액션 이동력 '+enemy.mov+' → '+FieldAbilities.stat(enemy,'mov')});
    }
  }
  function outcomes(){
    const t=type(),notes=[],metric=state.skillMetrics[spec.id];
    if(t==='standard'&&metric?.casts)notes.push('왕실 표식 설치');
    const knight=t==='standard'?ally:actor;
    if(Succession.speed(knight))notes.push(knight.name+' 속도 '+knight.spd+' → '+FieldAbilities.stat(knight,'spd'));
    if(metric?.absorbed)notes.push('보호막 흡수 '+number(metric.absorbed));
    if(metric?.prevented)notes.push('피해 감소 '+number(metric.prevented));
    if(t==='evade'&&metric?.moves)notes.push(FieldAbilities.status(actor,spec.id).remaining+'라운드 대기',basicAttackInRange(enemy,actor,FieldAbilities.stat(enemy,'rng'))?'적 사거리 안':'적 사거리 밖');
    if(metric?.moves)notes.push('위치 이동 '+metric.moves+'기');
    if(state.plundered[0])notes.push('코리움 +'+number(state.plundered[0]));
    for(const u of all()){
      const diff=hp(u)-u.initialHP;if(Math.abs(diff)>.01)notes.push(describe(u)+' HP '+(diff>0?'+':'')+number(diff));
      if(u.activeEffects?.boost){const e=u.activeEffects.boost;notes.push('공격력 +'+number(100*e.strength)+'%')}
    }
    if(t==='mark'&&enemy.activeEffects?.mark)notes.push('표식 피해 +'+number(enemy.activeEffects.mark.strength*100)+'%');
    if(t==='bind'&&enemy.activeEffects?.bind)notes.push(SeasonActives.current(enemy,'bind')?'이동 제한':'속박 해제');
    if(t==='wall'&&metric?.casts)notes.push(state.wallCells.size?'장벽 생성 · 진입 차단':'장벽 소멸');
    if(t==='trap'&&state.zones.length)notes.push('지뢰 설치');
    if(!skill&&state.passiveMetrics[spec.id]?.count){
      const row=state.passiveMetrics[spec.id],heals=['aid','medic','root','resonance','workshop'].includes(t);
      notes.unshift((heals?'스킬 회복 +'+number(row.total)+' · ':'')+'발동 '+row.count+'회');
    }
    return [result,...notes].filter(Boolean).join(' · ');
  }
  function step(){
    state.time=state.elapsed=Number((state.elapsed+BATTLE_STEP).toFixed(3));
    if(!attempted&&state.elapsed>=releaseAt){trigger();if(!attempted){send('unavailable','현재 배치에서 발동 조건을 충족하지 못했습니다');return}}
    for(const event of events)if(!event.done&&state.elapsed>=event.at){event.done=true;event.fn()}
    const hits=[];FieldAbilities.flush(hits);SeasonActives.tickZones(hits);settleHits(hits);
    for(const items of [particles,shots])for(const item of items)item.life-=BATTLE_STEP;
    particles=particles.filter(p=>p.life>0);shots=shots.filter(p=>p.life>0);
    if(phase==='playing'){
      const text=outcomes();if(text)send('playing',text);
      if(state.elapsed>=end)send('done',text||'효과 적용 완료');
    }else if(phase==='done'&&state.elapsed>=end+2.3)reset();
  }
  function paint(){
    const width=c.clientWidth,height=c.clientHeight;if(!width||!height||!state)return;
    paintScene(width,height,Math.min(devicePixelRatio||1,2));
  }
  function projection(width,height){
    const tall=['SU01','FA02','FB02','SB02'].includes(spec.id);
    const scale=Math.min(width/448,height/(tall?355:296));
    return {scale,project:(x,y)=>({x:width/2+((x-3)-(y-5))*42*scale,y:height/2+(tall?42:19)*scale+((x-3)+(y-5))*23*scale})};
  }
  function audioPosition(position){
    const width=c.clientWidth,height=c.clientHeight;if(!spec||!width||!height)return 0;
    const p=projection(width,height).project(position.x,position.y);return {...p,width,height};
  }
function paintOrders(w,h,dpr){
  const size=Math.min(h,w)/5.55,l=(w-size*5)/2,top=(h-size*5)/2;
  const X=x=>l+(x-.5)*size,Y=y=>top+(y-2.5)*size;
  if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){
    c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
  }
  const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
  g.fillStyle='#0b202b';g.fillRect(0,0,w,h);
  g.textAlign='center';g.textBaseline='middle';
  if(type()==='evade')pickDirection=(x,y)=>{
    const p=point(1+Math.floor((x-l)/size),3+Math.floor((y-top)/size));
    return FieldAbilities.valid(0,actor,p,'C09')?p:null;
  };
  for(let y=3;y<=7;y++)for(let x=1;x<=5;x++){
    const p=point(x,y),mark=state.royalMarks?.some(m=>m.round===state.round&&m.x===x&&m.y===y);
    const valid=type()==='evade'&&FieldAbilities.valid(0,actor,p,'C09');
    const warning=state.zones.some(z=>z.effect==='bell'&&attackDistance(p,z)<=z.s.radius);
    const focus=target&&target.x===x&&target.y===y&&target!==actor;
    g.fillStyle=mark?'#665330':warning?'#693a33':valid?'#296769':focus?'#334957':(x+y)%2?'#17303d':'#1a3542';
    g.fillRect(X(x)-size*.48,Y(y)-size*.48,size*.96,size*.96);
    if(mark){g.fillStyle='#ffe0a3';g.font='bold '+size*.55+'px sans-serif';g.fillText('◆',X(x),Y(y))}
  }
  for(const u of all()){
    const pos=CombatArt.position(u,state.elapsed),x=X(pos.x),y=Y(pos.y),r=size*.37;
    g.fillStyle=u.side?'#963e42':u===actor?'#e6cca0':'#337c8d';
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
    if(SeasonActives.current(u,'shield')||Succession.speed(u)){
      g.strokeStyle=SeasonActives.current(u,'shield')?'#70dafa':'#fff1a8';g.lineWidth=2;g.stroke();
    }
    g.fillStyle=u===actor?'#101e2c':'#f1f7fc';g.font='bold '+Math.min(13,size*.28)+'px sans-serif';
    g.fillText(u.id||'T',x,y);
    g.fillStyle='#091922';g.fillRect(x-r,y+r,2*r,3);
    g.fillStyle=u.side?'#ff8678':'#8fe1b4';g.fillRect(x-r,y+r,2*r*Math.max(0,hp(u)/(u.id?u.hp:u.maxhp)),3);
  }
}
  function paintScene(width,height,dpr){
    if(actor.faction==='monarch')return paintOrders(width,height,dpr);
    const {scale,project}=projection(width,height);
    if(type()==='evade')pickDirection=(x,y)=>{
      for(const p of neighbors(actor.x,actor.y)){
        const at=project(p.x,p.y);
        if(Math.abs(x-at.x)/(42*scale)+Math.abs(y-at.y)/(23*scale)<=1&&FieldAbilities.valid(0,actor,p,'C09'))return p;
      }
    };
    const time=state.elapsed+(phase==='playing'||phase==='done'?Math.max(0,remainder):0);
    const e={preview:true,stage:0,point:project,plane:project,gridPoint:project,scale,rotation:0,time,state,reduced:globalThis.CORIUM_VIEW.reduceMotion};
    const g=CoriumThree.begin(c,width,height,dpr,e,state,time,false,shots);if(!g)return;
    for(let y=3;y<=7;y++)for(let x=1;x<=5;x++){
      const p={x,y},aim=target&&x===target.x&&y===target.y,range=skill&&attackDistance(actor,p)<=skill.range;
      const evade=tIsEvade()&&FieldAbilities.valid(0,actor,p,'C09');
      const area=skill&&skill.radius&&attackDistance(target,p)<=skill.radius;
      const dock=type()==='evac'&&inHomeBerth(actor,p),mine=state.mines.some(([mx,my])=>mx===x&&my===y);
      TerritosWorld.tileLine(g,e,x,y,evade?'#c2efa1':aim?'#dfd598':'#39545d',evade?'#9ff9a64d':aim?'#e8da8450':dock||mine?'#bd98df33':area?'#93d99c40':range?'#76bbd025':'#1a303a00');
    }
    if(tIsEvade()&&!attempted){const a=project(actor.x,actor.y);
      for(const p of neighbors(actor.x,actor.y)){if(!FieldAbilities.valid(0,actor,p,'C09'))continue;
        const b=project(p.x,p.y);g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(b.y-a.y,b.x-a.x));g.scale(scale,scale);
        g.beginPath();g.moveTo(-6,-5);g.lineTo(2,0);g.lineTo(-6,5);g.strokeStyle='#dffff2';g.lineWidth=2.5;g.stroke();g.restore()}}
    const objects=all().filter(targetAlive).map(u=>TerritosWorld.stampUnit(g,e,u,time,!u.id,false,...state.teams));
    // The 5×5 miniature uses the same Three.js model, motion and effect pipeline.
    for(const object of objects)object.drawOverlay?.();
    for(const [u,receipt] of state.damageCues){
      if(state.elapsed-receipt.at>.9)continue;
      const at=project(u.x,u.y),lost=receipt.sacrifice??receipt.amount;
      g.textAlign='center';g.font='bold 12px system-ui';g.fillStyle='#ffa9a2';
      g.fillText((receipt.sacrifice?'희생 ':'')+(lost?'-'+number(lost):'0'),at.x,at.y-54*scale);
    }
  }
  function loop(ms){
    raf=0;
    if(document.hidden||!frameElement?.isConnected||!spec?.landscape.matches)return;
    if(phase==='playing'||phase==='done'){
      remainder+=previous?Math.min(.15,(ms-previous)/1000):0;previous=ms;
      while(remainder>=BATTLE_STEP&&['playing','done'].includes(phase)){remainder-=BATTLE_STEP;step()}
    }
    if(state)paint();
    if(['playing','done'].includes(phase)||ms-idleSince<1000)raf=requestAnimationFrame(loop);
  }
  const tIsEvade=()=>spec?.template==='evade';
  let pickDirection=null;
  c.addEventListener('click',event=>{
    if(!tIsEvade()||phase!=='idle')return;
    const rect=c.getBoundingClientRect(),destination=pickDirection?.(event.clientX-rect.left,event.clientY-rect.top);
    if(destination){play();target=destination;releaseAt=BATTLE_STEP}
  });
  let idleSince=0;
  function wake(){if(!raf&&!document.hidden&&spec?.landscape.matches){previous=0;raf=requestAnimationFrame(loop)}}
  function reset(){
    cancelAnimationFrame(raf);raf=0;
    if(!spec.holder){send('unavailable','시연할 공개 엘리트가 없습니다');return}
    const ready=scenario();for(const u of all())u.initialHP=hp(u);
    send(ready?'idle':'unavailable',ready&&tIsEvade()?'이동할 칸 선택':ready?actor.name+' · '+(target!==actor&&target?.name?target.name:spec.kind==='active'?'시전 준비':'발동 조건 준비'):'이 효과는 위 발동 조건과 적용 수치를 참고하세요');
    idleSince=performance.now();paint();wake();
  }
  function play(){
    if(phase==='playing'||phase==='unavailable')return;
    reset();send('playing','발동 대기');wake();
  }
  function mount(config){
    spec=config;globalThis.CORIUM_VIEW={...config.preferences,reduceMotion:config.preferences.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches};
    config.landscape.addEventListener('change',resume);
    reset();
    if(!state)return;
  }
  function resume(){cancelAnimationFrame(raf);raf=0;previous=0;wake()}
  document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(raf);raf=0;previous=0;if(!document.hidden)wake()});
  addEventListener('resize',()=>{if(spec&&state)paint()});
  addEventListener('corium-three-ready',()=>{if(spec&&state)paint()});
  addEventListener('pagehide',()=>{globalThis.CoriumThree?.dispose();cancelAnimationFrame(raf);raf=0;spec?.landscape.removeEventListener('change',resume);spec=null;state=null;events=[]});
  return {mount,play,reset,audioPosition,sound:(kind,pan)=>spec?.sound(kind,pan),register:(id,setup)=>frames.set(id,setup)};
})();
