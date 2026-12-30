import test from 'node:test';
import assert from 'node:assert/strict';
import './choreography.js';
import './skill-fx.js';
import {effectClock} from './effect-clock.mjs';

// Use the minimal public contact sent by settleHits, including the case
// where the target is represented by a separate object in the friend feed.
function fixture(id='U09',result='hit',troop=false){
  const strike={sx:1,sy:2,tx:5,ty:2,duration:.26,take:2,at:1,result};
  const owner={id,side:0,deployment:7,strike};
  const impact={at:1,sx:1,sy:2,x:4.75,y:2,result,serial:7,loss:5};
  const victim={side:1,...(troop?{lane:1}:{id:'B03',deployment:9}),impact};
  const row={amount:5,at:1,contacts:{[result]:impact}};
  return {phase:'action',elapsed:1,round:1,left:6,captains:troop?[owner]:[owner,victim],
    troops:troop?[victim]:[],damageCues:new Map([[structuredClone(victim),row]])};
}
function paint(view,age,shots=[]){
  const draw=[],ctx={globalAlpha:1,save(){},restore(){},scale(){},closePath(){},
    beginPath(){this.path=[]},moveTo(...p){this.path.push(p)},lineTo(...p){this.path.push(p)},
    fill(){draw.push(['fill',this.fillStyle,this.path])},stroke(){draw.push(['stroke',this.strokeStyle,this.path])},
    fillRect(...p){draw.push(['dot',this.fillStyle?.p??this.fillStyle,p])},
    createRadialGradient(...p){return {p,addColorStop(){}}}
  };
  CoriumSkillFX.draw(ctx,{scale:1,point:(x,y)=>({x:x*50,y:y*50})},view,1+age,shots,{stagePresented:true});
  return draw;
}

test('the tracer ends at the frozen contact, shield face or glancing edge, even with a copied public receipt',()=>{
  for(const troop of [false,true])for(const [result,dx,dy] of [['hit',0,0],['intercept',-14,0],['graze',0,11]]){
    const scene=fixture('U09',result,troop),original=structuredClone(scene);
    const frame=paint(scene,.045);
    const beam=frame.find(([op,col])=>op==='stroke'&&col==='#2568df');
    assert.deepEqual(beam[2][1],[Math.round(4.75*50+dx),83+dy]);
    assert.deepEqual(scene,original);
    const v=troop?scene.troops[0]:scene.captains[1];
    delete v.impact;
    v.x=8;v.y=7;
    const shot={x:1,y:2,tx:5,ty:2,side:0,eliteId:'U09',duration:.26,life:.21,deployment:7};
    assert.deepEqual(frame,paint(scene,.045,[shot]));
  }
});

test('contacts without weapon metadata inherit flight time and posture from the matching strike',()=>{
  for(const [id,wait] of [['U11',.065],['A09',.045],['U06',0]]){
    const scene=fixture(id),explicit=structuredClone(scene);
    Object.assign(explicit.damageCues.values().next().value.contacts.hit,{weaponId:id,stroke:2});
    const projectile={...scene,damageCues:null,captains:structuredClone(scene.captains.slice(0,1))};
    projectile.captains[0].strike.tx=4.75;
    if(wait>0)assert.deepEqual(paint(scene,wait-.001),paint(projectile,wait-.001));
    assert.deepEqual(paint(scene,wait+.015),paint(explicit,wait+.015));
    assert.ok(paint(scene,wait+.015).length>paint(projectile,wait+.015).length);
    scene.captains[0].strike.at=2;
    assert.ok(paint(scene,.01).length>0,'later strike cannot delay the original receipt');
  }
});

test('guard and graze remain distinct in a compact command frame, finish once and do not replay',()=>{
  globalThis.CoriumEffects=effectClock();
  globalThis.CORIUM_VIEW={quality:'low'};
  try{
    for(const id of ['U09','U06'])for(const result of ['intercept','graze']){
      const scene={...fixture(id,result),phase:'command',left:30};
      const first=paint(scene,0);
      const accent=result==='intercept'?'#78ddff':'#ffda66';
      assert.ok(first.some(row=>row[1]===accent));
      assert.ok(first.length<=18&&first.every(row=>typeof row[1]==='string'));
      scene.left=29.84;
      assert.notDeepEqual(first,paint(scene,0));
      scene.left=29.5;
      assert.deepEqual(paint(scene,0),[]);
      scene.phase='action';
      assert.deepEqual(paint(scene,0),[]);
    }
  }finally{delete globalThis.CoriumEffects;delete globalThis.CORIUM_VIEW}
});

// Measure in physical pixels after Canvas transforms. This catches accidental
// changes to the projections when enlarging strokes on a retina display.
function metrics(scene,{scale=1,reduced=false}={}){
  const paths=[],gradients=[],stack=[];
  let x=1,y=1,points;
  const g={globalAlpha:1,
    save(){stack.push([x,y,this.globalAlpha])},
    restore(){[x,y,this.globalAlpha]=stack.pop()},
    scale(a,b){x*=a;y*=b},
    beginPath(){points=[]},closePath(){},
    moveTo(a,b){points.push([a*x,b*y])},
    lineTo(a,b){points.push([a*x,b*y])},
    fill(){paths.push({points,color:this.fillStyle})},
    stroke(){paths.push({points,color:this.strokeStyle,width:x*this.lineWidth})},
    fillRect(a,b,w,h){paths.push({points:[[x*a,y*b],[x*(a+w),y*(b+h)]],color:typeof this.fillStyle==="string"?this.fillStyle:null})},
    createRadialGradient(a,b,_,c,d,r){
      gradients.push([a*x,b*y,r*x,r*y]);
      return {addColorStop(){}};
    }
  };
  const env={scale,reduced,point:(a,b)=>({x:scale*(40+50*a),y:scale*(40+25*b)})};
  CoriumSkillFX.draw(g,env,scene,1.05,[],{stagePresented:true});
  assert.deepEqual([x,y,stack.length,g.globalAlpha],[1,1,0,1]);
  return {paths,gradients};
}
const cue={side:0,id:'PU09',phase:'release',at:1,x:5,y:2,src:{x:1,y:2}};
const near=(a,b)=>Math.abs(a-b)<.01;

test('larger skill strokes keep both link anchors and the ordered cast footprint in place',()=>{
  for(const scale of [1,1.5,2]){
    const cast=metrics({skillCues:[{...cue,phase:'cast'}]},{scale});
    assert.deepEqual(cast.paths[0].points[0],[Math.round(305*scale),Math.round(86*scale)]);
    const before=structuredClone(cue);
    const {gradients}=metrics({skillCues:[cue]},{scale});
    assert.ok(gradients.some(([x,y,r])=>near(x,290*scale)&&near(y,73*scale)&&near(r,22*1.52*scale)));
    assert.ok(gradients.some(([x,y])=>near(x,90*scale)&&near(y,69*scale)));
    assert.deepEqual(cue,before);
  }
});

test('a crowded volley limits trails while old and future cues do not shrink the current hit',()=>{
  const scene=fixture(),baseline=metrics(scene);
  const width=result=>result.paths.find(p=>p.color==='#2568df'&&p.width)?.width;
  assert.ok(near(width(baseline),3.5*1.46));
  const visible=baseline.gradients.find(([x,y])=>near(x,277.5)&&near(y,73));
  assert.ok(near(visible[2],1.29*24*(1-.72*.05/.295)));
  const copies=Array.from({length:4},(_,i)=>({...cue,x:2+i}));
  for(const at of [0,2])assert.deepEqual(metrics({...scene,skillCues:copies.map(c=>({...c,at}))}),baseline);
  const crowded=metrics({...scene,skillCues:copies});
  assert.ok(near(width(crowded),3.5*1.14));
  assert.equal(crowded.gradients.length,0);
  const still=metrics({...scene,skillCues:copies},{reduced:true});
  assert.equal(still.gradients.length,0);
  assert.ok(still.paths.length<crowded.paths.length/3);
});

test('all eighty release and impact drawings are finite at mobile resolution and restore canvas state',()=>{
  const profiles=Object.values(CoriumChoreography);
  assert.equal(profiles.length,80);
  for(const profile of profiles)for(const phase of ['release','impact']){
    const {paths}=metrics({skillCues:[{...cue,id:profile.skill,phase}]},{scale:1.5});
    assert.ok(paths.length>0,profile.id);
    for(const p of paths)assert.ok(p.points.flat().every(Number.isFinite),profile.id);
  }
});
