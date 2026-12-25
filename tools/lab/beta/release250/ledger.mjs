import assert from 'node:assert/strict';

export function once(src,anchor,replacement){
  assert.equal(src.split(anchor).length,2,'v1.691 unexpected site '+anchor.slice(0,86));
  return src.replace(anchor,()=>replacement);
}
// Ignore older rounds without a ledger on restored games. Never invent a reason
// for past expenditure. Keep the aggregate, cost and legal orders unchanged.
export function installLedger(read,write){
  for(const file of ['territos/battle-v15.js','campaign-study.js']){
    let src=read(file);
    for(const [amount,trail,index] of [
      ['state.economy.recruitCost','',0],['cost','hand.splice',1],['price','',2],['cost','state.upgrades',3]
    ])src=once(src,'spendCorium(side,'+amount+');'+trail,'spendCorium(side,'+amount+','+index+');'+trail);
    src=once(src,'function spendCorium(side,amount){',`function spendCorium(side,amount,kind){
  if(state.matchMode==='campaign'&&kind>=0&&kind<4){
    const ledger=state.spending250??=[[0,0,0,0],[0,0,0,0]];
    ledger[side][kind]+=amount;
  }`);
    write(file,src);
  }
}
