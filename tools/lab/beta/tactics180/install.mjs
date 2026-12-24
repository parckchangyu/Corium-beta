import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const part=file=>readFile(new URL(file,import.meta.url),'utf8');
export async function installTactics180(output){
  const [styles,report,css]=await Promise.all(['stages.js','report.js','report.css'].map(part));
  const patches=new Map();
  async function patch(file,update){
    const path=join(output,file);
    let body=await readFile(path,'utf8');
    function replace(anchor,next){
      assert.ok(anchor&&body.split(anchor).length===2,file+' tactics anchor: '+anchor);
      body=body.replace(anchor,()=>next);
    }
    update(replace,body);
    patches.set(path,body);
  }
  for(const file of ['territos/battle-v15.js','campaign-study.js']){
    await patch(file,replace=>{
      const order='function orderEliteAI(cp,interdict=false,plan=null){';
      replace(order,styles+'\n'+order);
      const fallback=`(!campaignSeat(cp.side)||state.rival)&&!raid&&!intercept&&!plan?.pressure&&!plan?.dockWatch
    ?fieldPreference(cp,partners,opponents,miners):null`;
      replace('  const preference='+fallback+';',
        '  const preference=StageTactics.preference(state,cp,plan,allies,partners,miners,mineDistance)??\n    ('+fallback+');');
    });
  }
  await patch('territos/v17/shell.js',(replace,body)=>{
    const api='return {credit,struggle,debrief,role,mark,';
    replace(api,"const healed=(s,side,id)=>scenes.get(s)?.rows.get(side+'/'+id)?.healed||0;\n  return {credit,struggle,debrief,role,healed,mark,");
    const brief='<b>적군 · ${rival}</b>';
    replace(brief,'<b>적군 · ${rival}　${StageTactics.label(stage)}</b>');
    const summary='function battleSummary(match,viewSide=match.viewSide||0){';
    replace(summary,report+'\n'+summary);
    replace(":'목표 코리움 도달';",":(tie?'양측':win?'아군':'적군')+' 목표 코리움 도달';");
    const start=body.indexOf('  const gap=Math.abs(home.ore-away.ore);');
    const stop=body.indexOf("  const rows=[['확보한 코리움'",start);
    assert.ok(start>=0&&stop>start,'battle report anchors changed');
    replace(body.slice(start,stop),'  const note=BattleMerit.note(state,report);\n');
    const roster="    pane.querySelector('.reportRoster').innerHTML=`<table>";
    replace(roster,"    const host=pane.querySelector('.reportRoster');\n    host.scrollTop=0;\n    host.innerHTML=BattleMerit.banner(state,report.sides[side])+`<table>");
    // Loss advice should be in view even on a 320px-tall screen. Keep the
    // original reward, training, comparison and review controls intact.
    const bind='  RivalDesk.report(pane,state,away);';
    replace(bind,bind+`
  if(!report.win&&!report.tie&&!state.rewardFailed){
    const advice=pane.querySelector('.reportNote');
    advice.parentElement.prepend(advice);
    const delivery=advice.querySelector('.fieldReturn');
    if(delivery)advice.append(delivery);
  }`);
  });
  for(const [path,body] of patches)await writeFile(path,body);
  const path=join(output,'beta-portal.css');
  await writeFile(path,await readFile(path,'utf8')+css);
}
