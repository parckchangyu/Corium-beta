// Signature choreography for the live 80. Sample the original simulation time,
// never advance a second action clock. Angles in degrees, travel in centimetres.
//            action, chassis pitch, coil, through, main/off arm at contact,
//            hand separation, knee load, step, time to arrest (fraction).
globalThis.CoriumCombatMotion=(()=>{
  'use strict';
  const score={
    U01:['wall',12,  9,-10,-67,-61,38,24, 2,.43], // 방패 전개
    U02:['cover',18,-18,16,-73,-46,16,23, 8,.31],
    U03:['sweep',15,-33,39,-62,-38,24,25, 6,.32],
    U04:['wall', 7, 16, -6,-47,-77,46,29, 0,.46],
    U05:['bash',19,-25,22,-91,-34, 9,32, 9,.26],
    U06:['cross',13,-42,37,-84,-77,49,24, 7,.40], // 교차 발도
    U07:['maul',29,-14,12,-54,-40,13,39, 6,.38],
    U08:['thrust',21,-24,15,-86,-64, 7,21,11,.25],
    U09:['sight', 6,-11, -4,-73,-60, 4,23, 1,.27],
    U10:['barrage',13,16,-16,-67,-59,17,31,0,.37],
    U11:['fan',11,-26,28,-62,-49,14,24, 1,.35],
    U12:['sight',10,-21,-12,-79,-66,3,31, 1,.31],
    U13:['double',-4,-22,27,-78,-58,18,24,-7,.40],
    U14:['cover', 9,  7, -8,-49,-55,25,27, 3,.47],
    U15:['jam', -6, 23,-21,-43,-95,28,13,-1,.44],
    U16:['snare',18, 25,-13,-66,-58,20,28, 5,.36],
    U17:['mend',15,-14,  6,-42,-68, 7,32, 2,.50],
    U18:['bash',14, -8,18,-58,-62,24,36, 7,.31],
    U19:['mend', 8,-18, 17,-56,-41,35,25, 0,.52],
    U20:['signal',-9,12, -5,-98,-22,19,16, 5,.47],
    B01:['lock',19, 17,-12,-38,-51,-7,37,-1,.37],
    B02:['rush',24,-39,23,-72, 12,12,33,10,.25],
    B03:['vent',-17,26,-28,-32,-38,62,25,-2,.43],
    B04:['maul',18,-36,28,-63,  4,17,28, 8,.27],
    B05:['bash',22, 24,-25,-84,-33,13,27, 9,.23],
    B06:['shear',18,-28,26,-80,-73, 6,26, 6,.28],
    B07:['hook',-13,32,-29,-51,-66,15,34,-8,.34],
    B08:['rush',32,-15,13,-38, 16,24,32,12,.31],
    B09:['sight',14,-13,  7,-71,-59, 6,17, 1,.25],
    B10:['fan', -7, 24,-21,-82,-72,36,26,-4,.28],
    B11:['lob',-12,-19, 11,-89,-63,14,35,-6,.35],
    B12:['arc',-11,-24, 27,-81,-58,32,25, 2,.40],
    B13:['hook',-19,-39,32,-48,-26,23,29,-9,.38],
    B14:['snare',28,-27,18,-43,-34,29,38, 6,.32],
    B15:['draw',-14,-22,26,-61,-57,-9,19,-5,.46],
    B16:['thrust',25,31,-27,-72,11, 8,26,12,.21],
    B17:['mend',21, 13,-18,-39,-59,16,36, 4,.42],
    B18:['snare', 9,-31,16,-80,-31,27,27, 3,.37],
    B19:['jam',11,  14,-24,-76,-58, 4,22, 3,.28],
    B20:['signal',8, -8,16,-51,-94,17,23, 4,.37],
    A01:['root',19,-13, 8,-43,-57,41,36, 0,.55],
    A02:['sweep',-4,-39,44,-72,-39,44,24, 3,.41],
    A03:['bloom',-14,21,-14,-103,-85,35,16,-2,.57],
    A04:['maul',23, 25,-18,-61,-38,17,36, 8,.37],
    A05:['echo',14,-36,38,-75,-69,27,24, 6,.44],
    A06:['thrust',12,17,-21,-77,-48,28,32,7,.38],
    A07:['triple',18,-32,29,-77,-36,17,24,7,.49],
    A08:['bloom',-8, -14,16,-70,-94,41,15,1,.52],
    A09:['bow',-6,-38,-17,-83,-74, 4,17,-1,.29],
    A10:['lob',-8, -7,  9,-92,-67,27,31,-5,.41],
    A11:['spin', 9, 43,-51,-78,-61,47,28, 2,.45],
    A12:['bow', 8, 32, 14,-70,-67,12,24, 3,.35],
    A13:['root',27,18,-11,-52,-47,30,32, 4,.41],
    A14:['weave',-6,-12,22,-78,-79,18,14,1,.54],
    A15:['draw',-9, 34,-27,-57,-72,22,26,-4,.51],
    A16:['double',10,27,-26,-81,-41,19,16,3,.39],
    A17:['bloom',-12, 6,-5,-79,-75,56,21,0,.50],
    A18:['weave', 6, 23,-24,-57,-71,13,25,1,.49],
    A19:['root',11,-27,31,-66,-40,38,24, 5,.55],
    A20:['signal',-17,-9,6,-110,-88,46,15,0,.56],
    M01:['cover',12,16,-18,-69,-57,21,23, 8,.34],
    M02:['signal',-7,-18,12,-85,-95,24,19, 6,.45],
    M03:['wall',-5,  5, -4,-63,-65,61,25,0,.49],
    M04:['weave', 3,25,-25,-69,-69,33,19,1,.40],
    M05:['rush',23,-16,13,-85,-56,7,26,12,.23],
    M06:['drawcut',14,-37,43,-83,-32,25,27,10,.29],
    M07:['spin',15, -51,55,-71,-24,53,28, 7,.39],
    M08:['duel',20,  34,-32,-83,-19,12,23, 9,.22],
    M09:['maul',21, -24, 19,-70,-51,17,34,11,.30],
    M10:['vent',-14,-11,12,-43,-50,57,31,1,.34],
    M11:['crescent',-8,45,-42,-96, 3,36,29,-7,.35],
    M12:['sight',-5,10,-7,-68,-42,12,25,-6,.24],
    M13:['double',11,-21,21,-75,-77,23,27,0,.33],
    M14:['wall',15,26,-24,-86,-67, 9,27,4,.37],
    M15:['sweep',12,-38,41,-53,-49,40,32,1,.33],
    M16:['snare', 6,31,-32,-68,-64,39,23,0,.41],
    M17:['shutter',-7,-24,21,-59,-56,23,24,-1,.48],
    M18:['jam', -4, -8,12,-64,-87,19,27,-2,.32],
    M19:['mend', 5, 19,-11,-67,-74,25,18,5,.46],
    M20:['cover', 3,-24,27,-72,-70,44,21,3,.44]
  };
  const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>clamp(t)**2*(3-2*clamp(t));
  const mix=(a,b,t)=>a+(b-a)*ease(t);
  const locked=new Set(['U07','U10','U11','U12','U14']);
  const aimed=new Set(['sight','barrage','fan','double','bow','lob']);
  const slices=new Set(['sweep','cross','echo','spin','drawcut','duel','crescent','shear']);
  const wards=new Set(['wall','cover','root','lock']);
  const gestures=new Set(['mend','weave','bloom','signal']);
  function pose(key,cast,t,rig,set,shift){
    if(key?.[0]!=='P')return;
    const id=key.slice(1),line=score[id],fit=globalThis.CoriumChoreography?.[id];
    if(!line||!fit)return;
    const [style,lean,coil,through,arm,off,wide,bend,advance,arrest]=line;
    const swipe=slices.has(style),heavy=style==='maul',aim=aimed.has(style);
    const back=style==='hook'||style==='draw',high=style==='bloom'||style==='signal';
    const hand=fit.hand,join=locked.has(id),multi=style==='cross'||style==='double'||style==='echo';
    // Wind the hips before the shoulders and hands. Offsetting the apex,
    // rather than delaying the start, keeps every link moving on contact.
    const ward=wards.has(style),guide=gestures.has(style);
    const servo=fit.faction==='monarch',soft=fit.faction==='astra';
    const beat=.52+.018*(fit.period-4)+(heavy?.054:aim?-.051:ward?.029:0);
    const spring=servo?.014:ward?.029:soft?.078:.055;
    const track=(a,b,c,lag=0)=>{
      const top=beat+lag,stop=arrest+lag;
      if(cast&&t<top)return mix(0,a,t/top);
      if(!cast&&t>=stop){
        const settle=stop+(1-stop)*.77;
        return t<settle?mix(c,-spring*c,(t-stop)/(settle-stop)):mix(-spring*c,0,(t-settle)/(1-settle));
      }
      // Cubic Hermite, a shared bounded tangent at the release key.
      // A change of direction comes to rest, a cut carries through.
      const into=(b-a)/(1-top),out=(c-b)/stop;
      const velocity=into*out>0?1.8*into*out/(into+out):0;
      const q=clamp(cast?(t-top)/(1-top):t/stop);
      return cast?mix(a,b,q)-velocity*(1-top)*q*q*(1-q):
        mix(b,c,q)+velocity*stop*q*(1-q)*(1-q);
    };
    const pulse=(start,top,end)=>cast?0:ease((t-start)/(top-start))*(1-ease((t-top)/(end-top)));
    const second=multi?pulse(.05,.31,.63):0;
    const burst=(style==='triple'||style==='barrage'||style==='shutter')?pulse(.01,.16,.3)-pulse(.21,.37,.59):0;
    const rebound=(aim?pulse(0,.1,.32):0)*(style==='bow'?3:8);
    const weight=track(1,1,.85),load=track(bend*.72,bend,bend*.67);
    const pitch=track(heavy?-19:high?18:back?22:aim?7:-lean*.45,lean,lean*.64,.025)-rebound;
    const turn=track(coil,through*.54,through,.035)-second*through*1.6+burst*21;
    const bank=track(-coil*.29,through*.19,through*.22,.04)-second*through*.43;
    const step=track(back?6:-advance*.43,advance,advance*.47);
    // The shield closes into the rear knee. A guiding arm rises from the
    // opposite hip. Long cuts carry the shoulder past a decelerating hip.
    const resist=ward?pulse(0,.18,.6):0;
    const reach=guide?track(-.57,.81,1):0;
    const axis=swipe?track(-5,4,-2):0;
    const transfer=hand*(4*resist-5*reach+axis);
    shift([.0009*turn+.003*transfer,.01*step-.021*resist+.012*reach]);
    set('pelvis',pitch*.29+3*resist-2*reach,turn*.37+hand*axis,bank*.24+transfer);
    set('chest',pitch*.71-7*resist-3*reach,turn*.63-hand*axis,bank*.76-.83*transfer);
    set('head',-pitch*.68,-turn*(aim?.86:.57),-bank*.64);
    for(const s of [-1,1]){
      const main=s===hand,label=s===1?'left_':'right_',drive=main?arm:off;
      const w=(rig.arms?.[s===1?1:0]===0||join)?.28:1;
      const spread=track(style==='shear'?58:style==='cross'?-14:back?34:wide*.39,
        wide,wide*(swipe?1.05:.71),.058)-second*wide*1.22;
      const lift=heavy?-117:back?-88:swipe?(style==='crescent'?18:-61):aim?drive*.96:drive*.45;
      const sweep=swipe?(main?1:-.73)*track(-36,13,32,.06)-second*41:0;
      const push=track(lift,drive,drive*(high?.92:swipe?.74:.62),.058)+
        (main?1:-1)*(burst*23+second*15)+rebound;
      const fold=(main?1:.6)*resist;
      const flex=track(style==='bow'&&!main?-67:-37,back?-51:-12,heavy?-9:-28,.085)
        -11*fold+(main?6:-10)*reach;
      set(label+'upper_arm',w*push,w*(sweep+s*spread*.16),s*w*spread);
      set(label+'forearm',flex*w,w*s*(style==='weave'?turn*.59:spread*.12),w*bank*.39);
      set(label+'hand',w*(track(9,-10,6,.10)+9*reach),w*sweep*.31,w*s*(spread*.28+13*reach));
      const knee=load*(main?1:.74)+(main?1:6)*resist;
      const stride=(main?1:-1)*step*1.58,open=s*weight*(swipe?7:4);
      set(label+'thigh',-knee-stride,-open*.62,open);
      set(label+'shin',knee*1.78,0,0);
      set(label+'foot',stride-.78*knee,0,-open);
    }
    return id+'/'+style;
  }
  function grip(plan,key,cast,t){
    const d=plan.delivery,line=score[key?.slice(1)];
    if(!d||!line||!key.startsWith('P'))return;
    const id=key.slice(1),style=line[0];
    // Two-handed sights keep their original grip solver. An edged weapon
    // follows the authored wrist arc even if the target began two cells away.
    d.aim=aimed.has(style);
    d.drive=cast?ease((t-.58)/.42):1-ease((t-.12)/.60);
    if(d.aim)d.kick=cast?0:Math.sin(Math.PI*clamp(t/.37));
    else if(!locked.has(id))d.e*=slices.has(style)?.12:style==='thrust'?.38:.49;
  }
  return {pose,grip};
})();
