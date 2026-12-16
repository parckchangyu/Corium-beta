"""Exercise a real five-hit attack, C09 and the deployed portraits synchronously."""


def check_relock(page):
    return page.evaluate("""()=>{
      const live=state, selected=selection, savedShots=shots, savedParticles=particles;
      const prefs=globalThis.CORIUM_VIEW, wasMuted=mute, seed=effectSeed;
      const result={hits:[],guide:[],frames:[]};
      function expect(ok,label){
        if(!ok)throw Error('Re-aim '+label+' '+JSON.stringify(result));
      }
      function frame(kind){
        const before=CoriumThree.state().frames;
        // Use the stage's real terrain for the renderer without constraining
        // the controlled duel to this particular random spawn layout.
        const {mines,mineFaces,obstacles}=state;
        Object.assign(state,{mines:live.mines,mineFaces:live.mineFaces,obstacles:live.obstacles});
        try{TerritosWorld.render(c,W,H,state,stage,cam,state.elapsed+.08,false,DPR)}
        finally{Object.assign(state,{mines,mineFaces,obstacles})}
        const r=CoriumThree.state();
        expect(r.mode==='three'&&r.frames>before,kind+' render '+r.reason);
        const counts=CoriumThree.readImpactInfo();
        result.frames.push(counts);
        expect(counts[kind]>0,kind+' absent');
      }
      function duel(predict){
        // Keep the real match out of damage/cue/cooldown settlement.
        state={...live,teams:['union','black_comet'],eliteStats:undefined,captains:[],troops:[],obstacles:[],mines:[],mineFaces:[],wallCells:new Set(),
          elapsed:1,phase:'action',time:0,winner:null,settlingCommand:false,pause:false,
          tacticalStats:null,damageCues:new Map(),cooldowns:{},skillCues:[],passiveCues:[],
          castQueue:[],skillMetrics:{},passiveMetrics:{},zones:[],motionCues:[],fallen:[],boarders:[]};
        shots=[];particles=[];
        const a=makeCaptain('U10',0,2,3), b=makeCaptain('B01',1,4,3);
        state.captains=[a,b];
        Object.assign(a,{atk:50,spd:50,rng:2,teamBonus:0,personalPassives:[],activeSkills:['C09'],
          commands:['attack'],actionIndex:0,actionAt:0,attackClosed:false,shotsFired:0});
        Object.assign(b,{defense:0,teamBonus:0,personalPassives:[]});
        a.order={kind:'attack',occupied:!predict,originalId:predict?null:b.id,
          originalDeployment:predict?undefined:b.deployment,to:tilePosition(b),budget:5,remaining:5};
        function strike(kind,label,damage){
          const hits=[],hp=b.curhp;
          shots=[];state.elapsed+=2;state.time=a.shotsFired*2;
          advanceQueuedCommand(a,hits,[],[]);settleHits(hits);DeploymentHUD.update();
          const chip=document.querySelector('#left [data-side="1"] .slotReadout em');
          const count=document.querySelector('#left [data-slot="0"]').dataset.relock;
          result.hits.push(chip?.textContent||'');result.guide.push(count||'');
          expect(Math.abs(hp-b.curhp-damage)<1e-6,'damage '+damage);
          expect(kind?chip?.classList.contains(kind)&&chip.textContent===label:!chip,'expected '+label);
          return count;
        }
        return {a,b,strike};
      }
      try{
        mute=true;selection=null;globalThis.CORIUM_VIEW={...prefs,reduceMotion:false,particles:true};
        const {a,b,strike}=duel(false);
        strike('hit','타격 −10',10);
        b.x=3;b.y=4;
        expect(strike('evade','회피 −0',0)==='3','first evasion');
        const at=b.evadedAt;
        expect(strike(null,'no repeated zero',0)==='2'&&b.evadedAt===at,'repeated evasion');
        expect(RelockGuide.options(a).some(x=>x.cell.x===3&&x.cell.y===3),'no valid destination');
        expect(FieldAbilities.playerSkill(0,a,{x:3,y:3},'C09'),'C09');
        expect(BattleRead.get(a)?.kind==='relock'&&a.order.remaining===2,'re-aim');
        frame('relock');
        expect(!strike('relock','재조준 −10',10),'stale guide');
        strike('relock','재조준 −10',10);
        expect(!a.order.remaining&&a.shotsFired===5,'shot budget');
        const p=duel(true);
        p.strike('predicted','적중 −20',20);
        const first=BattleRead.get(p.a)?.at;
        expect(first===state.elapsed,'first prediction');
        frame('predicted');
        p.strike('predicted','적중 −20',20);
        expect(BattleRead.get(p.a)?.at!==state.elapsed,'repeated opener');
      }finally{
        state=live;selection=selected;shots=savedShots;particles=savedParticles;
        globalThis.CORIUM_VIEW=prefs;mute=wasMuted;effectSeed=seed;
        DeploymentHUD.update();
        TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt??state.elapsed,false,DPR);
      }
      return result;
    }""")
