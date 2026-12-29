// Run against a packaged Three.js player, after all roster/ability adapters.
// node tools/lab/beta/hangar/check.mjs <pages-directory>
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(join(process.argv[2],'territos',file),'utf8');
const scripts=['captains.js','factions/registry.js','factions/abilities.js','factions/actives.js'];
const {roster,FieldAbilities}=runInNewContext(scripts.map(read).join('\n;')+';({roster:UNITS,FieldAbilities})');
const {SQUAD_STARTERS,DECK_SIZE}=runInNewContext(read('v17/season.js').split('const SEASON_COUNT=')[0]+';({SQUAD_STARTERS,DECK_SIZE})');
const openingCorium=Number(read('battle-v15.js').match(/const CFG=\{openingCorium:(\d+)/)[1]);
const factions=Object.keys(SQUAD_STARTERS),teams=Object.fromEntries(factions.map(team=>[team,roster.filter(u=>u.faction===team)]));
const unitById=id=>roster.find(u=>u.id===id);
const context={unitById,DECK_SIZE,CFG:{openingCorium},
  FactionRegistry:{roster:team=>teams[team],active:()=>factions.map(id=>({id}))},
  FieldAbilities};
const shell=read('v17/shell.js');
const rules=runInNewContext(shell.slice(shell.indexOf('const FormationTactics='),shell.indexOf('const Hangar='))+';FormationTactics',context);
const before=JSON.stringify(roster);
let combinations=0,checks=0;
for(const [team,units] of Object.entries(teams)){
  const own=units.map(u=>u.id),start=SQUAD_STARTERS[team];
  const all=rules.analyze(own),links=all.links.filter(l=>l.extra);
  assert.equal(links.length,1);
  const pair=links[0],lead=rules.analyze([pair.a.id]);
  const diff=rules.differences(lead,rules.analyze([pair.a.id,pair.b.id]));
  assert.ok(diff.gained.some(l=>l.extra===pair.extra));
  assert.equal(diff.lost.length,0);
  for(let size=5;size<=units.length;size++){
    const unlocked=[...start,...own.filter(id=>!start.includes(id))].slice(0,size);
    const decks=rules.suggestions(team,unlocked);
    assert.equal(decks.length,2);
    for(const {ids,filled} of decks){
      assert.ok(rules.valid(ids,team)&&rules.valid(filled,team));
      assert.ok(filled.every(id=>unlocked.includes(id)));
      const stats=rules.analyze(ids);
      assert.ok(stats.links.some(({a,b})=>a.id===ids[0]&&b.id===ids[1]),team+' missing core '+ids);
      assert.ok(stats.links.every(({a,b})=>a.id!==b.id));
      checks++;
    }
  }
  // Every distinct five-member set survives an export and import with
  // its chosen captain, regardless of unlocks on the receiving profile.
  function visit(next,ids){
    if(ids.length<DECK_SIZE){
      for(let i=next;i<=own.length-DECK_SIZE+ids.length;i++)visit(i+1,[...ids,own[i]]);
      return;
    }
    const code=rules.encode(ids,team),decoded=rules.decode(code);
    assert.equal(decoded.team,team);
    assert.deepEqual([...decoded.ids],ids);
    combinations++;
  }
  visit(0,[]);
  for(const captain of units){
    const ids=[captain.id,...start.filter(id=>id!==captain.id)].slice(0,DECK_SIZE);
    assert.deepEqual([...rules.decode(rules.encode(ids,team)).ids],ids);
    const base=rules.analyze(ids),{pairs,ready}=base;
    const original=ids.slice();
    const proposal=rules.complete(ids,team,own);
    assert.equal(!!proposal,!base.links.some(l=>l.extra));
    if(proposal){
      assert.equal(proposal.ids[0],captain.id);
      assert.ok(rules.valid(proposal.ids,team));
      assert.ok(rules.analyze(proposal.ids).links.some(l=>l.extra));
      assert.ok(proposal.ids.filter(id=>!ids.includes(id)).length<=2);
    }
    for(const need of Object.keys(base.counts)){
      const option=rules.reinforce(ids,team,own,need);
      assert.deepEqual(ids,original);
      if(!option)continue;
      assert.ok(option.seat>0&&option.owned);
      const copy=ids.slice();copy[option.seat]=option.id;
      assert.ok(rules.valid(copy,team));
      const next=rules.analyze(copy);
      assert.ok(next.counts[need]>base.counts[need]);
      const forward=rules.differences(base,next),reverse=rules.differences(next,base);
      assert.deepEqual(forward.gained,reverse.lost);
    }
    assert.equal(pairs.length,10);
    assert.equal(ready,pairs.filter(p=>p.cost<=openingCorium).length);
    for(const {a,b,cost,gap,redrawReady,redrawPairs} of pairs){
      assert.equal(cost,Math.min(a.cost,b.cost));
      assert.equal(gap,Math.max(0,cost-openingCorium));
      const rest=ids.filter(id=>id!==a.id&&id!==b.id).map(unitById);
      const expensive=rest.filter(u=>u.cost>openingCorium).length;
      assert.equal(redrawPairs,3);
      assert.equal(redrawReady,3-expensive*(expensive-1)/2);
    }
  }
}
assert.equal(combinations,62016);
assert.equal(checks,128);
assert.equal(JSON.stringify(roster),before);
assert.equal(rules.analyze([]).pairs.length,0);
assert.equal(rules.encode(['U01','U02','U03','U04','A05'],'union'),'');
for(const input of ['CR1-U0101010101','CR1-U0102030400','CR1-U0102030421','CR1-X0102030405',
  'CR1-U01020304','CR1-U010203040506','<script>alert(1)</script>','CR1-U0102030405#',null,{},5]){
  assert.equal(rules.decode(input),null);
}
console.log({combinations,checks,captains:80,openingHands:800});


// User-facing import needs a separate ownership boundary and explicit saved order,
// not merely a syntactically valid transport code. Use the assembled Hangar, with
// the real roster and a disposable profile, replacing persistence and DOM only.
async function recipient(team,start){
  const own=start.slice(),savedDecks=new Map(),writes=[];
  let dialog;
  const trigger={isConnected:true,focus(){}},swapTrigger={focus(){}};
  const profile={rewardBook:{epoch:1},presets:{},owned:{[team]:own}};
  const status={textContent:''},nodes=new Map();
  function query(selector){
    if(selector==='[role=status]')return status;
    if(selector==='.fgOptions')return {scrollTop:0,querySelector:()=>null};
    if(!nodes.has(selector))nodes.set(selector,{value:'',focus(){},select(){},setSelectionRange(){}});
    return nodes.get(selector);
  }
  const doc={
    querySelector:()=>dialog?.open?dialog:null,
    createElement:()=>({dataset:{},open:false,classList:{add(){},remove(){}},
      setAttribute(){},removeAttribute(){},querySelector:query,querySelectorAll:()=>[],addEventListener(){},
      showModal(){this.open=true},close(){this.open=false;this.onclose?.()},remove(){},
      innerHTML:''}),
    body:{append(node){dialog=node}}
  };
  const sandbox={...context,document:doc,MutationObserver:class{observe(){}disconnect(){}},
    FactionRegistry:{...context.FactionRegistry,get:id=>({n:id})},
    FieldAbilities:{activeList:u=>u.activeSkills.map(id=>({id,name:id}))},
    SkillCatalog:{entries:()=>[]},EliteGrowth:{stats:u=>u,status:()=>({rarity:'커먼'})},
    pendingSquad:null,activeProfile:'recipient',profileData:profile,prefFaction:team,activePreset:1,
    deck:own.slice(),usableRoster:()=>own.slice(),squadNames:['편성'],squadCodes:['01'],
    tokenUrl:()=>'',tokenFront:()=>'<i></i>',sameData:(a,b)=>JSON.stringify(a)===JSON.stringify(b),
    $:id=>id==='hangarStudy'?trigger:swapTrigger,pane:{querySelectorAll:()=>[],querySelector:()=>null},
    menu:'deck',renderMenu(){},rejectAction(){},Feedback:{enter(){}},uiSound(){},
    async commitManualSquad(ids){writes.push([...ids]);sandbox.deck=[...ids];savedDecks.set(team,[...ids]);return true}
  };
  const hangarStart=shell.indexOf('const Hangar='),end='return {label,line,bind,portraits};\n})();';
  const hangarEnd=shell.indexOf(end,hangarStart);
  assert.ok(hangarStart>=0&&hangarEnd>=0);
  const assembled=shell.slice(shell.indexOf('const FormationTactics='),hangarEnd+end.length);
  const api=runInNewContext(assembled+';({FormationTactics,Hangar})',sandbox);
  const click=(key,value='')=>dialog.onclick({target:{closest:()=>({dataset:{[key]:value},disabled:false,getAttributeNames:()=>[],getAttribute:()=>''})}});
  const importCode=async ids=>{
    await click('nav','share');
    dialog.oninput({target:{matches:q=>q==='[data-input]',value:api.FormationTactics.encode(ids,team)}});
    await click('load');
  };
  api.Hangar.bind();trigger.onclick();
  const moved=[own[1],own[0],...own.slice(2)];
  await importCode(moved);
  assert.ok(dialog.innerHTML.includes('미리 보는 편성')||status.textContent.includes('미리 보는 편성'));
  assert.ok(!dialog.innerHTML.includes('data-replace-missing'));
  assert.equal(writes.length,0);
  await click('apply');
  assert.deepEqual(savedDecks.get(team),moved);
  assert.deepEqual(sandbox.deck,moved);
  // Reopen from the same saved deck. One unowned same-faction ID is only a preview.
  api.Hangar.bind();trigger.onclick();
  assert.ok(dialog.innerHTML.includes('aria-label="1번 캡틴 '+unitById(moved[0]).name+' '));
  const locked=teams[team].find(u=>!own.includes(u.id)).id;
  const mixed=[locked,...moved.slice(1)];
  await importCode(mixed);
  assert.match(dialog.innerHTML,/data-replace-missing/);
  assert.match(dialog.innerHTML,/data-apply disabled/);
  assert.match(status.textContent,/미보유 1명/);
  await click('apply'); // Even a direct event cannot bypass the ownership boundary.
  assert.equal(writes.length,1);
  assert.deepEqual(sandbox.deck,moved);
  await click('replaceMissing');
  assert.match(dialog.innerHTML,/data-nav="swap" aria-pressed="true"/);
  assert.match(dialog.innerHTML,/data-seat="0" aria-pressed="true"/);
  assert.match(dialog.innerHTML,/data-mine aria-pressed="true"/);
  assert.match(dialog.innerHTML,new RegExp('data-add="'+moved[0]+'"'));
  assert.ok(!dialog.innerHTML.includes('data-add="'+locked+'"'));
  await click('add',moved[0]);
  assert.ok(!dialog.innerHTML.includes('data-replace-missing'));
  assert.equal(writes.length,1);
  assert.deepEqual(sandbox.deck,moved);
}
for(const [team,start] of Object.entries(SQUAD_STARTERS))await recipient(team,Array.from(start));
console.log('4 disposable recipient source/DOM-stub cases passed');

// The view may have gaps. Saved commands only ever contain real IDs.
{
  const src=read('commander.js');
  const seats=runInNewContext(src.slice(src.indexOf('const BoardingSeats='),src.indexOf('function selectSquadCaptain('))+';BoardingSeats',{DECK_SIZE});
  const original=[...SQUAD_STARTERS.union];
  for(let mask=0;mask<16;mask++){
    let ids=original;
    for(let i=1;i<5;i++)if(mask&(1<<(i-1)))ids=seats.edit(ids,original[i]);
    const expected=original.map((id,i)=>i&&mask&(1<<(i-1))?null:id);
    assert.deepEqual([...seats.row(ids)],expected);
    assert.deepEqual([...ids],expected.filter(Boolean));
    const leader=ids.at(-1),next=seats.promote(ids,leader);
    assert.equal(next[0],leader);
    assert.deepEqual([...seats.row(next)].map(Boolean),expected.map(Boolean));
    for(const id of original)if(!ids.includes(id))ids=seats.edit(ids,id);
    assert.deepEqual([...ids],original);
    assert.deepEqual([...seats.row(original)],original);
  }
  const four=seats.edit(original,original[0]);
  assert.deepEqual([...seats.row(four)],[original[1],null,...original.slice(2)]);
  const empty=original.reduce((ids,id)=>seats.edit(ids,id),original);
  assert.equal(empty.length,0);
  assert.deepEqual([...seats.row(empty)],Array(5).fill(null));
  console.log('PASS fixed seats, captain succession and all 16 reserve combinations');
}
