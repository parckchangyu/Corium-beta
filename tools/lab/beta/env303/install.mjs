import {quarry,rift} from './alien.mjs';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {districtPlan,mountDistrict} from '../maps280/district.mjs';
import {shore,facet303,satellite303} from './rim.mjs';
import {fanReef303} from './reef.mjs';

function patch(text,anchor,replacement){
  if(!anchor||text.split(anchor).length!==2)throw new Error('env303 anchor '+anchor.slice(0,68));
  return text.replace(anchor,()=>replacement);
}
function span(text,from,to,replacement){
  const first=text.indexOf(from),end=text.indexOf(to);
  if(first<0||end<=first||first!==text.lastIndexOf(from)||end!==text.lastIndexOf(to))
    throw new Error('env303 range '+from+' / '+to);
  return patch(text,text.slice(first,end),replacement);
}

function plan303(){
  let source=districtPlan.toString();
  source=patch(source,"'통발 어선','표류 등부표','은빛 돛단배','그물 인양선','황혼의 순시선'",
    "'파동산호','남빛 수정패','별물결 군락','여명 산호초','황혼의 진주초'");
  source=span(source,'  function shore(small){','  function quarry(small){',
    [facet303,shore,satellite303,''].join('\n'));
  source=patch(source,"'궤도 굴착기','광석 덤프차','수직 착암기','선별 컨베이어','쌍축 파쇄기'",
    "'청록 공명환','홍옥 첨탑','자기장 아치','쌍성 광맥','비취 결정핵'");
  source=span(source,'  function quarry(small){','  function grove(small){',quarry+'\n');
  source=patch(source,'  return {blocks,title,region,variant};',`
  // Shape the existing petals, lava lips and reef plates before rasterization.
  for(const b of blocks){
    if(region===0&&b.motion===sea&&b.cut&&b.h>.13){
      b.cut=Math.sign(b.cut)*Math.min(.97,Math.abs(b.cut)+.11);
      b.glow+=.045*(1+sin(b.phase+variant));
    }
    if(region===2&&b.cut==null){
      if(b.motion===bud){b.cut=.53+.19*cos(b.phase+b.y*7);b.glow=.16+.08*cos(b.phase)}
      else if(!b.motion)b.cut=b.h>.15?-.34:.51;
    }
    if(region===3&&b.cut==null){
      if(!b.motion)b.cut=.21+.17*sin(b.x*17+b.z*9);
      if(b.motion===slag)b.cut=b.h>.1?.58:-.33;
      if(b.motion===melt){b.cut=-.36;b.glow=.15}
    }
  }
  return {blocks,title,region,variant};`);
  return patch(source,'      [shore,quarry,grove,basin][region](small);',
    '      if(region&&small)satellite303();\n      else [shore,quarry,grove,basin][region](small);');
}

// Add one pair of static half-width / emission parameters per instance. The
// original time, particles, reduced motion, thermal and warning gates apply.
function mount303(){
  let source=mountDistrict.toString();
  source=patch(source,'  const uniforms={clock:',
    "  geo.setAttribute('facet303',new T.InstancedBufferAttribute(\n"+
    '    Float32Array.from(blocks.flatMap(b=>[b.cut||0,b.glow||0])),2));\n  const uniforms={clock:');
  source=patch(source,'attribute vec2 action;','attribute vec2 action,facet303;');
  source=patch(source,'vec3 p=(instanceMatrix*vec4(position,1.)).xyz;',`
        vec3 shape=position;
        shape.xz*=1.-.5*abs(facet303.x)-shape.y*facet303.x;
        vec3 p=(instanceMatrix*vec4(shape,1.)).xyz;`);
  source=patch(source,'// Keep the entire boat rigid, even its signal lamp.',
    '// The luminous crown follows the same swell as its shell.');
  source=patch(source,'tone=instanceColor*(bright+light);',`if(facet303.y>0.){
          float gleam=.5+.5*sin(t*1.57+phase+position.y*1.2);
          light+=facet303.y*(.48+.76*gleam+.31*activeCue)*safeGlow;
        }
        tone=instanceColor*(bright+light);`);
  return patch(source,'        gl_FragColor=vec4(rgb,alpha);',`
        vec3 ramp=floor(sqrt(max(rgb,vec3(0.)))*31.+.24+.52*grain)/31.;
        gl_FragColor=vec4(ramp*ramp,alpha);`);
}

function scenery303(source){
  source=span(source,'  function crane(reverse){','  function quay(k){',fanReef303+'\n');
  source=patch(source,'    if(k%2===0)crane(k>1);\n    else shipwreck(k>1);','    fanReef303(k);');
  source=patch(source,'BRASS=13,HOOK=14','BRASS=13,TENDRIL=14');
  source=span(source,'        // The top of the hoist cable','    #elif BIO_REGION == 1\n      vec2 tangent=',`
        float weight=smoothstep(-.86,.64,p.y);
        p.xz+=vec2(outside.y,-outside.x)*weight*.082*sin(1.53*t)*currentWind;
        tint+=vec3(.01,.16,.15)*weight*(.63+.36*cos(2.35*t+p.y*4.));
      }
`);
  source=span(source,'  function digger(k){','  function quarry(k){',rift+'\n');
  source=span(source,'    // Cables return','  const bark=',`
    place(k,7.69,u,'resonator');rift(k,false);
    place(k,7.68,-1.62-.065*(variant%3),'split-vein');rift(k,true);
  }
`);
  source=patch(source,'WHEEL=8,TUB=9','HEART=8,SHARD=9');
  source=patch(source,'BRASS=13','VEIN=13');
  source=span(source,'      vec2 tangent=vec2(outside.y,-outside.x);\n      if(drift==8.)','    #elif BIO_REGION == 2\n      if(drift==10.){',`
      float frequency=sin(t*1.51+station);
      if(drift==8.||drift==9.){
        p.y+=frequency*(drift==8.?.076:.112);
        p.xz+=vec2(outside.y,-outside.x)*.052*cos(station+t*1.51);
        tint*=1.31+.22*frequency+.48*rimPulse;
      }else if(drift==13.)tint*=1.44+.24*sin(t*2.2+p.y*3.);
`);
  source=span(source,'        // Painted, abraded','      }else{\n        col*=vec3(1.09',`
        haze*=.52;
        col=sceneryColor*(.87+.29*grain+.14*patchTone);
        col+=vec3(.22,.17,.31)*step(.905,grit);
`);
  source=patch(source,'  uniform float coastTime,rimPulse;','  uniform float coastTime,rimPulse,quietCore;');
  source=patch(source,"A turbine's hub, a bucket's cable station or the base of a lava jet","Floating crystals and the base of a lava jet");
  // Pixel clusters remain attached to each surface through camera rotations.
  source=patch(source,'    gl_FragColor=vec4(mix(col,mist,haze),fade);',`
    vec2 texel=floor(faceUV*22.);
    float stamp=fleck(texel);
    #if BIO_REGION == 0
      col+=vec3(.04,.18,.19)*step(.86,stamp)*smoothstep(-.85,.26,height);
    #elif BIO_REGION == 2
      float sap=abs(fract(.17*texel.x+.043*texel.y+.11*patchTone)-.5);
      col+=vec3(.076,.17,.24)*(1.-step(.073,sap))*step(.51,grain);
    #elif BIO_REGION == 3
      float fracture=abs(fract(.131*texel.y+.062*texel.x+.18*grain)-.5);
      col+=vec3(.39,.078,.021)*(1.-step(.047,fracture))*quietCore;
    #endif
    vec3 toned=sqrt(max(vec3(0.),mix(col,mist,haze)));
    vec3 ramp=floor(toned*31.+.28+.44*stamp)/31.;
    gl_FragColor=vec4(ramp*ramp,fade);`);
  // Reuse signed-distance, current and microtexture samples on the sea.
  // The glass-green fringe lies beyond sand and gets no new texture pass.
  source=patch(source,'  tide(i.water,grade,shared,art.variant);','  tide(i.water,grade,floor,art.variant);');
  source=patch(source,'  water.uniforms.coastTime=uniforms.coastTime;',
    '  water.uniforms.coastTime=uniforms.coastTime;\n  water.uniforms.ridgeDetail=uniforms.ridgeDetail;');
  source=patch(source,'uniform float currentWind,coastTime,reefShift;',
    'uniform float currentWind,coastTime,reefShift,ridgeDetail;');
  source=patch(source,'  uniform float coastTime;\n  vec3 strataLight',
    '  uniform float coastTime,ridgeDetail;\n  vec3 strataLight');
  source=patch(source,'    gl_FragColor.rgb=surface;',`
    float marine=smoothstep(.22,1.43,d);
    surface=mix(surface,surface*vec3(.71,.68,1.22)+vec3(.019,.004,.046),marine*.74);
    if(ridgeDetail>.5){
      float ribbon=sin(d*11.7+spray*2.44+wave*1.88-.72*coastTime);
      float tissue=smoothstep(.32,.95,ribbon)*smoothstep(.09,.51,d);
      surface+=vec3(.012,.154,.132)*tissue*(.49+wave);
      surface+=vec3(.051,.48,.38)*tissue*smoothstep(.59,.95,spray)*step(.87,ripple);
    }
    gl_FragColor.rgb=surface;`);
  source=patch(source,'    stone+=wet*shine*vec3(.024,.079,.092);',`
    stone+=wet*shine*vec3(.024,.079,.092);
    if(ridgeDetail>.5){
      float seaGlass=smoothstep(4.12,4.72,max(abs(p.x),abs(p.z)))*cliff;
      float thread=smoothstep(.92,.998,fract(layer*3.1+seam*.043+.09*n.z));
      stone+=seaGlass*shine*(.13+thread)*vec3(.03,.35,.312);
    }`);
  // Refracted, wind-cut or molten seams remain on the non-playable shell.
  // The existing ridgeDetail gate excludes this work on low quality.
  return patch(source,'      c+=vec3(.09,.015,.003)*bank*rimPulse;\n    #endif',`
      c+=vec3(.09,.015,.003)*bank*rimPulse;
    #endif
    if(edge>4.12){
      float extent=smoothstep(4.12,4.87,edge);
      float scroll=sin(1.43*coastTime+wind.x*3.65+wind.y*1.27);
      float mineralLine=fract((edge+.24*seam+.17*shard+.032*grit)*2.16);
      float spark=smoothstep(.76,.98,shade)*smoothstep(.29,.96,scroll);
      #if BIO_REGION == 1
        float inclusion=smoothstep(.879,.995,mineralLine)*smoothstep(-.26,.67,seam);
        c+=extent*vec3(.29,.13,.049)*(inclusion+spark*1.74)*(.87+.41*scroll);
        c+=extent*vec3(.04,.245,.26)*spark*step(.69,chip);
      #elif BIO_REGION == 2
        float root=sin(wind.y*4.7+seam+wind.x*2.03);
        float wire=smoothstep(.9,.998,root)*smoothstep(.37,.92,shard);
        c+=extent*vec3(.023,.18,.136)*wire*(.69+.32*scroll+rimPulse);
        c+=extent*vec3(.51,.31,.094)*spark*(1.53+rimPulse);
      #else
        float rimLight=smoothstep(.832,.992,mineralLine)*smoothstep(-.42,.39,seam);
        c+=extent*quietCore*vec3(.61,.12,.031)*(rimLight*(.81+.56*scroll)+spark);
      #endif
    }`);
}

export async function installEnv303(root){
  const district=join(root,'territos/v17/three-renderer.js');
  const scenery=join(root,'assets/three/region-scenery.js');
  const [a,b]=await Promise.all([readFile(district,'utf8'),readFile(scenery,'utf8')]);
  const renderer=patch(patch(a,districtPlan.toString(),plan303()),mountDistrict.toString(),mount303());
  const art=scenery303(b);
  await Promise.all([writeFile(district,renderer),writeFile(scenery,art)]);
}
