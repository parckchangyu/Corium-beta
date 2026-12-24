import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {orders} from './skills.mjs';
import {expandActives} from './engine.mjs';
import {expandDemo,expandCatalog} from './preview.mjs';
import * as control from './control.mjs';
import {captions,pages,bookCSS} from './book.mjs';
import * as chains from './chains.mjs';
import {screen} from './screen.mjs';
import * as escort from './escort.mjs';
import {engine as intent} from './intent.mjs';
import * as movement from './movement.mjs';
import {editing} from './targeting.mjs';
import {physicalActing,contactLight,choreography,skillArt,feedback,objects,renderer,sound} from './visuals.mjs';
import {battleRules,abilityRules} from './opening.mjs';
import {playback,buttons,transportCSS} from './playback.mjs';
import {aimWorld,aimHUD,aimInput} from './aim.mjs';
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
  release.economy.environment.rockfall.hits=1;
  const active=new Set(units.flatMap(u=>u.activeSkills));
  assert.equal(active.size,35);
  release.balanceVersion=digest(JSON.stringify({units,economy:release.economy}));
  const output=one(s,header[0],'globalThis.CORIUM_RELEASE=Object.freeze('+JSON.stringify(release)+');\nconst UNITS = '+JSON.stringify(units,null,2)+';');
  return {output,units,balance:release.balanceVersion,count:active.size};
}

export async function installCommand(patch,one){
  let live,artHash;
  const adapt=(kind,s)=>movement[kind](control[kind](s,one),one);
  const rules=s=>{
    const active=adapt('engine',expandActives(s,one));
    const tactics=intent(feedback(active,one),one);
    return chains.engine(captions(escort.engine(tactics,one),one),one);
  };
  const abilities=s=>one(adapt('abilities',abilityRules(s,one)),
    "['dash','evade','swap','breakthrough'].includes(s.effect)",
    "['dash','evade','swap','breakthrough','heist'].includes(s.effect)");
  const battle=s=>screen(escort.battle(adapt('battle',battleRules(s,one)),one),one);
  await patch('territos/captains.js',s=>(live=season(s,one)).output);
  await patch('territos/factions/actives.js',s=>one(rules(s),'defaults,configured,feedback,landing,row',
    'defaults,configured,feedback,landing,shiftCell,dock,spotter,patients,row'));
  await patch('territos/factions/abilities.js',s=>editing(abilities(s),one));
  await patch('territos/battle-v15.js',s=>one(aimInput(one(battle(s),
    'lane:target.id?null:(target.lane??target.variant),loss:actual};',
    'lane:target.id?null:(target.lane??target.variant),loss:actual,weaponId:hit.skill||hit.spread||hit.steelwing?null:hit.source.id,stroke:hit.source.strike?.take,serial:hit.source.deployment};'),one),
    "rejectAction('유효한 스킬 대상을 선택하세요')",
    `rejectAction(({
      crossfire:'아군과 사거리가 겹친 적 선택',
      rescue:target&&RolePassives.suppressed(target)?'제압 중 구조 불가':'2~3칸 거리 아군 · 당겨올 칸 필요',
      heist:'뒤 한 칸 확보 · 적 엘리트나 화물 선택',
      flash:'시야 안 3칸 이내',
      fuse:'폭탄 없는 적 엘리트 선택',
      snare:'3칸 내 빈칸 선택',
      backstep:'속박·제압 해제 후 직선 2칸 내 빈칸 선택',
      bloom:'부상·속박·표식 아군 선택',
      relay:'최대 계승 전인 다른 기사 선택',
      oath:'2칸 내 다른 아군 선택 · 강한 보호막 중첩 불가',
      strip:'인접한 적 선택',cleave:'인접한 적 선택'
    })[s.effect]||'유효한 스킬 대상을 선택하세요')`));
  // installPortal emits the study worker before the player-only adapters.
  // Apply only the rules and the roster to that frozen source, never the DOM.
  await patch('campaign-study.js',s=>{
    const worker=season(s,one);
    assert.equal(worker.balance,live.balance);
    return battle(abilities(rules(worker.output)));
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
  await patch('territos/v17/skill-catalog.js',s=>adapt('catalog',expandCatalog(s,one)));
  await patch('territos/v17/skill-demo.js',s=>chains.demo(escort.demo(playback(adapt('demo',expandDemo(s,one)),one),one),one));
  await patch('territos/v17/skill-book.js',s=>pages(buttons(s,one),one));
  await patch('territos/v17/shell.js',s=>{
    const paths=Object.fromEntries(orders.map(({id,path})=>['skill-'+id,'<path d="'+path+'"/>']));
    return one(s,'Object.assign(symbols,{"skill-sight"', 'Object.assign(symbols,'+JSON.stringify(paths)+');\nObject.assign(symbols,{"skill-sight"');
  });
  await patch('assets/three/skill-art.js',s=>chains.trails(skillArt(s,one),one));
  await patch('assets/three/combat-choreography.js',s=>choreography(s,one));
  for(const [file,apply] of [['assets/three/skill-objects.js',objects],['territos/v17/three-renderer.js',renderer],['territos/v17/sound.js',sound],
    ['assets/three/union-action-polish.js',physicalActing],['assets/three/elite-glb-loader-v1.js',contactLight]]){
    await patch(file,s=>apply(s,one));
  }
  await patch('territos/v16/world.js',s=>aimWorld(s,one));
  await patch('territos/v17/tactics.js',s=>aimHUD(handUI(s,one),one));
  await patch('beta-portal.css',s=>s+'\n'+handCss+transportCSS+bookCSS);
  await patch('territos/v17/expedition.js',s=>{
    s=one(s,"        ['손패 교체',","        ['한 장 무료 교환','캠페인·AI 대전 첫 커맨드에서 출격·유료 교체 전 1회. 반납한 토큰은 맨 뒤로 이동'],\n        ['손패 교체',");
    return one(s,"        ['캡틴 지정','스쿼드의 첫 번째","        ['지휘 효과','캠페인·AI 대전에서 캡틴 첫 출격부터 2라운드간 다른 아군 엘리트 강화. 병과별 효과 적용 · 재출격 시 갱신 불가'],\n        ['캡틴 지정','스쿼드의 첫 번째");
  });
}
