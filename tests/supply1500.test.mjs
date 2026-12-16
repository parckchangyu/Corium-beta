import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
import {integrate} from '../tools/lab/beta/integrate.mjs';
import {installSupply} from '../tools/lab/beta/supply1500/install.mjs';

async function build(){
  const read=path=>readFileSync(path,'utf8'),sources=new Map();
  await integrate(p=>read('dist/'+p),(p,s)=>sources.set(p,s),p=>read('tools/lab/beta/'+p));
  await installSupply((path,patch)=>sources.set(path,patch(sources.get(path)||'')),(source,anchor,replacement)=>{
    assert.equal(source.split(anchor).length,2,anchor);
    return source.replace(anchor,()=>replacement);
  });
  for(const [file,src] of sources)if(file.endsWith('.js'))new Script(src,{filename:file});
  return sources;
}

test('A ten-pack locks further purchases until the single receipt is dismissed',async()=>{
  const sources=await build();
  const source=sources.get('territos/commander.js');
  const pack=source.slice(source.indexOf('let supplyPending=false'),source.indexOf('function canLaunch()'));
  const data={credits:1200,owned:{union:[]},rewardBook:{epoch:1}};
  const charges=[],receipts=[],growth=[];
  let release;
  const ctx={
    activeProfile:'pilot',menu:'shop',profileData:data,document:{getElementById(){},querySelector(){}},
    Supply:{pools:()=>[{id:'union',unitCost:120,units:[{id:'U10',faction:'union'}]}]},
    EliteGrowth:{duplicate:10,credit:(_,id,n)=>growth.push([id,n])},
    profileWrite:(_,change)=>change(data).result,
    SupplyReveal:{open:(rows,id)=>new Promise(done=>{receipts.push({rows,id});release=done})},
    Feedback:{confirm(){},delta:(_,amount)=>charges.push(amount)},$:()=>({}),renderMenu(){},
    rejectAction:()=>false
  };
  const api=runInNewContext(pack+';({packOffer,busy:()=>supplyPending})',ctx);
  const opening=api.packOffer('union',10);
  await api.packOffer('union',10);
  assert.equal(api.busy(),true);
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].id,'union');
  assert.equal(receipts[0].rows.length,10);
  assert.equal(receipts[0].rows[0].duplicate,false);
  assert.ok(receipts[0].rows.slice(1).every(r=>r.duplicate&&r.fragments===10));
  assert.deepEqual(data.owned.union,['U10']);
  assert.equal(growth.length,9);
  assert.equal(data.credits,0);
  assert.deepEqual(charges,[-1200]);
  release();await opening;
  assert.equal(api.busy(),false);

  // No new receipt or animation for rejected, invalid, or concurrent orders.
  assert.equal(await api.packOffer('union',1),false);
  await api.packOffer('union',2);
  ctx.SupplyReveal.busy=true;data.credits=120;
  await api.packOffer('union',1);
  assert.equal(receipts.length,1);
  assert.equal(data.credits,120);
  ctx.SupplyReveal.busy=false;
  data.master=true;
  const master=api.packOffer('union',1);
  await Promise.resolve();
  assert.equal(receipts[1].rows.length,1);
  assert.equal(receipts[1].rows[0].practice,true);
  assert.equal(receipts[1].rows[0].fragments,10);
  assert.equal(data.credits,120);
  release();await master;
});

test('A pending graduation claim blocks purchases before the first receipt opens',async()=>{
  const source=(await build()).get('territos/commander.js');
  const pack=source.slice(source.indexOf('let supplyPending=false'),source.indexOf('function canLaunch()'));
  const data={credits:1200,owned:{union:[]},rewardBook:{epoch:1}};
  let claiming=true,writes=0,shown=0;
  const ctx={
    activeProfile:'pilot',menu:'shop',profileData:data,document:{getElementById(){},querySelector(){}},
    Training:{claiming:()=>claiming},
    Supply:{pools:()=>[{id:'union',unitCost:120,units:[{id:'U10',faction:'union'}]}]},
    EliteGrowth:{duplicate:10,credit(){}},
    profileWrite:(_,change)=>{writes++;return change(data).result},
    SupplyReveal:{busy:false,open:rows=>{shown+=rows.length}},
    Feedback:{confirm(){},delta(){}},$:()=>({}),renderMenu(){},rejectAction:()=>false
  };
  const offer=runInNewContext(pack+';packOffer',ctx);
  await offer('union',10);
  await offer('union',1);
  assert.deepEqual([writes,shown,data.credits],[0,0,1200]);
  claiming=false;
  await offer('union',10);
  assert.deepEqual([writes,shown,data.credits],[1,10,0]);
});

test('Each closed and open supply chest draws the faction seal, never a random recruit',async()=>{
  const sources=await build();
  const shell=sources.get('territos/v17/shell.js');
  assert.match(shell,/src="\$\{SupplyReveal\.preview\(id\)\}"/);
  const stamps=[];
  const context=new Proxy({
    createRadialGradient(){return {addColorStop(){}}},
    createLinearGradient(){return {addColorStop(){}}},
    fill(path,rule){if(rule==='evenodd')stamps.push(path.id)}
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const chest=runInNewContext(shell.slice(0,shell.indexOf('globalThis.SupplyReveal='))+';SupplyChest',{
    Expedition:{supplySeal:id=>id==='mixed'?null:id},
    Path2D:class{constructor(path){this.id=path}}
  });
  const canvas={width:242,height:208,getContext:()=>context};
  const ids=['mixed','union','black_comet','astra','monarch'];
  for(const id of ids){
    for(const t of [0,.56,1.22,1.52]){
      const before=stamps.length;
      chest.paint(canvas,id,t);
      assert.ok(stamps.length>before);
      if(id!=='mixed')assert.equal(stamps.at(-1),id);
    }
  }
  assert.equal(new Set(ids.map(chest.tone)).size,5);
  for(const cue of ['open','new','shards','summary','tap']){
    assert.ok(readFileSync('tools/lab/beta/supply1500/audio/'+cue+'.mp3').length>1000);
  }
});
