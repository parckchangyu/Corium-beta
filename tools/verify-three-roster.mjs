// Preserve the frozen gameplay/design baseline while allowing approved names and deployment prices plus an exact, versioned list of faction skill changes.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {catalog,fingerprint} from './lab/store.mjs';
const base=process.argv[2];assert.match(base,/^[a-f0-9]{40}$/);
const file='dist/territos/captains.js';
const old=catalog(execFileSync('git',['show',base+':'+file],{encoding:'utf8'})).units;
const current=catalog(readFileSync(file,'utf8')).units;
const frozen=u=>Object.fromEntries(Object.entries(u).filter(([k])=>k!=='name'&&k!=='cost'));
// Exact authored A04 art-only update from the existing main commit; no stats or skills exempted.
const artRevision=catalog(execFileSync('git',['show','9b41dc3d8dfa8d6b033ef787f92a2bb9be186315:'+file],{encoding:'utf8'})).units.find(u=>u.id==='A04');
const visualFields=['art','specialty','tactics'];
const a04=current.find(u=>u.id==='A04'),previous=old.find(u=>u.id==='A04');
for(const k of visualFields)assert.equal(a04[k],artRevision[k],'Unreviewed A04 '+k);
// Shared actives keep their historical IDs. Validate every changed assignment exactly.
const shared={
  U01:["C04"],
  U02:["C07","FU02"],
  U03:["C04"],
  U04:["C05","FU02"],
  U05:["C01"],
  U06:["C03"],
  U07:["C01"],
  U08:["C05"],
  U09:["C08","SU01"],
  U10:["C03"],
  U11:["C08"],
  U12:["C08"],
  U13:["C03","SU01"],
  U14:["C07"],
  U15:["C05"],
  U16:["C01","FU01"],
  U17:["C07","SU02"],
  U18:["C04"],
  U19:["C03","SU02"],
  U20:["C07","FU01"],
  B01:["C04"],
  B02:["C03","SB01"],
  B03:["C08"],
  B04:["C04"],
  B05:["C01"],
  B06:["C03"],
  B07:["C05","FB01"],
  B08:["C01","SB01"],
  B09:["C08"],
  B10:["C01"],
  B11:["C08","FB02"],
  B12:["C03","FB02"],
  B13:["C04","FB01"],
  B14:["C07","SB02"],
  B15:["C05"],
  B16:["C07","SB02"],
  B17:["C03"],
  B18:["C04"],
  B19:["C05"],
  B20:["C07"],
  A01:["C04","FA02"],
  A02:["C01"],
  A03:["C08"],
  A04:["C01"],
  A05:["C03","SA01"],
  A06:["C05"],
  A07:["C04","SA01"],
  A08:["C04"],
  A09:["C08"],
  A10:["C05"],
  A11:["C07","SA02"],
  A12:["C08"],
  A13:["C05","FA02"],
  A14:["C03"],
  A15:["C04"],
  A16:["C03","SA02"],
  A17:["C07","FA01"],
  A18:["C07"],
  A19:["C01","FA01"],
  A20:["C08"]
};
// Pin each approved role/story/trait change. Everything else still matches the historical source.
const roleRevision={
  U08:{"role":"제어","specialty":"장창 길목 봉쇄","tactics":"속박으로 진입로 한쪽을 닫고 옆길로 들어올 엘리트를 예측 공격한다","weakness":"아군과 멀어지면 교차 조준을 잃는다"},
  U13:{"role":"화력","specialty":"기동 포격 관측","tactics":"돌진으로 사선을 잡고 밀집한 적을 직접 맞혀 확산 피해를 준다","weakness":"흩어진 적에게는 확산과 위성 포격의 효율이 떨어진다"},
  U14:{"role":"수호","specialty":"장갑 전초","tactics":"아군과 나란히 서서 보호막으로 후열에 향한 기본 공격을 대신 받는다","weakness":"공격자의 시야에서 벗어나면 동료를 지킬 수 없다"},
  U18:{"role":"수호","personalPassives":["brace","shell"],"specialty":"반발 방벽","tactics":"전열 옆에서 첫 타격을 대신 받고 넉백으로 적을 밀어낸다","weakness":"상대 뒤에 빈칸이 없으면 간격을 벌리기 어렵다"},
  B02:{"role":"돌격","personalPassives":["cargo"],"specialty":"화물 급습","tactics":"돌진으로 귀환로에 붙어 적재 중인 트루퍼를 노리고 남는 타격을 잇는다","weakness":"빈 운반로에서 과부하를 쓰면 체력만 낭비한다"},
  B03:{"role":"화력","specialty":"보일러 방출","tactics":"광산 옆에서 격노를 켜고 서로 붙은 운반대에 확산 피해를 준다","weakness":"광산을 떠나거나 표적이 흩어지면 화력이 줄어든다"},
  B08:{"specialty":"과부하 돌파","tactics":"이동 뒤 강타로 고립된 적을 몰아붙이고 체력에 여유가 있을 때 과부하를 쓴다","weakness":"접근에 실패하면 강타를 쓰기 어렵다"},
  B18:{"role":"제어","personalPassives":["finish"],"specialty":"퇴로 교란","tactics":"넉백으로 호위를 밀어내고 체력이 낮은 적의 퇴로를 예측해 막는다","weakness":"상대가 물러날 빈칸이 없으면 호위를 떼기 어렵다"},
  B19:{"role":"제어","specialty":"단말 교란","tactics":"속박으로 운반병을 세우고 호위 엘리트가 향할 칸을 예측 공격한다","weakness":"아군과 떨어지면 엄호막을 살리기 어렵다"},
  B20:{"specialty":"배터리 중계","tactics":"보호막을 켜고 후퇴하는 아군과 트루퍼 곁에서 구호와 정비를 잇는다","weakness":"아군이 흩어지면 회복 대상을 놓친다"},
  A02:{"specialty":"반월 호위","tactics":"광산 옆에서 아군에게 향한 공격을 대신 받고 파고든 적에게 강타를 쓴다","weakness":"광산 밖에서 원거리 공격을 받으면 강타로 대응하기 어렵다"},
  A06:{"role":"제어","specialty":"측면 차단","tactics":"혼자 측면을 지키며 속박과 예측 공격으로 본대가 회복할 시간을 번다","weakness":"아군과 붙어 싸우면 단독 습격의 이득이 사라진다"},
  A08:{"role":"지원","specialty":"반월 엄호","tactics":"아군 곁에서 근접한 적을 밀어내고 액션이 끝날 때 동료를 회복한다","weakness":"대신 맞아 줄 수 없어 집중 공격을 받는 동료를 구하기 어렵다"},
  A14:{"role":"지원","specialty":"굴절판 호위","tactics":"돌진으로 부상한 아군 옆에 붙어 엄호막을 펼치고 액션 종료 시 구호를 잇는다","weakness":"직선 경로가 막히면 동료에게 제때 닿기 어렵다"}
};
const expected=old.map(u=>({...u,...roleRevision[u.id],activeSkills:['C09',...shared[u.id]]}));
const normalized=current.map(u=>u.id==='A04'?{...u,...Object.fromEntries(visualFields.map(k=>[k,previous[k]]))}:u);
assert.deepEqual(normalized.map(frozen),expected.map(frozen),'Only approved names, deployment costs, shared actives, pinned S1 role revisions and A04 descriptions may differ');
assert.equal(current.length,60);assert.equal(new Set(current.map(u=>u.name)).size,60);
for(const u of current){assert(Number.isSafeInteger(u.cost)&&u.cost>0&&u.cost%5===0);if(u.faction==='union')assert(Array.from(u.name).length<=6,'Union name exceeds six characters: '+u.id);else assert.equal(u.name,old.find(x=>x.id===u.id).name)}
const snapshot=JSON.parse(readFileSync('infra/beta/balance.json','utf8'));
assert(!snapshot.units,'Use the reviewed roster as the single source of names and costs');
assert.equal(fingerprint({units:current,economy:snapshot.economy}),snapshot.version,'Shipped balance fingerprint mismatch');
console.log('Approved roster identity, names and deployment price changes verified');
