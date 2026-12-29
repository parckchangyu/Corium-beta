// Choose from the published assignments without changing the rules shared by the demos.
const EnergyRoster=Object.freeze({
  skill(u){
    const ids=u?.activeSkills||[];
    return ids.find(id=>id==='P'+u?.id)||ids.find(id=>id.startsWith('F')||id.startsWith('S'))||
      ids.find(id=>id.startsWith('C')&&id!=='C09')||'';
  }
});
