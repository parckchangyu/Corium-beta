import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
export function squadDock(root){
  const path=join(root,'territos/v17/tactics.js');
  let s=readFileSync(path,'utf8');
  if(s.includes("const names={buy:'생산',up:'업그레이드',sail:'이동'};"))return;
  const edit=(from,to)=>{
    assert.equal(s.split(from).length,2,from.slice(0,80));
    s=s.replace(from,()=>to);
  };
  edit("const names={ops:'채굴',buy:", "const names={buy:");
  edit("popup='carrier';carrierPage='ops';renderCarrier();","popup='carrier';carrierPage=state.corps?'buy':'ops';renderCarrier();");
  edit("const size=['','소형','중형','대형'];","const size=['','★','★★','★★★'];");
  edit("size[d.tier][0]","size[d.tier]");
  edit("r.capCost==null?'최대 10분대':r.cap+' → '+[3,6,10][r.level]+'분대'",
       "r.capCost==null?'최대 '+r.cap+'분대':r.cap+' → '+(r.cap+2)+'분대'");
  edit("r.tierCost==null?'대형 1기'","r.tierCost==null?'★★★ 1기'");
  edit("?'분대 증원':'규모 강화'","?'분대 증원':'등급 강화'");
  edit(`'<button data-corps-action="buy" data-recruit><b></b><em></em></button>'+
        '<button data-corps-action="recall"><b>'+glyph('recall')+'귀환</b><small></small></button>'`,
       `'<button data-corps-action="buy" data-recruit><b></b><em></em></button>'`);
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
  writeFileSync(path,s);
}
