// Both the field and the handbook render recorded shots with this painter.
export async function installSniperArt(patch,one){
  await patch('territos/battle-v15.js',s=>{
    const edit=(from,to)=>{s=one(s,from,to)};
    edit('aim=null,result=null,spread=false) {','aim=null,result=null,spread=false,bypass=false) {');
    edit('life:duration,duration,kind,counter,result});','life:duration,duration,kind,counter,result,bypass});');
    edit('animateStrike(source,target,counter,hit.aim,hit.result,hit.spread);',
      'animateStrike(source,target,counter,hit.aim,hit.result,hit.spread,hit.bypass);');
    return s;
  });
  await patch('assets/three/strike-art.js',src=>{
    const sway='const sway=spell?.17*Math.sin(2*Math.PI*u)*flip:aim?0:lateral*.16;';
    src=one(src,sway,`// Keep the muzzle and contact snapshots fixed. Bank to the same
     // side on successive shots so the arc reads even along the camera axis.
     if(sh.bypass){
       const arch=4*u*(1-u);
       return offset(start.clone().lerp(b,u),0,.32*arch,1.22*arch);
     }
     `+sway);
    return one(src,'thick*(aim?.48:bow?.54:.74)','thick*(sh.bypass?.74:aim?.48:bow?.54:.74)');
  });
  await patch('assets/three/skill-art.js',src=>one(src,"case 'splash':",`case 'ricochet':{
   // A single contracting sight on the hit cell, independent of later movement.
   const center=at(b,0,-.16),r=.38-.16*q;
   ring(center,r,ice,false);
   for(const s of [-1,1]){
     line(at(center,s*(r-.06)),at(center,s*(r+.09)),ice);
     line(at(center,0,0,s*(r-.06)),at(center,0,0,s*(r+.09)),ice);
   }
   break;
 }
 case 'splash':`));
  // Passives derive pitch from insertion order. Append to keep existing voices.
  await patch('territos/v17/sound.js',src=>one(src,
    "medic:'leaf',workshop:'mineHit',root:'leaf'",
    "medic:'leaf',workshop:'mineHit',root:'leaf',ricochet:'tag'"));
}
