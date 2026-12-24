import {readFile} from 'node:fs/promises';

// Unversioned local LAB fixtures and archived exports keep their own starter
// tables. A signed-in campaign records its commission in the portable ledger.
export async function installAcademy(patch,one){
  const file=name=>readFile(new URL(name,import.meta.url),'utf8');
  const [screen,css]=await Promise.all([file('reward.js'),file('reward.css')]);
  await patch('territos/v17/rewards.js',s=>{
    s=one(s,'...starters[f]])]]));',"...(data.rewardBook?.commission?[]:starters[f])])]]));");
    s=one(s,'    if(old.training)b.training=TrainingLedger.clean(old.training);',`    if(old.training)b.training=TrainingLedger.clean(old.training);
    if(old.commission){
      b.commission=factions.includes(old.commission)&&TrainingLedger.graduated(b.training)&&b.training.claimed?old.commission:'pending';
      if(b.commission==='pending'){
        for(const f of factions)data.owned[f]=[];
        data.deck=[];data.presets={};data.master=false;
      }
    }`);
    s=one(s,'for(const id of starters[f])if(!filtered.includes(id))','for(const id of starters[f])if((data.master||data.owned[f].includes(id))&&!filtered.includes(id))');
    s=one(s,'if(!done(data,f,n))continue;',"if(b.commission==='pending'||!done(data,f,n))continue;");
    return s;
  });
  await patch('territos/commander.js',s=>{
    s=one(s,'function resetCurrentProfile(){return replaceCurrentProfile(SESSION_DEFAULT())}',`function academyProfile(){
  const data=SESSION_DEFAULT();
  data.deck=[];
  for(const f of Object.keys(data.owned))data.owned[f]=[];
  Object.assign(data.rewardBook,{commission:'pending',epoch:receiptId(),training:TrainingLedger.clean(null)});
  return data;
}
function inAcademy(){return profileData?.rewardBook?.commission==='pending'}
function resetCurrentProfile(){return replaceCurrentProfile(profileData?.rewardBook?.commission?academyProfile():SESSION_DEFAULT())}`);
    s=one(s,'return (CampaignRewards.starters[faction]||[]).slice();',`const initial=CampaignRewards.starters[faction]||[];
  if(!profileData?.rewardBook?.commission||profileData.master)return initial.slice();
  const owned=usableRoster(faction);
  return [...new Set([...initial.filter(id=>owned.includes(id)),...owned])].slice(0,DECK_SIZE);`);
    s=one(s,'function canLaunch(){return pendingSquad', 'function canLaunch(){return !inAcademy()&&pendingSquad');
    s=one(s,'function drawPack(data,pool,quantity,practice=false){', "function drawPack(data,pool,quantity,practice=false){\n  if(data.rewardBook?.commission==='pending')return null;");
    return s;
  });
  await patch('territos/v17/shell.js',s=>one(s,'function renderMenu(keepDeckPosition=false){',`function renderMenu(keepDeckPosition=false){
  const learning=inAcademy();
  if(learning&&!['training','settings','archive','skills'].includes(menu))menu='training';
  $('main').classList.toggle('cadet',learning);
  for(const key of ['menuStages','menuElites','menuShop','menuDeck']){
    const button=$(key);
    if(button){button.disabled=learning;if(learning)button.title='훈련 수료 후 세력을 선택하세요';else if(button.title==='훈련 수료 후 세력을 선택하세요')button.removeAttribute('title')}
  }`));
  await patch('territos/v17/reward-ui.js',s=>s.replace('원정 시작 시 기본 합류','훈련 수료 후 이 세력을 선택하면 합류'));
  await patch('beta-portal.js',s=>s+'\n;'+screen);
  await patch('beta-portal.css',s=>s+'\n'+css);
}
