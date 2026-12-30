import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('ground-material.js',import.meta.url),'utf8');
const {stride,figure,lights,sampling}=runInNewContext(source+
  '\n;({stride:coriumStrideSource,figure:coriumFigureSource,lights:coriumMineLights,sampling:coriumSampling})');

test('lighting follows each actual 10×10 mine centre, invalid or missing slots remain off the map',()=>{
  assert.deepEqual([...lights([[4,4],[3,2],[6,7]])],[-.5,-.5,-1.5,-2.5,1.5,2.5]);
  assert.deepEqual([...lights([[0,9],[9,0],[7,-1]])],[-4.5,4.5,4.5,-4.5,24,24]);
  assert.deepEqual([...lights([null,[12,2],[2.1,6]])],[24,24,24,24,24,24]);
});

test('only the approved pair of drawing and shadow programs receives the same support phase',()=>{
  const caster='uniform vec4 hlslcc_mtx4x4unity_ObjectToWorld[4];\n'+
    'in highp vec4 in_POSITION0;\n// _Gait _Travel _Style _Step\nvoid main()\n{\n'+
    '  u_xlat0.xyz = _Size.xyz * u_xlat4.xyz + in_POSITION0.xyz;\n}';
  const color='out highp vec3 vs_TEXCOORD1; // _Badge\n'+caster.replace('u_xlat0','u_xlat1');
  const shadow=stride(caster),visible=stride(color);
  assert.ok(!shadow.includes('out highp vec3 coriumLocal;'));
  assert.ok(visible.includes('out highp vec3 coriumLocal;'));
  const step=s=>s.slice(s.indexOf('if(_Gait<.5)'),s.lastIndexOf('\n        u_xlat'));
  assert.ok(step(shadow).includes('flight*flight'));
  assert.ok(step(shadow).includes('length(hlslcc_mtx4x4unity_ObjectToWorld[2].xyz)*_Size.z'));
  assert.equal(step(shadow),step(visible));
  assert.ok(step(shadow).includes('else if(_Gait<1.5)'));
  assert.ok(step(shadow).includes('reach*pair-.196*oldPair'));
  assert.ok(step(visible).includes('smoothstep(-span,span,rest.x)'));
  assert.ok(step(visible).includes('head*((rest.z-.03)*bend-rest.x*yaw)'));
  for(const key of ['_Travel','_Step','in_POSITION0','_Style','_Size','hlslcc_mtx4x4unity_ObjectToWorld']){
    const other=color.replace(key,'unrelated');
    assert.equal(stride(other),other);
  }
});

test('preserve elite textures, badge, hit flash and alpha on each material variant',()=>{
  for(const alpha of ['1.0','0.32']){
    const frag='uniform mediump sampler2D _Sign;\n// _Gait _Action.yyy hlslcc_mtx4x4unity_MatrixV[2].z\n'+
      'void main(){\n u_xlat0.xyz = u_xlat0.xyz * u_xlat16_3.xyz;\n'+
      'u_xlat16_11.xyz = u_xlat16_11.xxx * vec3(0.449999988, 0.449999988, 0.449999988) + u_xlat0.xyz;\n'+
      'L = dot(vs_TEXCOORD2.xyz, vs_TEXCOORD2.xyz);\n'+
      'SV_Target0.xyz = vec3(u_xlat16_24) * u_xlat16_3.xyz;\nSV_Target0.w = '+alpha+';\n}';
    const result=figure(frag,6);
    assert.ok(result.includes('if(_Gait>-.5)u_xlat0.xyz=enamel'));
    assert.ok(result.includes('vec3(_Gait>-.5?.12:.449999988)'));
    assert.equal(result.match(/textureLod\(_MainTex,/g).length,5);
    assert.ok(result.includes('in highp vec3 coriumLocal;'));
    assert.ok(result.includes('SV_Target0.w = '+alpha+';'));
    const other=frag.replace('_Sign','_Diffuse');
    assert.equal(figure(other,1),other);
    assert.equal(sampling(other),other);
  }
});
