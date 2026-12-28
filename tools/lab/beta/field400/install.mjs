import {readFile} from 'node:fs/promises';
const file=name=>readFile(new URL(name,import.meta.url),'utf8');

export async function install400(patch,one){
  const [exchange,contacts,tactics,field,desk,record,css]=await Promise.all(
    ['exchange.js','contacts.js','tactics.js','field.js','desk.js','record.js','desk.css'].map(file));
  const edit=(path,ops)=>patch(path,s=>{
    for(const [a,b] of ops)s=one(s,a,b);
    return s;
  });
  const policy=[
    ['function freeTarget305(u,origin,range){',tactics+'\nfunction freeTarget305(u,origin,range){\n  const policy=doctrine400(state,u);'],
    ['const priority=v.id?0:v.carry>0?1:2,d=attackDistance(origin,v);',
      'const priority=policy?preference400(policy,u,v,state):v.id?0:v.carry>0?1:2,d=attackDistance(origin,v);'],
    ['if(priority===rank&&d===gap&&(v.id?v.id>=best.id:v.serial>=best.serial))continue;',
     'if(priority===rank&&d===gap&&(v.id?best.id&&v.id>=best.id:best.id||v.serial>=best.serial))continue;'],
    ['    if(best)return best;\n  }\n  return null;\n}', '    if(best&&(!policy||policy.focus===\'elite\'))return best;\n  }\n  return best;\n}'],
    ['function freeStep305(u,occupied,range){','function freeStep305(u,occupied,range){\n  const policy=doctrine400(state,u);\n  if(policy?.posture==="hold")return null;'],
    ['if(!valid(p.x,p.y)||seen.has(cellKey(p))||inHomeBerth(u,p))continue;',
     'if(!valid(p.x,p.y)||seen.has(cellKey(p))||inHomeBerth(u,p)||!follow400(state,u,policy,p))continue;']
  ];
  await edit('campaign-study.js',policy);
  await edit('territos/battle-v15.js',[...policy,
    ['function damageReceipt(unit){',contacts+'\nfunction damageReceipt(unit){'],
    ['        directLoss+=actual;','        directLoss+=actual;\n        receipt400(state,target,hit,actual);']
  ]);
  await edit('assets/three/union-action-polish.js',[
    ['export function applyPolishedPose(',exchange+'\nexport function applyPolishedPose('],
    [' if(plan.gait)placeFeet(T,r,plan.gait,row.g.scale.z,relief);',
     ' if(plan.gait)placeFeet(T,r,plan.gait,row.g.scale.z,relief);\n playExchange400(r,plan,u,p,now,battle,motion,row,field||p.field&&plan.delivery?.brace&&!options.reduced&&!options.showcase&&!options.terminal&&battle?.phase==="action"&&battle.winner==null);'],
    ["if(plan.phase==='impact'||plan.phase==='release'||plan.name==='hit')blend=Math.max(.90,blend);",
     "if(plan.phase==='impact'||plan.phase==='release')blend=Math.max(.90,blend);else if(plan.name==='hit')blend=Math.max(field && r.transition ? .40+.53*smooth((now-r.transition.at)/.057) : .90,blend);"],
    ['    if(crest+settle>0)plan.response=',`    if(lead)arm(-12*crest,8*settle,8*crest);
    else add('head',5*settle,-s*11*crest,0);
    if(crest+settle>0)plan.response=`],
    ['stroke303:plan.stroke303,','pressure400:plan.pressure400,stroke303:plan.stroke303,']
  ]);
  await edit('territos/v16/world.js',[
    ['      const r=wing?1:ease(age/.85);',
     '      const r=wing?ease(age/1.38):ease(age/.85);']
  ]);
  await edit('territos/v17/three-renderer.js',[
    ['  function fx(i,e,current,time,shots,showcase,low){',field+'\n  function fx(i,e,current,time,shots,showcase,low){'],
    ['    i.trails.end();','    i.trails.end();\n    if(!showcase&&!e.preview)aftermath400(i,current,time,paint);'],
    ['      if(facing&&!planned&&!p.moving)facing.yaw=row.g.rotation.y;',`      // A close-range threat can take the shoulders without snapping the entire stance.
      if(fieldElite&&current.phase==='action'&&!e.reduced&&!launch&&!aim&&!p.moving&&!p.forced&&!p.pivot&&!p.relock&&
         (!heading||heading.released)&&Number.isFinite(row.lastYaw)&&row.watch400!=null&&time>=row.watch400&&time-row.watch400<.2){
        const arc=row.g.rotation.y-row.lastYaw;
        row.g.rotation.y=row.lastYaw+Math.atan2(Math.sin(arc),Math.cos(arc))*(1-Math.exp(-17*(time-row.watch400)));
      }
      row.watch400=time;
      if(facing&&!planned&&!p.moving)facing.yaw=row.g.rotation.y;`]
  ]);
  await edit('territos/v17/rewards.js',[
    ['const RivalRecord=(()=>{',record+'\nconst RivalRecord=(()=>{'],
    ['    const result=normalizeRewards300(data);',`    const service=data.rewardBook?.service400;
    const result=normalizeRewards300(data);
    if(service)result.rewardBook.service400=Service400.clean(service);`],
    ['    TreasuryBook.win(d,a);','    Service400.settle(b,a);\n    TreasuryBook.win(d,a);']
  ]);
  await edit('territos/commander.js',[
    ['  if(scenario.encounter)state.encounter=scenario.encounter;',`  if(scenario.encounter)state.encounter=scenario.encounter;
  if(state.matchMode==='campaign'&&!state.rival&&!state.attempt.test&&typeof FieldDesk400!=='undefined'){
    state.orders400=FieldDesk400.orders();
    state.shine400=deck.filter(id=>EliteGrowth.status(profileData,id).rank===6);
  }`],
    ['  const log250=globalThis.CoriumLog250?.snapshot(match,attempt);',`  if(!attempt.fragmentsOnly&&typeof Service400!=='undefined')attempt.service400=Service400.snapshot(match);
  const log250=globalThis.CoriumLog250?.snapshot(match,attempt);`]
  ]);
  await edit('territos/v17/shell.js',[
    ['function deckScreen(){',desk+'\nfunction deckScreen(){\n  const favorite400=FieldDesk400.favorite();'],
    ['${RankInsignia.portrait(u.id,portrait)}${leader?', '<span data-fav400="${u.id}" ${u.id===favorite400?"":"hidden"} aria-hidden="true">★</span>${RankInsignia.portrait(u.id,portrait)}${leader?'],
    ['<button id="autoFill" aria-haspopup="dialog">','<button id="orders400" aria-haspopup="dialog">교전</button><button id="autoFill" aria-haspopup="dialog">'],
    ["  const picker=$('squadCaptain');","  $('orders400').onclick=FieldDesk400.settings;\n  const picker=$('squadCaptain');"],
    ['host.innerHTML=BattleMerit.banner(state,report.sides[side])+','host.innerHTML=BattleMerit.banner(state,report.sides[side])+FieldDesk400.recap(state,report.sides[side])+']
  ]);
  await edit('territos/v17/expedition.js',[
    ['<section class="eliteFieldNotes">','<button type="button" data-record400>전투 기록 · 훈장 ›</button><section class="eliteFieldNotes">'],
    ["      const info=$('eliteInfoDialog');","      const info=$('eliteInfoDialog');\n      info.querySelector('[data-record400]').onclick=()=>FieldDesk400.history(u.id);"]
  ]);
  await patch('beta-portal.css',s=>s+'\n'+css);
  await edit('territos/v17/sound.js',[
    ['let seed=74431,low=0,slow=0;const pulses=[.24,1.32,2.77,3.58,5.04,6.21,7.04];',`let seed=74431,low=0,slow=0;
    // Add the player's faction cadence to the existing sector percussion bus.
    const faction=phaseMatch?.teams?.[phaseMatch?.viewSide||0];
    const pulses=({union:[.24,.48,2.24,2.48,4.24,4.48,6.24,6.48],
      black_comet:[.19,.51,1.32,2.73,3.19,4.48,5.67,6.05,6.98],
      astra:[.42,1.73,3.06,4.43,5.72,7.08],
      monarch:[.22,1.22,1.72,2.22,4.22,5.22,5.72,6.22]})[faction]||[.24,1.32,2.77,3.58,5.04,6.21,7.04];`],
    ['      howl.rate(speed,id);howl.volume(clamp(record.level*volume()*voice.gain),id);',`      if(!custom&&kind.startsWith('receive/')&&actor?.id){
        const contacts=globalThis.CoriumContact400?.get(actor);
        if(contacts?.length>1&&contacts.at(-1).at-contacts.at(-2).at<.16) speed*=.91;
      }
      howl.rate(speed,id);howl.volume(clamp(record.level*volume()*voice.gain),id);`]
  ]);
  await edit('beta-portal.js',[
    ["    const {root,abort,previous,previousExit}=session;",`    const {root,abort,previous,previousExit}=session;
    if(!session.replay&&session.index<session.steps.length&&typeof FieldDesk400!=='undefined')
      FieldDesk400.drill(session.id,session.index+1,'left');`],
    ["    if(trialOptions?.guest)root.dataset.guest='true';",`    if(trialOptions?.guest)root.dataset.guest='true';
    if(!replay&&typeof FieldDesk400!=='undefined')FieldDesk400.drill(id,entry,'visits');`],
    ['        if(ok){s.saved=true;go(index);return}',`        if(ok){
          if(typeof FieldDesk400!=='undefined')FieldDesk400.drill(s.id,index,'finished');
          s.saved=true;go(index);return
        }`],
    ["  window.addEventListener('corium-training-saved',checkpoint);",`  window.addEventListener('corium-training-saved',checkpoint);
  window.addEventListener('online',()=>{
    if(!user||!cloudReady||closing||conflict||retryAt===Infinity||syncing||activeProfile!==':beta:'+user.id)return;
    retryAt=0;checkpoint();
  });`],
    ['  function saveRound(match){',`  function background400(){
    if(typeof state==='undefined'||!state||state.phase!=='command'||state.settlingCommand||state.pause||
       state.ready?.[0]||state.ready?.[1]||state.winner!==null||!eligible(state))return;
    if(state.captains.some(u=>!u.side&&u.live&&u.commands?.length))saveRound(state,true);
  }
  document.addEventListener?.('visibilitychange',()=>{if(document.hidden)background400()});
  function saveRound(match,resuming=false){`],
    ['const row={build,match:structuredClone(match)};',`const row={build,match:structuredClone(match),resuming};
      if(resuming)for(const u of row.match.captains){u.mode=null;u.targetSkillId=null}`],
    ["m.round+'라운드 커맨드 시작 시점", "m.round+(row.resuming?'라운드 명령 저장 시점':'라운드 커맨드 시작 시점')+'"],
    ["'\\n이 라운드에서 내렸던 명령은 다시 지정해 주세요'", "(row.resuming?'\\n저장된 명령을 확인한 뒤 전투를 이어가세요':'\\n이 라운드에서 내렸던 명령은 다시 지정해 주세요')"]
  ]);
}
