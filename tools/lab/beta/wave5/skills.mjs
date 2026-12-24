import {readFileSync} from 'node:fs';

export const skills=JSON.parse(readFileSync(new URL('./skills.json',import.meta.url),'utf8'));

// Shared catalog and economy definitions for both the field and the match worker.
// English, effect, target, range, radius, power, duration, cast, cooldown, brief, tags, cue.
const tuning={
  FU06:['Linked Barrier','linkedBarrier','ally',2,0,.58,4,0,3,'부상 아군과 자신에게 보호막',['방어'],'shield'],
  FU07:['Piercing Shot','piercingShot','enemy',3,0,.66,0,.25,3,'일직선 뒤의 적에게도 60% 피해',['공격'],'shot'],
  FB06:['Finish the Hunt','finishHunt','enemy',2,0,.52,0,0,3,'체력 절반 이하인 적에게 위력 ×1.5',['공격'],'impact'],
  FB07:['Jammer Round','jammerRound','enemy',3,1,.44,0,.22,3,'주변 적 타격 · 공격력 강화 해제',['공격','제어'],'blast'],
  FA06:['Seedling Ward','seedlingWard','ally',2,0,.82,4,0,2,'회복 초과분을 보호막으로 전환',['회복','방어'],'resonance'],
  FA07:['Thorn Knot','thornKnot','enemy',3,1,0,2,.20,2,'인접한 적까지 최대 2기 속박',['제어'],'mineHit'],
  FM06:['Royal Bastion','royalBastion','self',0,1,.62,4,0,2,'인접 표식 1~2칸에 비례한 보호막',['방어'],'shield'],
  FM07:['Royal Road','royalRoad','tile',2,0,0,0,.15,3,'가로·세로로 연속한 두 칸에 표식',['이동','강화'],'skill']
};
const automaticIds=skills.filter(s=>s.automatic).map(s=>s.id);
function declarations(){
  return skills.map(({id,name,description})=>{
    const [english,effect,target,range,radius,power,duration,cast,cd,brief,tags,cue]=tuning[id];
    const args=[id,name,english,effect,target,range,radius,power,duration,cast,cd,description,brief,'skill-'+id,cue];
    return '  briefs.'+id+'='+JSON.stringify(brief)+';\n  define(...'+JSON.stringify(args)+');\n  entries.get("'+id+'").rule.catalog='+JSON.stringify({tags})+';';
  }).join('\n');
}

// These helpers run inside SeasonActives. Do not duplicate geometry, mitigation,
// target immunity, succession, or cooldown logic outside the combat engine.
function wave5Helpers(){
  function wave5Enemies(u,t,radius){
    return living().filter(v=>v.side!==u.side&&!baseImmune(v)&&inArea(t,v,radius));
  }
  function piercingVictim(u,t){
    const dx=t.x-u.x,dy=t.y-u.y;
    if(!dx&&!dy||dx&&dy&&Math.abs(dx)!==Math.abs(dy))return;
    const x=t.x+Math.sign(dx),y=t.y+Math.sign(dy);
    return wave5Enemies(u,t,1).find(v=>v.x===x&&v.y===y);
  }
  function thornNeighbor(u,t,s){
    return wave5Enemies(u,t,s.radius).filter(v=>attackDistance(t,v)===1)
      .sort((a,b)=>hp(a)-hp(b)||FieldAbilities.key(a).localeCompare(FieldAbilities.key(b)))[0];
  }
  function markedCells(u,s){
    const cells=new Set();
    for(const m of state.royalMarks||[]){
      if(m.side===u.side&&m.round<=state.round&&attackDistance(u,m)>0&&inArea(u,m,s.radius))cells.add(cellKey(m));
    }
    return Math.min(cells.size,2);
  }
  function royalRoad(u,t){
    if((u.x!==t.x&&u.y!==t.y)||attackDistance(u,t)!==2)return null;
    const cells=[{x:(u.x+t.x)/2,y:(u.y+t.y)/2},tilePosition(t)];
    return cells.every(p=>vacantFor(u,p)&&!atDock(p)&&
      !state.royalMarks?.some(m=>m.side===u.side&&m.round<=state.round&&!dist(m,p)))?cells:null;
  }
}
function wave5Activation(u,t,s,hits,cue){
  switch(s.effect){
    case 'linkedBarrier':
      for(const v of [u,t])status(v,{...s,effect:'shield',source:u});
      break;
    case 'piercingShot':{
      const rear=piercingVictim(u,t);
      deal(u,t,s,hits);
      if(rear){
        cue.links=[tilePosition(rear)];
        deal(u,rear,{...s,power:s.power*.6},hits,t);
      }
      break;
    }
    case 'finishHunt':
      deal(u,t,{...s,power:s.power*(hp(t)*2<=maxHP(t)?1.5:1)},hits);
      break;
    case 'jammerRound':
      for(const v of wave5Enemies(u,t,s.radius)){
        deal(u,v,s,hits,t);
        if(current(v,'boost'))delete v.activeEffects.boost;
      }
      break;
    case 'seedlingWard':{
      const atk=FieldAbilities.stat(u,'atk'),amount=atk*s.power;
      const overflow=FieldAbilities.recoveryAmount(t,amount,true)-(maxHP(t)-hp(t));
      heal(u,t,amount,s);
      if(overflow>0&&atk>0)status(t,{...s,effect:'shield',source:u,power:overflow/atk});
      break;
    }
    case 'thornKnot':{
      const next=thornNeighbor(u,t,s);
      if(next)cue.links=[tilePosition(next)];
      for(const v of next?[t,next]:[t]){
        if((current(v,'bind')?.until||0)<state.elapsed+s.duration)status(v,{...s,effect:'bind',source:u});
      }
      break;
    }
    case 'royalBastion':
      status(u,{...s,effect:'shield',source:u,power:s.power*markedCells(u,s)});
      break;
    case 'royalRoad':{
      const path=royalRoad(u,t);
      for(const p of path)Succession.mark(u,p,0,'royalRoad');
      cue.links=path;
      break;
    }
  }
}
function replaceOnce(source,anchor,text){
  const i=source.indexOf(anchor);
  if(i<0||i!==source.lastIndexOf(anchor))throw Error('Missing or ambiguous wave 5 hook '+anchor);
  return source.slice(0,i)+text+source.slice(i+anchor.length);
}
function before(source,anchor,text){return replaceOnce(source,anchor,text+'\n'+anchor)}
function installAbilities(source){
  const ids=JSON.stringify(automaticIds);
  source=before(source,'function isAutomatic(id){','const wave5Instant=new Set('+ids+');');
  source=replaceOnce(source,'function isAutomatic(id){return ',"function isAutomatic(id){return wave5Instant.has(id)||");
  source=replaceOnce(source,"const rank=id==='FB04'?", "const rank=wave5Instant.has(id)?0:id==='FB04'?");
  source=replaceOnce(source,"const health=id==='FA03'?", "const health=wave5Instant.has(id)||id==='FA03'?");
  // Let the ward reuse all normal incoming-heal modifiers before the HP cap.
  source=replaceOnce(source,'function recoveryAmount(target,amount){','function recoveryAmount(target,amount,uncapped=false){');
  return replaceOnce(source,'Math.min(missing,amount*(target.healingReceived','Math.min(uncapped?Infinity:missing,amount*(target.healingReceived');
}
function installActives(source){
  const helpers=wave5Helpers.toString();
  source=before(source,'  function defaults(){return Object.fromEntries([...entries]',declarations()+'\n'+helpers.slice(helpers.indexOf('{')+1,helpers.lastIndexOf('}'))+'\n'+wave5Activation.toString());
  source=before(source,"      case 'crossfire':return !!spotter(u,t);",`
      case 'linkedBarrier':return u.id!==t.id&&hp(t)<maxHP(t)&&
        Math.min(shieldLeft(u),shieldLeft(t))<FieldAbilities.stat(u,'atk')*s.power;
      case 'seedlingWard':return hp(t)<maxHP(t);
      case 'royalBastion':return u===t&&shieldLeft(u)<FieldAbilities.stat(u,'atk')*s.power*markedCells(u,s);
      case 'royalRoad':return !!royalRoad(u,t);
      case 'thornKnot':return (current(t,'bind')?.until||0)<state.elapsed+s.duration;`);
  const cases=skills.map(({id})=>"case '"+tuning[id][1]+"':").join('');
  source=before(source,"      case 'crossfire':{",'      '+cases+'wave5Activation(u,t,s,hits,cue);break;');
  return before(source,"      case 'crossfire':return 2+injury+",`
      case 'piercingShot':return 2+injury+(piercingVictim(u,t)?3:0);
      case 'jammerRound':return wave5Enemies(u,t,s.radius).reduce((sum,v)=>sum+1+(current(v,'boost')?3:0),0);
      case 'thornKnot':return 1+Number(t.carry>0)+(thornNeighbor(u,t,s)?2:0);
      case 'royalRoad':return state.captains.some(v=>v.live&&v.side===u.side&&v.id!==u.id&&v.faction==='monarch'&&attackDistance(v,t)<=v.mov)?1:0;`);
}

// Apply once after the 1.631 automatic-skill adapter, before packaging.
// Caller supplies the new units through its regular roster build step.
export function installSkills(source){
  if(source.includes('function wave5Activation(')||source.includes('const wave5Instant='))throw Error('Wave 5 skills already installed');
  const abilities=source.includes('const FieldAbilities = (('),actives=source.includes('const SeasonActives=((');
  if(!abilities&&!actives)throw Error('Expected combat worker, abilities.js, or actives.js');
  if(abilities)source=installAbilities(source);
  if(actives)source=installActives(source);
  return source;
}
export async function installWave5Skills(patch){
  for(const path of ['territos/factions/abilities.js','territos/factions/actives.js','campaign-study.js'])await patch(path,installSkills);
}
