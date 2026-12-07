import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('dist/territos/v17/coastal-master-v020.js','utf8');
const ctx=vm.createContext({URLSearchParams,location:{search:'?coastalMaster=0'}});
vm.runInContext(source,ctx);
const M=ctx.CoriumCoastalMaster;
const h=[[0,0,0,0,0,0,0,0],[0,3,3,3,0,0,0,0],[0,6,9,6,0,-3,0,0],[0,3,6,3,0,-3,0,0],[0,0,0,0,3,3,3,0],[0,0,0,0,6,9,6,0],[0,0,0,0,3,3,3,0],[0,0,0,0,0,0,0,0]];
test('coastal master comparison opt-out stays disabled and fixed headings are enforced',()=>{
  assert.equal(M.state().status,'disabled');
  assert.equal(M.modeFor(1,0,{voyages:[]},0,false),false);
  assert.equal(M.fixedHeading(-1),3);assert.equal(M.fixedHeading(4),0);
  assert.equal(M.fixedHeading(.125),null);
});
test('64 exact standing heights and continuous slopes',()=>{
  const f=M.surfaceFor(h);
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    assert.equal(f.standingHeight(x,y),h[y][x]);
    for(let t=0;t<1;t+=.025)if(x<7)assert(Math.abs(f.standingHeight(x+t+.001,y)-f.standingHeight(x+t,y))<.1);
  }
});
test('16 rotations x 64 cells: equal planar area and exact inverse, even from raised foot centres',()=>{
  let checks=0;
  for(let k=0;k<16;k++){
    const a=k*Math.PI/8,c=Math.cos(a),s=Math.sin(a);
    const plane=(x,y)=>({x:422+42*((x-3.5)*(c+s)+(y-3.5)*(s-c)),y:190.5+23*((x-3.5)*(c-s)+(y-3.5)*(c+s))});
    const un=(x,y)=>{const u=(x-422)/42,v=(y-190.5)/23;return {x:3.5+((c+s)*u+(c-s)*v)/2,y:3.5+((s-c)*u+(c+s)*v)/2}};
    const g=M.regularGrid(plane,un);
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      const pts=g.tileOutline(x,y);let area=0;
      for(let i=0;i<4;i++){const a=pts[i],b=pts[(i+1)%4];area+=a.x*b.y-a.y*b.x}
      assert(Math.abs(Math.abs(area)/2-1932)<1e-7);
      const p=plane(x,y),q=g.pick(p.x,p.y),foot=g.pick(p.x,p.y-h[y][x]);
      assert.equal(q.x,x);assert.equal(q.y,y);assert.equal(foot.x,x);assert.equal(foot.y,y);checks++;
    }
    for(const [x,y] of [[-1,3],[8,3],[3,-1],[3,8]]){const p=plane(x,y),q=g.pick(p.x,p.y);assert.equal(q.x,-1);assert.equal(q.y,-1)}
  }
  assert.equal(checks,1024);
});

test('intact starting obstacles use master artwork even with RegionEnvironment metadata',()=>{
  const intact=Object.freeze({x:1,y:3,hp:3,maxHP:3,at:null,hitAt:null});
  assert.equal(M.usesMasterProp('obstacle',false,intact),true);
  assert.equal(M.usesMasterProp('obstacle',false,{x:6,y:4,hp:3,maxHP:3}),true);
  assert.equal(M.usesMasterProp('mine',false,null),true);
  assert.equal(M.usesMasterProp('mine',true,null),false);
  assert.equal(M.usesMasterProp('obstacle',false,{...intact,hp:2}),false);
  assert.equal(M.usesMasterProp('obstacle',false,{...intact,at:0}),false);
  assert.equal(M.usesMasterProp('obstacle',false,{...intact,hitAt:0}),false);
  assert.equal(M.usesMasterProp('obstacle',false,{hp:0,maxHP:0}),false);
  assert.equal(M.usesMasterProp('obstacle',false,{hp:3}),false);
  assert.equal(M.usesMasterProp('unknown'),false);
  assert.equal(M.drawProp({}, {master:false},1,3,'obstacle',0,false,intact),false);
});

test('ordinary BETA and installed-home-screen URLs request master art without a preview flag',()=>{
  for(const search of ['', '?app=corium-beta','?coastalMaster=1','?renderer=pixi']){
    const calls=[];
    const c=vm.createContext({URLSearchParams,location:{search},fetch:(url)=>{
      calls.push(url);
      return new Promise(()=>{});
    }});
    vm.runInContext(source,c);
    assert.equal(c.CoriumCoastalMaster.requested,true,search);
    assert.equal(c.CoriumCoastalMaster.state().status,'loading',search);
    assert.equal(calls.length,1);
    assert.match(calls[0],/coastal-master-v020\/runtime\.json$/);
  }
  const calls=[];
  const c=vm.createContext({URLSearchParams,location:{search:'?app=corium-beta&coastalMaster=0'},fetch:url=>{calls.push(url);throw Error('opt-out should not fetch')}});
  vm.runInContext(source,c);
  assert.equal(c.CoriumCoastalMaster.requested,false);
  assert.equal(c.CoriumCoastalMaster.state().status,'disabled');
  assert.equal(calls.length,0);
});

test('HD asset density and cropped prop anchors preserve native geometry',()=>{
  const r=M.hdRect([0,0,128,96],[1120,800],2,{x:422,y:195},1);
  assert.deepEqual(Array.from(r),[0,0,128,96,422,195,64,48]);
  const sprite={rect:[12,34,112,100],anchor:[60,76]};
  const d=M.propRect(sprite,.5,{x:300,y:250},1.5);
  assert.deepEqual(Array.from(d),[12,34,112,100,255,193,84,75]);
  assert.equal(d[4]+sprite.anchor[0]*.5*1.5,300);
  assert.equal(d[5]+sprite.anchor[1]*.5*1.5,250);
});

test('16 actual orbit headings and continuous berth correction preserve fixed anchor endpoints',()=>{
  for(let k=0;k<16;k++)assert.equal(M.nearestView(M.viewRotation(k)),k);
  assert.equal(M.nearestView(-.25),15);assert.equal(M.nearestView(4),0);
  const views=Array.from({length:4},(_,j)=>({carrierAnchors:Array.from({length:4},(_,i)=>[200*Math.cos((i+j)*Math.PI/2),130*Math.sin((i+j)*Math.PI/2)])}));
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
    const a=M.interpolatedAnchor(views,i,j,5);
    assert.ok(Math.abs(a[0]-views[j].carrierAnchors[i][0])<1e-8);
    assert.ok(Math.abs(a[1]-views[j].carrierAnchors[i][1])<1e-8);
    const b=M.interpolatedAnchor(views,i+.00001,j,5);
    assert.ok(Math.hypot(b[0]-a[0],b[1]-a[1])<.1);
  }
});
