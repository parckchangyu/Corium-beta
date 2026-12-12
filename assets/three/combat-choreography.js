// Presentation only. Each skill uses a hand-authored gather, release and
// follow-through pose. Angles in degrees: pitch, twist, lean, main & off-hand
// reach, shoulder spread, knee bend, head pitch. Preserve fused grips via arms.
export const SKILL_POSES=Object.freeze({
 C01:['hammer-drop',.28,[-12,-16, 5,-33,-11, 6, 6,-6],[16, 16,-8,-12,-13, 2,16,-4],[10,11,-4, 5, -5, 1,10,-6]],
 C02:['ground-pulse',.39,[-10,0, 0,-28,-28,15, 7,-7],[19,0,0, 8, 8,12,19,6],[11,0,0, 2, 2,19,13,4]],
 C03:['low-launch',.32,[18,-12,4,17,-17,4,17,-9],[16,11,-6,23,-24,7,9,-10],[4,7,-4,9,-8,9,11,-3]],
 C04:['shoulder-check',.25,[12,17,-7,-14,11,3,15,-4],[-3,-18,6,-30,-22,7,11,5],[6,-12,3,-18,-12,10,6,-1]],
 C05:['cinch',.35,[-4,-11,2,-14,-11,22,4,1],[6,9,-4,-29,-26,-4,8,-3],[-3,-5,3,-11,-12,-6,3,0]],
 C06:['palm-transfer',.50,[13,-6,1,3,-16,-2,9,8],[3,7,0,-12,-34,6,5,-2],[-3,4,1,-8,-23,12,1,-5]],
 C07:['unfold',.43,[9,4,-3,-9,-10,-6,11,4],[-8,-4,2,-27,-30,23,4,-7],[-3,-2,1,-19,-21,17,6,-2]],
 C08:['rally',.26,[5,11,-5,0,-16,3,8,6],[-13,-7,6,-48,-7,11,1,-10],[-6,-4,2,-34,6,14,4,-4]],
 C09:['slip-step',.48,[7,0,0,4,0,3,8,0],[16,-21,14,14,-17,5,16,-8],[9,13,-8,-19,15,12,11,-6]],
 FU01:['sight-lock',.45,[1,-14,5,-16,-9,0,5,-1],[5,8,-2,-35,-10,1,5,-3],[4,6,-1,-27,-5,1,4,-2]],
 FU02:['brace-formation',.55,[10,-7,0,-17,-11,-4,12,4],[6,0,0,-12,-12,25,16,-4],[4,0,0,-8,-8,21,12,-2]],
 FB01:['winch',.37,[5,-19,7,17,-24,8,10,-4],[12,17,-6,-32,-18,2,12,-5],[-14,-16,7,22,11,6,14,3]],
 FB02:['deck-toss',.30,[-9,-22,12,30,-24,13,11,-8],[15,21,-11,-40,15,7,13,-6],[11,17,-8,-13,11,6,10,2]],
 FA01:['sow',.56,[11,17,-7,8,-16,3,12,7],[-6,-12,4,-23,-28,17,4,-8],[-4,-5,2,-15,-24,23,2,-5]],
 FA02:['raise-roots',.40,[19,0,0,7,7,8,18,9],[-11,0,0,-42,-42,10,3,-10],[-6,0,0,-32,-32,14,2,-6]],
 SU01:['sky-command',.22,[-7,-6,3,-48,-7,9,4,-10],[10,12,-4,-25,-13,3,10,-2],[8,8,-2,-12,-7,4,7,2]],
 SU02:['recall',.40,[3,16,-3,-27,-9,13,6,0],[-5,-11,5,-17,-34,-4,8,-3],[6,-5,4,-6,-16,-5,8,4]],
 SB01:['engine-kick',.33,[16,5,7,-14,-18,-4,14,10],[-16,-7,-6,18,17,25,6,-12],[10,9,3,-6,5,17,11,-3]],
 SB02:['set-snare',.47,[12,-14,6,8,-11,6,16,9],[17,14,-8,-16,-6,2,19,5],[8,10,-5,-7,3,8,14,2]],
 SA01:['draw-breath',.50,[12,6,-2,-28,-19,14,9,3],[-8,-9,2,-24,-27,-5,4,-6],[-12,-3,2,-7,-8,-5,3,-8]],
 SA02:['cross-weave',.45,[3,-23,-9,-20,12,18,7,-2],[-5,24,9,7,-27,-3,8,1],[2,12,6,-14,-12,20,6,-2]]
});
export function poseSkill(key,casting,t,c,set){
 const data=SKILL_POSES[key];
 if(!data)return null;
 const [style,peak,load,fire,follow]=data;
 const smooth=v=>v*v*(3-2*v),q=casting?smooth(t):t<peak?smooth(t/peak):smooth((t-peak)/(1-peak));
 const v=casting?load.map(x=>x*q):t<peak?fire.map((x,i)=>x+(follow[i]-x)*q):follow.map(x=>x*(1-q));
 const [pitch,yaw,lean,main,off,spread,knee,nod]=v,kg=Math.sqrt(c.weight);
 const twist=yaw/kg;
 set('pelvis',pitch*.27,twist*.29,-lean*.26);
 set('chest',pitch/kg,twist,lean);
 set('head',nod,-twist*.38,-lean*.28);
 for(const [side,reach,sign,grip] of [['right',main,1,c.arms[0]],['left',off,-1,c.arms[1]]]){
   set(side+'_upper_arm',reach*grip,twist*.23*grip,sign*spread*grip);
   set(side+'_forearm',Math.min(0,reach*.37)*grip);
   const bend=knee*(.78+sign*lean*.012);
   set(side+'_thigh',-bend);set(side+'_shin',bend*1.55);set(side+'_foot',-bend*.55);
 }
 return style;
}

// Three separate gestures each with their own contact angles, recovery,
// guard, weight and stride. Never use a unit ID hash to pick a gesture.
const profiles={
 // Motion, lead pitch/yaw/lean/reach, mass, stride, three rhythm accents.
 B01:['dock-clamp', 14,-15, 7,-23,1.34,.79,'crush','drag','lock'],
 B02:['chain-swing', 9, 23,-7,-30,1.17,.91,'loop','fling','snap'],
 B03:['vent-brace',-10,-8, 6,-12,1.26,.82,'vent','belch','blowback'],
 B04:['jaw-roar', -9,16, 4,-19,1.15,.86,'drum','shout','stomp'],
 B05:['rivet-drive',13,14,-5,-29,1.08,.98,'ram','hook','buckle'],
 B06:['shear-slice',8,-23,10,-35,.76,1.16,'snip','cross','carve'],
 B07:['stilt-lunge',16,10,-8,-20,.81,1.18,'spring','stab','vault'],
 B08:['piston-box',12,21,-8,-28,1.03,1.12,'jab','cross','uppercut'],
 B09:['knee-lock',-8,4,2,-13,1.12,.82,'align','check','vent'],
 B10:['short-kick',-13,-14,5,-17,1.11,.93,'left','right','brace'],
 B11:['deck-mortar',-16,7,-5,-10,1.29,.78,'arc','lift','plunge'],
 B12:['coil-jolt',-7,15,-6,-25,.89,1.02,'lead','pulse','ground'],
 B13:['hook-haul',-12,-21,7,-18,1.09,.89,'snag','jerk','heave'],
 B14:['spring-flick',9,11,7,-23,.73,1.19,'pitch','flip','skip'],
 B15:['relay-snap',5,-16,-6,-16,.82,1.06,'point','jam','cut'],
 B16:['wrist-feint',-6,18,7,-14,.92,.96,'peek','twist','snap'],
 B17:['yard-fix',8,-9,-5,-20,1.02,.83,'tap','patch','seal'],
 B18:['pump-stroke',-5,13,-7,-17,.96,.99,'dose','flush','pump'],
 B19:['terminal-flick',6,14,6,-22,.8,1.12,'link','short','unplug'],
 B20:['cell-surge',-9,-12,4,-19,1.13,.85,'prime','spark','bleed'],
 A01:['heartwood',11,9,-4,-14,1.36,.78,'root','ward','cradle'],
 A02:['crescent-brace',7,-17,6,-18,1.06,.91,'fold','parry','part'],
 A03:['ring-channel',-7,6,-3,-18,1.16,.86,'tune','hum','refract'],
 A04:['knot-fall',16,19,-8,-33,1.23,.89,'rise','fall','turn'],
 A05:['twin-leaves',7,24,-11,-32,.74,1.20,'split','scissor','flutter'],
 A06:['willow-thrust',17,-12,4,-24,.92,1.09,'extend','sweep','flick'],
 A07:['heart-knot',12,-19,6,-26,1.21,.95,'palm','press','clap'],
 A08:['half-moon',10,26,-7,-27,1.08,1.03,'reap','circle','cleave'],
 A09:['dawn-draw',-4,-14,3,-13,.93,.97,'draw','loose','echo'],
 A10:['bough-recoil',-14,8,4,-14,1.28,.84,'brace','swell','break'],
 A11:['halo-throw',6,22,-8,-26,.77,1.15,'spin','skim','cast'],
 A12:['iris-focus',-6,-8,2,-20,.97,.96,'gaze','focus','bloom'],
 A13:['root-lash',9,-18,7,-25,1.03,.93,'whip','tangle','wind'],
 A14:['prism-fan',-5,19,-6,-17,.83,1.04,'bend','split','reflect'],
 A15:['tuning-ring',7,12,-3,-15,1.19,.88,'chime','echo','mute'],
 A16:['fork-weave',5,-23,-5,-24,.86,1.11,'cross','part','join'],
 A17:['bud-release',-4,10,5,-16,.94,.95,'cup','unfurl','soar'],
 A18:['lattice',8,-12,4,-17,1.18,.88,'thread','knot','bind'],
 A19:['reed-song',-3,13,-4,-13,.75,1.10,'trill','sustain','rest'],
 A20:['crown-conduct',6,-15,3,-24,1.02,.93,'lead','sweep','close']
};
export const FIELD_MOTION=Object.freeze(Object.fromEntries(Object.entries(profiles).map(([id,row])=>{
 const [style,x,y,z,r,weight,stride,...variants]=row;
 const paired=['B06','B08','B10','A02','A05','A07','A16','A20'].includes(id);
 const beats=[[x,y,z,r],[x*.77,-y*.85,-z*.65,paired?-r:r*.66],[x*1.27,y*.43,-z,r*1.1]];
 const arms=paired?[.95,.90]:Math.abs(y)<10?[.45,.35]:[.82,.5];
 return [id,{style,variants,beats,arms,weight,stride,guard:[6*weight,-y*.35,z*.5],skill:'drive',contact:.42}];
})));
