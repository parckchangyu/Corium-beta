// Roster IDs are stable save keys. Packages can reference the existing art without moving it.
const FactionRegistry = (() => {
  const packages = new Map(), identities = new Map();
  function register(p) {
    if (!/^[a-z][a-z0-9_]*$/.test(p.id) || packages.has(p.id)) throw Error('Invalid or duplicate faction: '+p.id);
    for (const key of ['n','english','lore','color','obj','kind','token','carrier','trooper','visuals','audio','ai','balance','passives','elites'])
      if (!p[key]) throw Error('Missing faction field: '+key);
    if (typeof p.active!=='boolean' || typeof p.released!=='boolean' || !Array.isArray(p.passives) ||
        !Array.isArray(p.elites) || !p.elites.length || new Set(p.elites).size!==p.elites.length ||
        p.elites.some(id=>identities.has(id)||!UNITS.some(u=>u.id===id&&u.faction===p.id))) throw Error('Invalid faction roster: '+p.id);
    if(!/^#[0-9a-f]{6}$/i.test(p.color)||!p.carrier.art||!p.trooper.art||!p.visuals.rig||!p.audio.flip||
        p.elites.some(id=>!(/^[A-Z][A-Z0-9_]*[0-9]$/.test(id)))||p.passives.some(id=>typeof id!=='string'))throw Error('Invalid faction assets or skills: '+p.id);
    p.elites.forEach((id,index)=>identities.set(id,index));
    packages.set(p.id,p);
  }
  const all = () => Array.from(packages.values());
  function validate(){
    for(const f of all()){
      if(f.active&&f.released&&f.elites.length<8)throw Error('Incomplete playable deck: '+f.id);
      for(const u of f.elites.map(id=>UNITS.find(row=>row.id===id))){
        const personal=u.personalPassives||[],active=u.activeSkills||[];
        if(new Set(personal).size!==personal.length||personal.some(id=>!FieldAbilities.hasPassive(id))||
          FieldAbilities.activeList(u).length!==active.length)throw Error('Invalid elite abilities: '+u.id);
      }
      if(f.passives.some(id=>!FieldAbilities.hasPassive(id)))throw Error('Missing passive in '+f.id);
    }
  }
  return {register,validate,all,index:id=>identities.get(id),active:()=>all().filter(f=>f.active&&f.released),get:id=>packages.get(id),
    roster:id=>packages.get(id)?.elites.map(key=>UNITS.find(u=>u.id===key))||[],
    defaults:()=>Object.fromEntries(all().map(p=>[p.id,{...p.balance}]))};
})();
