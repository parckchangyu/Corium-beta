// Test the same client-only overlay as the Three.js player without a GPU.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function view(){
  const context={CoriumThree:{unitHud:u=>u.hud}};
  vm.runInNewContext(readFileSync(new URL('vitals.js',import.meta.url),'utf8'),context);
  const numbers=context.CoriumVitals;
  const u={id:'A05',live:true,curhp:100,hp:120,hud:{bar:{x:255,y:108,width:30,height:3}}};
  const s={elapsed:15,captains:[u],troops:[]};
  const e={scale:1,point:(x,y)=>({x,y})};
  function paint(time=s.elapsed,scene=s){
    const text=[];
    const g={save(){},restore(){},measureText:t=>({width:7*t.length}),strokeText(){},
      fillText(t,x,y){text.push({t,x,y,color:this.fillStyle,alpha:this.globalAlpha})}};
    numbers.draw(g,e,scene,time,568,320);
    return text;
  }
  return {u,s,numbers,paint};
}

test('same-tick hits combine, heals remain separate and neither changes the unit',()=>{
  const {u,s,numbers,paint}=view(),saved=JSON.stringify(s);
  for(const amount of [-10.6,-2.1,9,0])numbers.add(s,u,amount);
  const both=paint();
  assert.deepEqual(both.map(a=>[a.t,a.color]),[['-13','#ff6969'],['+9','#78ff9a']]);
  assert.notEqual(both[0].x,both[1].x);
  assert.deepEqual(paint(),both);
  assert.ok(paint(15.8).every(a=>a.alpha<1));
  assert.deepEqual(paint(15,{...s}),[]);
  assert.deepEqual(paint(16),[]);
  assert.equal(JSON.stringify(s),saved);
});

test('friendly snapshots account for actual damage and recovery, not HP upgrades or reconnect',()=>{
  const {u,s,numbers,paint}=view();
  const next={elapsed:15.1};
  numbers.remote(s,next,u,{...u,hp:360,curhp:300});
  numbers.remote(s,next,{hp:13,maxhp:35},{hp:18,maxhp:40});
  numbers.remote(s,{elapsed:28},u,{...u,curhp:108});
  assert.deepEqual(paint(15.1),[]);
  numbers.remote(s,next,u,{...u,curhp:95,damageTaken:8});
  assert.deepEqual(paint(15.1).map(a=>a.t),['-8','+3']);
});

test('the last hit stays at the fallen unit and labels stay on screen',()=>{
  const {u,s,numbers,paint}=view();
  u.live=false;u.hud=null;u.x=566;u.y=210;
  numbers.add(s,u,-17);
  const [r]=paint();
  assert.equal(r.t,'-17');
  assert.ok(r.x>0&&r.x+21<=568&&r.y>0&&r.y<320);
});
