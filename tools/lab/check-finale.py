"""Exercise the live stage-one canvas without committing a turn or result."""


def check_finale(page):
    # One synchronous evaluation keeps the game loop out of the temporary scene.
    return page.evaluate("""()=>{
      const live=state, prefs=globalThis.CORIUM_VIEW, wasMuted=mute;
      const renderer=globalThis.CoriumThree, score=document.getElementById('score0');
      const max=live.carrierMaxHP, checks={};
      const totals=()=>JSON.stringify([live.phase,live.winner,live.elapsed,live.carrierHP,
        live.corium,live.troops.map(t=>[t.hp,t.mode,t.carry])]);
      const before=totals();
      function draw(label,age=0){
        const previous=renderer.state().frames;
        TerritosWorld.render(c,W,H,state,stage,cam,state.elapsed+age,false,DPR);
        const result=renderer.state();
        if(result.mode!=='three'||result.frames<=previous)
          throw Error('Finale render failed at '+label+' '+result.reason);
        const {count,tiers,cargo}=renderer.finaleInfo();
        return checks[label]={count,tiers:[...tiers],cargo,
          hull:score.dataset.hullTier,finish:score.dataset.finish};
      }
      function expect(label,pass){
        if(!pass)throw Error('Finale '+label+' '+JSON.stringify(checks[label]));
      }
      try{
        mute=true;
        const normal={...prefs,reduceMotion:false,particles:true};
        globalThis.CORIUM_VIEW=normal;
        state={...live,carrierHP:[max,max],corium:[300,300],phase:'command',
          winner:null,endReason:null,troops:live.troops.map(t=>({...t,carry:0,mode:'to'}))};
        const hauler=state.troops.find(t=>t.side===0&&!t.foreman&&t.hp>0);
        if(!hauler)throw Error('Missing stage-one hauler');
        for(const [percent,tier] of [[51,0],[50,1],[25,2],[10,3]]){
          state.carrierHP[0]=max*percent/100;
          const row=draw('hp'+percent);
          expect('hp'+percent,row.tiers[0]===tier&&row.tiers[1]===0&&
            row.hull===(tier?String(tier):undefined)&&(tier?row.count>0:row.count===0));
        }
        for(const [label,override] of [['reduced',{reduceMotion:true}],['quiet',{particles:false}]]){
          globalThis.CORIUM_VIEW={...normal,...override};
          const row=draw(label);
          expect(label,row.count===0&&row.hull==='3');
        }
        globalThis.CORIUM_VIEW=normal;
        state.carrierHP[0]=0;
        state.phase='ended';state.winner=1;state.endReason='carrier-destroyed';
        const sunk=draw('hp0',.38);
        expect('hp0',sunk.tiers[0]===4&&sunk.tiers[1]===0&&sunk.hull==='4'&&sunk.count>0);
        expect('settled',draw('settled',1.25).count===0);
        // Opening the result overlay restarts its UI clock. It must not
        // replay the sinking. Closing it restores the requested sample time.
        const overlay=document.getElementById('outcomeLayer');
        if(!overlay||overlay.open)throw Error('Unexpected outcome dialog state');
        overlay.open=true;
        try{
          expect('overlay',draw('overlay',.38).count===0);
        }finally{overlay.open=false}
        expect('replay',draw('replay',.38).count>0);

        state={...state,phase:'command',winner:null,endReason:null,carrierHP:[max,max],corium:[CFG.goal-20,300]};
        Object.assign(hauler,{carry:20,mode:'back',cargoOrigin:0,loadedAt:state.elapsed-1});
        const cargo=draw('cargo');
        expect('cargo',cargo.finish==='cargo'&&cargo.cargo>0&&cargo.hull===undefined);
        state.corium[0]--;
        const short=draw('short');
        expect('short',short.finish==='near'&&short.cargo===0);
        state.corium[0]=CFG.goal;
        state.phase='ended';state.winner=0;state.endReason='ore-goal';
        Object.assign(hauler,{carry:0,mode:'to',unloadedAt:state.elapsed});
        expect('won',draw('won',.38).finish==='won');
      }finally{
        state=live;globalThis.CORIUM_VIEW=prefs;mute=wasMuted;
        draw('reset',(cam.paintedAt??live.elapsed)-live.elapsed);
      }
      const reset=checks.reset;
      expect('reset',before===totals()&&reset.tiers.join(',')==='0,0'&&reset.count===0&&
        reset.cargo===0&&reset.hull===undefined&&reset.finish===undefined);
      return checks;
    }""")
