  const rows=[['hp','체력'],['atk','공격력'],['defense','경계 시 방어력'],['mov','이동력'],['rng','사거리'],['spd','공속']];
  return rows.map(([key,label])=>{
    const initial=key==='hp'?cp.baseHealth785:key==='atk'?cp.baseAttack785:cp[key];
    const current=key==='hp'?cp.hp:FieldAbilities.stat(cp,key);
    const format=n=>key==='spd'?displayAttackSpeed(n):Number((n*(key==='defense'?100:1)).toFixed(2));
    const base=format(initial??cp[key]);
    const diff=Number((Number(format(current))-Number(base)).toFixed(2));
    const value=base+(key==='defense'?'%':'');
    const delta=diff?'<em class="'+(diff>0?'buff':'debuff')+'">'+(diff>0?'+':'')+diff+(key==='defense'?'%p':'')+'</em>':'';
    return '<div class="statLine"><span>'+label+'</span><b>'+value+delta+'</b></div>';
  }).join('');
