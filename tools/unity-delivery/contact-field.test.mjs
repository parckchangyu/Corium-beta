import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const host=read('host.js'),ground=read('biome-surface.js')+'\n'+read('ground-material.js');
const mask=runInNewContext(host.slice(host.indexOf('function CoriumContactField('))+';CoriumContactField');
const sample=(field,x,y)=>field.pixels[Math.floor((y+3.5)*16)*256+Math.floor((x+3.5)*16)];
const body={member:-1,x:2,y:3,lift:0,scale:1,side:1,yaw:0};
const crew={member:2,x:8,y:6,scale:1,side:0,yaw:72};

test('world footprints use the displayed positions, clear previous cells and track airborne bodies',()=>{
  const field=mask(),page=field.pixels;
  const marked=[[5,4],[3,7],[7,3]];
  assert.ok(field.update([body,crew],[[4,4]],marked));
  assert.equal(page.byteLength,65536);
  assert.ok(sample(field,2,3)>210&&sample(field,8,6)>210);
  for(const p of [...marked,[4,4]])assert.ok(sample(field,...p)>210);
  const version=field.version;
  for(let i=0;i<90;i++)
    assert.equal(field.update([{...body,yaw:i*4,order:{to:{x:7,y:9}}},crew],[[4,4]],marked),false);
  assert.equal(field.version,version);
  assert.equal(sample(field,7,9),0);
  assert.ok(field.update([{...body,x:0,y:9,lift:1.25}],[],marked));
  assert.equal(sample(field,2,3),0);
  assert.equal(sample(field,8,6),0);
  assert.equal(sample(field,4,4),0);
  assert.ok(sample(field,0,9)>0&&sample(field,0,9)<100);
  assert.equal(field.pixels,page);
});

test('the real pose export keeps elite shadows after the last launch frame and fades retiring bodies',()=>{
  const poses=runInNewContext(read('poses.js')+';CoriumStagePoses');
  const actor={id:'A09',side:0,deployment:2};
  const row={g:{visible:true,position:{x:-2.5,z:-1.5},rotation:{y:0}}};
  const scene={actorsByUnit:new Map([[actor,row]]),ships:[]};
  const field=mask(),snap=t=>poses(scene,{boardSize:10},t);
  const normal=snap(1);
  assert.equal(normal[0].scale,0);
  field.update(normal);
  const value=sample(field,2,3);
  assert.ok(value>210);
  row.appearance={size:1,lift:0};
  assert.equal(field.update(snap(1)),false);
  row.appearance={size:.001,lift:1};
  field.update(snap(1));
  assert.equal(sample(field,2,3),0);
  row.appearance=null;
  for(const [name,mid,end] of [['death',1.035,1.2],['retreat',.76,1]]){
    row.exit={at:1,name};
    field.update(snap(1));
    assert.equal(sample(field,2,3),value);
    field.update(snap(1+mid));
    assert.ok(sample(field,2,3)>0&&sample(field,2,3)<value);
    field.update(snap(1+end));
    assert.equal(sample(field,2,3),0);
  }
  field.update([{...crew,scale:0}]);
  assert.equal(sample(field,8,6),0);
});

test('carrier keel turns independently and crowded squads never wrap across the texture',()=>{
  const field=mask();
  field.update([{member:-2,x:4.5,y:-1,yaw:90}]);
  assert.ok(sample(field,5.64,-1)>0);
  assert.equal(sample(field,4.5,.14),0);
  field.update([{member:-2,x:4.5,y:-1,yaw:0}]);
  assert.equal(sample(field,5.64,-1),0);
  assert.ok(sample(field,4.5,.14)>0);
  const poses=Array.from({length:300},()=>({...crew,x:0,y:0}));
  field.update(poses);
  assert.ok(sample(field,0,0)>250);
  assert.equal(field.update(poses),false);
  assert.equal(sample(field,9,9),0);
  field.update([]);
  assert.ok(field.pixels.every(v=>v===0));
});

test('only the known mine glyph changes and the unit footprint updates without a readback',()=>{
  const root={},install=runInNewContext(ground+';coriumGroundMaterial',{window:root});
  const source='uniform mediump sampler2D _MainTex; // _StageGrid _ShadowMapTexture _Cells _ViewA _ViewB vs_TEXCOORD4\n'+
    'void main(){u_xlat0.xyz = u_xlat1.xyz * vec3(vs_TEXCOORD2);}';
  let selected=3,reads=0,uploads=0,released=0,patched;
  const banks=[];
  const g={
    shaderSource(s,body){patched=body},linkProgram(){},getAttachedShaders:()=>[1],
    ACTIVE_TEXTURE:7,TEXTURE0:0,UNPACK_FLIP_Y_WEBGL:22,
    getParameter(k){reads++;return k===7?selected:null},
    activeTexture(unit){selected=unit},getProgramParameter:()=>true,
    createTexture:()=>({}),getUniformLocation:(p,k)=>k,deleteTexture(){released++},
    texImage2D(){},bindTexture(){},texParameteri(){},generateMipmap(){},pixelStorei(){},
    uniform1i(){},uniform1f(){},uniformMatrix4fv(key,transpose,data){
      assert.equal(key,'coriumOre[0]');assert.equal(transpose,false);
      assert.equal(data.length,48);banks.push(data.slice());
    },useProgram(){},
    texSubImage2D(...args){uploads++;assert.equal(selected,13);assert.equal(args.at(-1).byteLength,65536)}
  };
  const contacts=mask(),canvas={getContext:()=>g},select=g.activeTexture,use=g.useProgram;
  const lamps=new Float32Array(24);
  const dispose=install(canvas,{contacts,pic:{naturalWidth:1254},stage:1,air:0,lamps,mines:[[4,5],[7,2],[2,7]]});
  canvas.getContext('webgl2');g.shaderSource(1,source);g.linkProgram(2);
  root.coriumFinishGround();
  assert.ok(root.coriumBedReady);
  assert.ok(patched.includes('texture(coriumContact,'));
  assert.ok(!patched.includes('float occupancy='));
  assert.equal(selected,3);
  assert.equal(banks.length,1);
  assert.deepEqual([banks[0][0],banks[0][1],banks[0][16],banks[0][33]],[-.5,.5,2.5,2.5]);
  lamps[13]=.575;
  const atSetup=reads;
  g.activeTexture(4);
  contacts.update([crew]);g.useProgram(1);
  assert.equal(uploads,0);
  for(let i=0;i<70;i++)g.useProgram(2);
  assert.equal(uploads,1);
  assert.equal(selected,4);
  assert.equal(reads,atSetup);
  assert.equal(banks.length,2);
  assert.equal(banks[1][25],lamps[13]);
  assert.equal(banks[1][16],2.5);
  dispose();
  assert.equal(g.activeTexture,select);assert.equal(g.useProgram,use);
  assert.equal(released,2);
});

test('district outflows attach to the cliff, cull on rear faces and do not enter playable tiles',()=>{
  const rim=runInNewContext(read('frontier.js')+';CoriumFrontier');
  for(let stage=1;stage<=20;stage++)for(const low of [true,false]){
    const {points,tones,motion}=rim.escarpment(stage,low,undefined,rim.outflows);
    const faces=new Set();
    for(let i=0;i<motion.length;i++){
      const kind=motion[i];
      if(kind>=-4)continue;
      faces.add((-kind-1)%4);
      const [x,y,z]=points.slice(i*3,i*3+3);
      assert.ok(Math.max(Math.abs(x),Math.abs(z))>5&&y<.01&&y> -1.6);
    }
    assert.equal(faces.size,4);
    assert.ok(tones.every(c=>c>=0&&c<=1));
    assert.ok(points.length/9<(low?2600:4800));
  }
});

test('economy materials keep inlays and contact but reuse the same border taps',()=>{
  const patch=runInNewContext(ground+';coriumGroundSource');
  const input='uniform mediump sampler2D _MainTex; // _StageGrid _ShadowMapTexture _Cells _ViewA _ViewB vs_TEXCOORD4\n'+
    'void main(){u_xlat0.xyz = u_xlat1.xyz * vec3(vs_TEXCOORD2);'+
    'if(u_xlatb8.w){u_xlat33=u_xlat7.x * 255.0;u_xlat5.x = max(abs(u_xlat24.y), abs(u_xlat24.x));'+
    'u_xlat24.x = dot(u_xlat24.xy, _Bearing.zw);u_xlat24.x = u_xlat5.x + 0.0109999999;'+
    'u_xlat0.xyz = vec3(u_xlat33) * u_xlat3.xzw + u_xlat6.xyz;}applySelection();}';
  const lookups=s=>s.split('texture(coriumBed,').length-1;
  for(let stage=1;stage<=20;stage++){
    const normal=patch(input,stage),low=patch(input,stage,true);
    assert.equal(lookups(low),lookups(normal)-2);
    assert.ok(low.includes('vec3 detail=nearEdge;'));
    assert.ok(low.includes('texture(coriumContact,'));
    for(const code of [normal,low]){
      assert.ok(code.includes('float occupancy='));
      assert.ok(code.includes('applySelection();'));
      assert.equal(patch(code,stage),code);
    }
  }
});

test('Web terrain supports the alternate Unity register layout without disturbing shadow coordinates or mine selection',()=>{
  const patch=runInNewContext(ground+';coriumGroundSource');
  const light='u_xlat0.xyz = u_xlat4.xyz * vec3(vs_TEXCOORD2);';
  const textures='uniform mediump sampler2D _MainTex; // _StageGrid _ShadowMapTexture _Cells _ViewA _ViewB vs_TEXCOORD4\n';
  const shadow='u_xlat30 = texture(_ShadowMapTexture, u_xlat1.xy).x;';
  const decal='if(u_xlatb7.w){u_xlat30 = u_xlat6.x * 255.0 + 0.5;'+
    'u_xlat4.x = max(abs(u_xlat22.y), abs(u_xlat22.x));'+
    'u_xlat22.x = dot(u_xlat22.xy, _Bearing.zw);u_xlat22.x = u_xlat4.x + 0.0109999999;'+
    'u_xlat22.x = u_xlat31 + 0.0139999986;'+
    'u_xlat0.xyz = vec3(u_xlat30) * u_xlat3.xzw + u_xlat5.xyz;}';
  const input=textures+'void main(){'+light+shadow+decal+'applySelection();}';
  for(let i=1;i<=20;i++)for(const low of [true,false]){
    const out=patch(input,i,low);
    assert.ok(out.includes('u_xlat4.xyz*=1.-shade*occlusion;'));
    assert.ok(out.includes(light+shadow));
    assert.ok(out.includes('.51*u_xlat31,'));
    assert.ok(out.includes('u_xlat22.xy*=1.23;'));
    assert.ok(out.includes('aa,u_xlat30);'));
    assert.ok(!out.includes('u_xlat1.xyz*=1.-shade'));
    assert.ok(out.includes('applySelection();'));
    assert.equal(patch(out,i,low),out);
  }
  const duplicate=input.replace(light,light+light);
  assert.equal(patch(duplicate),duplicate);
  assert.ok(patch(input.replace(decal,decal+decal)).includes(decal+decal));
  assert.ok(!patch(input.replace('_Bearing.zw','_Bearing.yz')).includes('float occupancy='));
});

test('shore geometry extends the last coastal strip with either compiler layout, exactly once',()=>{
  const patch=runInNewContext(ground+';coriumShoreSource');
  for(const layout of ['xzxz','xzz']){
    const s='in highp vec4 in_POSITION0; out highp vec2 vs_TEXCOORD4; uniform vec4 _AxisA,_AxisB,_StageGrid; uniform float _Region;'+
      'void main(){ vec2 xy = in_POSITION0.xz * vec2(1.0, -1.0); vec3 raw = in_POSITION0.'+layout+'; }';
    const out=patch(s);
    assert.ok(out.includes('if(_Region<.5)'));
    assert.ok(out.includes('vec2 xy = tidalPoint.xz'));
    assert.ok(out.includes('raw = tidalPoint.'+layout));
    assert.equal(patch(out),out);
    for(const k of ['_StageGrid','_AxisB','_Region','out highp vec2 vs_TEXCOORD4;']){
      const other=s.replace(k,'');
      assert.equal(patch(other),other);
    }
  }
});

test('dock paint follows all bearings and actual landings, not an unreached destination',()=>{
  const ctx={dockedSite:(v,i)=>v.site[i],border:i=>Array.from({length:4},(_,slot)=>({slot,i})),
    deploymentCell:(side,p)=>!side&&p.slot%2===0,popup:'',selectedTag:null};
  const fn=runInNewContext(host.slice(host.indexOf('function deckPaint('),host.indexOf('function open(i)'))+';deckPaint',ctx);
  const field={},v={phase:'command',site:[0,2]};
  fn(field,v,{preview:true});assert.equal(field.deck,undefined);
  fn(field,v,{});
  const deck=field.deck;
  assert.deepEqual([...deck],[1,3,1,0]);
  ctx.selectedTag='U09';
  for(let home=0;home<4;home++){
    v.site=[home,(home+2)%4];fn(field,v,{gridMode:'targeting'});
    assert.equal(field.deck,deck);
    assert.deepEqual([...deck],[home+1,(home+2)%4+1,3,7]);
  }
  v.site=[null,0];fn(field,v,{});
  assert.deepEqual([...deck],[0,1,1,2]);
  ctx.selectedTag=null;ctx.popup='carrier';v.phase='action';v.site=[2,null];
  fn(field,v,{});
  assert.deepEqual([...deck],[3,0,2,1]);
});

test('directional floor light follows the real projectile, release, ground and unpaused presentation clock',()=>{
  const session={CoriumChoreography:{U11:{kind:'lob'}}};
  const frame=runInNewContext(host.slice(host.indexOf('function surfaceLamps('),host.indexOf('function deckPaint('))+';surfaceLamps',session);
  const terrain={},shot={at:4,x:3,y:7,loss:6,result:'predicted',weaponId:'U11'};
  const unit={x:4,y:7,impact:shot},v={captains:[unit]};
  frame(terrain,v,{},4.05);
  const led=terrain.lamps;
  assert.ok(led.every(n=>n===0));
  frame(terrain,v,{},4.07);
  assert.deepEqual([...led.slice(0,2)],[-1.5,2.5]);
  assert.ok(led[3]>.5&&led[4]>led[6]);
  assert.equal(led[11],0);
  for(const mode of ['miss','evade']){
    shot.result=mode;
    frame(terrain,v,{},4.1);
    assert.ok(led.every(n=>n===0));
  }
  shot.result='blocked';
  frame(terrain,v,{},4.1);
  assert.ok(led[3]>0&&led[6]>led[4]);
  unit.hidden=true;
  frame(terrain,v,{},4.1);
  assert.ok(led.every(n=>n===0));
  unit.hidden=false;
  session.CoriumEffects={forScene(){return {age:()=>.63}}};
  frame(terrain,v,{},4.1);
  assert.ok(led.every(n=>n===0));
  session.CoriumEffects=null;
  const skill={x:4,y:8,at:5,phase:'release',id:'PA02',points:[{x:4,y:8},{x:2,y:9},{x:8,y:3},{x:4,y:6}]};
  const view={skillCues:[skill,skill]};
  frame(terrain,view,{},5.061);
  assert.equal(led,terrain.lamps);
  assert.equal(led.length,24);
  assert.ok(led.every(Number.isFinite)&&led[3]>led[11]&&led[19]>0);
  assert.deepEqual([...led.slice(8,10)],[-2.5,4.5]);
  assert.ok(led[5]>led[4]);
  frame(terrain,view,{reduced:true},5.08);
  assert.ok(led.every(n=>n===0));
  terrain.low=true;
  frame(terrain,view,{},5.12);
  assert.ok(led.every(n=>n===0));
  terrain.low=false;
  frame(terrain,view,{},5.82,[{member:-1,id:'B12',ingress:.5,shellRelease:.1,x:0,y:3}]);
  assert.ok(led[3]>0&&led[4]>led[5]);
  frame(terrain,view,{},5.9);
  assert.ok(led.every(n=>n===0));
});
