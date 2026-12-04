// Roster IDs are stable save keys. Packages can reference the existing art without moving it.
const FactionRegistry = (() => {
  const packages = new Map(), identities = new Set();
  function register(p) {
    if (!/^[a-z][a-z0-9_]*$/.test(p.id) || packages.has(p.id)) throw Error('Invalid or duplicate faction: '+p.id);
    for (const key of ['n','english','lore','color','obj','kind','token','carrier','trooper','visuals','audio','ai','balance','passives','elites'])
      if (!p[key]) throw Error('Missing faction field: '+key);
    if (typeof p.active!=='boolean' || typeof p.released!=='boolean' || !Array.isArray(p.passives) ||
        !Array.isArray(p.elites) || !p.elites.length || new Set(p.elites).size!==p.elites.length ||
        p.elites.some(id=>identities.has(id)||!UNITS.some(u=>u.id===id&&u.faction===p.id))) throw Error('Invalid faction roster: '+p.id);
    for (const id of p.elites) identities.add(id);
    packages.set(p.id,p);
  }
  const all = () => Array.from(packages.values());
  return {register,all,active:()=>all().filter(f=>f.active&&f.released),get:id=>packages.get(id),
    roster:id=>packages.get(id)?.elites.map(key=>UNITS.find(u=>u.id===key))||[],
    defaults:()=>Object.fromEntries(all().map(p=>[p.id,{...p.balance}]))};
})();
