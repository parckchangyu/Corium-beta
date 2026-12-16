import {basicRange} from '../../dist/territos/v17/basic-attacks.js';
// Season 1 BETA values shared with the four-faction lab. HP ATK DEF% SPD MOV COST.
export const candidate={
  U01:[440,85,31,124,2,215], U02:[405,92,26,152,4,195],
  U03:[433,105,29,164,3,185],U04:[422,103,25,136,2,195],
  U05:[295,131,17,215,3,195],U06:[250,130,11,239,4,145],
  U07:[310,121,18,170,3,210],U08:[320,120,18,196,3,190],
  U09:[212,142,10,146,1,245],U10:[318,135,18,219,2,200],
  U11:[259,183,13,122,1,200],U12:[260,167,13,176,2,205],
  U13:[253,106,14,180,3,220],U14:[399,107,24,156,2,170],
  U15:[236,99,12,199,3,145],U16:[254,98,16,185,3,170],
  U17:[269,85,14,178,3,140],U18:[374,99,23,166,2,160],
  U19:[317,93,20,171,3,140],U20:[281,114,17,195,3,175],
  B01:[327,100,20,168,3,170],B02:[252,112,14,219,4,155],
  B03:[257,127,12,188,3,185],B04:[302,112,18,199,2,160],
  B05:[218,125,11,229,4,220],B06:[203,128,8,272,5,155],
  B07:[215,125,10,240,5,165],B08:[224,128,10,211,4,200],
  B09:[172,169,6,151,2,210],B10:[201,133,11,236,3,185],
  B11:[196,153,12,138,1,225],B12:[176,126,8,230,4,215],
  B13:[240,113,13,197,3,170],B14:[186,99,10,226,5,225],
  B15:[204,105,10,206,4,135],B16:[174,120,7,184,3,140],
  B17:[240,89,14,196,3,135],B18:[209,103,11,220,3,145],
  B19:[189,100,9,213,3,130],B20:[237,96,13,184,4,140],
  A01:[656,90,23,131,2,260],A02:[529,97,20,160,3,230],
  A03:[606,127,18,140,2,245],A04:[547,109,21,180,3,245],
  A05:[324,117,12,244,4,270],A06:[445,135,14,196,3,265],
  A07:[482,146,17,170,2,230],A08:[464,122,15,213,2,240],
  A09:[339,157,10,198,2,275],A10:[485,183,16,121,1,270],
  A11:[336,139,13,227,3,205],A12:[382,171,11,156,1,260],
  A13:[413,116,15,178,2,245],A14:[370,110,13,204,2,215],
  A15:[490,123,18,150,2,225],A16:[332,118,10,218,3,180],
  A17:[369,90,14,172,3,210],A18:[538,89,19,130,2,225],
  A19:[351,100,12,212,3,190],A20:[457,117,16,180,2,240]
};
// Monarch has its own source roster. Apply the approved BETA adjustments
// independently of the optional HP trial, as for the other three factions.
const monarchMovement={M06:4,M08:4,M09:3,M11:4,M12:2,M13:3,M15:3,M17:3,M20:3};
const monarchStats={
  M01:{atk:91,hp:323,cost:250},
  M02:{atk:98,hp:301,cost:235},
  M04:{atk:102,hp:274,cost:205},
  M05:{atk:110,hp:222,cost:265},
  M06:{atk:106,hp:210,cost:225},
  M07:{atk:111,hp:223,cost:245},
  M08:{atk:108,hp:192,cost:200},
  M09:{atk:103,hp:246,cost:270},
  M10:{atk:123,hp:218,cost:225},
  M11:{atk:100,hp:186,cost:185},
  M12:{atk:104,hp:186,cost:260},
  M13:{atk:111,hp:183,cost:220},
  M14:{atk:97,hp:250,cost:240},
  M15:{atk:95,hp:250,cost:240},
  M16:{atk:87,hp:203,cost:195},
  M17:{atk:98,hp:230,cost:220},
  M18:{atk:101,hp:229,cost:205},
  M19:{atk:86,hp:257,cost:235},
  M20:{atk:89,hp:219,cost:190}
};
export const mobileHP=Object.fromEntries(Object.entries(monarchStats).map(([id,s])=>[id,s.hp]));
export function tune(units,{mobile=true}={}){
  const seen=new Set();
  for(const u of units){
    if(seen.has(u.id))throw Error('Duplicate elite '+u.id);
    seen.add(u.id);
    u.rng=basicRange(u.id);
    u.attack_type=u.rng===1?'근접':'원거리';
    if(u.id==='U11')u.tactics='광산에서 두 칸 떨어진 자리를 먼저 잡고 접근하는 적을 노린다';
    if(u.id==='B07')u.tactics='적 운반대가 돌아오는 길목에 붙어 적재한 트루퍼를 노린다';
    if(u.id==='B10')u.weakness='세 칸 밖에서 공격하는 적에게는 먼저 접근해야 한다';
    if(u.id==='B12')u.tactics='중장갑 적에게 바짝 붙어 코일 방전을 집중한다';
    if(u.faction==='monarch'){
      u.mov=monarchMovement[u.id]??u.mov;
      const stats=monarchStats[u.id];
      if(stats){
        u.atk=stats.atk;
        u.cost=stats.cost;
        if(mobile)u.hp=mobileHP[u.id];
      }
      continue;
    }
    const [hp,atk,armor,spd,mov,cost]=candidate[u.id];
    Object.assign(u,{hp,atk,defense:armor/100,spd,mov,cost});
  }
  if(seen.size!==80)throw Error('Incomplete playtest');
  return units;
}
