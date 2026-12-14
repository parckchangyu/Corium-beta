// Small, CPU-only outcome predictor. Features are captured in round four.
// The split groups both legs by seed and real matches by account. No account
// identifier is returned, serialized into the weights, or used as a feature.
const sigmoid=z=>1/(1+Math.exp(-z));
function forward(net,x){
  const outputs=[x];
  for(const layer of net){
    const prev=outputs.at(-1);
    outputs.push(layer.map(w=>{
      let sum=w.at(-1);
      for(let i=0;i<prev.length;i++)sum+=prev[i]*w[i];
      return layer.length===1?sigmoid(sum):Math.tanh(sum);
    }));
  }
  return outputs;
}
export function predict(net,x){return forward(net,x).at(-1)[0]}
export function train(simulation,human=[]){
  let seed=347;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const net=[11,12,6].map((inputs,k)=>Array.from({length:[12,6,1][k]},()=>
    Array.from({length:inputs+1},(_,i)=>i===inputs?0:(random()-.5)*Math.sqrt(6/inputs))));
  const lab=simulation.filter(r=>r.split==='train');
  const holdout=simulation.filter(r=>r.split==='holdout');
  if(lab.length<20||holdout.length<5)throw Error('Missing independent validation');
  const ids=[...new Set(human.map(r=>r.group))].sort();
  const reserved=new Set(ids.length>=5?ids.filter((_,i)=>i%5===0):[]);
  const live=human.filter(r=>!reserved.has(r.group));
  const test=human.filter(r=>reserved.has(r.group));
  const rows=lab.concat(live);
  for(let epoch=0;epoch<22;epoch++){
    for(let i=rows.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]]}
    for(const {x,y} of rows){
      const a=forward(net,x);
      let grad=[a.at(-1)[0]-y];
      for(let k=net.length-1;k>=0;k--){
        const prev=a[k],next=Array(prev.length).fill(0);
        net[k].forEach((w,i)=>{
          for(let j=0;j<prev.length;j++){
            next[j]+=grad[i]*w[j];
            w[j]-=.024*grad[i]*prev[j];
          }
          w[prev.length]-=.024*grad[i];
        });
        grad=next.map((v,i)=>v*(1-prev[i]**2));
      }
    }
  }
  const prior=rows.reduce((s,r)=>s+r.y,0)/rows.length;
  function validate(data){
    if(!data.length)return null;
    let err=0,base=0,correct=0;
    for(const {x,y} of data){
      const p=predict(net,x);err+=(p-y)**2;base+=(prior-y)**2;correct+=Number((p>=.5)===!!y);
    }
    return {count:data.length,accuracy:correct/data.length,brier:err/data.length,baseline:base/data.length};
  }
  return {net,report:{type:'round4-11-12-6-1',lab:lab.length,human:live.length,labTest:validate(holdout),humanTest:validate(test)}};
}
