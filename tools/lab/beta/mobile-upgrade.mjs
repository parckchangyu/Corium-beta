import {readFile} from 'node:fs/promises';

// Apply to the player after the portal and recovery adapters. Keep the editor,
// skill preview and local visual test harness on their existing eager startup path.
export async function installMobile(patch,one){
  const diagnostic=await readFile(new URL('./display-report.js',import.meta.url),'utf8');
  const display=await readFile(new URL('./mobile-display.js',import.meta.url),'utf8');
  await patch('index.html',s=>{
    s=one(s,'<link rel="preload" as="image" href="./territos/v17/figures/berths.webp">\n','');
    s=one(s,'<link rel="preload" as="image" href="./assets/three/regions/opening.webp?v=grove-7" crossorigin="anonymous">','');
    // The opening starts before the account and commander scripts are loaded.
    return one(s,"  const less=matchMedia('(prefers-reduced-motion: reduce)').matches;",
      `  let less=matchMedia('(prefers-reduced-motion: reduce)').matches;
  try{
    const motion=JSON.parse(localStorage.getItem('corium:beta:display:v1'))?.reduceMotion;
    if(typeof motion==='boolean')less=motion;
  }catch{}`);
  });
  await patch('beta-portal.css',s=>s+`
@media (pointer:coarse){
  #menuPanel .settingRow :is(button,input[type=range]),#menuPanel .screenSettings>summary{min-height:44px}
  #menuPanel .settingRow button{min-width:56px}
  #menuPanel .screenSettings>summary{line-height:30px}
}
#menuPanel .settingRow :focus-visible,#menuPanel .screenSettings>summary:focus-visible,#guestConvoy:focus-visible{
  outline:2px solid #dbf88d;outline-offset:3px
}
.fieldNotes{margin-block:12px;color:#c4d6de}
.fieldNotes nav{display:flex;flex-wrap:wrap;gap:4px 14px}
.fieldNotes a,.fieldNotes summary{color:#e6edad;line-height:44px}
.fieldNotes pre{white-space:pre-wrap;user-select:text;-webkit-user-select:text;background:#112634;padding:9px;font-size:12px}
.screenSettings .sceneStats{line-height:1.45;color:#adc6d4;font-size:12px;margin:5px 0 9px}
.fieldRecovery .fieldLoading{color:#b9efdd;font-size:.93em}
.fieldLoading progress{display:block;width:100%;height:8px;margin-top:6px;accent-color:#d6f88c}
`);
  await patch('beta-portal.js',s=>{
    s=one(s,"$('coriumBoot')?.remove();","$('coriumBoot')?.remove();FieldMusic.update();");
    s=one(s,'dialog.close();dialog.replaceChildren();revealStatus();','dialog.close();dialog.replaceChildren();revealStatus();FieldMusic.update();');
    // Only the disposable convoy script has a fixed visible squad and no special skills.
    s=one(s,"startBase({mode:'tutorial',test:true,sites,","startBase({mode:'tutorial',test:true,convoyTrial:session.id==='00',sites,");
    // Announce actual loading milestones, not a timer. Leave all error and
    // resume prompts on their original button and focus path.
    return one(s,"    d.oncancel=e=>e.preventDefault();",
      `    if(!choices.length){
      const status=d.querySelector('footer');
      status.innerHTML='<div class="fieldLoading" role="status"><span>전장 엔진 불러오는 중</span><progress aria-label="전장 준비 단계" max="4" value="1"></progress></div>';
    }
    d.oncancel=e=>e.preventDefault();`);
  });
  await patch('territos/v17/sound.js',s=>one(s,
    "    const blocked=audioUnavailable()||!!match?.pause||",
    `    if(!inMatch&&(document.getElementById('coriumBoot')||document.querySelector('.authScreen[open]'))){
      if(awake)suspend();
      return;
    }
    const blocked=audioUnavailable()||!!match?.pause||`));
  await patch('territos/battle-v15.js',s=>{
    s=one(s,'function recordCommand(cp,key){','function recordCommand(cp,key){\n  globalThis.CoriumDisplayReport?.accepted(state,cp.side);');
    s=one(s,"  if(typeof SignatureFX!=='undefined')SignatureFX.ready()",
      "  if(scenario.convoyTrial)state.convoyTrial=true;\n  if(!scenario.convoyTrial&&typeof SignatureFX!=='undefined')SignatureFX.ready()");
    s=one(s,"if(typeof EliteMotion!=='undefined'){\n    for(const faction of new Set(teams))",
      "if(!scenario.convoyTrial&&typeof EliteMotion!=='undefined'){\n    for(const faction of new Set(teams))");
    // Keep the deadline on its original grid at 90/120/144Hz. Starting a
    // fresh period after every paint would throttle a 90Hz panel to 45 FPS.
    s=one(s,'let lastScenePaint=0,frameRemainder=0,resultStarted=-Infinity;',
      `let lastScenePaint=0,frameRemainder=0,resultStarted=-Infinity;
let nextScenePaint=0,previousRate=0;
function scenePaintDue(now,rate){
  const period=1000/rate;
  if(rate!==previousRate||now-nextScenePaint>=period){
    previousRate=rate;nextScenePaint=now+period;return true;
  }
  if(now+0.5<nextScenePaint)return false;
  nextScenePaint+=period;return true;
}`);
    // Simulation and input run above this point. Restore the full frame
    // budget as soon as a paused tutorial starts playing again.
    return one(s,'  if(globalThis.CORIUM_VIEW?.fps===30&&now-lastScenePaint<32)return;',
      `  const waitingForOrder=state.matchMode==='tutorial'&&!Training.playing();
  const paintRate=waitingForOrder?15:globalThis.CORIUM_VIEW?.fps===30?30:60;
  if(!scenePaintDue(now,paintRate))return;`);
  });

  // The complete inspection catalogue builds 63 fallback meshes. Only construct
  // records for deployed units unless the catalogue itself is explicitly opened.
  await patch('assets/three/unit-art-v1313.js',s=>one(s,
    'function info(){\n    return all.map(u=>{const a=asset(u.id);',
    'function info(id){\n    return (id?[byId.get(id)]:all).map(u=>{const a=asset(u.id);'));
  await patch('assets/three/elite-glb-loader-v1.js',s=>{
    s=one(s,'oldInfo=new Map(base.info().map','oldInfo=new Map(v4?[]:base.info().map');
    s=one(s,'const old=oldInfo.get(id),m=entries.get(id);','const old=oldInfo.get(id)??base.info(id)[0],m=entries.get(id);');
    return one(s,'function info(){return [...oldInfo.values()]','function info(){return [...(v4?base.info():[]),...oldInfo.values()]');
  });
  // Keep one verified manifest. A short convoy only needs its two carriers.
  // On entering the full game finish loading the other factions exactly once.
  await patch('assets/three/union-carrier.js',s=>{
    s=one(s,'async function loadCarriers(T,root){','async function loadCarriers(T,root,teams){');
    s=one(s,' let failed=false;\n await Promise.all(cfg.models.map(async spec=>{',
      ` let failed=false;
 async function batch(remaining){
 await Promise.all(cfg.models.map(async spec=>{
  if(teams&&teams.includes(spec.id)===remaining)return;`);
    return one(s," return {ships,state:failed?'fallback':ships.size?'ready':'legacy'};",
      ` return failed?'fallback':ships.size?'ready':'legacy';
 }
 const state=await batch(false);
 return {ships,state,remaining:teams?()=>batch(true):null};`);
  });

  let weather;
  await patch('territos/v17/three-renderer.js',s=>{
    weather=s.match(/new URL\('(field-weather\.js\?rev=[\w.-]+)'/)?.[1];
    if(!weather)throw Error('Missing pinned field weather module');
    s=one(s,"'region-art.mjs?v=grove-7'","'region-art.mjs?v=grove-7&"+weather.split('?')[1]+"'");
    s=one(s,'async function loadField(){',
      `function loadStep(value,label){
    const status=document.querySelector('.fieldRecovery .fieldLoading');
    if(status){status.querySelector('progress').value=value;status.querySelector('span').textContent=label}
  }
  async function loadField(firstActors,teams){`);
    s=one(s,"      T=await import(new URL('three.module.min.js',root).href);",
      `      T=await import(new URL('three.module.min.js',root).href);
      loadStep(2,'전투 효과와 유닛 목록 불러오는 중');`);
    s=one(s,'      unitArt=await loadEliteArt(T,unitPlan,root);',
      `      unitArt=await loadEliteArt(T,unitPlan,root);
      loadStep(3,'지형과 출전 부대 불러오는 중');
      const firstModels=Promise.all(firstActors.filter(id=>unitArt.hasModel(id)).map(id=>unitArt.whenReady(id)));`);
    s=one(s,"        try{const mod=await import(new URL('union-carrier.js",
      "        const carriers=(async()=>{\n        try{const mod=await import(new URL('union-carrier.js");
    s=one(s,'unionFlight=mod.unionFlight;({ships:externalCarriers,state:carrierLoadState}=await mod.loadCarriers(T,root));',
      'return {flight:mod.unionFlight,...await mod.loadCarriers(T,root,teams)};');
    s=one(s,"carrierLoadState='fallback';console.warn('[CORIUM CARRIER]',err);}",
      "console.warn('[CORIUM CARRIER]',err);return {ships:new Map(),state:'fallback'}}\n        })();");
    s=one(s,"        regional=art;",
      `        const [fleet,models]=await Promise.all([carriers,firstModels]);
        if(models.some(model=>!model))throw Error('Convoy model unavailable');
        externalCarriers=fleet.ships;carrierLoadState=fleet.state;
        unionFlight=fleet.flight;remainingCarriers=fleet.remaining;
        loadStep(4,'첫 화면 구성 중');
        regional=art;`);
    s=one(s,'  let load=loadField();\n  function fieldAvailability(input,match){',
      `  let load,firstActors=[],firstTeams,remainingCarriers,finishingCarriers;
  function completeFleet(){
    if(!remainingCarriers)return;
    finishingCarriers??=remainingCarriers().then(status=>{carrierLoadState=status})
      .catch(()=>{carrierLoadState='fallback'}).finally(()=>{remainingCarriers=null});
  }
  function requestField(match){
    if(!load){
      if(!preview){
        const view=document.createElement('link');
        view.rel='preload';view.as='image';view.crossOrigin='anonymous';
        view.href=new URL('regions/opening.webp?v=grove-7',root).href;document.head.append(view);
      }
      if(match?.convoyTrial){
        firstTeams=match.teams.slice();
        firstActors=[...new Set([...match.captains.map(c=>c.id),...match.troops.map(t=>'T-'+match.teams[t.side])])];
      }
      load=loadField(firstActors,firstTeams);
    }
    return load;
  }
  if(preview||!document.getElementById('coriumBoot'))requestField();
  else loadState='idle';
  function fieldAvailability(input,match){
    requestField(match);`);
    s=one(s,"    if(!ready)return 'loading';","    if(!ready)return 'loading';\n    if(!match?.convoyTrial&&remainingCarriers){completeFleet();return 'loading'}");
    s=one(s,"if(loadState==='failed'){load=loadField();return}","if(loadState==='failed'){load=loadField(firstActors,firstTeams);return}");
    s=one(s,"    if(!ready){g.fillStyle=","    if(!ready){requestField(current);g.fillStyle=");
    s=one(s,'function prefetchElites(ids){load.then(()=>{if(ready)unitArt?.prefetch?.(ids)});}',
      'function prefetchElites(ids){requestField().then(()=>{if(ready){completeFleet();unitArt?.prefetch?.(ids)}});}');
    s=one(s,'surfaceAPI,load,gridInfo','surfaceAPI,get load(){return requestField()},gridInfo');
    return one(s,'    if(!e.preview&&!showcase){\n      unitArt.prefetch',
      '    if(!e.preview&&!showcase&&!current.convoyTrial&&i.warmedMatch!==current){\n      i.warmedMatch=current;\n      unitArt.prefetch');
  });
  await patch('assets/three/region-art.mjs',s=>one(s,"from './field-weather.js';","from './"+weather+"';"));

  await patch('territos/commander.js',s=>diagnostic+'\n'+display+'\n'+one(s,
    "globalThis.CORIUM_VIEW=profileData.menuPrefs;\n  document.documentElement?.classList?.toggle?.('reduceFx',profileData.menuPrefs.reduceMotion);",
    "globalThis.CORIUM_VIEW=MobileDisplay.settings(profileData.menuPrefs);\n  document.documentElement?.classList?.toggle?.('reduceFx',globalThis.CORIUM_VIEW.reduceMotion);"));
  await patch('territos/v17/skill-book.js',s=>one(s,'preferences:{...profileData.menuPrefs}','preferences:{...globalThis.CORIUM_VIEW}'));
  await patch('territos/v17/shell.js',s=>{
    s=one(s,'profileData.menuPrefs.reduceMotion','globalThis.CORIUM_VIEW?.reduceMotion');
    s=one(s,'<div class="settingRow"><span>게임 초기화</span>',
      '<details class="fieldNotes"><summary>크레딧 · 오류 확인</summary>'+
      '<nav aria-label="크레딧">'+
      [['음악과 효과음','audio/CREDITS.txt'],['글꼴','Pretendard-LICENSE.txt'],['Three.js','three/THREE-LICENSE.txt'],['Howler','vendor/howler-2.2.4-LICENSE.txt']]
        .map(([label,url])=>'<a target="_blank" rel="noopener noreferrer" href="./assets/'+url+'">'+label+'</a>').join('')+
      '</nav><p>문제가 생기면 아래 정보와 발생한 상황을 함께 알려 주세요<br>계정 정보는 포함되지 않아요</p>'+
      '<pre>${globalThis.CoriumDisplayReport?.details()||""}</pre></details><div class="settingRow"><span>게임 초기화</span>');
    s=one(s,'<button id="toggleSound">','<button id="toggleSound" aria-label="게임음" aria-pressed="${!mute}">');
    return one(s,'<button id="toggleMusic" aria-pressed=','<button id="toggleMusic" aria-label="탐사 배경음악" aria-pressed=');
  });
  await patch('territos/v17/expedition.js',s=>{
    for(const fn of ['settingsControls','bindSettings']){
      const anchor='function '+fn+'(){\n  const p=';
      s=one(s,anchor+'profileData.menuPrefs;',anchor+'globalThis.CORIUM_VIEW;');
    }
    s=one(s,'<details><summary>화면 · 조작</summary>','<details class="screenSettings"><summary>화면 · 조작 · 이 기기에 저장</summary>');
    s=one(s,"toggle('particles','파티클')+", "(globalThis.CoriumDisplayReport?.label()||'')+toggle('particles','파티클')+");
    s=one(s,'<button data-pref=','<button type="button" aria-label="${name}" data-pref=');
    s=one(s,'<button id="qualityMode">','<button type="button" id="qualityMode" aria-pressed="${p.quality===\'low\'}" aria-label="그래픽 절전 모드">');
    s=one(s,'<button id="frameLimit">','<button type="button" id="frameLimit" aria-pressed="${p.fps===30}" aria-label="최대 프레임 30 FPS 제한">');
    s=one(s,"  function persist(){if(!storeProfile())toast('이 기기에 설정을 저장할 수 없습니다')}",
      `  async function persist(key){
    if(key){
      if(!MobileDisplay.save(key,p[key]))toast('기기 설정을 저장할 수 없어 이번에만 적용합니다');
      return;
    }
    if(!await storeProfile())toast('이 기기에 설정을 저장할 수 없습니다');
  }`);
    s=one(s,"'켜짐':'꺼짐';apply();persist()","'켜짐':'꺼짐';apply();persist(key)");
    s=one(s,"p[input.dataset.volume]=input.valueAsNumber;","profileData.menuPrefs[input.dataset.volume]=p[input.dataset.volume]=input.valueAsNumber;");
    s=one(s,'input.onchange=persist','input.onchange=()=>persist()');
    s=one(s,"'절전':'자동';apply();persist()","'절전':'자동';e.currentTarget.setAttribute('aria-pressed',String(p.quality==='low'));apply();persist('quality')");
    return one(s,"p.fps+' FPS';apply();persist()","p.fps+' FPS';e.currentTarget.setAttribute('aria-pressed',String(p.fps===30));apply();persist('fps')");
  });
}
