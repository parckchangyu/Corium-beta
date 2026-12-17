// Keep direct sight for skills, guard, cover sharing and shots at rocks.
// Only a basic shot aimed at a playable tile can fly over intervening cover.
import {one} from '../../monarch/rules.mjs';
export async function installSniperRules(read,write){
  const patch=async(path,edit)=>write(path,edit(await read(path)));
  await patch('territos/factions/roles.js',s=>{
    const next="  register('제어',";
    s=one(s,next,`  register('저격',{id:'ricochet',name:'우회 사격',icon:'ricochet',sfx:'tag',
    describe:()=>'기본 공격으로 앞을 가로막는 아군과 적군, 장애물을 넘어 목표를 맞힙니다. 중간에 있는 유닛은 피해를 받지 않습니다'});
`+next);
    // Cue only once per volley, even if several rounds take the same arc.
    const spread="    if(hit.spread)FieldAbilities.cue('splash',source,actual,target);";
    return one(s,spread,spread+`
    if(hit.bypass&&source.order&&!source.order.bypassShown){
      source.order.bypassShown=true;
      FieldAbilities.cue('ricochet',source,actual,target);
    }`);
  });
  await patch('territos/battle-v15.js',s=>{
    const edit=(from,to)=>{s=one(s,from,to)};
    edit('function attackCells(origin,range,shooter=null){',`function canBypassCover(shooter,target){
  return shooter?.role==='저격'&&valid(target.x,target.y);
}
function basicAttackSight(a,b,rock=false,contact=null,shooter=a.planningUnit??(a.id?a:null),intended=null){
  if(!rock&&canBypassCover(shooter,b))return true;
  return lineOfSight(a,b,rock,contact,shooter,intended);
}
function attackCells(origin,range,shooter=null,sight=lineOfSight){`);
    edit('if(lineOfSight(origin,{x,y},false,null,shooter))','if(sight(origin,{x,y},false,null,shooter))');
    edit('return attackCells(origin,range,shooter).filter','return attackCells(origin,range,shooter,basicAttackSight).filter');
    // Decisions are made from the projected origin, but the passive belongs
    // to the shooter. In reverse path searches the origin is the opponent.
    edit('basicAttackCells(foe,range)','basicAttackCells(foe,range,cp)');
    edit("u.role==='화력'||u.role==='지원'","u.role==='화력'||u.role==='저격'||u.role==='지원'");
    edit("cp.role==='화력'&&exposed>1","(cp.role==='화력'||cp.role==='저격')&&exposed>1");
    for(const args of ['origin,to,rock,null,cp','e,at','at,u,false,null,cp','at,e,false,null,cp','at,foe,false,null,cp',
      'at,t,false,null,cp','at,v,false,null,cp','origin,t,false,null,cp']){
      edit('lineOfSight('+args+')','basicAttackSight('+args+')');
    }

    // queueHit also validates the final recipient. Record cover at impact,
    // not at reservation, so a screen can move in or out during the volley.
    edit('if(!source.id&&target.id||source.id&&inHomeBerth(source)||!lineOfSight(source,target)||baseImmune(target))return;',`if(!source.id&&target.id||source.id&&inHomeBerth(source)||baseImmune(target))return;
  const bypass=!lineOfSight(source,target);
  if(bypass&&(!canBypassCover(source,target)||!basicAttackInRange(source,target,FieldAbilities.stat(source,'rng'))))return;`);
    edit('const hit={source,target,potential:rawPower,cue,counter};','const hit={source,target,potential:rawPower,cue,counter,bypass};');
    return s;
  });
  // Only the AI's assessment of basic attacks changes here. Active skills
  // themselves retain the original line-of-sight and area rules.
  await patch('territos/factions/actives.js',s=>{
    for(const args of ['v,p','foe,p'])s=one(s,'lineOfSight('+args+')','basicAttackSight('+args+')');
    const key="basicAttackInRange(u,v,FieldAbilities.stat(u,'rng'))&&lineOfSight(u,v)";
    if(s.split(key).length!==3)throw Error('Check attack boost scoring');
    return s.replaceAll(key,key.replace('lineOfSight','basicAttackSight'));
  });
}

export async function installSniperAim(patch){
  await patch('territos/v16/world.js',s=>{
    for(const args of ["from,target,cp.order.structure==='rock',null,cp","attackOrigin(u),aim,u.order.structure==='rock',null,u"]){
      s=one(s,'lineOfSight('+args+')','basicAttackSight('+args+')');
    }
    return s;
  });
}
