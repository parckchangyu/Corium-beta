  // Reuse the isolated miniature and its fixed timestep. The sequence is a
  // choice of real immediate casts; no damage, shield or heal is scripted.
  function pairScenario(){
    // A tap can arrive before the isolated engine or its first model loads.
    const reverse=spec.reverse??(frameElement?.dataset.reverse==='1');
    const at=(when,u,p,id)=>schedule(when,()=>{
      const cast=FieldAbilities.playerSkill(0,u,p,id);
      result=FieldAbilities.skillFor(u,id).name+(cast?'':' · 대상 없음');
    });
    const place=(x,y)=>{actor.x=x;actor.y=y};
    let subject,shield=false;
    releaseAt=.4;end=2.35;
    customTrigger=()=>true;
    switch(actor.faction){
      case 'union':{
        state.teams[1]='black_comet';
        place(2,5);
        ally=unit('U05',0,3,4);target=subject=enemy=unit('B10',1,3,5);
        at(reverse?1.3:.5,actor,enemy,'FU01');
        at(reverse?.5:1.3,ally,enemy,'C01');
        break;
      }
      case 'black_comet':{
        place(1,5);
        ally=unit('B16',0,3,6);subject=enemy=unit('U10',1,4,5);target=point(3,5);
        at(reverse?.5:1.3,actor,enemy,'FB01');
        at(reverse?1.3:.5,ally,target,'SB02');
        break;
      }
      case 'astra':{
        place(2,6);
        ally=unit('A11',0,2,5);subject=unit('A02',0,4,5);subject.curhp-=145;
        target=point(2,5);
        at(.45,actor,target,'FA01');
        at(1.05,ally,reverse?actor:subject,'SA02');
        end=2.1;
        break;
      }
      case 'monarch':{
        place(4,4);
        ally=subject=unit('M06',0,2,5);
        const guard=unit('M01',0,3,6);
        target=point(4,5);
        at(.4,actor,target,'FM01');
        at(reverse?1.55:.95,ally,target,'C03');
        at(reverse?.95:1.55,guard,ally,'SM01');
        shield=true;end=2.65;
        break;
      }
      default:return false;
    }
    pairReading=()=>{
      const metric=shield?'보호막 '+number(subject.activeEffects?.shield?.strength||0):
        'HP '+number(subject.initialHP)+' → '+number(Math.max(0,hp(subject)));
      return (result?result+'　':'')+subject.name+' · '+metric;
    };
    return true;
  }
  let pairReading;
