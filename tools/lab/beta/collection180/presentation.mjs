// These functions ship inside the corresponding closures in the assembled player.
// Use the existing profile, displayed roster and battle view, never a parallel model.
export function rankOrder(a,b,field='ready'){
  const value=u=>owned(u)?Number(growthAdapter.status(u)[field]):-1;
  return value(b)-value(a);
}
export function rankLabel(u){
  const g=growthAdapter.status(u);
  return g.rarity+', 전용 조각 '+g.fragments+'개'+(g.ready?', 승급 가능':'');
}
export function rankMark(u,sort){
  if(!owned(u))return '';
  const g=growthAdapter.status(u);
  return '<i class="crewLevel" aria-hidden="true" data-rank="'+g.rank+'"'+(g.ready?' data-ready':'')+'>'+
    (sort==='fragments'?'조각 '+g.fragments:g.rarity)+(g.ready?' ↑':'')+'</i>';
}
export function stageFragment(g,pane,owned){
  const label=pane.querySelector('[data-fragment-label]');
  if(!owned){label.textContent='영입 후 승급 가능';return}
  label.textContent=!g.cost?'승급 완료':g.ready?'승급 후 '+(g.fragments-g.cost)+'개':'조각 '+(g.cost-g.fragments)+'개 더 필요';
  label.closest('.eliteDossierProgress').toggleAttribute('data-ready',g.ready);
}
export function castChoice(s,caster){
  const captions={active:'액티브',passive:'패시브',ultimate:'특수 명령'};
  if(!sourceUnit||!caster)return '<span>'+captions[s.kind]+' 시연</span>';
  const published=new Map(data().filter(row=>row.holders.some(u=>u.id===caster.id)).map(row=>[key(row),row]));
  const assigned=SkillCatalog.unitSkills(caster);
  const options=['passive','active'].flatMap(kind=>assigned[kind]
    .map(skill=>published.get(kind+'/'+skill.id)).filter(Boolean));
  if(!options.some(row=>key(row)===key(s)))return '<span>'+captions[s.kind]+' 시연</span>';
  return '<select id="castChoice" aria-label="'+esc(caster.name)+'의 다른 스킬 시연">'+options.map(row=>
    '<option value="'+esc(key(row))+'"'+(key(s)===key(row)?' selected':'')+'>'+
    esc(caster.name)+' · '+esc(row.name)+'</option>').join('')+'</select>';
}
export function arrivalPanel(item){
  if(item.practice)return '';
  const u=unitById(item.id),g=EliteGrowth.status(profileData,u.id);
  // Ten draws settle as a single purchase. The amount shown is the total in
  // the account, never the result of incrementing the profile during reveal.
  const title=item.duplicate?'보유 조각':'출격 비용';
  const value=item.duplicate?(g.cost?g.fragments+' / '+g.cost:g.fragments+'개'):'◆ '+u.cost;
  const note=item.duplicate?(g.ready?'승급 가능':g.rarity):u.specialty;
  return `<aside class="arrivalPanel" style="--house:${FactionRegistry.get(u.faction).color}">
    <div><img alt="" src="${PortraitArt.url(u.id)}"><b>${u.id}</b></div>
    <div><span>${title}</span><b>${value}</b><small>${note||u.role}</small></div>
  </aside>`;
}
