import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRelockGuide} from '../tools/art/relock-guide.mjs';

// Run the same browser factory with a tiny board. The skill validator owns
// cooldowns, locks, vacant destinations, exchanges and temporary terrain.
function fixture(){
  const aim={kind:'attack',to:{x:5,y:2},remaining:18,originalId:'B01',originalDeployment:7,followWindow:true};
  const unit={x:3,y:4,id:'U10',live:true,side:0,order:aim,command:'attack'};
  const enemy={x:5,y:3,id:'B01',live:true,side:1,deployment:7};
  const state={phase:'action',round:3,captains:[unit,enemy],cooldowns:{}};
  const skills=[{id:'C03',effect:'dash'},{id:'C09',effect:'evade'},{id:'C08',effect:'boost'}];
  const allowed={C03:[5,4],C09:[4,3]};
  const api={
    state,dist:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    currentCommand:u=>u.command,valid:()=>true,inHomeBerth:(u,p)=>p.y===7,
    neighbors:(x,y)=>[{x:x-1,y},{x:x+1,y},{x,y:y-1},{x,y:y+1}],
    lineOfSight:()=>true,
    FieldAbilities:{key:u=>u.side+'/'+u.id,activeList:()=>skills,skillFor:(u,id)=>skills.find(s=>s.id===id),
      valid:(side,u,target,id)=>{
        if(state.cooldowns['0/U10/'+id]?.round>state.round)throw Error('would advance the shared cooldown clock');
        return allowed[id]?.join()===([target.x,target.y]).join();
      }},
    SeasonActives:{targetAt:(unit,skill,p)=>p}
  };
  const guide=new Function(...Object.keys(api),'return ('+makeRelockGuide+')()')(...Object.values(api));
  return {guide,state,unit,enemy,aim,skills,allowed};
}
test('only the live local attacker with a real follow window can see a destination',()=>{
  const {guide,unit,enemy,state,aim,allowed}=fixture();
  const before=JSON.stringify(state);
  assert.deepEqual(guide.options(unit),[{skill:'C03',cell:{x:5,y:4}},{skill:'C09',cell:{x:4,y:3}}]);
  assert.equal(JSON.stringify(state),before);
  for(const [object,key,value] of [[state,'phase','command'],[state,'pause',true],[state,'winner',0],
    [unit,'command','move'],[unit,'attackClosed',true],[unit,'side',1],[unit,'live',false],
    [enemy,'deployment',11],[enemy,'live',false],[enemy,'y',2],[aim,'remaining',0],[aim,'followWindow',false]]){
    const previous=object[key];object[key]=value;
    assert.deepEqual(guide.options(unit),[],key);object[key]=previous;
  }
  allowed.C03=[5,5];allowed.C09=[4,4];assert.deepEqual(guide.options(unit),[]);
});
test('remaining count, individual skills and the two outlines disappear on loss of eligibility',()=>{
  const {guide,state,unit,aim}=fixture();
  const button={dataset:{},setAttribute(){},removeAttribute(){}},effects={dataset:{}};
  const row={firstElementChild:button,querySelector:()=>effects};
  const buttons=['C03','C09','C08'].map(skills=>({...button,dataset:{skills},visible:false,
    hasAttribute(){return this.visible},toggleAttribute(k,v){this.visible=v}}));
  const sync=()=>{guide.portrait(row,unit);guide.buttons({querySelectorAll:()=>buttons},unit)};
  sync();assert.equal(effects.dataset.relock,'재조준 18타');
  assert.deepEqual(buttons.map(b=>b.visible),[true,true,false]);
  state.cooldowns['0/U10/C03']={round:4};aim.remaining--;sync();
  assert.deepEqual(buttons.map(b=>b.visible),[false,true,false]);assert.equal(button.dataset.relock,'17');
  let outer=0;
  const g={save(){},restore(){},beginPath(){outer++},moveTo(){},lineTo(){},closePath(){},stroke(){}};
  const e={tileOutline:(x,y)=>[{x,y}],gridPoint:(x,y)=>({x,y}),scale:1};
  guide.paint(g,e,unit,'C03');assert.equal(outer,0);
  guide.paint(g,e,unit,'C09');assert.equal(outer,2);
  aim.followWindow=false;sync();guide.paint(g,e,unit,'C09');
  assert.equal(outer,2);assert.equal(button.dataset.relock,undefined);
  assert.equal(effects.dataset.relock,undefined);
  assert.deepEqual(buttons.map(b=>b.visible),[false,false,false]);
});
