import {readFile} from 'node:fs/promises';

export async function installActionDock(patch,one){
  const dock=await readFile(new URL('action-dock.js',import.meta.url),'utf8');
  await patch('territos/v17/shell.js',s=>one(s,'function icon(key){',`symbols.pursue786='<path d="M2 7l5 5-5 5m6-10 5 5-5 5M14 4a8 8 0 1 1 0 16M19 12h3m-6-2v4"/>';
function icon(key){`));
  await patch('territos/v17/tactics.js',s=>{
    s=one(s,'function syncCaptain(){',dock+'\nfunction syncCaptain(){');
    s=one(s,'  if(EnergyHUD.active())EnergyHUD.sync(cp,m);',
      '  if(EnergyHUD.active()){EnergyHUD.sync(cp,m);ActionDock786.sync(cp,m)}');
    s=one(s,`    (EnergyHUD.active()?EnergyHUD.chip(cp):'')+
    FieldAbilities.activeList(cp).filter(s=>EnergyHUD.active()
      ?s.id==='C09'&&!cp.side&&state.phase==='action'
      :state.matchMode!=='tutorial').map`,`    (EnergyHUD.active()?ActionDock786.buttons(cp)+EnergyHUD.chip(cp):'')+
    FieldAbilities.activeList(cp).filter(s=>!EnergyHUD.active()&&state.matchMode!=='tutorial').map`);
    return one(s,'  CaptainHUD.bind(cp,modal);','  CaptainHUD.bind(cp,modal);\n  ActionDock786.bind(modal);');
  });
  await patch('beta-portal.js',s=>one(s,`const dodge='[data-skills="C09"]';`,`const dodge='[data-action-command="evade"]';`));
  await patch('beta-portal.css',s=>s+`
#app #modal.open.eliteDock .commandActions>button[data-action-command]{touch-action:manipulation}
#app #modal.open.eliteDock .commandActions>button[data-action-command][data-status=READY]{
  background:#0d3e45;color:#b6fff4;box-shadow:inset 0 0 0 1px #64efdb98
}
#app #modal.open.eliteDock .commandActions>button[data-action-command=pursue]:is(.pursuing,:enabled){
  background:#10354a;color:#b5ecff;box-shadow:inset 0 0 0 1px #65cefaab
}
@media(max-width:610px){#app #modal.open.eliteDock .commandActions>button[data-action-command]{font-size:10px;letter-spacing:-.055em}}
`);
}
