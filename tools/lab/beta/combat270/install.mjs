import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {carriage,loadGrip} from './motion.mjs';
import {chambers,firearm,bootScatter,contactMarks} from './exchange.mjs';
import {relief,cuts,skillRelief,commandRelief,transitionRelief} from './scenes.mjs';
import {hullWake,roomResponse} from './fleet.mjs';

// Release-only adapter. Check every hook in memory before writing a file.
// Keep the tactical engine, authored clips, audio files and saves unchanged.
export async function installCombat270(root){
  const files=new Map();
  async function mount(name,edits){
    const path=join(root,name);
    let src=await readFile(path,'utf8');
    if(src.includes('/* battle-art 261–270 */'))throw Error('combat270 already mounted '+name);
    const find=anchor=>{
      const i=src.indexOf(anchor);
      if(i<0||i!==src.lastIndexOf(anchor))throw Error('combat270 hook '+name+' '+anchor.slice(0,63));
      return i;
    };
    for(const [before,after,end] of edits){
      const start=find(before),stop=end?find(end):start+before.length;
      if(stop<=start)throw Error('combat270 order '+name);
      src=src.slice(0,start)+after+src.slice(stop);
    }
    files.set(path,src);
  }
  const embed=(constants,...functions)=>[
    '/* battle-art 261–270 */',
    ...Object.entries(constants).map(([name,value])=>'const '+name+'='+JSON.stringify(value)+';'),
    ...functions
  ].join('\n')+'\n';

  await mount('assets/three/union-action-polish.js',[
    ['function stanceLoad(',embed({carriage270:carriage},loadGrip)+'function stanceLoad('],
    ['     if(!motion.skillId)stanceLoad(plan,u,p,now,battle);',
     `     if(!motion.skillId){
       stanceLoad(plan,u,p,now,battle);
       loadGrip(plan,u,p,now,carriage270[id[0]]?.[Number(id.slice(1))-1]);
     }`],
    ['stanceLoad:plan.stanceLoad,approachLoad:', 'stanceLoad:plan.stanceLoad,gripLoad:plan.gripLoad,approachLoad:']
  ]);

  await mount('territos/v17/three-renderer.js',[
    ['  const ejecta=new WeakMap();',embed({chambers270:chambers,relief270:relief,cuts270:cuts},
      firearm,bootScatter,contactMarks,skillRelief,commandRelief,transitionRelief)+'  const ejecta=new WeakMap();'],
    ['items.push({start,t,ax,az,fit,sign,step:spacing/', 'items.push({id:sh.eliteId,start,t,ax,az,fit,sign,step:spacing/'],
    ['for(const {start,t,ax,az,fit,sign,step,count} of list){','for(const {id,start,t,ax,az,fit,sign,step,count} of list){'],
    ['      const k=1-t,hand=fit.hand;','      const k=1-t;'],
    ['      const travel=.046+.23*t;',
     '      firearm(chambers270[id],start,fit,step,count,ax,az,t,paint,put);\n    }\n  }\n\n',
     '  function commandProps(c,age,paint,put,actors){'],
    ['    castResidue(state,time,paint,put);',
     `    castResidue(state,time,paint,put);
    if(paint.detail270&&state.winner==null){
      transitionRelief(state,time,paint,actors,put,relief270);
      if(state.phase==='action'){
        bootScatter(actors,time,paint,put);
        skillRelief(state,time,paint,put,relief270,cuts270);
        commandRelief(state,time,paint,actors,put,relief270);
      }
    }`],
    ['    if(!paint.reduced&&paint.particles)return;\n    let remaining=12;',
     `    if(!paint.reduced&&paint.particles){
      contactMarks(state,time,paint,resultTints);
      return;
    }
    let remaining=12;`],
    ['    i.skillObjects.draw(current,time,paint,i.actorsByUnit);',
     `    paint.detail270=!low&&!e.reduced&&paint.particles&&!(i.pacing?.step>0)&&i.used<150&&
      (!paint.crowding||paint.crowding.size<=8);
    i.skillObjects.draw(current,time,paint,i.actorsByUnit);`],
    ['function createFinaleCarriers(T){',hullWake+'\nfunction createFinaleCarriers(T){'],
    ['  let sceneryCount=0,armourCount=0;', '  let sceneryCount=0,armourCount=0,wakeCount=0;'],
    ['    armourCount=count-hullCount;\n    ship=null;',
     `    armourCount=count-hullCount;
    if(enabled&&!low&&!(i.pacing?.step>0)&&i.used<150){
      for(let side=0;side<2;side++){
        const row=i.ships[side],voyage=current.voyages?.[side];
        const sunk=tiers[side]===4&&current.phase==='ended';
        if(!row||!sunk&&(!voyage||current.winner!=null||!(current.carrierHP?.[side]>0)))continue;
        const phase=sunk?age/1.15:(time-voyage.at)/1.2;
        if(!(phase>0&&phase<1)||count>=limit)continue;
        if(!batch)mount(i.fx);
        ship=row.g;ship.updateWorldMatrix(true,false);
        const points=ship.userData.externalCarrier?sockets[row.faction]||legacy:legacy;
        hullWake(row.faction,points,phase,voyage?.delta,sunk,block);
      }
    }
    wakeCount=count-hullCount-armourCount;
    ship=null;`],
    ['count=sceneryCount=armourCount=0;tiers.fill(0);','count=sceneryCount=armourCount=wakeCount=0;tiers.fill(0);'],
    ['armourCount,sceneryCount,tiers:tiers.slice()', 'armourCount,sceneryCount,wakeCount,tiers:tiers.slice()']
  ]);

  await mount('territos/v17/sound.js',[
    ['function laneMix(',embed({},roomResponse)+'function laneMix('],
    ['function layer(howl,sprite,speed,level,custom=false){',
     'function layer(howl,sprite,speed,level,custom=false,pan=sp.pan){'],
    ["sprite.startsWith('far')?(sp.reflectedPan??sp.pan):sp.pan,id);",
     "sprite.startsWith('far')?(sp.reflectedPan??sp.pan):pan,id);"],
    ['        if(next)layer(next.howl,next.sprite,next.speed,next.level,next.custom);',
     `        if(next?.optional&&(density>=.36||alarmPressure>0||layerCount()>=MAX_LAYERS-8||
          typeof state!=='undefined'&&state?.pause)){doneIfIdle();return}
        if(next)layer(next.howl,next.sprite,next.speed,next.level,next.custom,next.pan);`],
    ["    schedule('tail',tail?{", "    const roomTail=tail?{"],
    ["delay:tail[3]*1000}:null);\n    schedule('accent',field&&kind==='read/impact'",
     `delay:tail[3]*1000}:null;
    const roomAccent=!override&&battle&&inMatch&&!globalThis.CORIUM_SKILL_PREVIEW&&
      !manifest?.cues[kind]&&!manifest?.cues[cueKey(kind)]
      ?roomResponse(kind,sp,density,roomTail,
        alarmPressure===0&&volume()>0&&layerCount()<MAX_LAYERS-8&&engagementBank?.state()==='loaded'?engagementBank:null)
      :null;
    schedule('tail',roomTail);
    schedule('accent',field&&kind==='read/impact'`],
    ["speed:1.04,level:.23,delay:12}:null);","speed:1.04,level:.23,delay:12}:roomAccent);"]
  ]);
  for(const [path,src] of files)await writeFile(path,src);
}
