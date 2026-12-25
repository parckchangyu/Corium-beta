// Model records and byte downloads are distinct. An active clone still
// shares template textures and geometry. Retire only unreferenced models.
export function trimRoster(records,limit,release){
  let count=records.size;
  for(const [id,rec] of records){
    if(count<=limit)break;
    if(rec.users||rec.status!=='ready'||!rec.asset||rec.pinned)continue;
    records.delete(id);count--;
    release(rec.asset);rec.asset=rec.motions=null;
  }
}
export function keepBytes(cache,done,key,limit){
  // Only completed entries may leave the window. Other readers still
  // hold the same promise and can finish parsing without re-downloading.
  done.delete(key);done.add(key);
  while(done.size>limit){
    const old=done.values().next().value;
    done.delete(old);cache.delete(old);
  }
}
// Three keeps renderer disposal listeners on shared resources. Unbind GPU
// copies before retiring the last scene, retaining CPU data and ImageBitmaps
// so the skill book can return to the field without another model request.
function freeFieldGpu300(meshes,materials,carrierAssets,externalCarriers,unitArt,maps){
  const resources=new Set([...meshes.values(),...materials.values(),...maps]);
  for(const asset of carrierAssets.values())for(const g of asset.geometry)resources.add(g);
  for(const ship of externalCarriers.values()){
    // The rigid clone and template share their meshes, maps and materials.
    ship.instantiate().traverse(o=>{
      if(!o.isMesh)return;
      resources.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        resources.add(m);
        for(const t of Object.values(m))if(t?.isTexture)resources.add(t);
      }
    });
  }
  for(const r of resources)r?.dispose();
  unitArt?.freeGpu300?.();
}
export function mobile300(file,apply){
  if(file==='territos/v17/three-renderer.js'){
    // Start the two common terrain requests at first field demand, never
    // before login. Capture failures immediately even if Three imports fail.
    apply("T=await import(new URL('three.module.min.js',root).href);",`const terrain300=preview?null:Promise.all([
        fetchOk('coastal.bytes').then(r=>r.arrayBuffer()),fetchOk('stage1.json').then(r=>r.json())
      ]).then(values=>({values}),error=>({error}));
      T=await import(new URL('three.module.min.js',root).href);`);
    apply("          fetchOk('coastal.bytes').then(r=>r.arrayBuffer()),fetchOk('stage1.json').then(r=>r.json()),",
      "          ...[0,1].map(index=>terrain300.then(r=>{if(r.error)throw r.error;return r.values[index]})),");
    apply("budget=h<=540?1350000:2400000;",`economy300=h<=540&&(globalThis.navigator?.connection?.saveData||globalThis.navigator?.deviceMemory<=4),
        budget=h<=540?(economy300?900000:1350000):2400000;`);
    apply('  function release(input){',freeFieldGpu300+'\n  function release(input){');
    apply('i.disposed=true;i.renderer.dispose();if(preview)i.renderer.forceContextLoss?.();',
      `i.disposed=true;
    if(!preview&&instances.size===1)freeFieldGpu300(meshes,materials,carrierAssets,externalCarriers,unitArt,
      [nativeTexture,waterTexture,shoreTexture,cliffTexture,sandTexture]);
    i.renderer.dispose();i.renderer.forceContextLoss?.();`);
    return;
  }
  apply(' function releaseAsset(a){',' function releaseAsset(a,close=true){');
  apply('t.dispose();t.source?.data?.close?.();','t.dispose();if(close)t.source?.data?.close?.();');
  apply(' return {...base,hasModel:id=>entries.has(id),',` function freeGpu300(){
   for(const rec of records.values())if(rec.asset)releaseAsset(rec.asset,false);
   geometry.dispose();shadowMat.dispose();
   // V4 generates the shared selection rings and pack meshes on demand.
   // Their buffers also carry callbacks to the previous WebGL renderer.
   if(v4)base.dispose();
 }
 return {...base,freeGpu300,hasModel:id=>entries.has(id),`);
  apply(' const bytesCache=globalThis.coriumModelDownloads??=new Map();',` const bytesCache=globalThis.coriumModelDownloads??=new Map();
 const recent300=globalThis.coriumCompletedModels300??=new Set();
 const phone=(globalThis.navigator?.maxTouchPoints||0)>0;
 const mobileLimit=phone?20:36;
 ${trimRoster}
 ${keepBytes}
 function touch300(id,rec){
   records.delete(id);records.set(id,rec);
 }
 function trim300(){trimRoster(records,mobileLimit,releaseAsset)}
 function release300(row){
   if(!row.template300)return;
   row.template300.users--;row.template300=null;
   if(!ended)trim300();
 }`);
  apply('if(records.has(id))return records.get(id).promise;',`if(records.has(id)){
     const cached=records.get(id);
     if(cached.status!=='failed'){touch300(id,cached);return cached.promise}
     records.delete(id);
   }`);
  apply("const rec={status:'loading',asset:null,error:null};","const rec={status:'loading',asset:null,error:null,users:0};");
  apply('const shared=await (parentCopy||bytesCache.get(url.href));',`const shared=await (parentCopy||bytesCache.get(url.href));
     if(ended)return null;
     if(!parentCopy)keepBytes(bytesCache,recent300,url.href,phone?12:24);`);
  apply("rec.status='ready';return rec;",`rec.status='ready';touch300(id,rec);
       // A just-resolved model is still needed by pending row promotions.
       rec.pinned=true;
       setTimeout(()=>{rec.pinned=false;if(!ended)trim300()},0);
       return rec;`);
  apply('if(!head||!skins.length)return;',`if(!head||!skins.length)return;
   touch300(id,rec);row.template300=rec;rec.users++;`);
  apply('row._retired=true;if(!row.external)', 'row._retired=true;release300(row);if(!row.external)');
  apply('function dispose(){ended=true;',`function dispose(){ended=true;warmQueue.clear();bytesCache.clear();recent300.clear();
   globalThis.document?.removeEventListener?.('visibilitychange',drainWarm);`);
  apply('releaseAsset(r.asset);geometry.dispose();','releaseAsset(r.asset);records.clear();geometry.dispose();');
  apply('while(!ended&&warming<2&&warmQueue.size){',`if(globalThis.document?.hidden)return;
   const link=globalThis.navigator?.connection;
   const slots=link?.saveData||['2g','slow-2g','3g'].includes(link?.effectiveType)?1:2;
   while(!ended&&warming<slots&&warmQueue.size){`);
  apply('function prefetch(ids){',`globalThis.document?.addEventListener?.('visibilitychange',drainWarm);
 function prefetch(ids){`);
}
