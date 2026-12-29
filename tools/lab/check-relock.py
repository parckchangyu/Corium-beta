"""Exercise a real five-hit attack, C09 and the deployed portraits synchronously."""


def check_relock(page):
    return page.evaluate("""()=>{
      const live=state, selected=selection, savedShots=shots, savedParticles=particles;
      const prefs=globalThis.CORIUM_VIEW, wasMuted=mute, seed=effectSeed;
      const result={hits:[],frames:[]};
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
      function duel(predict,melee=false,energyCombat=true){
        // Keep the real match out of damage/cue/cooldown settlement.
        state={...live,teams:['union','black_comet'],eliteStats:undefined,captains:[],troops:[],obstacles:[],mines:[],mineFaces:[],wallCells:new Set(),
          energyCombat,elapsed:1,phase:'action',time:0,winner:null,settlingCommand:false,pause:false,
          tacticalStats:null,damageCues:new Map(),cooldowns:{},skillCues:[],passiveCues:[],
          castQueue:[],skillMetrics:{},passiveMetrics:{},zones:[],motionCues:[],fallen:[],boarders:[]};
        shots=[];particles=[];
        const a=makeCaptain(melee?'U01':'U10',0,2,3), b=makeCaptain('B01',1,melee?3:4,3);
        state.captains=[a,b];
        Object.assign(a,{atk:50,spd:50,teamBonus:0,personalPassives:[],activeSkills:['C09'],
          autoShotsLeft:5,commands:['attack'],actionIndex:0,actionAt:0,attackClosed:false,shotsFired:0});
        Object.assign(b,{defense:0,teamBonus:0,personalPassives:[]});
        a.order={kind:'attack',occupied:!predict,originalId:predict?null:b.id,
          originalDeployment:predict?undefined:b.deployment,to:tilePosition(b),budget:5,remaining:5};
        function strike(kind,label,damage){
          const hits=[],hp=b.curhp;
          shots=[];
          const delta=energyCombat?interval785(a.order.budget):2;
          state.elapsed+=delta;state.time=a.shotsFired*delta;
          advanceQueuedCommand(a,hits,[],[]);settleHits(hits);DeploymentHUD.update();
          const chip=document.querySelector('#left [data-side="1"] .slotReadout em');
          const attacker=document.querySelector('#left [data-slot="0"]').closest('.slotWrap');
          expect(!document.querySelector('#left [data-relock],#modal [data-relock]'),'pursuit highlight');
          const effects=attacker.querySelector('.slotEffects');
          expect(![attacker.innerText,getComputedStyle(effects,'::after').content].some(s=>s.includes('추격')),'pursuit prompt');
          result.hits.push(chip?.textContent||'');
          expect(Math.abs(hp-b.curhp-damage)<1e-6,'damage '+damage);
          expect(kind?chip?.classList.contains(kind)&&chip.textContent===label:!chip,'expected '+label);
          return a.order.remaining;
        }
        return {a,b,strike};
      }
      try{
        mute=true;selection=null;globalThis.CORIUM_VIEW={...prefs,reduceMotion:false,particles:true};
        // Keep the legacy training renderer's graze, evade and re-lock
        // regression, then check the stricter live rules in the same duel.
        const g=duel(false,false,false);
        g.b.x=3;g.b.y=4;
        g.strike('graze','스침 −5',5);
        expect(g.a.strike.tx===3&&g.a.strike.ty===4,'graze must land on the moved target');
        const {a,b,strike}=duel(false,true,false);
        strike('hit','타격 −10',10);
        const firstStrike=a.strike;
        b.x=4;
        expect(strike('evade','회피 −0',0)===3,'first evasion');
        const at=b.evadedAt;
        expect(strike(null,'no repeated zero',0)===2&&b.evadedAt===at,'repeated evasion');
        expect(!a.windup&&a.strike===firstStrike&&!shots.length,'empty swing after evasion');
        expect(a.order.followWindow,'follow window remains open');
        // The only legal landing is exposed. The automatic dodge must still
        // spend its cooldown and can reopen the volley from that square.
        state.obstacles=SeasonActives.evasionCells(a).filter(p=>p.x!==3||p.y!==3).map(p=>[p.x,p.y]);
        expect(FieldAbilities.playerSkill(0,a,null,'C09'),'C09');
        expect(a.x===3&&a.y===3&&FieldAbilities.status(a,'C09').remaining===3,'forced exit');
        expect(BattleRead.get(a)?.kind==='relock'&&a.order.remaining===2,'re-aim');
        frame('relock');
        expect(strike('relock','추격 −10',10)===1,'first resumed hit');
        strike('relock','추격 −10',10);
        expect(!a.order.remaining&&a.shotsFired===5,'shot budget');
        const fixed=duel(false,true);
        fixed.strike('hit','타격 −10',10);
        fixed.b.x=4;
        expect(fixed.strike(null,'no graze on exit',0)===4,'empty tile spent a shot');
        expect(!fixed.a.order.followWindow&&!fixed.a.pursuitAim,'followed a departing enemy');
        fixed.b.x=3;
        expect(fixed.strike('hit','타격 −10',10)===3,'did not resume on re-entry');
        fixed.b.x=4;
        state.obstacles=SeasonActives.evasionCells(fixed.a).filter(p=>p.x!==3||p.y!==3).map(p=>[p.x,p.y]);
        expect(FieldAbilities.playerSkill(0,fixed.a,null,'C09')&&FieldAbilities.status(fixed.a,'C09').remaining===3,
          'live manual dodge');
        expect(fixed.a.order.to.x===3&&fixed.a.order.to.y===3&&fixed.strike(null,'no relock',0)===3,
          'dodge must preserve the originally commanded tile');
        const p=duel(true);
        p.strike('predicted','적중 −20',20);
        const first=BattleRead.get(p.a)?.at;
        expect(first===state.elapsed,'first prediction');
        frame('predicted');
        p.strike('predicted','적중 −20',20);
        expect(BattleRead.get(p.a)?.at!==state.elapsed,'repeated opener');
        for(let n=2;n>=0;n--)expect(p.strike('predicted','적중 −20',20)===n,'fixed budget');
        expect(p.a.autoShotsLeft===0&&p.a.shotsFired===5,'live shot budget');
        expect(RolePassives.get('돌격').name==='연쇄','chain passive name');
        for(const keys of [['attack','move'],['move','attack']]){
          const {a,b}=duel(false);
          state.phase='command';state.ready=[false,false];a.commands=[];a.order=null;
          const button=key=>$('modal').querySelector('[data-mode="'+key+'"]');
          for(const key of keys)expect(key==='move'?planMove(a,{x:3,y:3}):planAttack(a,b,b),'plan '+key);
          showCaptain(a);
          expect(a.commands.join()===keys[1]&&button(keys[1]).getAttribute('aria-pressed')==='true'&&
            button(keys[0]).getAttribute('aria-pressed')==='false'&&!$('modal').querySelector('[data-order]'),
            'only the latest valid order is selected');
          button('guard').click();
          expect(a.commands.join()==='guard'&&!a.route.length&&a.order.kind==='guard','solo guard');
          expect(button('guard').getAttribute('aria-pressed')==='true'&&
            !$('modal').querySelector('[data-order]'),'guard must not display any sequence badges');
          button('guard').click();
          expect(!a.order&&!a.commands.length,'guard toggle');
          hidePanels();
        }
        {
          const {a}=duel(false);
          state.phase='command';state.ready=[false,false];state.site=[0,2];state.voyages=[null,null];
          Object.assign(a,{x:3,y:1,commands:[],order:null});
          expect(planMove(a,{x:3,y:0}),'dock path');
          showCaptain(a);
          const button=mode=>$('modal').querySelector('[data-mode="'+mode+'"]');
          const label=()=>button('attack').querySelector('span').textContent;
          expect(label()==='포격','dock button');
          button('attack').click();
          expect(a.order?.structure==='carrier'&&a.commands.join()==='move,attack','siege intent');
          button('move').click();
          expect(label()==='공격'&&!a.order&&!a.commands.length,'cancel siege');
          hidePanels();
        }
      }finally{
        state=live;selection=selected;shots=savedShots;particles=savedParticles;
        globalThis.CORIUM_VIEW=prefs;mute=wasMuted;effectSeed=seed;
        DeploymentHUD.update();
        TerritosWorld.render(c,W,H,state,stage,cam,cam.paintedAt??state.elapsed,false,DPR);
      }
      return result;
    }""")
