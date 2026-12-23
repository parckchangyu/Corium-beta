// Pitch, yaw, bank, main/off shoulder, spread, leg load, head tilt.
// The visual phrases are sampled on the real cast/release clocks. A cue
// never schedules a second attack. All seven common actions use one rig-space
// score regardless of faction, with grip locks for welded props.
export const SKILL_POSES=Object.freeze({
 "FU03":["split-aim",0.28,[6,-18,4,-72,-51,12,11,3],[12,8,-5,-88,-66,7,17,-4],[-4,16,-4,-52,-34,3,8,3]],"FU04":["haul-to-cover",0.42,[5,-20,6,-34,-67,3,19,-3],[17,12,-7,-77,-64,-3,16,-9],[-16,-21,4,-6,-34,-9,35,9]],"FU05":["high-lob",0.26,[-12,-33,8,-111,-24,28,25,2],[19,15,-8,-58,-26,8,13,-11],[13,26,-11,-13,14,-8,22,-9]],"FB03":["snatch-and-slip",0.33,[9,-32,8,-17,-46,-8,23,-4],[24,16,-12,-92,-14,22,33,-13],[-17,-37,15,-41,-53,-12,19,6]],"FB05":["tar-pitch",0.35,[16,26,-9,32,-33,11,26,-9],[8,-24,9,-72,5,18,14,-4],[-8,-31,5,-58,-27,-4,22,6]],"FB04":["strip",0.24,[-11,24,-6,-98,-46,15,20,-8],[21,-21,8,-74,-38,-5,32,-13],[6,-31,9,-14,-68,9,16,-4]],"FA03":["dewfall",0.42,[-7,-9,-4,-104,-90,31,12,-8],[7,6,2,-59,-68,42,18,3],[12,9,4,-32,-43,11,10,6]],"FA04":["offer",0.36,[16,6,6,-43,-47,-13,21,7],[-14,-8,-3,-78,-79,55,8,-11],[7,3,5,-34,-37,24,12,4]],"FA05":["seed-barbs",0.37,[-5,-14,6,-64,-42,14,7,-4],[26,6,-4,-21,-10,0,32,9],[9,14,-7,-44,-20,20,14,-1]],"FM05":["counter-thrust",0.39,[18,24,-6,-18,-63,9,32,6],[14,-28,11,-98,13,17,21,-6],[-11,-14,6,-44,-25,34,22,-5]],"FM03":["decree",0.38,[-5,-17,5,-118,-23,11,15,-8],[10,8,-5,-82,-42,12,16,-5],[3,2,1,-49,-33,6,7,0]],"FM04":["engrave",0.26,[-13,-32,7,-102,-49,18,27,-7],[24,22,-8,-81,-35,8,31,-13],[13,33,-7,-24,-48,19,21,-6]],
 C01:['hammer-drop',.22,[-16,-26, 10,-126,-58, 15,32,-8],[21, 17,-10,-104,-29, 10,32,-14],[28, 26,-8,-45, 7, 8,25,-15]],
 C03:['low-launch',.29,[ 24,-20,  6, 30,-53, 10,34,-15],[26, 13, -9, 32,-56,13,16,-15],[12,-18,  8,-43, 13, 9,25, -7]],
 C04:['shoulder-check',.19,[14, 33, -8,-24,-37,-10,31,-6],[16,-31, 9,-42,-70,12,21,-11],[6,-21,6,-25,-40,21,26,-5]],
 C05:['cinch',.37,[-6,-17,3,-41,-45, 50, 9, -4],[13,11,-5,-61,-64,-19,23,-8],[-16,-8, 4, -8,-12, -5,28, 8]],
 C07:['unfold',.44,[16, 6, -5,-33,-37,-21,32,8],[-11,-4, 2,-53,-56,52, 7,-9],[-4,-2,1,-26,-31,39,14,-4]],
 C08:['rally',.27,[18, 16,-8,14,-13, 5,34,10],[-18,-14, 7,-115, 11,18,4,-13],[-8,-8,6,-70,16,28,12,-6]],
 C09:['slip-step',.42,[0,0,0,0,0,0,0,0],[22,-34,23,21,-41,8,30,-15],[10,23,-16,-41,24,19,20,-8]],
 FU01:['sight-lock',.40,[ 6,-23,7,-26,-51,-9,18,-5],[10,-5,2,-83,-18,3,19,-7],[5,9,-3,-57,-8,7,16,-4]],
 FU02:['brace-formation',.48,[14, 0,0,-34,-31,-15,34,5],[10,0,0,-12,-12,54,29,-6],[5,0,0,-8,-8,32,24,-4]],
 FB01:['winch',.39,[6,-32,11,27,-46,10,18,-7],[21,21,-15,-79,18,7,14,-12],[-22,-31,10,15,-36,13,31,11]],
 FB02:['deck-toss',.29,[-15,-37,17,48,-48,25,23,-9],[24,29,-13,-68,18,8,15,-13],[22,34,-6,-14,19,7,18,-12]],
 FA01:['sow',.54,[19,24,-13,8,-29,4,25,9],[-10,-17,7,-48,-52,32,7,-11],[-6,-21,9,-21,-25,46,11,-7]],
 FA02:['raise-roots',.39,[28,0,0,-8,-8,8,32,16],[-18,0,0,-99,-99,16,5,-15],[-8,0,0,-58,-58,31,10,-9]],
 SU01:['sky-command',.23,[-11,-12,5,-120,-12,12,6,-15],[14,21,-12,-62,9,8,23,-9],[10,17,-4,-15,0,7,14,-7]],
 SU02:['recall',.44,[6,23,-6,-44,-16,24,9,1],[-9,-19,8,-10,-69,10,20,6],[11,-12,3,-28,-36,-14,24,-5]],
 SB01:['engine-kick',.30,[23,9,7,-12,-23,-7,29,12],[-23,-13,-8,26,28,39,7,-14],[17,13,9,-12,12,25,28,-11]],
 SB02:['set-snare',.46,[16,-23,10,12,-29,6,29,14],[29,14,-12,-30,-13,7,36,14],[13,9,2,-8,9,9,25,-7]],
 SA01:['draw-breath',.47,[16,11,-5,-49,-53,15,16,8],[-13,-12,5,-40,-45,-12,11,-9],[-18,-5,4,-9,-11,-6,6,-12]],
 SA02:['cross-weave',.43,[5,-38,-14,-42,17,32,13,6],[-8,36,12,16,-48,-6,9,-8],[5,22,7,-19,-32,27,18,-4]],
 FM01:['plant-standard',.30,[-10,-18,6,-108,-30,6,12,-14],[19,9,-9,-29,-38,11,31,-8],[10,4,0,-28,-16,6,23,-8]],
 FM02:['successor-drive',.33,[23,22,-7,-34,26,8,35,-12],[21,-18,6,-74,16,6,17,-14],[9,11,-3,-28,-18,16,29,-7]],
 SM01:['oath-salute',.48,[9,13,-3,-22,-31,-17,23,11],[-4,-16,3,-21,-71,21,13,-5],[4,-13,1,-17,-43,9,18,-2]],
 SM02:['toll',.31,[-14,0,0,-81,-81,32,10,-12],[22,0,0,-36,-36,-14,35,7],[11,0,0,7,7,38,24,-8]]
});
// Sagittal travel in cm, lateral cut in cm and front shin angle at the three beats.
const base={
 "FU03":[[-2,-4,2],[5,1,9],[0,2,6]],"FU04":[[-3,-3,-7],[7,1,16],[-8,-1,-13]],"FU05":[[-6,-3,-11],[7,4,16],[3,5,8]],"FB05":[[-5,4,-5],[8,-4,15],[1,-2,2]],"FA05":[[1,-2,5],[7,2,13],[1,3,7]],"FM05":[[4,-5,8],[-6,4,13],[-2,1,-12]],"FB03":[[-4,-2,-7],[8,3,16],[-8,-4,-14]],"FB04":[[-3,3,-8],[9,-3,16],[4,-4,10]],"FA03":[[-2,-2,-4],[3,2,5],[3,1,7]],"FA04":[[3,1,7],[-4,0,-6],[0,0,2]],"FM03":[[-2,-1,-2],[5,3,9],[2,2,4]],"FM04":[[-7,-3,-10],[11,4,19],[6,5,12]],
 C01:[[-6,-3,-9],[10,3,19],[6,4,14]],C03:[[-5,-2,-10],[10,1,16],[3,-1,-12]],
 C04:[[-6,4,-12],[11,-3,18],[4,-1,11]],C05:[[3,0,8],[7,1,16],[-7,-2,-11]],
 C07:[[-2,0,2],[1,0,0],[0,0,0]],C08:[[-4,-2,-7],[3,2,8],[1,1,6]],
 C09:[[0,0,0],[-5,5,17],[2,-5,-14]],
 FU01:[[0,-3,5],[4,2,8],[2,2,7]],FU02:[[0,0,1],[-2,0,1],[-1,0,0]],
 FB01:[[-5,-4,-8],[9,4,18],[-9,-3,-13]],FB02:[[-7,-3,-9],[8,4,16],[4,3,11]],
 FA01:[[3,4,8],[0,-2,1],[-1,-4,-5]],FA02:[[5,0,0],[-3,0,0],[0,0,0]],
 SU01:[[-3,2,-5],[6,-1,12],[3,0,8]],SU02:[[2,3,7],[-5,-2,-8],[4,0,9]],
 SB01:[[3,2,5],[-6,-3,-9],[5,3,10]],SB02:[[4,-3,12],[8,3,15],[2,0,6]],
 SA01:[[6,0,9],[-5,-2,-8],[-3,0,-5]],SA02:[[1,-5,-8],[1,5,11],[0,2,5]],
 FM01:[[-4,-1,-6],[6,2,13],[3,0,7]],FM02:[[-6,3,-12],[10,-3,19],[3,0,-8]],
 SM01:[[-2,0,-4],[2,-2,6],[0,0,4]],SM02:[[-3,0,0],[5,0,1],[2,0,0]]
};
const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
const lerp=(a,b,t)=>a+(b-a)*ease(t);
export function poseSkill(key,casting,t,c,set,shift=()=>{}){
 const data=SKILL_POSES[key];
 if(!data)return null;
 const [style,peak,load,fire,follow]=data;
 // Hips initiate the load. The shoulders pass through it, then wrists finish
 // the phrase. Contact is read directly from the release, even at low FPS.
 function track(a,b,d,lag=0){
   if(casting){
     const q=(t-lag)/(1-lag);
     return q<.78?lerp(0,a,q/.78):lerp(a,b,.83*(q-.78)/.22);
   }
   const p=peak+lag*.46;
   if(t<=p)return lerp(b,d,(t-.045)/(p-.045));
   const arrest=p+(1-p)*.72;
   return t<arrest?lerp(d,-.09*d,(t-p)/(arrest-p)):lerp(-.09*d,0,(t-arrest)/(1-arrest));
 }
 const [pitch,yaw,bank,right,left,spread,bend,nod]=load.map((v,i)=>track(v,fire[i],follow[i],[.03,.03,.04,.09,.09,.10,0,.13][i]));
 const [z,x,step]=base[key][0].map((v,i)=>track(v,base[key][1][i],base[key][2][i]));
 shift([x*.01,z*.01]);
 set('pelvis',pitch*.29,yaw*.35,-bank*.23);
 set('chest',pitch*.86,yaw*.76,bank);
 set('head',nod,-yaw*.54,-bank*.36);
 for(const [side,reach,sign,g] of [['right',right,1,c.arms[0]],['left',left,-1,c.arms[1]]]){
   const grip=g===0?.42:.88;
   const fold=track(-28,-9,-24,.12);
   const elbow=key==='C05'?track(-8,-3,-57,.12):key==='SM01'&&sign===1?track(-56,-48,-47,.12):fold;
   set(side+'_upper_arm',reach*grip,(yaw*.32+spread*sign*.17)*grip,sign*spread*grip);
   set(side+'_forearm',elbow*grip,sign*spread*.14*grip,sign*bank*.27*grip);
   set(side+'_hand',track(6,-9,8,.14)*grip,0,sign*spread*.21*grip);
   const moving=key==='SA02'||key==='FB03'||key==='FM05';
   const brace=moving?(casting?ease(t/.68)*9:11*ease((t-.35)/.26)*(1-ease((t-.61)/.24))):0;
   const knee=bend*(.87+sign*.12)+brace*(sign>0?1.16:.81);
   set(side+'_thigh',-knee-sign*step,0,-bank*.19);
   set(side+'_shin',knee*1.79);
   set(side+'_foot',-.79*knee+sign*step,0,bank*.19);
 }
 return style;
}

// Advance once per performed skill on this rig. A delayed release closes
// its cast, even if the legs have changed from walking to planted.
export function skillTake(memory,motion){
 const {skillId:key,startedAt:at,name}=motion;
 if(!Number.isFinite(at)||!Object.hasOwn(SKILL_POSES,key)||key==='C09')return;
 const takes=memory.skillTakes??=new Map(),last=takes.get(key);
 if(last&&last.at===at)return last.index;
 const release=last?.casting&&name==='skill'&&at>=last.at&&at-last.at<1;
 const index=!last||at<last.at?0:release?last.index:(last.index+1)%4;
 takes.set(key,{index,at,casting:name==='cast'});
 return index;
}

// Caster accents in local degrees. Columns are the preparation peak, the
// release peak, the catch, then trunk pitch/turn/bank and the gaze target.
// C09 has no cast. Its landing is sampled with the slip step in finishMotion.
const accents={
 "FU03":[0.54,0.12,0.46,7,11,-4,6,2],"FU04":[0.46,0.34,0.59,-11,-9,5,6,-4],"FU05":[0.53,0.21,0.6,7,11,3,-9,-2],"FB05":[0.58,0.23,0.64,-5,-13,-6,-4,4],"FA05":[0.71,0.18,0.58,10,6,-4,12,-3],"FM05":[0.49,0.11,0.46,-8,16,-6,4,-7],"FB03":[0.54,0.18,0.61,-13,21,-5,-6,8],"FB04":[0.48,0.16,0.53,16,-14,7,7,-6],"FA03":[0.45,0.28,0.63,6,6,3,-9,3],"FA04":[0.68,0.25,0.62,-14,-8,2,-8,-5],"FM03":[0.63,0.21,0.64,9,8,-6,5,0],"FM04":[0.51,0.14,0.48,14,15,-4,8,2],
 C01:[.64,.16,.50, 11,  7,-3,  6, 0], // wind back, drive down, lift the chin
 C03:[.47,.12,.44, -8,  5,-6, -4, 4], // stay low through launch, rise to brake
 C04:[.56,.21,.47,  6,-11, 4,  3, 5],
 C05:[.46,.36,.67, -8,  6, 3,  5, 0],
 C07:[.59,.26,.64, -7, -4,-2, -4, 8],
 C08:[.66,.15,.46,-10,  5, 4, -9, 0],
 // Union checks the marked line, flank, sky and returning ally.
 FU01:[.32,.14,.60,  5, -9, 3,  2, 8],
 FU02:[.40,.24,.69,  7,  5, 4,  3,15],
 SU01:[.51,.16,.54,  9,  8, 2,-15,-3],
 SU02:[.42,.30,.71, -5,-14, 4,  4,12],
 // The winch catches the returned load. The throw carries past the hand.
 FB01:[.64,.42,.69,-12, -9, 5,  5, 4],
 FB02:[.59,.19,.53,  8, 12,-7, -7, 6],
 SB01:[.62,.12,.40,-11,  5, 7, -6, 0],
 SB02:[.49,.28,.65,  7, -6, 4, 14,-7],
 // Astra follows the rising or crossing gesture back to centre.
 FA01:[.54,.38,.72, -5, -9, 5,  9, 8],
 FA02:[.68,.30,.65,-11,  3,-2,-11, 0],
 SA01:[.45,.44,.74, -9,  7, 3,  5,-5],
 SA02:[.56,.32,.64, -3, 14, 6,  0,13],
 // Monarch settles the chassis, then locks the optics.
 FM01:[.63,.17,.51, 10, -5, 2, 10, 3],
 FM02:[.50,.12,.47, -6, -9,-4, -3, 6],
 SM01:[.38,.24,.68,  6, 10, 2,  7,10],
 SM02:[.69,.14,.42, 12,  2, 0,  8, 0]
};
const timing=[0,.045,-.035,.075];
function accentSkill(d,c,index,chest,head){
 const {key,casting,t,hand,family}=d;
 const score=accents[key];
 if(!score)return;
 const [gather,release,catchAt,pitch,turn,roll,look,scan]=score;
 const heavy=family==='heavy'||family==='hammer'||family==='shield';
 const extended=family==='bow'||family==='rifle'||family==='staff'||family==='pole';
 const lag=timing[index]+(heavy?.034:extended?.016:0)+.04*(c.weight-1);
 const peak=(casting?gather:release)+lag*.6;
 const stop=casting?1:catchAt+lag;
 // Keep the exact cast seam and release frame. Only the head leads during
 // preparation. The torso catches the load before the look settles.
 const lead=ease(t/(peak*.66))*(1-ease((t-peak)/(stop-peak)));
 const swing=ease(t/peak)*(1-ease((t-peak)/(stop-peak)));
 const rebound=casting?0:ease((t-peak)/(stop-peak))*(1-ease((t-stop)/(.98-stop)));
 const weight=(d.brace?.55:1)/Math.sqrt(c.weight);
 const reboundScale=key[1]==='B'?.71:key[1]==='A'?.32:.48;
 const travel=weight*(casting?-.79*swing:swing-reboundScale*rebound);
 const bend=pitch*travel,twist=hand*turn*travel*(extended?.70:1),bank=hand*roll*travel*(heavy?.62:1);
 chest[0]+=bend;chest[1]+=twist;chest[2]+=bank;
 const focus=weight*(casting?lead:(key[1]==='M'?.6*rebound:.33*lead-.46*rebound));
 head[0]+=look*focus-.72*bend;
 head[1]+=hand*scan*focus-.78*twist;
 head[2]-=.67*bank;
}

// Keep the authored action, stance and exact contact. Vary the shoulder
// lead, height and settling beat. Guard and hit responses still own the feet.
export function phraseSkill(plan,index,c){
 const d=plan.delivery;
 if(index==null||!d?.skill)return;
 plan.variation=index;
 const protecting=['C07','FU02','SM01','FA01','FA02'].includes(d.key);
 const [lean,turn,bank,recover]=[
   [3,5,-2,.37],[-5,-13,6,.51],[9,3,-5,.33],[-3,14,5,.60]
 ][index];
 const load=d.casting?ease(d.t/.78):1-ease((d.t-.085)/recover);
 const catchUp=d.casting?0:ease((d.t-.08)/recover)*(1-ease((d.t-recover-.08)/.29));
 const size=protecting?1:.71;
 const pitch=(lean*load+(protecting?6:-4)*catchUp)*size;
 const twist=turn*d.hand*(load-.52*catchUp)*size;
 const tilt=bank*d.hand*(load+.33*catchUp)*size;
 const {chest,head}=plan.offsets;
 chest[0]+=pitch;chest[1]+=twist;chest[2]+=tilt;
 head[0]-=.58*pitch;head[1]-=.69*twist;head[2]-=.42*tilt;
 accentSkill(d,c,index,chest,head);
 // Change the free hand's opening only on the protective gestures.
 // The fitted solve owns both hands for welded equipment.
 if(protecting&&c.arms.some(Boolean)){
   const side=d.hand>0?'right':'left';
   const elbow=plan.offsets[side+'_forearm'];
   elbow[0]-=(5+index*4)*catchUp;
   d.reach=Math.max(0,Math.min(1,d.reach+[.05,-.13,.16,-.08][index]*catchUp));
 }
}

// Three separate gestures each with their own contact angles, recovery,
// guard, weight and stride. Never use a unit ID hash to pick a gesture.
const profiles={
 M01:['crown-aegis',12,-16, 5,-18,1.25,.83,'plant','check','herald'],
 M02:['pennant-order', 6,12,-7,-19,1.09,.94,'lift','call','pace'],
 M03:['twin-bastion',14, 5, 3,-21,1.48,.74,'fold','ram','lock'],
 M04:['brass-piston',10,18,-5,-24,.97,1.06,'slip','piston','cover'],
 M05:['horn-lance',17,10,-8,-31,1.08,1.13,'spur','couch','breach'],
 M06:['pursuit-sabre',8,-22, 9,-24,.83,1.17,'pass','return','diagonal'],
 M07:['plume-relay',15,-13, 5,-26,1.01,1.12,'tag','advance','relay'],
 M08:['offset-edge',10,21,-8,-29,.92,1.08,'draw','reverse','cutback'],
 M09:['breach-hammer',17,15,-6,-24,1.31,.85,'crown','swing','sink'],
 M10:['lion-fist',13,23,-7,-26,1.10,1.11,'lead','cross','drive'],
 M11:['comet-pass',7,-21, 8,-25,.78,1.23,'skim','pivot','pass'],
 M12:['telescope',-6, 4, 2,-14,1.06,.96,'measure','zero','return'],
 M13:['paired-volley',-11,10,-3,-17,1.15,.92,'starboard','port','salute'],
 M14:['banner-signal',5,-12,5,-14,1.04,.93,'trace','signal','march'],
 M15:['resonant-disk',10,16,-4,-17,1.12,.88,'close','part','clang'],
 M16:['perimeter',-6,14,3,-16,.92,1.04,'pin','crimp','bind'],
 M17:['iron-intercept',13,20,-7,-18,1.12,.93,'snatch','wrench','interdict'],
 M18:['laurel-array',6,15,-6,-20,.91,1.05,'lift','trace','mute'],
 M19:['mobile-atelier',-4,10, 3,-12,1.03,.98,'unfold','adjust','seal'],
 M20:['case-relay',-8,-16,4,-14,.89,1.08,'pull','pass','salute'],
 // Motion, lead pitch/yaw/lean/reach, mass, stride, three rhythm accents.
 B01:['dock-clamp', 14,-15, 7,-23,1.34,.79,'crush','drag','lock'],
 B02:['boarding-rush', 16, 17,-5,-24,.93,1.14,'spring','drive','snap'],
 B03:['boiler-recoil',-16,-11, 5,-15,1.11,.92,'vent','belch','blowback'],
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
 B18:['pressure-break',9,18,-4,-22,.96,.99,'press','flush','drive'],
 B19:['terminal-lock',3,10,4,-17,.8,1.12,'link','short','unplug'],
 B20:['cell-surge',-9,-12,4,-19,1.13,.85,'prime','spark','bleed'],
 A01:['heartwood',11,9,-4,-14,1.36,.78,'root','ward','cradle'],
 A02:['crescent-brace',7,-17,6,-18,1.06,.91,'fold','parry','part'],
 A03:['ring-channel',-7,6,-3,-18,1.16,.86,'tune','hum','refract'],
 A04:['knot-fall',16,19,-8,-33,1.23,.89,'rise','fall','turn'],
 A05:['twin-leaves',7,24,-11,-32,.74,1.20,'split','scissor','flutter'],
 A06:['willow-thrust',17,-12,4,-24,.92,1.09,'extend','sweep','flick'],
 A07:['heart-knot',12,-19,6,-26,1.21,.95,'palm','press','clap'],
 A08:['crescent-cover',6,18,-4,-21,1.05,.99,'reap','circle','cleave'],
 A09:['dawn-draw',-4,-14,3,-13,.93,.97,'draw','loose','echo'],
 A10:['bough-recoil',-14,8,4,-14,1.28,.84,'brace','swell','break'],
 A11:['halo-throw',6,22,-8,-26,.77,1.15,'spin','skim','cast'],
 A12:['iris-focus',-6,-8,2,-20,.97,.96,'gaze','focus','bloom'],
 A13:['root-lash',9,-18,7,-25,1.03,.93,'whip','tangle','wind'],
 A14:['prism-relay',-3,14,-4,-13,.83,1.04,'bend','split','reflect'],
 A15:['tuning-ring',7,12,-3,-15,1.19,.88,'chime','echo','mute'],
 A16:['fork-weave',5,-23,-5,-24,.86,1.11,'cross','part','join'],
 A17:['bud-release',-4,10,5,-16,.94,.95,'cup','unfurl','soar'],
 A18:['lattice',8,-12,4,-17,1.18,.88,'thread','knot','bind'],
 A19:['reed-song',-3,13,-4,-13,.75,1.10,'trill','sustain','rest'],
 A20:['crown-conduct',6,-15,3,-24,1.02,.93,'lead','sweep','close']
};
export const FIELD_MOTION=Object.freeze(Object.fromEntries(Object.entries(profiles).map(([id,row])=>{
 const [style,x,y,z,r,weight,stride,...variants]=row;
 const paired=['B06','B08','B10','A02','A05','A07','A16','A20','M03','M10','M13','M15'].includes(id);
 const beats=[[x,y,z,r],[x*.77,-y*.85,-z*.65,paired?-r:r*.66],[x*1.27,y*.43,-z,r*1.1]];
 const arms=id==='M14'?[.36,.30]:paired?[.95,.90]:Math.abs(y)<10?[.45,.35]:[.82,.5];
 return [id,{style,variants,beats,arms,weight,stride,guard:[6*weight,-y*.35,z*.5],skill:'drive',contact:.42}];
})));
