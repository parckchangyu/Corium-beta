// Part of makeScenery. The original distant reefs retain the same water
// depth, seaweed, foam and camera-dependent horizon fade. Two larger fans
// sway along the shore. The opposite pair are wind-polished mineral shells.
export function fanReef303(k){
  const live=k%2===0,sway=live?TENDRIL:0;
  const shell=[0x347e96,0x495c98,0x357a91,0x574983,0x47688e][variant];
  const vein=[0x57edd5,0x7fcfff,0x59ffc3,0x80dbed,0x6ae6e9][variant];
  for(let j=-3;j<=3;j++){
    const s=j/3,reach=(live?1.84:1.43)-.62*s*s+.11*cos(variant*2+j*4);
    const base=[s*.27,-.97,.02],mid=[s*.81,-.97+reach*.58,.11*cos(j*5)];
    const tip=[s*1.43,-.97+reach,.33*sin(j*3.9+variant)];
    const rib=[tip[0]-.088*s,tip[1]-.19,tip[2]+.065];
    rod(base,mid,.247,j%2?0x203652:0x293956,sway,.246);
    rod(mid,rib,.246,shell,sway,.147);
    rod(rib,tip,.156,live?vein:0x96c9ea,sway,.018);
    const left=[mid[0]-.18,mid[1]-.11,mid[2]+.042];
    const right=[mid[0]+.18,mid[1]-.11,mid[2]+.042];
    face(base,left,tip,shell,sway,.88);
    face(base,tip,right,shell,sway,1.27);
    rod([mid[0],mid[1],mid[2]+.175],[rib[0],rib[1],rib[2]+.096],.043,vein,sway,.014);
  }
  // Hollow glowing calyces tucked between the ribs, with an oblique lip.
  for(let j=-2;j<=2;j++){
    const x=.48*j,z=.26+.096*sin(j*2.4);
    const p=[x*.72,-.85,z],q=[x,-.05-.11*Math.abs(j)+.08*cos(variant+j),z+.17];
    const crown=[q[0]+x*.078,q[1]+.23,q[2]+.03];
    rod(p,q,.047,0x2c7779,0,.077);
    rod(q,crown,.067,0xd55863,0,.166);
    rod(crown,[crown[0],crown[1]+.07,crown[2]],.166,0xffcc7b,LANTERN,.034);
  }
}
