import test from 'node:test';
import assert from 'node:assert/strict';
import './choreography.js';
import './skill-fx.js';

// Observe submitted geometry, including paths too thin to snap to a pixel.
function paint(scene,age=.04,reduced=false) {
  const paths=[];
  let points=[];
  const pt=(x,y)=>points.push([x,y]);
  const g={globalAlpha:1,save(){},restore(){},scale(){},closePath(){},
    beginPath(){points=[]},lineTo:pt,moveTo:pt,fill(){paths.push(points)},
    stroke(){paths.push(points)},fillRect(x,y,w,h){paths.push([[x,y],[x+w,y+h]])},
    createRadialGradient:()=>({addColorStop(){}})};
  const camera={point:(x,y)=>({x:x*50,y:y*50}),scale:1,reduced};
  CoriumSkillFX.draw(g,camera,scene,1+age,[],{stagePresented:true});
  return paths;
}

const strike={at:1,duration:.28,result:'hit',sx:1,sy:1,tx:3,ty:1};
const squad=(role='sniper',members=[{strike}])=>({role,members,side:0,faction:'union'});

test('a squad shell touches the damage site at discharge but a heavy elite shell still flies',()=>{
  const crew={troops:[squad('fire')]},elite={captains:[{id:'U11',strike,side:0}]};
  const reach=(scene,t)=>Math.max(...paint(scene,t).flat().map(([x])=>x));
  assert.ok(reach(crew,.005)>=149);
  assert.ok(reach(elite,.005)<120);
  assert.ok(reach(elite,.09)>=149);
  assert.deepEqual(paint(crew,.29),[]);
});

test('only the primary release leaves its faction wake, never a chain or reduced motion echo',()=>{
  for(const id of ['PU12','PB11','PA02','PM08']){
    const draw=(phase,count,reduced=false)=>{
      const points=Array.from({length:count},(_,j)=>({x:2+j,y:1}));
      const cue={id,at:1,phase,side:0,x:2,y:1,src:{x:1,y:1},points};
      return paint({skillCues:[cue]},.22,reduced);
    };
    // At 220 ms the caster flash has already faded.
    const delta=n=>draw('release',n).length-draw('impact',n).length;
    assert.ok(delta(1)>=4,id);
    assert.equal(delta(2),delta(1),id);
    assert.deepEqual(draw('release',2,true),draw('impact',2,true),id);
  }
});

test('a remote volley with no shot list caps detail, ignoring hidden, expired and future shots',()=>{
  const single=paint({troops:[squad()]});
  const extra=Array.from({length:7},()=>squad());
  const frame=rest=>paint({troops:[squad(),...rest]});
  assert.ok(frame(extra).length<single.length*8);
  assert.deepEqual(frame(extra.map(t=>({...t,hidden:true}))),single);
  for(const at of [.5,1.5])assert.deepEqual(frame(extra.map(()=>squad('sniper',[{strike:{...strike,at}}]))),single);
});
