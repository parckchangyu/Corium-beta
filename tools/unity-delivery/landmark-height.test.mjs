import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

const patch=runInNewContext(readFileSync(new URL('ground-material.js',import.meta.url),'utf8')+
  '\ncoriumRimSource');
const base=process.env.CORIUM_PLAYER||'.';

test('the Unity landmark and its caster restore the vertical and normal axes together',()=>{
  const world='hlslcc_mtx4x4unity_ObjectToWorld',inverse='hlslcc_mtx4x4unity_WorldToObject';
  const vertex=`in highp vec4 in_POSITION0;
uniform vec4 ${world}[4];
uniform vec4 ${inverse}[4];
void main()
{
    vec3 p=in_POSITION0.yyy*${world}[1].xyz;
    vec3 n=${inverse}[1].xyz;
    gl_Position=vec4(p+n,1.);
}`;
  const detail='uniform float _FieldClock;uniform vec4 _Wind,_Bounce;out mediump vec3 vs_COLOR0;\n'+vertex;
  const shadow='uniform vec4 unity_LightShadowBias;\n'+vertex;
  for(const stage of [detail,shadow]){
    const code=patch(stage);
    assert.ok(code.includes('coriumUpright.y=1.')&&code.includes('coriumNormal.y=1.'));
    assert.ok(code.includes('in_POSITION0.yyy*coriumUpright.xyz'));
    assert.ok(code.includes('vec3 n=coriumNormal.xyz'));
    assert.equal(patch(code),code);
  }
  for(const source of [vertex,detail.replace('_Wind','_Sea'),'uniform float _Gait;'+shadow])
    assert.equal(patch(source),source);
});

test('web fallback keeps full deposit and cover height through orbit, occlusion and rock damage',()=>{
  const source=readFileSync(join(base,'territos/v17/stage-renderer.js'),'utf8');
  const start=source.indexOf('function sameTiles(saved,tiles,rocks=false)');
  const end=source.indexOf('function mineInfo()',start);
  assert.ok(start>0&&end>start);
  const scale=()=>({x:1,y:1,z:1});
  const body={scale:scale()},mine={position:{x:-.5,z:.5},scale:scale(),userData:{}};
  const stone={position:{x:1.5,z:.5},scale:scale(),userData:{rock:{body}}};
  const materials=new Map([['rich-prism',{}]]);
  const regional={animateProps(){body.scale.y=.78}};
  const paint=runInNewContext(source.slice(start,end)+'\nprops',{regional,materials});
  const props={boardSize:10,props:{children:[mine,stone]},
    propLayout:{mines:[4,5],obstacles:[6,5],rocks:[]}};
  const state={mines:[[4,5]],obstacles:[[6,5]],troops:[{x:5,y:4,hp:1}],captains:[{x:3,y:4,live:true}]};
  for(let frame=0;frame<=96;frame++){
    props.region=Math.floor(frame/24)%4;
    paint(props,{rotation:frame/24},state,frame/60);
    for(const obj of [mine,stone,body])assert.deepEqual(obj.scale,scale());
  }
  assert.ok(materials.get('rich-prism').emissiveIntensity>0);
});
