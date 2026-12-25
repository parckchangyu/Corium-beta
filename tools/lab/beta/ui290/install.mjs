import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {readyFilter290,groupShards290,previewSeat290,reserveDrag290,resultShortcut290} from './interaction.mjs';

// Apply only to the lab output after release250. A moved anchor must break the
// build instead of silently dropping a gesture or part of a confirmation flow.
function edit(source,anchor,change){
  const at=source.indexOf(anchor);
  if(at===-1||source.indexOf(anchor,at+1)!==-1)throw Error('UI 290 anchor: '+anchor);
  const text=typeof change==='function'?change(anchor):change;
  return source.slice(0,at)+text+source.slice(at+anchor.length);
}

function shell(source){
  const patch=(...args)=>{source=edit(source,...args)};
  // Keep only a reference to the last screen in this active profile, in RAM.
  patch('function homeScreen(){',s=>'const recentMenu290=new WeakMap();\n'+s);
  patch("const changing=pane.dataset.page!==menu;",s=>s+
    "\n  if(profileData&&menu!=='home'&&Expedition.nav.some(([page])=>page===menu))recentMenu290.set(profileData,menu);\n  ");
  patch("$('homeStart').onclick=()=>showMenu('stages');",s=>s+
    "\n  for(const b of pane.querySelectorAll('.homeLinks [data-page]')){"+
    "\n    if(b.dataset.page!==recentMenu290.get(profileData))continue;"+
    "\n    b.dataset.recent='';b.setAttribute('aria-description','최근 메뉴');\n  }");

  patch('const Hangar=(()=>{',s=>s+'\n'+previewSeat290+'\n'+reserveDrag290);
  patch("function open(tab,incoming=null){","function open(tab,incoming=null,dropSeat=null){");
  patch('let work=baseline.slice(),equal=false',s=>
    'if(Number.isInteger(dropSeat)&&dropSeat>0&&dropSeat<baseline.length)seat=dropSeat;\n    '+s);
  patch("b.onclick=()=>open('swap',b.dataset.pick);",s=>s+
    "\n      reserveDrag290(b,deck,(id,index)=>open('swap',id,index));");
  patch('대기 명단 <small>보유 ',s=>'대기 명단 <small>'+interp("deck.length===DECK_SIZE&&bench.length?'⇄ 끌어 비교 · ':''")+'보유 ');
  // Show the numerical swap comparison before long synergy explanations.
  const diff=interp('diff(gained,true)')+interp('diff(lost,false)');
  patch(diff,'');
  patch('<p>'+interp("a?actions(a)+' → ':''"),s=>diff+'\n        '+s);
  patch('교체할 자리 → 후보 선택','탑승석과 후보를 선택하세요');
  patch('미보유 대원도 비교 가능','미보유 대원은 비교만 가능');

  patch('function supplyChoice(items,profile,unit,status){',s=>groupShards290+'\n'+s);
  patch("if(item.duplicate)return '조각 +'+item.fragments;",s=>
    "if(item.count290>1)return item.count290+'회 · +'+item.fragments;\n    "+s);
  patch('function present(summary){','function present(summary,grouped=false){');
  patch("panel.innerHTML=summary?items.map(tile).join(''):tile(items[index],0);",
    "panel.innerHTML=summary?(grouped?groupShards290(items):items).map(tile).join(''):tile(items[index],0);");
  patch('const eligible=new Set();',s=>
    "receipt.querySelector('[data-merge-shards]')?.remove();\n      "+
    "if(summary&&groupShards290(items).length<items.length){\n"+
    "        const merge=document.createElement('button');\n"+
    "        merge.type='button';merge.dataset.mergeShards='';\n"+
    "        merge.textContent=grouped?'개별 보기':'조각 합산';\n"+
    "        merge.setAttribute('aria-pressed',String(grouped));\n"+
    "        merge.onclick=()=>{if(dialog.open&&!receipt.inert)present(true,!grouped)};\n"+
    "        next.parentElement.prepend(merge);\n"+
    "      }\n      "+s);
  patch("next.focus({preventScroll:true});\n      cue(summary?",s=>
    "if(dialog.hasAttribute('data-grouped')||grouped){\n"+
    "        dialog.toggleAttribute('data-grouped',grouped);dialog.dataset.regrouped='';\n"+
    "        receipt.querySelector('[data-merge-shards]')?.focus({preventScroll:true});\n"+
    "        return;\n      }\n      "+s);
  patch("if(last)skip.hidden=true;",s=>s+"\n      if(many)skip.textContent='한번에 보기';");
  patch('>건너뛰기</button><button type="button" data-arrival','>바로 보기</button><button type="button" data-arrival');
  patch('function showOutcomePopup(){',s=>resultShortcut290+'\n'+s);
  patch('updateHUD();layer.showModal();',s=>'resultShortcut290(layer,state);\n  '+s);
  return source;
}
function interp(name){return '$'+'{'+name+'}'}

function tactics(source){
  const patch=(...args)=>{source=edit(source,...args)};
  patch("icon('stats')+'</button><button data-info-elite=", "icon('stats')+'<span>능력</span></button><button data-info-elite=");
  patch("icon(FieldAbilities.list(cp)[0]?.icon||'guard')+'</button>'+","icon(FieldAbilities.list(cp)[0]?.icon||'guard')+'<span>특성</span></button>'+");
  patch("b.title='예약 취소';b.dataset.clear=b.dataset.mode;",s=>s+
    "\n      b.setAttribute('aria-description','다시 탭해 예약 취소');");
  patch("delete $('aimCancel').dataset.skill;$('aimCancel').hidden=false;$('aimCancel').textContent=move?'이동할 칸 선택　×':'공격할 대상 또는 칸 선택　×';",
    "const cancel=$('aimCancel');delete cancel.dataset.skill;cancel.dataset.intent=b.dataset.mode;\n"+
    "      cancel.hidden=false;cancel.textContent=move?'이동할 칸 선택　×':'공격 대상·칸 선택　×';");
  patch("const cancel=$('aimCancel');delete cancel.dataset.skill;cancel.hidden=false;",
    "const cancel=$('aimCancel');delete cancel.dataset.skill;delete cancel.dataset.intent;cancel.hidden=false;");
  // Reuse existing order and health buckets, never peek at enemy plans.
  patch("b.dataset.slotHealth=health;",s=>s+
    "\n    b.dataset.alert=health==='critical'?'!!':health==='warning'?'!':'';");
  patch('b.innerHTML=u?',s=>s+"(b.dataset.alert?'<i class=\"rosterAlert\" aria-hidden=\"true\">'+b.dataset.alert+'</i>':'')+");
  patch("'<i class=\"orderMark\">'+mark+'</i>'",
    "'<i class=\"orderMark\" aria-hidden=\"true\" data-waiting=\"'+(mark==='미지정')+'\">'+(mark==='미지정'?'○':mark)+'</i>'");
  return source;
}

function expedition(source){
  const patch=(...args)=>{source=edit(source,...args)};
  patch('function rankOrder(a,b){',s=>readyFilter290+'\n'+s);
  patch("const pool=results.filter(u=>",s=>s+"(filters.sort!=='ready'||readyFilter290(u,owned,growthAdapter.status))&&");
  patch("['growth','성장 가능순']",s=>s+",['ready','성장·승급만']");
  patch("Object.assign(filters,{query:'',role:'',owned:false});",s=>s+
    "\n        if(filters.sort==='ready')filters.sort=$('eliteSort').value='code';");
  patch("Object.assign(filters,{faction:id,role:'',query:'',owned:false});",s=>s+"if(filters.sort==='ready')filters.sort='code';");
  patch('aria-label="정렬"','aria-label="정렬과 성장 대상"');
  patch("g.ready?'성장 가능':'조각 '", "g.ready?'성장 후 '+(g.fragments-g.cost)+'개':'조각 '");
  return source;
}

function training(source){
  const patch=(...args)=>{source=edit(source,...args)};
  // Continue from the official checkpoint, including non-cadet returning
  // players. Keep in-academy next/award elements and the ledger untouched.
  patch('<header><h2>훈련</h2><button type="button" data-convoy>',
    '<header><h2>훈련</h2>'+interp("!guided&&!complete&&(completed.length||cursor)?'<button type=\"button\" class=\"quickDrill\" data-resume-lesson=\"'+next+'\" aria-label=\"'+all.find(i=>i.id===next).title+' 이어 하기\">'+next+' 이어 하기 ›</button>':''")+'<button type="button" data-convoy>');
  patch("if(b.hasAttribute('data-save-retry'))return go(s.steps.length);",s=>
    "if(b.hasAttribute('data-point-now')){pointHere();return}\n    "+s);
  patch('s.hintTimer=setTimeout(()=>{',s=>
    "const tip=document.createElement('button');tip.type='button';tip.dataset.pointNow='';\n"+
    "      tip.textContent='힌트';tip.setAttribute('aria-label','누를 위치 보기');\n"+
    "      s.coach.querySelector('small span').before(tip);\n      "+s);
  patch("!LandscapeGate.blocked())pointHere();\n      },6500);","!LandscapeGate.blocked())pointHere();\n      },3500);");
  patch('테리토스에 착륙했어요','테리토스 착륙');
  patch('지휘관님, 해안에 무사히 도착했어요\\n이 행성에 묻힌 코리움을 차지하려고 네 세력이 모였어요',
    '코리움을 차지하려고 네 세력이 모였어요\\n해안에 있는 우리 기지부터 찾아볼게요');
  patch("carrier(0,'아군 캐리어를 눌러 보세요','해안에 정박한 아군 함선을 누르세요')",
    "carrier(0,'아군 캐리어 찾기','해안의 파란 함선을 누르세요')");
  patch("carrier(1,'적 캐리어를 찾아보세요','건너편에 적도 도착했어요\\n적 캐리어를 눌러 정찰하세요')",
    "carrier(1,'적 캐리어 정찰','건너편 적 함선을 누르세요')");
  patch('아직 출발하지 않았어요\\n반투명한 잔상은 도착할 위치예요','반투명한 잔상이 도착 지점이에요');
  patch('①이 붙은 명령을 다시 누르면 예약이 취소돼요','예약한 명령을 다시 누르면 취소돼요');
  patch('초상을 누르면 남은 체력을 볼 수 있어요','초상 탭 · 남은 체력 확인');
  patch('생존한 엘리트가 없어요','생존 엘리트 없음');
  return source;
}

export async function installUI290(root){
  const files=[
    ['territos/v17/shell.js',shell],['territos/v17/tactics.js',tactics],
    ['territos/v17/expedition.js',expedition],['beta-portal.js',training]
  ];
  const edits=await Promise.all(files.map(async([file,patch])=>[join(root,file),patch(await readFile(join(root,file),'utf8'))]));
  const css=join(root,'beta-portal.css');
  edits.push([css,await readFile(css,'utf8')+'\n'+await readFile(new URL('interface.css',import.meta.url),'utf8')]);
  await Promise.all(edits.map(([file,body])=>writeFile(file,body)));
}
