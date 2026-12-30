// Tap targets come from the rendered member pivots, never from private
// destinations. Seats receive fresh object instances on every server packet.
;globalThis.CoriumSquadInspector=(()=>{
  'use strict';
  let sheet,focused=null,points=[],stamp='',last=null;
  function close(){
    if(focused)globalThis.CoriumIntel?.clear();
    focused=null;stamp='';
    if(sheet)sheet.hidden=true;
  }
  function action(t){
    if(t.mode==='repair')return '정비 중';
    if(t.repairing)return '정비 복귀';
    if(!t.side&&t.directive===3)return t.mode==='combat'?'캐리어 공격':'강습 이동';
    if(!t.side&&t.role!=='mining'&&t.directive>=0&&t.directive<=2)return (t.directive+1)+'번 광산 '+(t.mode==='combat'?'교전':'수비');
    if(t.mode==='back'||t.carry>0)return '자원 운반';
    if(t.mode==='mining')return '채굴 중';
    if(t.role==='mining')return t.side?'채굴 임무':t.mine==null?'대기 중':(t.mine+1)+'번 광산 이동';
    if(t.mode==='combat')return t.role==='support'?'전투 지원':'교전 중';
    return (!t.side&&({front:'전선 유지',aid:'아군 지원',escort:'아군 호위',intercept:'적군 차단',push:'진격 중'})[t.duty])||'자동 전투';
  }
  const hp=n=>Math.max(0,Math.ceil(n));
  function text(node,value){
    if(node.textContent!==value)node.textContent=value;
  }
  function update(t){
    const members=t.members,alive=members.filter(m=>m.hp>0),size=members.length;
    const activity=action(t);
    const count=alive.length;
    const load=globalThis.CoriumIntel?.cargo(state,t);
    const sig=[t.side,t.serial,t.tier,activity,t.carry,load?.winning,t.side?null:t.directive,t.repairing,state.phase,state.ready[0],state.pause,hp(t.hp),t.maxhp,t.hp>=t.maxhp,alive[0]?.atk,t.rng,...members.map(m=>hp(m.hp))].join('/');
    if(sig===stamp)return;
    stamp=sig;
    const side=t.side?'적군':'아군',tier=['','★','★★','★★★'][t.tier];
    const value=load?.winning?'입고 시 승리 · '+load.amount:
      t.role==='mining'?'코리움 '+hp(t.carry||0):'1기 공격 '+(alive[0]?.atk??0)+' · 사거리 '+t.rng;
    sheet.dataset.winning=String(!!load?.winning);
    sheet.dataset.team=t.side;
    sheet.dataset.tier=t.tier;
    text(sheet.querySelector('strong'),TrooperCorps.labels[t.role]+' 트루퍼');
    text(sheet.querySelector('small span'),side+' '+(t.serial+1)+'분대');
    text(sheet.querySelector('small i'),tier);
    text(sheet.querySelector('small b'),count+'/'+size+'기');
    text(sheet.querySelector('em'),(!t.side&&t.directive<0&&activity!=='자동 전투'?'자동 · ':'')+activity);
    text(sheet.querySelector('.squadHP'),'HP '+hp(t.hp)+' / '+hp(t.maxhp));
    text(sheet.querySelector('footer'),value);
    const orders=sheet.querySelector('nav');
    orders.hidden=!!t.side;
    if(!t.side){
      const ready=canManageField()&&state.winner==null&&!t.repairing&&(state.phase==='action'||!state.ready[0]);
      for(const b of orders.children){
        const id=Number(b.dataset.squadOrder);
        b.setAttribute('aria-pressed',String(t.directive===id));
        b.disabled=!ready||id===3&&t.role==='mining'||id===4&&t.hp>=t.maxhp;
      }
    }
    const bars=sheet.querySelector('ol');
    if(bars.children.length!==size){
      bars.replaceChildren();
      for(let i=0;i<size;i++){
        const cell=document.createElement('li');
        cell.innerHTML='<span></span><b></b><i aria-hidden="true"></i>';
        bars.append(cell);
      }
    }
    for(const [k,m] of members.entries()){
      const cell=bars.children[k];
      text(cell.firstChild,(m.index+1)+'호기');
      text(cell.children[1],m.hp>0?hp(m.hp)+'/'+hp(m.maxhp):'결원');
      cell.style.setProperty('--life',Math.min(1,hp(m.hp)/m.maxhp));
      cell.dataset.condition=m.hp<=0?'out':m.hp*2<=m.maxhp?'low':'ok';
    }
  }
  function open(t){
    hidePanels();last=state;
    if(!sheet){
      sheet=document.createElement('aside');
      sheet.id='squadInspect';sheet.setAttribute('aria-label','트루퍼 분대 상태');
      sheet.innerHTML='<div><strong></strong><small><span></span><i></i><b></b></small><em></em><footer></footer></div>'+
        '<b class="squadHP"></b><ol></ol><button type="button" aria-label="분대 상태 닫기">×</button>'+
        '<nav aria-label="분대 배치">'+
        ['광산 1','광산 2','광산 3','강습','정비'].map((name,i)=>
          '<button type="button" data-squad-order="'+i+'" aria-pressed="false"'+(i===3?' aria-description="적 캐리어 직접 공격"':i===4?' aria-description="본진에서 체력과 결원 회복"':'')+'>'+name+'</button>').join('')+'</nav>';
      sheet.querySelector('nav').onclick=ev=>{
        const b=ev.target.closest('[data-squad-order]');
        if(!b||b.disabled||!focused||focused.side||!state?.corps)return;
        const t=state.troops.find(v=>!v.side&&v.serial===focused.serial&&v.hp>0);
        if(!t)return close();
        const choice=Number(b.dataset.squadOrder),index=t.directive===choice?-1:choice;
        if(!TrooperCorps.orderSquad(0,t.serial,index))return rejectAction('지금은 명령할 수 없습니다');
        uiSound('route');
        if(state.matchMode!=='friend')update(t);
      };
      sheet.querySelector('button').onclick=close;
      document.getElementById('app').append(sheet);
      document.addEventListener('keydown',ev=>{if(ev.key==='Escape')close()});
    }
    focused={side:t.side,serial:t.serial,round:state.round,mode:state.matchMode};
    sheet.hidden=false;update(t);globalThis.CoriumIntel?.squad(sheet,t);uiSound('open');
  }
  function tap(x,y,tile){
    if(!state?.corps||selection?.mode||selectedTag||state.pause||state.winner!=null)return false;
    const candidates=state.troops.filter(t=>t.hp>0&&t.members?.length);
    let best=1,match=null;
    for(const p of points){
      const k=((x-p.x)/p.rx)**2+((y-p.y)/p.ry)**2;
      if(k>best)continue;
      const t=candidates.find(v=>v.side===p.side&&v.serial===p.serial);
      if(t){best=k;match=t}
    }
    if(!match)match=candidates.find(t=>t.x===tile.x&&t.y===tile.y);
    if(!match)return false;
    open(match);return true;
  }
  function frame(i,e,view,g){
    if(!view||view!==state||i.input.id!=='stage'||e.preview)return;
    points.length=0;
    if(!view.corps||view.winner!=null||!document.getElementById('main').classList.contains('hide')){close();return}
    if(last!==view&&view.matchMode!=='friend')close();
    last=view;
    const t=focused&&focused.mode===view.matchMode&&view.round>=focused.round&&view.troops.find(
      a=>a.side===focused.side&&a.serial===focused.serial&&a.hp>0&&a.members?.length);
    if(focused&&!t)close();
    if(t)update(t);
    g.save();
    // Only an explicit friendly mine order gets a destination cue.
    // Use the same projected corners as the grid. No route guesses through fog.
    const mine=t&&!t.side&&!t.repairing&&t.directive>=0&&t.directive<3&&view.mines?.[t.directive];
    if(mine&&e.tileOutline){
      const corners=e.tileOutline(mine[0],mine[1]);
      g.beginPath();
      for(let j=0;j<4;j++){
        const a=corners[(j+3)%4],b=corners[j],c=corners[(j+1)%4];
        g.moveTo(b.x+.21*(a.x-b.x),b.y+.21*(a.y-b.y));
        g.lineTo(b.x,b.y);
        g.lineTo(b.x+.21*(c.x-b.x),b.y+.21*(c.y-b.y));
      }
      g.strokeStyle='rgba(4,25,32,.82)';g.lineWidth=3.4;g.stroke();
      g.strokeStyle='#adfff0';g.lineWidth=1.6;g.stroke();
    }
    for(const [u,row] of i.actorsByUnit){
      if(!row.g.visible||!row.platoon||!(u.hp>0))continue;
      for(const n of row.platoon){
        if(!n.pivot.visible||!(u.members?.[n.index]?.hp>0))continue;
        const v=n.pivot.position.clone().setFromMatrixPosition(n.pivot.matrixWorld);
        const p=v.project(i.camera),x=(p.x+1)*i.w/2,y=(1-p.y)*i.h/2;
        const radius=[0,9,12,16][u.tier]*e.scale;
        points.push({x,y:y-radius*.73,rx:Math.max(10,radius),ry:Math.max(12,radius*1.22),side:u.side,serial:u.serial});
        if(t&&u.side===t.side&&u.serial===t.serial){
          // A short break at each side keeps adjacent rings distinct.
          g.beginPath();
          for(const a of [0,Math.PI]){
            g.moveTo(x+radius*Math.cos(a+.16),y+.49*radius*Math.sin(a+.16));
            g.ellipse(x,y,radius,.49*radius,0,a+.16,a+Math.PI-.16);
          }
          g.strokeStyle='rgba(4,21,32,.78)';g.lineWidth=3.1;g.stroke();
          g.strokeStyle=u.side?'#ff9e86':'#affff0';g.lineWidth=1.45;g.stroke();
        }
      }
    }
    g.restore();
  }
  return {frame,tap,close,open};
})();
