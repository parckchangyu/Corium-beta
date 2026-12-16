// Three BETA presentation adapter. All material is either in the original
// field-foley bank, or synthesized into the existing Howler phase sprite.
// Never create a second context, change the mastered song or schedule a sim tick.
function finaleFoley(){
  // A low two-reed alarm with a second breath. Separate emitters use real
  // presentation time so fast-forwarded command ticks can't pile up alarms.
  notes['finale/horn']=[[155,196,.51],[157,198,.51],[309,394,.45,.018],
    [195,150,.58,.49],[197,152,.58,.49],[391,302,.48,.51]];
  movementMix['finale/horn']=['finale/horn',1,.28];
  movementMix['finale/strain']=['haul',.72,.31];
  movementMix['finale/land']=['deposit',.78,.50];
  important.add('finale/strain');important.add('finale/horn');
  dress('finale/strain','plate',.61,.43,'rumble',.85,.28,.084);
  dress('finale/land','latch',.84,.48,'bronze',1.23,.39,.107);
  // Replace the generic sinking recipe on the same priority-5 voice. All
  // follow-up sounds are owned by it and stop on pause, mute or background.
  dress('sink/union','engine',.64,.61,'blast',.79,.61,.246);
  dress('sink/black_comet','links',.77,.67,'blast',1.05,.74,.145);
  dress('sink/astra','bark',.66,.75,'leaves',.66,.68,.166);
  dress('sink/monarch','latch',.57,.61,'bronze',.68,.62,.213);
}

function finaleMusic(){
  // Extend the existing seven-accent regional drum loop into the final
  // command windows. Only the percussion accelerates, in three steps.
  let finaleWeight=0,finaleAt=-1;
  const accenting=()=>phase==='action'||phase==='command'&&finaleWeight>0;
  function scoreFinale(scene,power){
    if(!enabled||!awake||!authorized||!canAudio()||scene!==phaseMatch)return;
    const time=performance.now(),dt=finaleAt<0?40:Math.min(100,time-finaleAt);
    if(scene.winner!=null){
      finaleWeight=0;finaleAt=-1;releaseTension();return;
    }
    if(dt<32||power===finaleWeight)return;
    finaleAt=time;
    const delta=power-finaleWeight;
    finaleWeight+=Math.sign(delta)*Math.min(Math.abs(delta),dt/(delta>0?650:890));
    if(!accenting()&&!phaseFrame){releaseTension();return}
    if(!tension&&finaleWeight>0)ensureTension(wanted);
    if(tension?.id==null)return;
    const tempo=1+.06*Math.floor(finaleWeight*3.999);
    if((tension.tempo??1)!==tempo){
      tension.tempo=tempo;tension.howl.rate(tempo,tension.id);
    }
    tensionGain();
  }
}

function installFinaleSound(){
  const history=new WeakMap();
  function cargoArrived(scene){
    if(!['ore-goal','simultaneous-equal-goal'].includes(scene.endReason))return false;
    const winner=scene.winner,at=scene.elapsed;
    if(!Number.isFinite(at))return false;
    if(scene.troops?.some(t=>t.unloadedAt===at&&(winner===2||t.side===winner)))return true;
    return scene.deliveryCues?.some(d=>d.at===at&&d.amount>0&&(winner===2||
      (d.side!=null?d.side===winner:typeof isBaseCell==='function'&&isBaseCell(winner,d))));
  }
  function update(scene,pressure=0){
    if(!scene||globalThis.CORIUM_SKILL_PREVIEW||!scene.carrierHP)return;
    let row=history.get(scene);
    if(!row){row={tier:0,alarmAt:0,ended:false};history.set(scene,row)}
    if(row.ended||scene.pause)return;
    const over=scene.winner!=null;
    if(over)row.ended=true;
    if(audioUnavailable()||!globalThis.Howler||Howler.noAudio||
      Howler.ctx?.state==='interrupted'||typeof globalThis.Howl!=='function')return;
    if(over){
      FieldMusic.scoreFinale(scene,0);
      FieldSound.stopAlarms();
      if(cargoArrived(scene))FieldSound.play('finale/land');
      return;
    }
    const now=performance.now(),side=scene.viewSide===1?1:0;
    const hp=scene.carrierHP[side]/scene.carrierMaxHP;
    const low=Math.min(...scene.carrierHP)/scene.carrierMaxHP;
    const ore=Number.isFinite(pressure)?Math.max(0,Math.min(pressure,1)):0;
    FieldMusic.scoreFinale(scene,Math.max(ore,low<=.10?1:low<=.25?.68:low<=.50?.26:0));
    // Only a friendly hull has a warning siren. Enemy distress still raises
    // the music, including when the local player is in the second seat.
    const tier=hp<=0?0:hp<=.10?3:hp<=.25?2:hp<=.50?1:0;
    if(tier===1&&!row.tier)FieldSound.play('finale/strain');
    if(tier>=2&&(tier>row.tier||now>=row.alarmAt)){
      if(now>=(row.lastHorn??-Infinity)+1500){
        FieldSound.play('finale/horn');row.lastHorn=now;
      }
      row.alarmAt=now+(tier===3?8500:16000);
    }
    row.tier=tier;
  }
  globalThis.CoriumFinaleSound=Object.freeze({update});
}

export function adaptFinaleSound(source){
  function edit(key,value){
    if(source.split(key).length!==2)throw Error('Finale sound anchor: '+key);
    source=source.replace(key,()=>value);
  }
  const body=fn=>fn.toString().slice(fn.toString().indexOf('{')+1,-1);
  edit('  function fieldRecipe(kind,actor){',body(finaleFoley)+`
  function fieldRecipe(kind,actor){
    if(kind==='sinking'&&typeof state!=='undefined'&&state?.winner!=null&&state.winner!==2){
      const dead=state.carrierHP?.findIndex(hp=>hp<=0);
      if(dead>=0)return fieldMix['sink/'+state.teams?.[dead]]||fieldMix.sinking;
    }`);
  edit("    if(phaseSwitch(kind))return 4;","    if(kind==='finale/land')return 5;\n    if(phaseSwitch(kind))return 4;");
  edit("synthBank(['phaseUp','phaseDown'])","synthBank(['phaseUp','phaseDown','finale/horn'])");
  edit('if(phaseSwitch(kind)){',"if(phaseSwitch(kind)||kind==='finale/horn'){");
  edit('const envelope=Math.min(1,t/.005)*Math.pow(Math.max(0,1-u),1.7);',
    `const envelope=name==='finale/horn'?.20*Math.sin(Math.PI*u)**1.4:
            Math.min(1,t/.005)*Math.pow(Math.max(0,1-u),1.7);`);
  edit('  return {prepare,unlock,resume,play,silence,',`  function stopAlarms(){
    for(const v of active)if(v.kind==='finale/horn'||v.kind==='finale/strain')v.stop();
  }
  return {prepare,unlock,resume,play,silence,stopAlarms,`);
  edit('  function tensionGain(){',body(finaleMusic)+'  function tensionGain(){');
  edit('.30*level()*duckWeight*intensity*pressure',
    'level()*duckWeight*(.30*intensity*pressure+finaleWeight*(.32-.15*intensity))');
  edit("!enabled||phase!=='action'||audioUnavailable()","!enabled||!accenting()||audioUnavailable()");
  edit("!awake||!enabled||phase!=='action'","!awake||!enabled||!accenting()");
  edit('phaseFrame=0;if(!toIntensity)releaseTension()', 'phaseFrame=0;if(!toIntensity&&!accenting())releaseTension()');
  edit('intensity=toIntensity;if(!toIntensity)releaseTension()', 'intensity=toIntensity;if(!toIntensity&&!accenting())releaseTension()');
  edit('    awake=false;cancelFade();','    finaleWeight=0;finaleAt=-1;awake=false;cancelFade();');
  edit('    wasBlocked=false;phaseMatch=match;phase=mode;',`    if(match!==phaseMatch||match?.winner!=null){
      finaleWeight=0;finaleAt=-1;releaseTension();FieldSound.stopAlarms();
    }
    wasBlocked=false;phaseMatch=match;phase=mode;`);
  edit('  return {get enabled(){return enabled},setEnabled,','  return {get enabled(){return enabled},scoreFinale,setEnabled,');
  return source+'\n;('+installFinaleSound.toString()+')();\n';
}
