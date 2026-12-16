// Only the generated player needs these visual cues. Emit them after each
// existing decision, without changing its cost, destination, timer or outcome.
export async function installMotionReceipts(patch,one){
  await patch('territos/factions/actives.js',s=>{
    s=one(s,"case 'push':case 'pull':relocate(t,",
      "case 'push':case 'pull':cue.displaced=t.id?t.deployment:null;relocate(t,");
    const applied="if(typeof SignatureFX!=='undefined')SignatureFX.applied(effects[s.effect]);";
    s=one(s,applied,applied+'\n    globalThis.CoriumThree?.recordStatusStart?.(effects[s.effect],state.elapsed);');
    const absorbed='row(shield).absorbed+=n;if(n>0){';
    return one(s,absorbed,absorbed+'if(shield.strength===0)globalThis.CoriumThree?.recordShieldBreak?.(hit.target,shield,state.elapsed,hit.source);');
  });
  await patch('territos/battle-v15.js',s=>{
    const strike='target.impact={at:now,sx:a.x,sy:a.y};',impact='if(directLoss>0){';
    s=one(s,strike,"if(source.id)globalThis.CoriumThree?.recordCombatBeat?.(source,now,'strike');\n  "+strike);
    s=one(s,impact,impact+"\n      if(target.id)globalThis.CoriumThree?.recordCombatBeat?.(target,state.elapsed,'impact');");
    s=one(s,'state.troops.push({side,serial,foreman,...tile',
      'state.troops.push({side,serial,foreman,...(serial>=3?{crewSpawnAt:state.elapsed}:{}),...tile');
    return one(s,'t.unloadedAt=state.elapsed;',
      't.unloadedAt=state.elapsed;\n        if(state.corium[t.side]>=CFG.goal&&state.corium[t.side]-t.carry<CFG.goal)t.goalAt=state.elapsed;');
  });
}
