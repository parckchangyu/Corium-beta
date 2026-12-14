import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {surface,events,animateProps,groveProfile,grovePlants} from '../dist/territos/v17/region-art.mjs';

const read=name=>readFileSync(new URL('../'+name,import.meta.url));
const dir='dist/territos/v17/';
const game=vm.runInNewContext(['terrain/relief-data','terrain-relief','season'].map(n=>read(dir+n+'.js')).join('\n')+
  '\n;({TerrainRelief,sectorFor,seasonMap})',{atob});
globalThis.TerrainRelief=game.TerrainRelief;
test('All inland art is present, uses four 28 × 18 views and preserves the season grid',()=>{
  for(const name of ['quarry','grove','core'])for(let q=0;q<4;q++){
    const b=read('source-assets/three/regions/'+name+'-'+q+'.webp');
    assert.equal(b.toString('ascii',8,16),'WEBPVP8 ');
    assert.equal(b.readUInt16LE(26),2016);
    assert.equal(b.readUInt16LE(28),1296);
  }
  for(let n=1;n<=20;n++){
    const {mines,obstacles}=game.seasonMap(n);
    assert.equal(game.sectorFor(n).terrain,['quay','quarry','grove','core'][Math.floor((n-1)/5)]);
    assert.equal(mines.length,3);
    assert.equal(new Set([...mines,...obstacles].map(String)).size,mines.length+obstacles.length);
    if(n<=5)continue;
    const table=game.TerrainRelief.visualSurface(n),s=surface(n);
    for(let x=0;x<8;x++)for(let y=0;y<8;y++){
      assert.equal(s.height(x,y),table.tileHeight(x,y)-table.base);
      if(x*y===0||x===7||y===7)assert.equal(s.height(x,y),0);
    }
    for(let j=0;j<96;j++)for(let k=0;k<96;k++){
      const x=j/12-.5,y=k/12-.5,h=s.height(x,y);
      const dx=s.height(x+1/12,y)-h,dy=s.height(x,y+1/12)-h;
      // An orthographic ray must never intersect two points of the board.
      assert.ok(Math.hypot(dx,dy)*12<Math.SQRT2*23);
    }
  }
});
const paint=()=>{
  const list=[];
  const point=(x,y,z)=>({x,y,z});
  const out=(...v)=>{list.push(v);return null};
  const fx={point,pulse:out,spark:out,beam:out,effect:(...args)=>{out(...args);return {position:{copy(){}},scale:{set(){return this},multiplyScalar(){}},rotation:{set(){}}}},rock:()=>1,box:()=>2};
  return {list,fx};
};
test('Grove follows the confirmed ebb/bloom pair and accepts active index zero',()=>{
  const scene={mines:[[3,4],[5,2],[2,5]],environment:{kind:'vein',current:0,cues:[
    {type:'ebb',at:2,x:5,y:2},{type:'bloom',at:2,x:3,y:4}
  ]}};
  const old=structuredClone(scene);
  const {list,fx}=paint();
  events({}, {},scene,2.45,fx);
  assert.equal(list[0][1].x,3);
  assert.ok(list.some(a=>a[1]?.z>.75&&a[2]?.z>.75));
  const reduced=paint();events({},{reduced:true},scene,2.45,reduced.fx);
  assert.equal(reduced.list.length,5);
  assert.deepEqual(scene,old);
});
test('Core warning and pulse occupy only the chosen square, including a corner',()=>{
  for(const pos of [0,6])for(const hit of [false,true]){
    const area={x:pos,y:pos,size:2};
    const environment={kind:'pulse',warning:hit?null:area,cues:hit?[{type:'pulse',at:8,...area}]:[]};
    const {list,fx}=paint();events({}, {},{environment},8.23,fx);
    const rails=list.filter(a=>a[2]?.x!=null);
    assert.equal(rails.length,8);
    for(const [,a,b] of rails)for(const p of [a,b]){
      assert.ok(p.x>pos-.5&&p.x<pos+1.5&&p.y>pos-.5&&p.y<pos+1.5);
    }
    assert.equal(list.filter(a=>a[1]===2).length,hit?4:0);
  }
});
test('Falling rock respects the .32s landing and reduced motion, damage changes the mesh only',()=>{
  const r={x:1,y:3,at:4,maxHP:3,hp:2,hitAt:4.9};
  const scene={environment:{kind:'rockfall',rocks:[r],cues:[{type:'fall',at:4,x:1,y:3}]}};
  const body={position:{},scale:{},rotation:{set(){}}};
  const group={children:[{userData:{rock:{body,x:1,y:3}}}]};
  animateProps(group,scene,{},4.1);assert.ok(body.position.y>1);
  animateProps(group,scene,{},4.33);assert.equal(body.position.y,0);
  assert.ok(body.scale.y<1);
  animateProps(group,scene,{reduced:true},4.1);assert.equal(body.position.y,0);
  for(const age of [-.1,.1,.4,1.33]){
    const {list,fx}=paint();events({}, {},scene,4+age,fx);
    assert.equal(list.length,age<0||age>=1.2?0:age<.32?1:11);
  }
});

test('Grove art uses 64 unique continuous patches, no per-tile lips or clipped slopes',()=>{
  const tiles=new Set(),grid=[];
  for(let row=0;row<8;row++)for(let col=0;col<8;col++){
    const tile=Array.from({length:13},(_,v)=>Array.from({length:13},(_,u)=>{
      const {cover,lift}=groveProfile(col-4+u/12,row-4+v/12);
      return [cover.toFixed(6),lift.toFixed(6)];
    }));
    if(col)assert.deepEqual(tile.map(line=>line[0]),grid.at(-1).map(line=>line[12]));
    if(row)assert.deepEqual(tile[0],grid[row*8+col-8][12]);
    grid.push(tile);tiles.add(JSON.stringify(tile));
  }
  assert.equal(tiles.size,64);
  for(let stage=11;stage<=15;stage++){
    const {height}=surface(stage);
    const h=Array.from({length:97},(_,j)=>Array.from({length:97},(_,i)=>height(i/12-.5,j/12-.5)));
    for(let i=0;i<=96;i++)for(let j=0;j<=96;j++){
      if(Math.min(i,j,96-i,96-j)<=6)assert.equal(h[j][i],0);
      if(!i||!j)continue;
      const b=h[j-1][i],c=h[j][i-1],d=h[j][i];
      assert.ok(Math.hypot(b-d,c-d)*12<Math.SQRT2*23);
    }
    const {positions,bend,shadows,indices}=grovePlants(surface(stage));
    assert.ok(bend.length<65536&&indices.length%3===0);
    assert.ok(indices.every(k=>k>=0&&k<bend.length));
    assert.ok(shadows.length>0&&positions.every(Number.isFinite));
    let tips=0;
    for(let k=0;k<bend.length;k++){
      const x=positions[k*3],y=positions[k*3+1],z=positions[k*3+2];
      const foot=height(x+3.5,z+3.5)/(42*Math.SQRT2*Math.cos(Math.asin(23/42)));
      if(!bend[k])assert.ok(Math.abs(y-foot+.014)<1e-7);
      if(y-foot>.085)tips++;
    }
    assert.ok(tips>shadows.length);
  }
});
