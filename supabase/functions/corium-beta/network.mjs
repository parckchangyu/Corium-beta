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

// The field observer emits only coarse counts by phase. No orders, account
// names, absolute coordinates, deck identifiers or match ids enter this net.
export function validPatterns(rows){
  return Array.isArray(rows)&&rows.length===2&&rows.every(row=>Array.isArray(row)&&row.length===3&&
    row.every(v=>Array.isArray(v)&&v.length===4&&v.every(n=>Number.isInteger(n)&&n>=0&&n<=250)));
}
export function strategyPolicy(trials,recent,sector){
  const examples=[],counts=new Map();
  // Most recent first. Both the cap and per-account normalization prevent a
  // single frequent tester from overwhelming the other commanders.
  const live=[];
  for(const g of recent){
    if(!g.consent||!['win','loss'].includes(g.status)||!validPatterns(g.summary?.patterns))continue;
    const n=counts.get(g.player)||0;
    if(n>=8)continue;
    counts.set(g.player,n+1);live.push(g);
  }
  const basis=trials.filter(t=>validPatterns(t.patterns));
  const players=counts.size;
  // With little human play keep most of the mass on reviewed LAB matches.
  const share=Math.min(.60,players/(players+5))*Math.min(1,live.length/15);
  const ai=share*.25,lab=1-share-ai;
  const feature=(z,p)=>Array.from({length:7},(_,i)=>Number(i===z||i===4+p));
  const add=(zone,patterns,weight,won)=>{
    for(const [phase,v] of patterns.entries()){
      const sum=v.reduce((a,b)=>a+b,0);
      if(!sum)continue;
      examples.push({x:feature(zone,phase),y:v.map(i=>i/sum),w:weight*(won?1.35:.65)});
    }
  };
  for(const t of basis){
    add(t.zone,t.patterns[0],lab/(2*basis.length),!t.won);
    add(t.zone,t.patterns[1],lab/(2*basis.length),t.won);
  }
  for(const g of live){
    const zone=Math.floor((g.stage-1)/5),per=1/(players*counts.get(g.player));
    add(zone,g.summary.patterns[0],share*per,g.status==='win');
    add(zone,g.summary.patterns[1],ai*per,g.status==='loss');
  }
  if(!basis.length||!examples.length)throw Error('Missing LAB behavior');
  // Weighted cross entropy, deterministic full-batch fitting. Refit from the
  // latest eligible window before a new battle, never during a command.
  let seed=1351;
  const net=[7,10,6].map((d,k)=>Array.from({length:[10,6,4][k]},()=>Array.from({length:d+1},(_,j)=>
    j===d?0:(((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5)*Math.sqrt(7/d))));
  // Aggregate soft labels for the 12 possible board/phase combinations.
  const bins=new Map();
  for(const {x,y,w} of examples){
    const key=x.join('');
    if(!bins.has(key))bins.set(key,{x,total:0,v:[0,0,0,0]});
    const b=bins.get(key);b.total+=w;
    for(let i=0;i<4;i++)b.v[i]+=w*y[i];
  }
  function policy(x){
    const a=[x];
    for(const [k,layer] of net.entries()){
      const prev=a.at(-1),h=layer.map(w=>{
        let z=w.at(-1);
        for(let j=0;j<prev.length;j++)z+=prev[j]*w[j];
        return k===2?Math.exp(z):Math.tanh(z);
      });
      if(k===2){const total=h.reduce((p,q)=>p+q);for(let j=0;j<4;j++)h[j]/=total}
      a.push(h);
    }
    return a;
  }
  const mass=examples.reduce((s,v)=>s+v.w,0);
  for(let epoch=0;epoch<75;epoch++){
    const grad=net.map(l=>l.map(w=>w.map(()=>0)));
    for(const {x,total,v} of bins.values()){
      const a=policy(x);
      let g=a.at(-1).map((p,i)=>(total*p-v[i])/mass);
      for(let k=net.length-1;k>=0;k--){
        const next=a[k].map(()=>0);
        for(let i=0;i<net[k].length;i++){
          for(let j=0;j<next.length;j++){
            grad[k][i][j]+=g[i]*a[k][j];next[j]+=g[i]*net[k][i][j];
          }
          grad[k][i][next.length]+=g[i];
        }
        g=next.map((x,i)=>x*(1-a[k][i]**2));
      }
    }
    net.forEach((l,k)=>l.forEach((w,i)=>w.forEach((_,j)=>w[j]-=.75*grad[k][i][j])));
  }
  return {weights:[0,1,2].map(p=>policy(feature(sector,p)).at(-1)),
    source:players?'mixed':'lab',revision:live[0]?.seen_at||'lab',
    audit:{lab:basis.length,human:live.length,ai:live.length,players,share,labShare:lab,aiShare:ai}};
}
