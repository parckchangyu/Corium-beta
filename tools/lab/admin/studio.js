'use strict';
const $=id=>document.getElementById(id);
let state,selectedJob,currentEditRev,working=false,lastJobs='';
const terms={hp:'체력',atk:'공격력',defense:'방어율',spd:'속도',rng:'사거리',mov:'이동력',cost:'출격 비용',union:'연합군',black_comet:'블랙코멧',astra:'아스트라',completed:'완료',running:'실행 중',queued:'대기',paused:'일시 중단',error:'오류',first:'선공',second:'후공'};
const reasons={'requested-sample-complete':'요청한 표본 수 완료','insufficient-confidence-or-locked':'통계적 근거 부족 또는 수정 잠금','abnormal-matches-recorded':'비정상 종료 경기 있음','no-training-improvement-within-trial-budget':'탐색 한도 안에서 개선 없음','not-confirmed-on-holdout':'검증 시나리오에서 개선 재현 실패','held-out-improvement-requires-operator-selection':'검증 시나리오에서도 개선 확인'};
const tr=s=>terms[s]||s,short=v=>v?v.slice(0,10):'대기',pct=v=>Number.isFinite(v)?(100*v).toFixed(1)+'%':'—';
const elm=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
const btn=(label,fn)=>{const b=elm('button',label);b.type='button';b.onclick=()=>run(fn);return b};
const option=(name,value)=>new Option(name,value);
const message=(msg,error=false)=>{const el=$('notice');el.textContent=msg;el.classList.toggle('error',error)};
async function api(action,body){const r=await fetch('/api/'+action,body?{method:'POST',headers:{'Content-Type':'application/json','X-Corium-Action':'1'},body:JSON.stringify(body)}:{cache:'no-store'});if(r.status===401){location.assign('/login');throw Error('로그인이 필요합니다.')}const data=await r.json();if(!r.ok)throw Error(data.error||'요청을 처리할 수 없습니다.');return data}
async function run(fn){if(working)return;working=true;try{await fn()}catch(e){message(e.message,true)}finally{working=false}}
async function act(key,data={},rev=state.rev){await api(key,{...data,rev});await refresh(true);message('저장했습니다.')}
function table(head,rows){const wrap=elm('div',null,'data'),t=elm('table'),h=t.createTHead().insertRow();head.forEach(v=>h.append(elm('th',v)));const body=t.createTBody();rows.forEach(row=>{const r=body.insertRow();row.forEach(v=>r.append(elm('td',v)))});wrap.append(t);return wrap}
function chosen(id,options){const el=$(id),previous=el.value;el.replaceChildren(...options);if([...el.options].some(o=>o.value===previous))el.value=previous}
function strip(parent,items){$(parent).replaceChildren(...items.map(([name,value,note])=>{const e=elm('div');e.title=value;e.append(elm('small',name),elm('b',value.length>18?short(value):value,'hash'));if(note)e.append(elm('small',note,'channelsub'));return e}))}
function showEditor(){const id=$('unit').value,k=$('stat').value;if(!id||!k)return;currentEditRev=state.rev;const rows=[state.baseRows,state.labRows,state.betaRows].map(a=>a.find(u=>u.id===id));const unit=rows[1],f=state.factions.find(f=>f.id===unit.faction);$('elitePassives').textContent=[...(f?.passives||[]),f?.roleAbilities?.[unit.role],...(unit.personalPassives||[])].filter(Boolean).map(id=>f?.abilityNames?.[id]||id).join(' · ');strip('values',rows.map((u,i)=>[['실험 기준','LAB','BETA'][i],String(u[k])]));$('edit').elements.value.value=rows[1][k];$('edit').elements.value.step=k==='cost'?'5':'any';const r=state.rules[id][k];for(const name of ['min','max','step','cap'])$('rule').elements[name].value=r[name];$('rule').elements.locked.checked=r.locked;$('edit').querySelector('button').disabled=r.locked}
function showEconomy(){
  const level=Number($('carrierLevel').value),fields=$('economyForm').elements,e=state.labEconomy;
  for(const [k,v] of Object.entries(e.trooperCombat))fields[k].value=v;
  fields.deliveryHealPercent.value=e.deliveryHealPercent;fields.mineCrowdingPercent.value=e.mineCrowdingPercent;fields.recruitCost.value=e.recruitCost;fields.capacity.value=e.capacity[level];
  fields.expansionCost.disabled=level===9;fields.expansionCost.value=e.expansionCost[level]??'';
}
for(let i=0;i<10;i++)$('carrierLevel').add(option('Lv.'+(i+1),String(i)));
$('carrierLevel').onchange=showEconomy;
$('economyForm').onsubmit=event=>{
  event.preventDefault();
  const level=Number($('carrierLevel').value),fields=event.target.elements,economy=structuredClone(state.labEconomy);
  for(const k of Object.keys(economy.trooperCombat))economy.trooperCombat[k]=fields[k].valueAsNumber;
  economy.deliveryHealPercent=fields.deliveryHealPercent.valueAsNumber;economy.mineCrowdingPercent=fields.mineCrowdingPercent.valueAsNumber;economy.recruitCost=fields.recruitCost.valueAsNumber;economy.capacity[level]=fields.capacity.valueAsNumber;
  if(level<9)economy.expansionCost[level]=fields.expansionCost.valueAsNumber;
  run(()=>act('economy',{economy},currentEditRev));
};
const labels={perAlly:'협동 · 인접 1기당',maxBonus:'협동 · 최대',cargoRate:'약탈 · 적재량',healRate:'공명 · 최대 체력'};
$('factionForm').onsubmit=event=>{
  event.preventDefault();const economy=structuredClone(state.labEconomy);
  for(const input of $('factionInputs').querySelectorAll('input'))economy.factions[input.dataset.faction][input.name]=input.valueAsNumber/100;
  run(()=>act('economy',{economy},currentEditRev));
};
const tacticLabels={hit:'명중',predicted:'엘리트 예측 적중',graze:'스침',intercept:'경계 타격',evade:'완전 회피',guardRange:'경계 반경 (고정)',guardUses:'구버전 경계 횟수 배율 (보존용)'};
function renderTactics(){
  const inputs=Object.entries(state.labEconomy.tactics||{}).filter(([key])=>key!=='guardUses').map(([key,value])=>{
    const count=key.startsWith('guard'),input=elm('input'),label=elm('label',tacticLabels[key]+(count?'':' 피해 (%)'));
    Object.assign(input,{type:'number',required:true,name:key,min:count?1:0,max:count?1:key==='predicted'?200:100,step:count?'1':'any',value:count?1:value*100,disabled:count});
    label.append(input);return label;
  });
  $('tacticsInputs').replaceChildren(...inputs);
}
$('tacticsForm').onsubmit=event=>{
  event.preventDefault();const economy=structuredClone(state.labEconomy);
  for(const input of $('tacticsInputs').querySelectorAll('input'))economy.tactics[input.name]=input.valueAsNumber/(input.name.startsWith('guard')?1:100);
  run(()=>act('economy',{economy},currentEditRev));
};
const roleLabels={sacrifice:'희생 · 이전 비율 (%)',splash:'확산 · 추가 피해 (%)',suppression:'제압 · 이동 감소 (칸)',aid:'구호 · 최대 체력 (%)'};
const regionFields=[
  ['carrierHP','캐리어 내구도',100,20000],['rockfall.period','낙석 주기',1,30],['rockfall.count','주기당 낙석',1,7],['rockfall.hits','장애물 파괴에 필요한 공격 횟수',1,30],['rockfall.max','최대 암석',1,7],
  ['vein.period','광맥 주기',1,30],['vein.multiplier','채굴 배율',1,5],['pulse.period','맥동 주기',1,30],['pulse.size','맥동 한 변',1,4],['pulse.damage','맥동 피해',1,500]
];
function renderRegion(){
  const e=state.labEconomy;
  $('regionInputs').replaceChildren(...regionFields.map(([path,title,min,max])=>{
    const [group,key]=path.split('.'),label=elm('label',title),input=elm('input');
    Object.assign(input,{name:path,type:'number',min,max,step:key==='multiplier'?.1:1,value:key?e.environment?.[group]?.[key]??(path==='rockfall.hits'?3:''):e.carrierHP??'',required:true});
    label.append(input);return label;
  }));
}
$('regionForm').onsubmit=event=>{
  event.preventDefault();const economy=structuredClone(state.labEconomy);
  economy.environment??={};
  for(const input of $('regionInputs').querySelectorAll('input')){
    const [group,key]=input.name.split('.');
    if(key)(economy.environment[group]??={})[key]=input.valueAsNumber;else economy.carrierHP=input.valueAsNumber;
  }
  run(()=>act('economy',{economy},currentEditRev));
};
function renderRoles(){
  const labels=Object.entries(state.labEconomy.rolePassives||{}).map(([k,v])=>{
    const step=k==='suppression',input=elm('input'),label=elm('label',roleLabels[k]);
    Object.assign(input,{type:'number',name:k,min:0,max:step?3:100,step:step?'1':'any',value:v*(step?1:100),required:true});
    label.append(input);return label;
  });
  $('roleInputs').replaceChildren(...labels);
}
$('roleForm').onsubmit=event=>{
  event.preventDefault();const economy=structuredClone(state.labEconomy);
  for(const input of $('roleInputs').querySelectorAll('input'))economy.rolePassives[input.name]=input.valueAsNumber/(input.name==='suppression'?1:100);
  run(()=>act('economy',{economy},currentEditRev));
};
const skillFields={range:'사거리',radius:'범위',power:'효과 계수',duration:'지속 · 초',castTime:'시전 · 초',cooldownRounds:'쿨타임 · 라운드'};
function renderSkillEditor(){
  const row=state.labEconomy.skills?.[$('skillPick').value];
  $('skillFields').replaceChildren(...Object.entries(row||{}).map(([k,v])=>{
    const label=elm('label',k==='duration'&&['C08','FA02'].includes($('skillPick').value)?'지속 · 턴':skillFields[k]),input=elm('input');
    Object.assign(input,{type:'number',name:k,value:v,step:'any',min:0,required:true});label.append(input);return label;
  }));
}
$('skillPick').onchange=renderSkillEditor;
$('skillEdit').onsubmit=e=>{
  e.preventDefault();const economy=structuredClone(state.labEconomy);
  for(const input of $('skillFields').querySelectorAll('input'))economy.skills[$('skillPick').value][input.name]=input.valueAsNumber;
  run(()=>act('economy',{economy},currentEditRev));
};
function renderState(){
 chosen('skillPick',Object.keys(state.labEconomy.skills||{}).map(k=>option(k+' '+(state.factions.flatMap(f=>Object.entries(f.abilityNames||{})).find(([id])=>id===k)?.[1]||''),k)));renderSkillEditor();
 renderRegion();renderRoles();
 renderTactics();
 const inputs=[];
 for(const f of state.factions){
   terms[f.id]=f.n;
   for(const [k,v] of Object.entries(state.labEconomy.factions?.[f.id]||f.balance)){
     const label=elm('label',f.n+' · '+(labels[k]||k)+' (%)'),input=elm('input');
     Object.assign(input,{type:'number',min:0,max:100,step:'any',required:true,name:k,value:v*100});input.dataset.faction=f.id;label.append(input);inputs.push(label);
   }
 }
 $('factionInputs').replaceChildren(...inputs);
 showEconomy();
 strip('channels',[['LAB',state.lab,'실험 데이터'],['BETA',state.beta,'모바일 테스트'],['PUBLIC',state.public?.balanceVersion||'첫 배포 대기','테리토스 안정판']]);
 chosen('unit',state.labRows.map(u=>option(tr(u.faction)+' · '+u.name+' ('+u.id+')',u.id)));
 chosen('snapshot',state.snapshots.map(v=>option((v.label||v.kind)+' · '+short(v.version),v.version)));
 chosen('stable',state.releases.filter(r=>r.id!==state.public?.id).map(r=>option(short(r.id)+' · '+r.at.slice(0,10),r.id)));
 const channelVersions={BETA:state.beta,LAB:state.lab,...(state.public?{PUBLIC:state.public.balanceVersion}:{})};
 for(const id of ['fromChannel','toChannel']){const first=!$(id).options.length;chosen(id,Object.keys(channelVersions).map(k=>option(k,k)));if(first)$(id).value=id==='fromChannel'?'BETA':'LAB'}
 $('versions').replaceChildren(table(['채널','엔진','데이터','빌드'],[['LAB',short(state.engine),short(state.lab),short(state.build)],['BETA',short(state.engine),short(state.beta),short(state.build)],['PUBLIC',short(state.public?.engineVersion),short(state.public?.balanceVersion),short(state.public?.build)]]));
 $('recover').hidden=!state.operation;
 $('clonePublic').disabled=!state.public;$('rollback').disabled=!state.pagesReady||!$('stable').value;
 $('approve').disabled=!state.validation;$('publish').disabled=!state.approval||!state.pagesReady;
 $('promote').disabled=state.lab===state.beta;
 $('validation').textContent=state.validation?'검증 완료 · '+state.validation.note:'이 BETA 빌드의 실기 검증을 기다리고 있습니다.';
 $('publicState').textContent=(state.approval?'승인된 후보 '+short(state.approval.id)+' · ':'')+(state.pagesReady?'공개 대상 '+state.pagesTarget:'GitHub Pages 서버 연결 대기');
 $('history').replaceChildren(...state.history.slice(0,25).map(v=>{const e=elm('div',null,'entry');e.append(elm('b',v.kind+' '),elm('small',v.at.slice(0,16).replace('T',' ')+' UTC · '+short(v.version)),elm('span',' '+(v.label||'')));return e}));showEditor()
}
function renderJobs(){const key=JSON.stringify(state.jobs.map(j=>[j.id,j.status,j.done,j.total]));if(key===lastJobs)return;lastJobs=key;
 const completed=state.jobs.filter(j=>j.status==='completed');
 for(const name of ['jobA','jobB'])chosen(name,completed.map(j=>option(short(j.id)+' · '+(j.done||0)+'경기',j.id)));
 if($('jobA').value===$('jobB').value&&completed.length>1)$('jobB').selectedIndex=1;
 $('compareJobs').disabled=completed.length<2;
 const cards=state.jobs.map(j=>{const row=elm('div',null,'job'),meta=elm('div');meta.append(elm('b',(j.mode==='optimize'?'자동 밸런싱':'반복 전투')+' · '+tr(j.status)),elm('div',short(j.id)+' · '+(j.done||0)+' / '+(j.total||'…')+'경기','channelsub'));const bar=elm('progress');bar.value=j.done||0;bar.max=j.total||1;meta.append(bar);
 const actions=elm('div',null,'actions');actions.append(btn('결과 보기',()=>showJob(j.id)));if(['running','queued'].includes(j.status))actions.append(btn('중단',()=>act('job-control',{id:j.id,command:'pause'})));if(['paused','error','failed'].includes(j.status))actions.append(btn('재개',()=>act('job-control',{id:j.id,command:'resume'})));row.append(meta,actions);return row});$('jobs').replaceChildren(...(cards.length?cards:[elm('p','실험을 시작하면 진행률과 결과를 여기서 확인할 수 있습니다.')]))}
function summaryTable(title,groups,paired){const d=elm('details');d.open=paired;d.append(elm('summary',title));const rows=Object.entries(groups||{}).map(([key,v])=>[key.split('/').map(tr).join(' / '),v.n,v.wins+' / '+v.losses+' / '+v.draws,pct(paired?v.pairedRate:v.winRate),(paired?v.pairedCI95:v.ci95)?.map(pct).join(' – ')||'—']);d.append(table(['조건','표본','승 / 패 / 무',paired?'쌍 점수':'승률','95% 구간'],rows));return d}
async function showJob(id){selectedJob=id;const data=await api('job?id='+id),r=data.result,s=r?.summary||data.summary;const box=$('result');box.replaceChildren(elm('h2','실험 결과 · '+short(id)),elm('p',reasons[data.reason]||data.reason||tr(data.status)));
 if(s?.telemetry?.matches){const m=s.telemetry,names=Object.assign({},...state.factions.map(f=>f.abilityNames));
  box.append(elm('p','평균 경기 '+m.meanSeconds.toFixed(1)+'초 · 평균 경제 격차 ◆'+m.meanGap.toFixed(1)+' · 소멸 화물 ◆'+m.lostCargo),
    ...(m.skills?[table(['액티브','시전','실패','피해','회복','흡수','경감','속박(초)','이동','트루퍼 처치','소실 화물'],Object.entries(m.skills).sort().map(([id,v])=>[names[id]||id,...['casts','failed','damage','healing','absorbed','prevented','controlSeconds','moves','crewKills','cargoLost'].map(k=>(v[k]||0).toFixed(1))]))]:[]),
    table(['패시브','발동','회당 효과'],Object.entries(m.passives).map(([k,v])=>[names[k]||k,v.count,(v.total/v.count*(k==='cooperation'?100:1)).toFixed(2)+(k==='cooperation'?'%':'')])),
    ...(m.fieldUnits?[table(['엘리트','출격','평균 피해','평균 받은 피해','회복','보호','처치 (트루퍼 / 엘리트)','차단 화물','약탈'],Object.entries(m.fieldUnits).sort().map(([id,v])=>[id,v.n,...[v.dealt,v.taken,v.healing,v.protection].map(n=>(n/v.n).toFixed(1)),v.crew+' / '+v.elites,v.cargo,v.stolen]))]:[]),
    summaryTable('세력별 승패',m.byFaction),summaryTable('경기 길이별 승패',m.byLength),
    table(['세력','평균 보유','평균 납품'],Object.entries(m.economy).map(([id,x])=>[tr(id),(x.balance/x.n).toFixed(1),(x.deposits/x.n).toFixed(1)])),
    table(['엘리트','평균 전장 생존 시간'],Object.entries(m.lifetimes).map(([id,x])=>[id,(x.seconds/x.n).toFixed(1)+'초'])),
    table(['패시브','병과','발동','평균 효과'],Object.entries(m.passives).flatMap(([id,p])=>Object.entries(p.roles).map(([role,x])=>[names[id]||id,role,x.count,(x.total/x.count).toFixed(3)]))));
 }
 if(s){box.append(elm('p',Object.entries(s.counts).map(([k,v])=>({win:'승',loss:'패',draw:'무',timeout:'시간 초과',error:'비정상 종료'}[k])+' '+v).join('  ·  '),'metrics'),summaryTable('세력별 1:1',s.matchups,true),summaryTable('출발 위치',s.bySite),summaryTable('선공 · 후공',s.byInitiative),summaryTable('보스전',s.bossMatchups));}
 for(const [i,e] of (r?.experiments||[]).entries())box.append(elm('p','후보 '+(i+1)+' · '+e.patch.id+' '+tr(e.patch.stat)+' → '+e.patch.value+' · 평균 목표 편차 '+pct(e.loss)));
 if(r?.holdout)box.append(elm('p','별도 검증 시나리오 편차 '+pct(r.holdout.lossBefore)+' → '+pct(r.holdout.lossAfter)));
 if(r?.candidate)box.append(btn('검증된 후보를 LAB에 채택',()=>act('result',{id})));box.scrollIntoView({block:'nearest'})}
async function refresh(full=false){const next=await api('state'),changed=state&&state.rev!==next.rev;if(!full&&changed){message('다른 작업에서 데이터가 변경됐습니다. 탭을 다시 선택해 최신 데이터를 확인하세요.',true);state.jobs=next.jobs;renderJobs();return}state=next;if(full)renderState();renderJobs()}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>run(async()=>{await refresh(true);document.querySelectorAll('main>section').forEach(e=>e.hidden=e.id!==b.dataset.tab);document.querySelectorAll('[data-tab]').forEach(e=>e.removeAttribute('aria-current'));b.setAttribute('aria-current','page');message('')});
$('stage').append(option('전체 스테이지',''),...Array.from({length:20},(_,i)=>option('스테이지 '+(i+1),i+1)));$('stage').value='1';
$('stat').append(...['hp','atk','defense','spd','rng','mov','cost'].map(k=>option(tr(k),k)));$('unit').onchange=$('stat').onchange=showEditor;
function form(id,fn){$(id).onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));run(()=>fn(d))}}
form('newRun',async d=>{await act('job',{mode:d.mode,pairs:+d.pairs,seed:+d.seed,stage:d.stage?+d.stage:null});message('워커에 실험을 등록했습니다.')});
const target=()=>({id:$('unit').value,stat:$('stat').value});
form('edit',d=>act('edit',{...target(),value:+d.value},currentEditRev));
form('rule',d=>act('rule',{...target(),rule:{locked:!!d.locked,min:+d.min,max:+d.max,step:+d.step,cap:+d.cap}},currentEditRev));
form('save',d=>act('save',{label:d.label}));
function click(id,fn){$(id).onclick=()=>run(fn)}
click('lock',()=>act('lock-unit',{id:$('unit').value,locked:true}));click('unlock',()=>act('lock-unit',{id:$('unit').value,locked:false}));
click('restore',()=>act('restore',{id:$('snapshot').value}));click('reset',()=>act('reset'));for(const [id,channel] of [['cloneBeta','BETA'],['clonePublic','PUBLIC']])click(id,()=>act('clone',{channel}));
click('showDiff',async()=>{const lookup={LAB:state.lab,BETA:state.beta,PUBLIC:state.public?.balanceVersion},a=$('fromChannel').value,b=$('toChannel').value;const d=await api('compare?from='+lookup[a]+'&to='+lookup[b]);$('diff').replaceChildren(d.length?table(['대상','항목',a,b],d.map(v=>[v.name,tr(v.stat),v.from,v.to])):elm('p','두 버전의 능력치가 같습니다.'))});
click('compareJobs',async()=>{const aa=$('jobA').value,bb=$('jobB').value;if(aa===bb)throw Error('서로 다른 두 실험을 선택하세요.');
 const [a,b]=await Promise.all([aa,bb].map(id=>api('job?id='+id)));const groups=[...new Set([...Object.keys(a.result.summary.matchups),...Object.keys(b.result.summary.matchups)])];
 $('jobDiff').replaceChildren(table(['대결',short(aa)+' 쌍 점수',short(bb)+' 쌍 점수'],groups.map(k=>[k.split('/').map(tr).join(' / '),pct(a.result.summary.matchups[k]?.pairedRate),pct(b.result.summary.matchups[k]?.pairedRate)])),elm('p','동일한 스테이지와 시드로 실행한 두 작업을 비교하면 시나리오 차이를 줄일 수 있습니다.'))});
click('recover',()=>act('reconcile'));
click('promote',()=>act('apply-beta',{version:state.lab}));
form('validate',d=>act('validate',{note:d.note,version:state.beta,build:state.build}));
click('approve',async()=>{if(confirm('이 빌드의 자동 테스트를 실행하고 공개 후보로 승인할까요?')){message('배포 전 테스트를 실행하고 있습니다.');await act('approve',{version:state.beta,build:state.build})}});
click('publish',async()=>{if(confirm('승인한 빌드 '+short(state.approval.id)+'를 실제 PUBLIC에 공개할까요?'))await act('publish',{id:state.approval.id})});
click('rollback',async()=>{if(confirm('PUBLIC을 선택한 안정판으로 되돌릴까요?'))await act('rollback',{id:$('stable').value})});
run(()=>refresh(true));setInterval(()=>{if(!document.hidden&&!working&&state)run(()=>refresh())},3500);

const modeNames={campaign:'캠페인',ai_battle:'AI 대전',friend_match:'친구대전',simulation:'시뮬레이션'};
const sourceNames={live:'실제 유저',simulation:'AI 시뮬레이션',qa:'개발 QA'};
const groupKey=r=>[r.mode,r.engine_version,r.balance_version];
const groupLabel=r=>[modeNames[r.mode]||r.mode,r.engine_version,r.balance_version];
function showHumanData(data){
 const host=$('humanResults');host.replaceChildren();
 host.append(elm('h3',sourceNames[data.source]+' · '+data.matches+'경기 / 실제 계정 '+data.distinct_players+'명'));
 if(!data.matches){host.append(elm('p','수집된 해당 출처의 경기가 아직 없습니다.'));return}
 const sets=[
 ['경기 통계',data.groups,['모드','엔진 해시','밸런스 해시','경기 수','평균 초','평균 라운드','경제 종료','캐리어 종료','무승부'],r=>[...groupLabel(r),r.matches,(Number(r.avg_duration_ms)/1000).toFixed(1),r.avg_rounds,r.economic_wins,r.carrier_ends,r.draws]],
 ['세력별 전적',data.factions,['모드','엔진 해시','밸런스 해시','조작 주체','세력','표본','승','패','무','승률'],r=>[...groupLabel(r),r.actor_type,tr(r.faction),r.appearances,r.wins,r.losses,r.draws,pct(r.wins/r.appearances)]],
 ['엘리트 편성 및 출격',data.units,['모드','엔진 해시','밸런스 해시','조작 주체','엘리트','레벨','승급','편성','출격 경기','편성 승률'],r=>[...groupLabel(r),r.actor_type,r.elite_id,r.level,r.tier,r.picks,r.deployed_matches,pct(r.wins/r.picks)]],
 ['전장',data.maps,['모드','엔진 해시','밸런스 해시','스테이지','경기','평균 초'],r=>[...groupLabel(r),r.stage_id,r.matches,(Number(r.avg_duration_ms)/1000).toFixed(1)]],
 ['인간 좌석의 수락된 명령',data.commands,['모드','엔진 해시','밸런스 해시','명령','횟수','경기 수'],r=>[...groupLabel(r),r.event_type,r.uses,r.matches]]
 ];
 for(const [title,rows,head,make] of sets){host.append(elm('h3',title));if(rows.length)host.append(table(head,rows.map(make)));else host.append(elm('p','기록 없음'))}
}
$('humanFilter').onsubmit=event=>{event.preventDefault();run(async()=>{
 const qs=new URLSearchParams([...new FormData(event.target)].filter(([,v])=>v));
 $('humanStatus').textContent='조회 중';$('humanResults').replaceChildren();
 try{const data=await api('human-data?'+qs);showHumanData(data);$('humanStatus').textContent='조회 완료'}
 catch(e){$('humanStatus').textContent=e.message;throw e}
})};
