import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const files=process.argv.slice(2);
const sets=files.map(p=>JSON.parse(readFileSync(p,'utf8')));
const {spec,rows,hash}=sets.at(-1);
const factions={union:'연합군',black_comet:'블랙코멧',astra:'아스트라',monarch:'모나크'};
const ids=Object.keys(factions),sum=(arr,get)=>arr.reduce((x,r)=>x+get(r),0);
const mean=(arr,get)=>sum(arr,get)/arr.length;
const pct=x=>(100*x).toFixed(1)+'%',f=x=>x.toFixed(1),out=console.log;
const games=(set,id)=>set.rows.filter(r=>r.teams.includes(id));
const won=(r,id)=>r.winner!==null&&r.teams[r.winner]===id;
const wins=(arr,id)=>arr.filter(r=>won(r,id)).length;
const unitList=id=>spec.units.filter(u=>u.faction===id);
const units=Object.fromEntries(spec.units.map(u=>[u.id,u]));
function table(headers,lines){
 out('\n| '+headers.join(' | ')+' |\n|'+headers.map(()=> '---').join('|')+'|');
 for(const line of lines)out('| '+line.join(' | ')+' |');
 out('');
}
for(const set of sets){
 assert.equal(set.rows.length,rows.length);
 for(const [n,a] of set.rows.entries()){
   const b=set.rows[n^1];
   for(const key of ['seed','sites','stage','firstSide','policy','pair']){
     assert.deepEqual(a[key],b[key]);assert.deepEqual(a[key],rows[n][key]);
   }
   assert.deepEqual(a.teams,b.teams.slice().reverse());assert.deepEqual(a.decks,b.decks.slice().reverse());
   assert.deepEqual(a.decks,rows[n].decks);
 }
}
out('# CORIUM 1.400 · 해안부두 1단계 연구소 검증\n');
out('해안부두 1단계에서 각 대진의 두 경기에 같은 광산·시작점·명령 우선권·난수 시드를 사용했다. 세력과 5인 덱을 통째로 맞바꿨다. 시작 자금은 300, 명령 시간은 40초다. 양측 모두 공통 전투 엔진에서 최대 3기를 운용한다. 초보 AI가 1기만 운용한 최초 240경기는 제외했다.\n');
out('시드 '+spec.seed+' · '+rows.length/2+'쌍 · '+rows.length+'경기 · 엔진 '+hash.slice(0,12)+'\n');
out('## 세력별 승리\n');
table(['세력','승리 / 경기',...sets.map((_,i)=>'비교 '+(i+1)),'코리움','캐리어','라운드 판정'],ids.map(id=>{
 const g=games(sets.at(-1),id);
 return [factions[id],wins(g,id)+' / '+g.length,...sets.map(s=>{const a=games(s,id);return pct(wins(a,id)/a.length)}),
 ...['ore-goal','carrier-destroyed','round-score'].map(reason=>wins(g.filter(a=>a.reason===reason),id))];
}));
const reasons=['ore-goal','carrier-destroyed','round-score'].map(k=>rows.filter(r=>r.reason===k).length);
out('코리움 승리 '+reasons[0]+'회, 캐리어 격침 '+reasons[1]+'회, 라운드 판정 '+reasons[2]+'회. 무승부 '+rows.filter(r=>r.outcome==='draw').length+'회, 시간 초과 '+rows.filter(r=>r.outcome==='timeout').length+'회. 0번 진영 승리 '+rows.filter(r=>r.winner===0).length+'회, 선행 진영 승리 '+rows.filter(r=>r.winner===r.firstSide).length+'회.\n');
out('아래 표의 승률은 행에 적힌 세력 기준이다. 같은 덱을 교대한 두 경기는 독립 표본으로 취급하지 않는다. 한 전장의 소규모 AI 대전이므로 순위와 상성을 확정할 수 없다.');
table(['세력',...Object.values(factions)],ids.map(id=>[factions[id],...ids.map(j=>{
 const g=games(sets.at(-1),id).filter(r=>r.teams.includes(j));
 return j===id?'—':wins(g,id)+'/'+g.length+' · '+pct(wins(g,id)/g.length);
})]));
const sides=id=>games(sets.at(-1),id).map(r=>r.tactics.sides[r.teams.indexOf(id)]);
const troops=id=>rows.flatMap(r=>r.study.units.filter(u=>r.teams[u.side]===id));
out('## 출격과 경제\n');
table(['세력','평균 R','출격/판','명단 평균 비용','실지출/출격','생존 초','사망/판','재출격/판','피해/100 코리움'],ids.map(id=>{
 const s=sides(id),deployed=sum(s,a=>a.deployments.length),spent=sum(s,a=>a.spent),u=troops(id);
 return [factions[id],f(mean(games(sets.at(-1),id),r=>r.round)),mean(s,a=>a.deployments.length).toFixed(2),
 mean(unitList(id),a=>a.cost),f(spent/deployed),f(mean(u,a=>a.alive)),f(mean(s,a=>a.deaths)),mean(s,a=>a.deployments.length-new Set(a.deployments).size).toFixed(2),f(sum(u,a=>a.dealt)*100/spent)];
}));
out('같은 판에 같은 ID가 다시 출격한 횟수를 세었다. 생존은 제거·철수 또는 종료 시점까지의 관측 시간이다. 피해 효율은 엘리트의 실제 피해량만 계산하며 회복·보호·점유 기여를 포함하지 않는다.');
table(['세력','트루퍼 처치/판','채굴/판','귀환/적재','중앙 단독 채굴 시간 비중','중앙 반입/판'],ids.map(id=>{
 const s=sides(id),g=games(sets.at(-1),id);
 return [factions[id],f(mean(s,a=>a.crewKills)),f(mean(s,a=>a.mined)),pct(sum(s,a=>a.arrivals)/sum(s,a=>a.loads)),
 pct(sum(s,a=>a.centralTime)/sum(g,r=>r.seconds)),f(mean(s,a=>a.central))];
}));
out('귀환율은 운반 횟수 기준으로 종료 시 운반 중인 물량도 분모에 넣었다. 중앙 장악의 대리 지표는 다른 쪽이 동시에 채굴하지 않는 동안 실제 채굴한 시간의 비중이다.');
out('\n## 패시브와 전투 시점\n');
table(['세력','고유 효과','발동','기여 합계','구호 횟수','구호 실회복','1–5R 피해','6–15R 피해','16R 이후 피해'],ids.map((id,i)=>{
 const k=['cooperation','plunder','resonance','succession'][i],u=troops(id),g=games(sets.at(-1),id);
 const total=sum(g,r=>r.passives[k]?.total||0),n=sum(g,r=>r.passives[k]?.count||0);
 return [factions[id],['협동','약탈','공명','계승'][i],n,[f(sum(u,a=>(a.linkArmor||0)+(a.linkDamage||0)))+' 피해 기여',f(total)+' 코리움',f(total)+' HP',f(total)+' 속도 증가량'][i],
 ...[0,1].map(j=>f(sum(u,a=>a.abilities.aid?.[j]||0))),...[0,1,2].map(k=>f(mean(sides(id),s=>s.damage[k])))];
}));
out('협동 기여는 추가 피해와 피해 경감의 관찰 추정치다. 계승은 속도 증가분을 더했다. 구호와 공명은 중복 난수를 사용하지 않는 개별 종료 효과다. 구간별 피해는 각 구간을 지나지 않은 판도 포함한 평균값으로 승리의 직접 원인으로 해석할 수 없다.');
out('\n## 액티브 사용과 효과\n');
const spells=[...new Set(spec.units.flatMap(u=>u.activeSkills))].sort();
table(['ID','보유자 출격 판','발동 판 비율','시전','실패','피해','회복','흡수','제어 초','이동'],spells.map(k=>{
 const a=rows.filter(r=>r.tactics.sides.some(side=>side.deployments.some(id=>units[id]?.activeSkills.includes(k))));
 return [k,a.length,a.length?pct(a.filter(r=>r.skills[k]?.casts>0).length/a.length):'—',...['casts','failed','damage','healing','absorbed','controlSeconds','moves'].map(key=>f(sum(rows,r=>r.skills[k]?.[key]||0)))];
}));
out('발동 판 비율은 보유자가 출격한 경기 중 한 번 이상 시전한 경기의 비율이다. 이동 표식과 강화의 간접 기여는 피해나 제어 시간에 모두 잡히지 않는다.');
out('\n## 편성 의존도\n');
table(['세력','최다 출격 엘리트','출격 판','해당 판 승률','서로 다른 5인 덱','한 덱 최다 경기'],ids.map(id=>{
 const g=games(sets.at(-1),id),decks={};
 for(const r of g){const key=r.decks[r.teams.indexOf(id)].slice().sort().join(' ');decks[key]=(decks[key]||0)+1}
 const [key,chosen]=unitList(id).map(u=>[u.id,g.filter(a=>a.tactics.sides[a.teams.indexOf(id)].deployments.includes(u.id))]).sort((a,b)=>b[1].length-a[1].length)[0];
 return [factions[id],key+' '+units[key].name,chosen.length,pct(wins(chosen,id)/chosen.length),Object.keys(decks).length,Math.max(...Object.values(decks))];
}));
out('실제 출격은 AI 선택과 경기 길이의 영향을 받는다. 덱별 반복이 적어 특정 덱의 과도한 우세나 필수 유닛 여부는 추가 반복 실험이 필요하다.');
