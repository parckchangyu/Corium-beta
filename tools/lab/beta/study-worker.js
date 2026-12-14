// The builder adds the exact runtime files, shared LAB driver and seed generator.
self.onmessage=({data:{unit,stat,percent,stage}})=>{
  try{
    const ref=UNITS.find(u=>u.id===unit);
    if(!ref||!['hp','atk'].includes(stat)||![5,10,-5,-10].includes(percent)||!Number.isInteger(stage)||stage<1||stage>SEASON_COUNT)throw Error();
    const old=ref[stat],value=Math.round(old*(100+percent)/100);
    const opponents=FactionRegistry.active().filter(f=>f.id!==ref.faction);
    const main=[unit,...SQUAD_STARTERS[ref.faction].filter(id=>id!==unit)].slice(0,DECK_SIZE);
    const result={unit,stat,percent,stage,old,value,baseline:0,trial:0,games:opponents.length*2,rows:[]};
    for(const [i,other] of opponents.entries())for(const seat of [0,1])for(const trial of [false,true]){
      const seed=14703+stage*100+i;
      const flip=v=>seat?v.reverse():v;
      const opts={stage,seed,teams:flip([ref.faction,other.id]),decks:flip([main,SQUAD_STARTERS[other.id]]),
        deckSeeds:flip([seed+1,seed+2]),sites:[i%4,(i+2)%4],firstSide:i%2,commandSeconds:40,maxSeconds:4550,
        campaignDifficulty:false,policy:'campaign-ai'};
      ref[stat]=trial?value:old;
      const r=driveMatch(opts);
      if(r.outcome==='timeout')throw Error();
      if(r.winner===seat)result[trial?'trial':'baseline']++;
      result.rows.push({enemy:other.id,seat,seed,trial,winner:r.winner,round:r.round,reason:r.reason});
      postMessage({progress:'진영 교대 검증 '+result.rows.length+' / '+result.games*2});
    }
    ref[stat]=old;postMessage(result);
  }catch{postMessage({error:true})}
};
