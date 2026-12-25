import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {orderStrip,orderChevron} from './install.mjs';
const read=name=>readFileSync(join(process.env.CORIUM_PLAYER,name),'utf8');
const tactics=read('territos/v17/tactics.js'),world=read('territos/v16/world.js');

test('201–202 · ready player uses the order summary and the existing segment, overlap and line-of-sight checks',()=>{
  assert.ok(tactics.includes(orderStrip.toString())&&tactics.includes('orderStrip(m,cp,state,'));
  assert.ok(world.includes(orderChevron.toString()));
  assert.ok(world.includes('segments:route.length,focused'));
  assert.ok(world.includes('if(overlap){')&&world.includes("g.fillText('!'"));
  assert.ok(world.includes('orderChevron(g,a,b,s,false)'));
  const check=world.indexOf('if(hull?!carrierAim(cp,cp.order.side,from)');
  assert.ok(check>0&&check<world.indexOf('orderChevron(g,a,b,s,true)'));
  assert.ok(read('beta-portal.css').includes('.orderStrip{'));
});

function fixture(){
  let strip;
  const doc={createElement:tag=>({tag,dataset:{},setAttribute(name,value){this[name]=value},
    replaceChildren(...children){this.children=children},remove(){strip=undefined}})};
  const dock={ownerDocument:doc,querySelector:()=>strip,append(node){strip=node}};
  return (patch={},state={})=>{
    const cp={id:'U05',side:0,live:true,route:[{x:1,y:1},{x:2,y:2}],commands:['skill/C01','move','attack','withdraw'],...patch};
    const before=JSON.stringify(cp);
    orderStrip(dock,cp,{phase:'command',...state},(u,key)=>{assert.equal(u,cp);assert.equal(key,'C01');return {name:'강타'}});
    assert.equal(JSON.stringify(cp),before);
    return strip;
  };
}
test('201 · command order comes from the selected unit and reports tiles, not diagonal cost',()=>{
  const draw=fixture();
  const line=draw();
  assert.equal(line['aria-label'],'예약 순서 강타, 이동 2칸, 공격, 철수');
  assert.equal(line.children.map(v=>v.textContent).join(''),'강타→이동 2칸→공격→철수');
  const first=line.children;draw();assert.equal(line.children,first);
  assert.equal(draw({route:[],holdOrdered:true,commands:['move']}).children[0].textContent,'제자리');
  assert.equal(draw({commands:['attack'],order:{structure:'carrier'}}).children[0].textContent,'캐리어 공격');
  assert.equal(draw({commands:['guard']}).children.map(v=>v.textContent).join(''),'경계');
  assert.equal(draw({commands:[]}),undefined);
});
test('201 · hiding orders is immediate for action, enemy, training, targeting and completed games',()=>{
  const draw=fixture();
  for(const cp of [{mode:'move'},{live:false},{side:1}]){
    draw();assert.equal(draw(cp),undefined);
  }
  for(const scene of [{matchMode:'tutorial'},{winner:0},{phase:'action'}]){
    draw();assert.equal(draw({},scene),undefined);
  }
});
test('202 · projected chevrons keep the stroke scope balanced at every camera heading',()=>{
  const a={x:2,y:3},b={x:2,y:3},log=[];
  const brush=new Proxy({},{get:(_,key)=>(...args)=>log.push([key,...args])});
  orderChevron(brush,a,b,1,false);assert.equal(log.length,0);
  for(let j=0;j<8;j++){
    const k=Math.PI*j/4;
    b.x=a.x+20*Math.cos(k);b.y=a.y+20*Math.sin(k);
    for(const attack of [false,true]){
      orderChevron(brush,a,b,.55,attack);
      assert.equal(log[0][0],'save');assert.equal(log.at(-1)[0],'restore');
      assert.ok(Math.abs(Math.cos(log[2][1])-Math.cos(k))<1e-6);
      const [,x,y]=log[1];assert.ok(Math.abs(Math.hypot(x-a.x,y-a.y)-(attack?11.4:10))<1e-6);
      assert.equal(log.filter(([op])=>op==='stroke').length,2);
      log.length=0;
    }
  }
});
