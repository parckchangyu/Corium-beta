// The ledger belongs to the same transaction as paid draws and match receipts.
// No reward, unlock, or unit modification is performed while rendering a view.
const TreasuryBook=(()=>{
  const series={
    union:{picks:['U16','U12','U05'],sets:[['집중 사격대','U16','U05','U04'],['철벽의 조준선','U02','U12','U17']]},
    black_comet:{picks:['B16','B13','B17'],sets:[['고철 덫','B16','B13','B15'],['불붙은 엔진','B02','B17','B12']]},
    astra:{picks:['A19','A12','A07'],sets:[['생명의 교차점','A19','A11','A02'],['광맥 파수꾼','A13','A12','A14']]},
    monarch:{picks:['M01','M15','M20'],sets:[['계승의 서약','M02','M06','M01'],['침묵의 종','M15','M16','M12']]}
  };
  const milestones=[[8,40],[12,60],[16,80],[20,120]];
  const finishes=['기본','은박','오로라','각인'];
  const thresholds=[0,3,10,25];
  const has=(d,id)=>d.owned[unitById(id)?.faction]?.includes(id)===true;
  const regular=id=>CampaignRewards.policy.get(id)?.kind==='pack';
  const book=d=>d.rewardBook.treasury;
  const units=f=>FactionRegistry.roster(f).map(u=>u.id);
  function offers(d,f){
    if(!Object.hasOwn(series,f)||book(d).picked)return [];
    return [...new Set([...series[f].picks,...units(f)])].filter(id=>
      unitById(id)?.faction===f&&regular(id)&&!has(d,id)).slice(0,3);
  }
  const ready=d=>!d.master&&!book(d).picked&&Object.keys(d.rewardBook.first).length>0;
  function choose(d,f,id){
    if(!ready(d)||!offers(d,f).includes(id))return null;
    d.owned[f].push(id);
    book(d).picked=id;
    removeWish(d,id);
    return {id,duplicate:false,fragments:0,practice:false,chosen:true};
  }
  function rewards(d,f){
    if(!Object.hasOwn(series,f))return [];
    const base=milestones.map(([need,gold])=>({key:f+'-'+need,need,count:d.owned[f].length,gold}));
    const sets=series[f].sets.map(([name,...ids],i)=>({
      name,ids,key:f+'-s'+i,count:ids.filter(id=>has(d,id)).length,need:ids.length,gold:20
    }));
    return [...base,...sets].map(row=>({...row,claimed:book(d).paid.includes(row.key),earned:row.count>=row.need}));
  }
  function claim(d,f,key){
    if(d.master)return false;
    const row=rewards(d,f).find(r=>r.key===key);
    if(!row?.earned||row.claimed||!Number.isSafeInteger(d.credits+row.gold))return false;
    d.credits+=row.gold;
    book(d).paid.push(key);
    return row.gold;
  }
  function removeWish(d,id){
    const row=book(d);
    if(row)row.wishes=row.wishes.filter(k=>k!==id);
  }
  function wish(d,id,value){
    if(d.master||!CampaignRewards.policy.has(id)||has(d,id)||typeof value!=='boolean')return false;
    const row=book(d);
    if(row.wishes.includes(id)===value)return true;
    if(value)row.wishes.push(id);else removeWish(d,id);
    return true;
  }
  function deployed(match){
    const squad=match.squadIds?.[0]||[];
    return [...new Set((match.captains||[]).filter(u=>u.side===0&&squad.includes(u.id)).map(u=>u.id))].slice(0,DECK_SIZE);
  }
  function win(d,a){
    if(d.master||a.result!=='win'||!Array.isArray(a.participants))return;
    const row=book(d);
    // Per elite, not per sortie. A recalled unit cannot earn two marks.
    for(const id of new Set(a.participants.slice(0,DECK_SIZE))){
      if(!d.owned[a.faction].includes(id))continue;
      row.wins[id]=Math.min(999999,(row.wins[id]||0)+1);
    }
    row.wishes=row.wishes.filter(id=>!has(d,id));
  }
  function mastery(d,id){
    const wins=has(d,id)?book(d).wins[id]||0:0;
    let rank=0;
    while(rank+1<thresholds.length&&wins>=thresholds[rank+1])rank++;
    const goal=thresholds[rank+1];
    return {wins,rank,goal,remaining:goal?goal-wins:0};
  }
  const unlocked=(d,id)=>mastery(d,id).rank;
  function coating(d,id,value){
    if(d.master||!has(d,id)||!Number.isInteger(value)||value<0||value>unlocked(d,id))return false;
    if(value)book(d).finish[id]=value;else delete book(d).finish[id];
    return true;
  }
  function restore(d,old){
    const b=d.rewardBook;
    const row=b.treasury={picked:null,paid:[],wishes:[],wins:{},finish:{}};
    if(!old)return;
    if(regular(old.picked)&&has(d,old.picked))row.picked=old.picked;
    for(const f of Object.keys(series)){
      for(const r of rewards(d,f))if(Array.isArray(old.paid)&&old.paid.includes(r.key))row.paid.push(r.key);
      for(const id of units(f)){
        if(!has(d,id)){
          if(Array.isArray(old.wishes)&&old.wishes.includes(id))row.wishes.push(id);
          continue;
        }
        const n=old.wins?.[id];
        if(Number.isSafeInteger(n)&&n>0)row.wins[id]=Math.min(999999,n);
        const finish=old.finish?.[id];
        if(Number.isSafeInteger(n)&&n<=999999&&Number.isInteger(finish)&&finish>0&&finish<=unlocked(d,id))row.finish[id]=finish;
      }
    }
  }
  return {offers,ready,choose,claim,rewards,has,wish,removeWish,deployed,win,restore,finishes,thresholds,mastery,coating,unlocked};
})();
