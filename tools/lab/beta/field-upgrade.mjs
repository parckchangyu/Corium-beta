import {readFile} from 'node:fs/promises';

export async function installFieldUpgrade(patch,one){
  const asset=f=>readFile(new URL(f,import.meta.url),'utf8');
  await installWatch(patch,one,asset);
  const [review,style]=await Promise.all(['review.js','review.css'].map(asset));
  await patch('beta-portal.js',s=>s+'\n;'+review);
  await patch('beta-portal.css',s=>s+'\n'+style);
  await patch('territos/battle-v15.js',s=>{
    function inject(anchor,after){s=one(s,anchor,anchor+'\n  '+after)}
    inject('for(let side=0;side<2;side++){for(let i=0;i<3;i++)spawnTrooper(side,i===0)}','globalThis.CoriumReview?.init(state);');
    inject('state.carrierHP[side]-=actual;', 'globalThis.CoriumReview?.shot(state,side,actual);');
    inject("state.phase='ended';",'globalThis.CoriumReview?.record(state);');
    return one(s,'    if(state.round>=CFG.roundLimit){end();return}',
      '    globalThis.CoriumReview?.record(state);\n    if(state.round>=CFG.roundLimit){end();return}');
  });
  await patch('territos/v17/shell.js',s=>one(s,"  const recruit=pane.querySelector('[data-board]');",
    "  globalThis.CoriumReview?.bind(pane,state);\n  const recruit=pane.querySelector('[data-board]');"));
}

async function installWatch(patch,one,asset){
  const [watch,css]=await Promise.all(['watch.js','watch.css'].map(asset));
  await patch('beta-portal.js',s=>s+'\n;'+watch);
  await patch('beta-portal.css',s=>s+'\n'+css);
  await patch('index.html',s=>{
    s=one(s,'<div id="fieldLocation">','<span id="fieldCue" role="status" hidden></span><div id="fieldLocation"><span id="missionMeter" hidden></span><span id="cargoTrack" role="status" hidden></span><span id="watchText" role="status"></span>');
    return one(s,'<div id="toolbar">','<div id="toolbar"><button id="watchToggle" type="button" hidden aria-label="정박지 전술 시야" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4l9-2 9 2v7c0 5-5 9-9 11-4-2-9-6-9-11z"/><path d="M6 11Q12 3 18 11Q12 19 6 11Z"/><circle cx="12" cy="11" r="1.5"/></svg></button>');
  });
  await patch('territos/v17/tactics.js',s=>one(s,'function updateHUD(){','function updateHUD(){\n  globalThis.DockWatch?.refresh(state);'));
  await patch('territos/v16/world.js',s=>one(s,'      companyHints(g,e,current,selection);',
    '      globalThis.DockWatch?.draw(g,e,current);\n      companyHints(g,e,current,selection);'));
  await patch('territos/v17/sound.js',s=>one(s,"  movementMix['finale/strain']=",[
    "  movementMix['watch/near']=['haul',.87,.23];",
    "  movementMix['watch/breach']=['haul',.68,.34];",
    "  dress('watch/near','latch',.82,.38,'plate',.75,.19,.118);",
    "  dress('watch/breach','plate',.64,.53,'bronze',.78,.34,.13);",
    "  movementMix['finale/strain']="
  ].join('\n')));
}
