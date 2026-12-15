// Fractions of a scheduled beat. These only retime the rig between events.
// Gather, spring and settle are independent of speed and of the contact stamp.
const neutral={gather:0,spring:0,settle:0,width:1,sink:1,turn:1,reach:1};
const styles={
 수호:{gather:.07,spring:-.11,settle:-.13,width:1.32,sink:1.19,turn:.74,reach:.88},
 돌격:{gather:-.08,spring:.18,settle:.03,width:.86,sink:1.04,turn:1,reach:1.1},
 화력:{gather:.04,spring:.12,settle:-.09,width:1.22,sink:1,turn:.81,reach:.88},
 제어:{gather:.1,spring:-.08,settle:.08,width:.97,sink:.93,turn:1.31,reach:.96},
 지원:{gather:-.05,spring:.04,settle:.18,width:.91,sink:.83,turn:1.09,reach:.83}
};
export const bodyStyle=role=>styles[role]??neutral;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export function releaseTime(q,style){
 // Hold the contact and end points, including the last frame of a finish.
 return q+q*(1-q)*(style.spring+(style.settle-style.spring)*q);
}

// Rest-relative distances in the approved GLB's local coordinates.
const accents={
 plant: {depth:.069,side:.018,stride:.81,bank:0},
 check: {depth:.026,side:-.063,stride:.50,bank:-1},
 drive: {depth:.115,side:.079,stride:1,bank:1},
 finish:{depth:.122,side:.063,stride:1,bank:1.08}
};
function stride(v){
 if(v.family==='shield'||v.family==='fist')return [.351,.389,.321,.366,.335,.302][v.i];
 return v.thrust?.105:v.family==='twin'?.247:.188;
}

export function transfer(plan,u,style){
 const v=plan.delivery;
 if(!v?.attack||v.brace)return;
 const {prep,t,shot,hand}=v,lead=shot?-hand:hand;
 const a=accents[plan.rhythm];
 const add=(joint,x,y,z=0)=>{
   const angles=plan.offsets[joint]??=[0,0,0];
   angles[0]+=x;angles[1]+=y;angles[2]+=z;
 };
 // Catch the last beat in flexion. Ease into the next push from that
 // position instead of resetting to the bind pose during a short windup.
 const catchUp=prep?plan.exchange.carry*(1-smooth(t/.76)):0;
 const last=accents[['plant','check','drive'][(u.strike?.beat??0)%3]]??accents.plant;
 const step=prep?smooth(t/.58):1-smooth((t-.44)/.56);
 const support=step+(1-step)*catchUp;
 const load=prep?smooth((t-.16)/.65):1-smooth((t-.28)/.65);
 const hips=prep?smooth((t-.33)/.62):1-smooth((t-.15)/.69);
 const shoulders=prep?smooth((t-.46)/.54):1-smooth((t-.06)/.59);
 const coil=prep?Math.sin(Math.PI*t):0;
 const brake=prep||t>=.97?0:Math.sin(Math.PI*smooth((t-.12)/.85));
 const reach=shot?0:Math.min(.39,stride(v)*style.reach*a.stride);
 const travel=reach*(hips+.44*catchUp);
 const opening=v.approach==='opening',arrival=v.approach==='arrival',quick=v.approach==='volley';
 const width=v.i===4?.079:v.i===5?.025:.045;
 const sink=v.i===4?-.013:v.i===5?.029:0;
 const depth=style.sink*((a.depth+sink+(shot?.011:0)+(arrival?.015:quick?-.009:0))*load+
   (opening?.061:.042)*coil+.021*brake+.74*last.depth*catchUp);
 const side=lead*((a.side+(shot?.015*a.bank:0))*load-.034*coil+.62*last.side*catchUp);
 const twist=hand*style.turn*(a.bank*(14*shoulders+8*brake)-10*coil+8*last.bank*catchUp);
 const tilt=(shot?4:10)*a.bank*shoulders-6*coil-4*brake+3*catchUp;
 const roll=lead*(a.bank*7*load-4*coil-3*brake);
 add('pelvis',tilt*.27,twist*.34+hand*4*(hips-shoulders),roll*.26);
 add('chest',tilt*.73,twist*.66,roll*.74);
 // Counter-turn at the neck keeps the eyes on the contact point.
 add('head',-.76*tilt,-.84*twist,-.62*roll);
 plan.shift[0]=clamp(plan.shift[0]+side,-.14,.14);
 plan.shift[1]=clamp(plan.shift[1]-.044*coil+(shot?0:.026)*a.bank*load,-.14,.14);
 plan.balance={lead,support,pivot:plan.arrivalPivot||0,depth:clamp(depth,0,.164),width:width*style.width*support,
   travel:Math.min(.446-plan.shift[1],travel),catchUp,
   front:(.086+reach*.89)*support,back:(.014+reach*.47)*support,
   lift:prep?.048*Math.sin(Math.PI*step)*(1-catchUp):.027*Math.sin(Math.PI*step)};
}
