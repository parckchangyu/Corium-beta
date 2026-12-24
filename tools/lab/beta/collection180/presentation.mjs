// These functions ship inside the corresponding closures in the assembled player.
// Use the existing profile, displayed roster and battle view, never a parallel model.
export function rankOrder(a,b){
  const priority=u=>{
    if(!owned(u))return 0;
    const g=growthAdapter.status(u);
    return g.ready||(!g.promoted&&g.level===g.maxLevel)?2:1;
  };
  return priority(b)-priority(a);
}
export function rankMark(u){
  if(!owned(u))return '';
  const g=growthAdapter.status(u);
  const action=g.level===g.maxLevel&&!g.promoted?'승급':g.ready?'성장':'';
  return '<i class="crewLevel" aria-hidden="true"'+(action?' data-ready':'')+'>'+
    (action||'Lv.'+g.level)+'</i>';
}
export function stageFragment(g,pane,owned){
  const label=pane.querySelector('[data-fragment-label]');
  if(!owned){label.textContent='영입 후 성장 가능';return}
  label.textContent=!g.cost?(g.promoted?'승급 외형 해금':'승급 가능'):
    g.ready?'성장 가능':'조각 '+(g.cost-g.fragments)+'개 더 필요';
  label.closest('.eliteDossierProgress').toggleAttribute('data-ready',g.ready||!g.cost&&!g.promoted);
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
  const note=item.duplicate?(g.ready?'성장 가능':g.cost?'Lv.'+g.level:g.promoted?'승급 완료':'승급 가능'):u.specialty;
  return `<aside class="arrivalPanel" style="--house:${FactionRegistry.get(u.faction).color}">
    <div><img alt="" src="${PortraitArt.url(u.id)}"><b>${u.id}</b></div>
    <div><span>${title}</span><b>${value}</b><small>${note||u.role}</small></div>
  </aside>`;
}
