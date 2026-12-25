import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {districtPlan,mountDistrict} from './district.mjs';
import {districtSun,recordFalls,mineralScar,activityWeather,marginWeather} from './field.mjs';

// Attach to the assembled S1 renderer after the combat pass. Validate every
// insertion first, so a changed upstream hook cannot produce a partial build.
export async function installMaps280(root){
  const files=new Map();
  function patch(path,edits){
    const file=join(root,path);
    let source=readFileSync(file,'utf8');
    for(const [anchor,change] of edits){
      const first=source.indexOf(anchor);
      if(first<0||first!==source.lastIndexOf(anchor))throw Error('maps280 hook '+path+' '+anchor.slice(0,64));
      source=source.replace(anchor,()=>change);
    }
    files.set(file,source);
  }
  patch('territos/v17/three-renderer.js',[
    ['  function terrain(i,e){',districtPlan+'\n'+mountDistrict+'\n  function terrain(i,e){'],
    ['    i.weather=e.preview?null:climate.createWeather(T,i,(x,y)=>height(e,x,y));',
    '    i.weather=e.preview?null:climate.createWeather(T,i,(x,y)=>height(e,x,y));\n    i.district=e.master&&!e.preview&&e.stage>=1&&e.stage<=20?mountDistrict(T,i,e.stage):null;'],
    ['    i.weather?.step(e,current,time,low,showcase);',
    '    i.weather?.step(e,current,time,low,showcase);\n    i.district?.step(e,current,time,low,showcase);'],
    ['fieldAvailability,retryField,graphicsFailure:',
    'dioramaInfo:()=>last?.district?.info()??null,fieldAvailability,retryField,graphicsFailure:']
  ]);
  patch('assets/three/field-light.js',[
    ['export function createLighting(T,i){',districtSun+'\nexport function createLighting(T,i){\n  let seasonalGain=.88;'],
    ['    i.key.position.copy(light.position);',`    const sun=districtSun(n);
    seasonalGain=sun.gain;
    light.position.set(sun.x,sun.y,sun.z);
    light.lookAt(0,0,0);light.updateMatrixWorld();
    matrix.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
    i.key.position.copy(light.position);`],
    ['globals.sunGain.value=.88;', 'globals.sunGain.value=seasonalGain;']
  ]);
  patch('assets/three/field-weather.js',[
    ['export function groundHistory(){',
      [recordFalls,mineralScar,activityWeather,marginWeather,'export function groundHistory(){'].join('\n')],
    ['    for(const c of state.ultimateCues||[]){',
    '    recordFalls(state,logical,seen,add);\n    for(const c of state.ultimateCues||[]){'],
    ['          if(m){m.count=Math.min(4,m.count+1);m.round=round}\n          else add(\'wear\',at,hit.at,{count:1});',
    `          const bearing=Math.atan2(at.y-hit.sy,at.x-hit.sx);
          const contact={contactAt:hit.at,bearing:Number.isFinite(bearing)?bearing:undefined};
          if(m){m.count=Math.min(4,m.count+1);m.round=round;Object.assign(m,contact)}
          else add('wear',at,hit.at,{count:1,...contact});`],
    ['        for(const m of traces)drawTrace(m,s.round,t,region);',
    `        const detailed=!low&&!(i.pacing?.step>0);
        for(const m of traces){
          if(m.kind!=='talus')drawTrace(m,s.round,t,region);
          if(detailed)mineralScar(m,s.round,t,region,stain,lift,visible);
        }
        if(detailed&&visible)activityWeather(i,s,t,region,stain,lift,w);`],
    ['      report={history:traces.length,footfalls:steps.length,gust:w.power};',
    `      if(visible&&!low&&!(i.pacing?.step>0))marginWeather(region,e.stage,t,w,fleck);
      report={history:traces.length,footfalls:steps.length,gust:w.power};`]
  ]);
  for(const [file,content] of files)writeFileSync(file,content);
}
