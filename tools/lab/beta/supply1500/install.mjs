import {readFile} from 'node:fs/promises';

// BETA only. Install after the faction pages, token art and shop adapters.
// The profile transaction remains the sole producer of recruitment receipts.
export async function installSupply(patch,one){
  const load=file=>readFile(new URL(file,import.meta.url),'utf8');
  const [chest,reveal,css]=await Promise.all([load('chest.js'),load('reveal.js'),load('supply.css')]);
  await patch('territos/v17/expedition.js',s=>one(s,'return {nav,openElite,',
    'return {supplySeal:id=>houses[id]?.seal,nav,openElite,'));
  await patch('territos/v17/shell.js',s=>{
    s=one(s,`pools.map(({id,name,unitCost,units,art})=>\`<section>
      <div class="packArt"><img draggable="false" src="\${id==='mixed'?'./territos/v17/hq/supply-crate.webp':tokenUrl(unitById(art[0]))}" alt=""></div>
      <h3>\${name}</h3><small>\${id==='mixed'?'전체 세력':'지정 세력'}`,
    `pools.map(({id,name,material,unitCost,units})=>\`<section style="--alloy:\${SupplyReveal.tone(id)}">
      <div class="packArt"><img draggable="false" src="\${SupplyReveal.preview(id)}" alt="\${name}"></div>
      <h3>\${name}</h3><small>\${material}`);
    return chest+'\n'+reveal+'\n'+s;
  });
  await patch('territos/v17/reward-ui.js',s=>{
    s=one(s,"return fleet+' 보급 또는 혼합 보급';","return Supply.title(u.faction)+' 또는 '+Supply.title('mixed');");
    s=one(s,"pools.map(p=>p.id==='mixed'?'혼합 보급':fleet+' 보급')","pools.map(p=>p.name)");
    return one(s,"\${p.id==='mixed'?'혼합':fleet} 보급 · 1/","\${p.name} · 1/");
  });
  await patch('territos/commander.js',s=>{
    s=one(s,'const Supply={',`const Supply={
  title:id=>(id==='mixed'?'통합':FactionRegistry.get(id).n)+' 상자',`);
    s=one(s,`{id:'mixed',name:'혼합 보급',unitCost:80,units,art:factions.flatMap(f=>recruitable(f).slice(0,1).map(u=>u.id))}`,
      `{id:'mixed',name:Supply.title('mixed'),material:'전체 세력',unitCost:80,units}`);
    s=one(s,`{id:f.id,name:f.n+' '+f.obj,unitCost:120,units:recruitable(f),art:recruitable(f).slice(0,1).map(u=>u.id)}`,
      `{id:f.id,name:Supply.title(f.id),material:f.n+' '+f.obj,unitCost:120,units:recruitable(f)}`);
    // The graduation draw also uses this dialog. Reserve it before either
    // IndexedDB transaction begins, including the gap before showModal().
    s=one(s,'if(supplyPending||!activeProfile||',`if(globalThis.Training?.claiming?.())return rejectAction('훈련 수료 보상을 먼저 확인하세요');
  if(supplyPending||globalThis.SupplyReveal?.busy||!activeProfile||`);
    s=one(s,'supplyPending=true;\n  const results=await economicChange',
      'supplyPending=true;\n  try{\n  const results=await economicChange');
    s=one(s,`if(!results||name!==activeProfile){supplyPending=false;return rejectAction('잔액과 저장 상태를 확인하세요')}`,
      `if(!results||name!==activeProfile)return rejectAction('잔액과 저장 상태를 확인하세요');`);
    s=one(s,"supplyPending=true;uiSound('purchase');Feedback.confirm(offer);","Feedback.confirm(offer);");
    return one(s,`  setTimeout(()=>{
    supplyPending=false;
    if(menu==='shop'&&offer?.isConnected)showReveal(results,0);
  },Feedback.reduced()?0:175);`,
    `  await globalThis.SupplyReveal.open(results,faction);
  if(name===activeProfile&&menu==='shop')renderMenu();
  }finally{supplyPending=false}`);
  });
  await patch('beta-portal.css',s=>s+'\n'+css);
}
