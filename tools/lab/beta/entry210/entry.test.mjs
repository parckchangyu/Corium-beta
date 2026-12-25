import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const read=name=>readFileSync(join(process.env.CORIUM_PLAYER,name),'utf8');
const portal=read('beta-portal.js');
function portion(source,first,last){
  const i=source.indexOf(first),j=source.indexOf(last,i+first.length);
  assert.ok(i>=0&&j>i,first);
  return source.slice(i,j);
}
function course(progress){
  const records=[];
  const setup=portion(portal,'globalThis.Training=(()=>{','  const app=\$(\'app\'),fixed=');
  const preview=portion(portal,'function preview(previousExit=', '  // These visits');
  const ctx={TrainingProfile:{get:()=>progress},start:(...args)=>records.push(args)};
  vm.runInNewContext(setup+preview+'return {ids,groups,groupTabs,upcoming,preview};})();',ctx);
  return {records,...ctx.Training};
}

test('Basic and advanced training keep all 19 receipt IDs in order and honor an existing checkpoint',()=>{
  const progress={completed:[]};
  const api=course(progress);
  assert.deepEqual([...api.ids],['01','02','03','04','05','06','07','08A','08B','08C',
    '09A','09B','09C','09D','09E','10A','10B','10C','11']);
  assert.equal(api.upcoming(),'01');
  progress.completed.push(...api.ids.slice(0,5));
  assert.equal(api.upcoming(),'06');
  const html=api.groupTabs('06',progress.completed);
  assert.match(html,/5\/5/);assert.match(html,/0\/14/);
  assert.match(html,/data-path="1" aria-pressed="true"/);
  progress.cursor={id:'09D',step:2};
  assert.equal(api.upcoming(),'09D');
  const before=JSON.stringify(progress);
  api.preview(()=>{});
  const [id,,,finish,,options]=api.records[0];
  assert.equal(id,'00');assert.equal(options.follow,'다음 훈련');
  finish('continue');
  assert.equal(api.records[1][0],'09D');
  assert.equal(JSON.stringify(progress),before);
});

test('A guest trial never reads a ledger and opens registration only after an explicit choice',()=>{
  const api=course(null),returns=[];
  api.preview(value=>returns.push(value),true);
  const [,,,finish,,options]=api.records[0];
  assert.equal(options.follow,'계정 만들기');
  finish();assert.deepEqual(returns,[undefined]);
  finish('continue');assert.deepEqual(returns,[undefined,'signup']);
  assert.equal(api.records.length,1);
});

test('A failed WebGL constructor does not mount an orphan canvas even after retry',()=>{
  const renderer=read('territos/v17/three-renderer.js');
  const init=portion(renderer,'function makeInstance(input){','renderer.outputColorSpace=');
  let attached=0;
  const ctx={input:{parentNode:{insertBefore(){attached++}},style:{}},getComputedStyle:()=>({}),
    document:{createElement:()=>({dataset:{},style:{},setAttribute(){}})},
    T:{WebGLRenderer:class{constructor(){throw Error('Context unavailable')}}}};
  for(let i=0;i<2;i++)assert.throws(()=>vm.runInNewContext(init+'} makeInstance(input)',ctx),/WebGL 2/);
  assert.equal(attached,0);
});

function recovery(mode,guest,graphics=true){
  const code=portion(portal,'globalThis.CoriumRecovery=(()=>{','\n})();')+'\n})();';
  const dialogs=[];
  function element(){
    return {nodes:{},children:[],setAttribute(){},append(node){this.children.push(node)},
      querySelector(q){return this.nodes[q]??=element()},showModal(){dialogs.push(this)},remove(){},close(){}};
  }
  const ctx={state:{matchMode:mode,winner:null,convoyTrial:guest},c:{},
    $:()=>({classList:{contains:()=>true}}),
    CoriumThree:{fieldAvailability:()=>ctx.status,graphicsFailure:()=>graphics},status:'failed',
    document:{querySelector:q=>guest&&q.startsWith('#training')?{}:null,
      body:element(),createElement:element}};
  vm.runInNewContext(code,ctx);
  return {dialogs,ctx,hold:ctx.CoriumRecovery.hold};
}
test('Guest can exit during load, on network errors and on a failed graphics context',()=>{
  for(const graphics of [true,false]){
    const {ctx,dialogs,hold}=recovery('tutorial',true,graphics);
    ctx.status='loading';hold(0);
    assert.equal(dialogs.at(-1).nodes.footer.children.at(-1).textContent,'로그인으로');
    ctx.status='failed';hold(16);
    const {p,footer}=dialogs.at(-1).nodes;
    assert.equal(p.textContent.includes('WebGL 2'),graphics);
    assert.equal(footer.children.at(-1).textContent,'로그인으로');
    ctx.status='painted';assert.equal(hold(32),false);
  }
});
test('Graphics failure in a live match never offers a local campaign exit or a paused clock',()=>{
  const {hold,dialogs}=recovery('friend',false);
  hold(0);
  const {p,footer}=dialogs[0].nodes;
  assert.match(p.textContent,/대전은 계속/);
  assert.deepEqual(footer.children.map(b=>b.textContent),['다시 시도','새로고침']);
});
