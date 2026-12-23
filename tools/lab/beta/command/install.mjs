import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {orders} from './skills.mjs';
import {expandActives} from './engine.mjs';
import {expandDemo,expandCatalog} from './preview.mjs';
import {choreography,skillArt} from './visuals.mjs';
import {battleRules,abilityRules} from './opening.mjs';
import {playback,buttons,transportCSS} from './playback.mjs';
import {handUI,handCss} from './hand.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');

function season(s,one){
  const header=s.match(/globalThis\.CORIUM_RELEASE=Object\.freeze\(([^\n]+)\);\nconst UNITS = (\[[\s\S]*?\n\]);/);
  assert(header,'Season snapshot missing');
  const release=JSON.parse(header[1]),units=JSON.parse(header[2]);
  for(const {id,holders,settings} of orders){
    assert(!release.economy.skills[id]);
    release.economy.skills[id]=settings;
    assert.equal(holders.length,2);
    for(const holder of holders){
      const u=units.find(v=>v.id===holder);
      assert.equal(u.id[0],id[1]);assert.equal(u.activeSkills.length,2);u.activeSkills.push(id);
    }
  }
  const active=new Set(units.flatMap(u=>u.activeSkills));
  assert.equal(active.size,31);
  release.balanceVersion=digest(JSON.stringify({units,economy:release.economy}));
  const output=one(s,header[0],'globalThis.CORIUM_RELEASE=Object.freeze('+JSON.stringify(release)+');\nconst UNITS = '+JSON.stringify(units,null,2)+';');
  return {output,units,balance:release.balanceVersion,count:active.size};
}

export async function installCommand(patch,one){
  let live,artHash;
  await patch('territos/captains.js',s=>(live=season(s,one)).output);
  await patch('territos/factions/actives.js',s=>expandActives(s,one));
  await patch('territos/factions/abilities.js',s=>abilityRules(s,one));
  await patch('territos/battle-v15.js',s=>one(battleRules(s,one),
    "rejectAction('유효한 스킬 대상을 선택하세요')",
    `rejectAction(({
      crossfire:'다른 아군도 공격할 수 있는 적을 고르세요',
      linkGuard:'두 칸 안의 다른 아군 엘리트를 고르세요',
      raid:'두 칸 안에서 아직 털리지 않은 적 운반병을 고르세요',
      bloom:'다치거나 속박·표식에 걸린 아군을 고르세요',
      relay:'최대 속도를 계승하지 않은 다른 아군 기사를 고르세요',
      strip:'바로 옆의 적을 고르세요',cleave:'바로 옆의 적을 고르세요'
    })[s.effect]||'유효한 스킬 대상을 선택하세요')`));
  // installPortal emits the study worker before the player-only adapters.
  // Apply only the rules and the roster to that frozen source, never the DOM.
  await patch('campaign-study.js',s=>{
    const worker=season(s,one);
    assert.equal(worker.balance,live.balance);
    return battleRules(abilityRules(expandActives(worker.output,one),one),one);
  });
  await patch('assets/three/unit-art-v1313.json',s=>{
    const plan=JSON.parse(s);
    for(const u of [...plan.units,...plan.monarch]){
      const unit=live.units.find(v=>v.id===u.id);
      if(unit)u.skills=unit.activeSkills;
    }
    const output=JSON.stringify(plan)+'\n';artHash=digest(output);return output;
  });
  await patch('three-build.json',s=>JSON.stringify({...JSON.parse(s),activeSkills:live.count,
    balanceRevision:live.balance,unitArtHash:artHash},null,2)+'\n');
  if(process.env.GITHUB_SHA)await patch('beta-build.json',s=>JSON.stringify({...JSON.parse(s),balance:live.balance})+'\n');
  await patch('territos/v17/skill-catalog.js',s=>expandCatalog(s,one));
  await patch('territos/v17/skill-demo.js',s=>playback(expandDemo(s,one),one));
  await patch('territos/v17/skill-book.js',s=>buttons(s,one));
  await patch('territos/v17/shell.js',s=>{
    const paths=Object.fromEntries(orders.map(({id,path})=>['skill-'+id,'<path d="'+path+'"/>']));
    return one(s,'Object.assign(symbols,{"skill-sight"', 'Object.assign(symbols,'+JSON.stringify(paths)+');\nObject.assign(symbols,{"skill-sight"');
  });
  await patch('assets/three/skill-art.js',s=>skillArt(s,one));
  await patch('assets/three/combat-choreography.js',s=>choreography(s,one));
  await patch('territos/v17/tactics.js',s=>handUI(s,one));
  await patch('beta-portal.css',s=>s+'\n'+handCss+transportCSS);
  await patch('territos/v17/expedition.js',s=>{
    s=one(s,"        ['손패 교체',","        ['한 장 무료 교환','캠페인과 AI 대전 첫 커맨드에서 출격이나 유료 교체 전에 한 번만 쓸 수 있습니다. 반납한 토큰은 대기열 맨 뒤로 갑니다'],\n        ['손패 교체',");
    return one(s,"        ['캡틴 지정','스쿼드의 첫 번째","        ['지휘 효과','캠페인과 AI 대전에서 캡틴이 처음 출격한 라운드와 다음 라운드에 다른 아군 엘리트를 강화합니다. 병과에 따라 달라지며 재출격으로 갱신되지 않습니다'],\n        ['캡틴 지정','스쿼드의 첫 번째");
  });
}
