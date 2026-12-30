import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
export function squadDock(root){
  const path=join(root,'territos/v17/tactics.js');
  const original=readFileSync(path,'utf8');
  let s=original;
  s=s.replace("const cost=n=>n==null?'최대':'◆ '+n;","const cost=n=>n==null?'최대':'◆ '+n.toLocaleString('ko-KR');");
  const edit=(from,to)=>{
    assert.equal(s.split(from).length,2,from.slice(0,80));
    s=s.replace(from,()=>to);
  };
  if(!s.includes('CoriumIntel?.observe(')){
    edit('  globalThis.CoriumFeed.observe(state);',
         '  globalThis.CoriumFeed.observe(state);\n  globalThis.CoriumIntel?.observe(state);');
    edit("  const m=$('modal'),rank=m.querySelector('[data-battle-level]');if(!rank)return;",
         "  const m=$('modal'),rank=m.querySelector('[data-battle-level]');if(!rank)return;\n  if(cp.side)globalThis.CoriumIntel?.sync(m,cp);");
    edit("cp.order?.siegeRound!=null||!cp.side&&siegeOrigin785(cp)?'포격'",
         "!cp.side&&(cp.order?.siegeRound!=null||siegeOrigin785(cp))?'포격'");
    edit('const keys=u.commands||[],key=keys[0],goal=u.order;',
         'if(u.side){line?.remove();return}\n    const keys=u.commands||[],key=keys[0],goal=u.order;');
    edit("const ordered=move?(cp.route.length||cp.holdOrdered):cp.order?.kind===(guard?'guard':'attack');",
         "const ordered=editable&&(move?(cp.route.length||cp.holdOrdered):cp.order?.kind===(guard?'guard':'attack'));");
  }
  // Keep allied elite commands in their action slots even while planning.
  // Existing carrier migrations may already be present in a player export.
  if(!s.includes('disabled data-action-command=')){
    edit("if(u.side||state.phase!=='action')return '';",
         "if(u.side||!['command','action'].includes(state.phase))return '';");
    edit('<button type="button" data-action-command=', '<button type="button" disabled data-action-command=');
    edit("      const evade=b.dataset.actionCommand==='evade';",
         "      const acting=state.phase==='action',evade=b.dataset.actionCommand==='evade';");
    edit("const status=evade?FieldAbilities.status(u,'C09'):null;",
         "const status=acting&&evade?FieldAbilities.status(u,'C09'):null;");
    edit('const left=evade?(status.remaining||0):pursuitLeft786(u);',
         'const left=!acting?0:evade?(status.remaining||0):pursuitLeft786(u);');
    edit("const ready=evade?status.name==='READY':canPursue786(u);",
         "const ready=acting&&(evade?status.name==='READY':canPursue786(u));");
    edit("const label=left?left+'라운드 후 사용':evade?", "const label=!acting?'액션 전용':left?left+'라운드 후 사용':evade?");
    edit("classList.toggle('pursuing',!evade", "classList.toggle('pursuing',acting&&!evade");
  }
  if(s.includes('data-carrier-back')){
    if(s!==original)writeFileSync(path,s);
    return;
  }
  // First normalize fresh web exports, then migrate both those exports and
  // pre-existing 2.000 releases to the same two-level carrier command tree.
  if(!s.includes("const names={buy:'생산',up:'업그레이드',sail:'이동'};")){
    edit("const names={ops:'채굴',buy:", "const names={buy:");
    edit("popup='carrier';carrierPage='ops';renderCarrier();","popup='carrier';carrierPage=state.corps?'buy':'ops';renderCarrier();");
    edit("const size=['','소형','중형','대형'];","const size=['','★','★★','★★★'];");
    edit("size[d.tier][0]","size[d.tier]");
    edit("r.capCost==null?'최대 10분대':r.cap+' → '+[3,6,10][r.level]+'분대'",
         "r.capCost==null?'최대 '+r.cap+'분대':r.cap+' → '+(r.cap+2)+'분대'");
    edit("r.tierCost==null?'대형 1기'","r.tierCost==null?'★★★ 1기'");
    edit("?'분대 증원':'규모 강화'","?'분대 증원':'등급 강화'");
    // The fresh export and the previous release indent the second
    // button differently. Require the exact pair, including its order.
    const buy=`'<button data-corps-action="buy" data-recruit><b></b><em></em></button>'`;
    const recall=`'<button data-corps-action="recall"><b>'+glyph('recall')+'귀환</b><small></small></button>'`;
    const from=s.indexOf(buy),to=s.indexOf(recall);
    assert.ok(from>=0&&to>from,'Missing carrier recruitment controls');
    const gap=s.slice(from+buy.length,to);
    assert.ok(/^\+\n[ \t]+$/.test(gap),'Unexpected content between carrier controls');
    edit(buy+gap+recall,buy);
    for(let n=0;n<2;n++){
      const a=s.indexOf("    if(carrierPage==='ops'){",s.indexOf('const voyage='));
      const b=s.indexOf("if(carrierPage==='sail'){",a);
      assert.ok(a>0&&b>a&&b-a<1200);
      s=s.slice(0,a)+'    '+s.slice(b);
    }
    edit("(carrierPage==='ops'?'mining':role)","role");
    const a=s.indexOf("      const back=n.querySelector('[data-corps-action=");
    const b=s.indexOf("  }\n  return {build,sync,sail};",a);
    assert.ok(a>0&&b>a);
    s=s.slice(0,a)+'    }\n'+s.slice(b);
    edit('병과별 규모 · 분대 수','병과별 등급 · 분대 수');
    edit("+'　·　1분대 '+count","+'　·　'+count");
    edit(":'　채굴·운반 전용'"," :''");
    edit("detail=r.label+' 병과만 적용　·　증원은 최대 분대 수, 강화는 분대당 전력을 높입니다';",'');
    const start=s.indexOf("      detail=!atDock?"), end=s.indexOf("    }else if(carrierPage==='up'){",start);
    assert.ok(start>0&&end>start);
    s=s.slice(0,start)+s.slice(end);
    edit(",note=m.querySelector('.squadNote');\n    let detail='';",";");
    edit('<div class="squadNote" role="status"></div>','');
    edit("const manual=r.role==='mining',status=!enemy&&!manual&&carrierPage==='buy'?orders(r):'';","const status='';");
    const old=s.indexOf("  const duties={escort:"),next=s.indexOf('  const voyage=',old);
    assert.ok(old>0&&next>old);s=s.slice(0,old)+s.slice(next);
  }
  edit("carrierPage=state.corps?'buy':'ops'", "carrierPage=state.corps?'home':'ops'");
  edit("    more:'M4 14",`    back:'M14 5 7 12l7 7M7 12h13',
    buy:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v4',
    up:'M4 12l8-8 8 8M4 19l8-8 8 8M9 21l3-3 3 3',
    sail:'M3 11 21 3l-8 18-2-8ZM11 13 21 3M4 20l3-3',
    more:'M4 14`);
  const menu=s.indexOf('    const tabs=Object.entries(names)');
  const rows=s.indexOf('    const rows=TrooperCorps.roles.map',menu);
  assert(menu>0&&rows>menu);
  s=s.slice(0,menu)+s.slice(rows);
  const header=s.indexOf(`      '<div class="squadTitle">'+glyph('ship')`);
  const funds=s.indexOf(`      '<span class="squadBank"`,header);
  assert(header>0&&funds>header);
  s=s.slice(0,header)+`      '<div class="squadTitle">'+(enemy?'':'<button data-carrier-back aria-label="캐리어 명령으로 돌아가기" hidden>'+glyph('back')+'</button>')+
      glyph('ship')+'<b>'+(enemy?'적 캐리어':'캐리어')+'</b><small data-berth></small></div>'+
`+s.slice(funds);
  edit("      if(b.dataset.carrierPage||b.dataset.corpsRole){",`      if(b.hasAttribute('data-carrier-back')||b.dataset.carrierPage){
        const previous=carrierPage;
        carrierPage=b.dataset.carrierPage||'home';
        uiSound('open');sync();
        if(e.detail===0){
          const selector=carrierPage==='home'?'[data-carrier-page="'+previous+'"]':'[data-carrier-back]';
          panel.querySelector(selector)?.focus({preventScroll:true});
        }
        return;
      }
      if(b.dataset.corpsRole){`);
  edit("        if(b.dataset.carrierPage)carrierPage=b.dataset.carrierPage;\n        if(b.dataset.corpsRole)role=b.dataset.corpsRole;",
       "        role=b.dataset.corpsRole;");
  edit("txt(b.querySelector('small'),d.count+' / '+d.cap);","txt(b.querySelector('small'),d.count+'/'+d.cap);");
  edit("    n.dataset.page=carrierPage;\n    if(carrierPage==='sail'){",`    n.dataset.page=carrierPage;
    if(carrierPage==='home'){
      n.innerHTML=Object.entries(names).map(([id,name])=>
        '<button data-carrier-page="'+id+'">'+glyph(id)+'<b>'+name+'</b></button>').join('');
    }else if(carrierPage==='sail'){`);
  edit("    for(const b of m.querySelectorAll('[data-carrier-page]'))b.setAttribute('aria-pressed',String(b.dataset.carrierPage===carrierPage));",
       `    const back=m.querySelector('[data-carrier-back]');
    back.hidden=carrierPage==='home';
    txt(m.querySelector('.squadTitle b'),names[carrierPage]||'캐리어');`);
  edit("    if(n.dataset.page!==carrierPage)layout(n);",`    if(n.dataset.page!==carrierPage)layout(n);
    if(carrierPage==='home')return;`);
  edit("      n.innerHTML=['cap','tier'].map(",`      n.innerHTML='<div class="squadFacts"><b></b><small></small></div>'+['cap','tier'].map(`);
  edit("      const cap=n.querySelector(",`      txt(n.querySelector('.squadFacts b'),label+'　·　'+count);
      txt(n.querySelector('.squadFacts small'),r.count+' / '+r.cap+'분대');
      const cap=n.querySelector(`);
  edit("size[r.tier]+' '+count+' → '+size[r.tier+1]","size[r.tier+1]");
  writeFileSync(path,s);
}
