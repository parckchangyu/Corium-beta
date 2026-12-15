import {one} from './rules.mjs';

// Use the same 3D field, models, royal marks and cues as the rest of the roster.
export function demo(src){
  src=one(src,"t==='sight'?5:", "t==='sight'?actor.x+Math.min(3,actor.rng):");
  src=one(src,"'damage burst dash","'standard breakthrough oath bell damage burst dash");
  src=one(src,"'sacrifice pursuit splash","'succession sacrifice pursuit splash");
  src=one(src,"'dash','evade','swap','evac'","'standard','breakthrough','oath','dash','evade','swap','evac'");
  src=one(src,"if(['burst','orbital','bomb'].includes(t))","if(['bell','burst','orbital','bomb'].includes(t))");
  src=one(src,"if(t==='evade'){enemy=foe",`
      if(t==='standard'){
        ally=unit(actor.id==='M05'?'M07':'M05',0,3,4);
        route(ally,[point(3,5)]);schedule(1,()=>stepElites([ally]));
      }
      if(t==='breakthrough'){
        target=point(4,5);state.round=2;
        state.royalMarks=[{...target,owner:'M02',round:2,side:0}];
      }
      if(t==='oath'){
        state.captains.splice(state.captains.indexOf(ally),1);
        target=ally=unit('M05',0,3,4);enemy=foe(4,4);
        ally.inheritedAt=state.round;ally.inheritedSpeed=20;
        schedule(1,()=>strike(enemy,ally));
      }
      if(t==='evade'){enemy=foe`);
  src=one(src,"if(!['aid','medic','workshop','root','resonance','cooperation'].includes(t))",`
      if(t==='succession'){
        // Mark the two actual steps, advance a round, then inherit on one step.
        ally=unit(actor.id==='M02'?'M01':'M02',0,3,6);
        route(ally,[point(3,5),point(3,4)]);
        schedule(.45,()=>stepElites([ally]));
        schedule(.92,()=>stepElites([ally]));
        schedule(1.45,()=>{
          FieldAbilities.emit('actionEnd',ally);
          state.round++;
          route(actor,[point(3,5)]);
          result='다음 라운드 · 선봉이 지나간 칸';
        });
        schedule(2.16,()=>stepElites([actor]));
      }
      if(!['succession','aid','medic','workshop','root','resonance','cooperation'].includes(t))`);
  src=one(src,'releaseAt=1.25;end=2.75;',`releaseAt=1.25;end=2.75;
      if(t==='succession'){releaseAt=2.48;end=3.95}`);
  src=one(src,"if(t==='cooperation'){",`if(t==='succession'){
      result='계승 · 속도 '+actor.spd+' → '+FieldAbilities.stat(actor,'spd');
      return;
    }
    if(t==='cooperation'){`);
  src=one(src,'if(metric?.absorbed)',`if(t==='standard'&&metric?.casts)notes.push('왕실 표식 설치');
    const knight=t==='standard'?ally:actor;
    if(Succession.speed(knight))notes.push(knight.name+' 속도 '+knight.spd+' → '+FieldAbilities.stat(knight,'spd'));
    if(metric?.absorbed)`);
  return src;
}
