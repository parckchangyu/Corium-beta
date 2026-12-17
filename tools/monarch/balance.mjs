import {basicRange} from '../../dist/territos/v17/basic-attacks.js';
// Season 1 BETA values shared with the four-faction lab. HP ATK DEF% SPD MOV COST.
export const candidate={
  U01:[440,85,31,124,2,190], U02:[405,92,26,152,4,195],
  U03:[433,105,29,164,3,185],U04:[461,112,25,136,2,185],
  U05:[258,108,17,215,3,215],U06:[250,130,11,239,4,145],
  U07:[274,102,18,170,3,230],U08:[320,120,18,196,3,190],
  U09:[212,142,10,146,1,245],U10:[318,135,18,219,2,200],
  U11:[277,202,13,122,1,195],U12:[278,186,13,176,2,195],
  U13:[207,85,14,180,3,260],U14:[440,125,24,156,2,170],
  U15:[236,99,12,199,3,145],U16:[225,84,16,185,3,195],
  U17:[320,111,14,178,3,140],U18:[408,113,23,166,2,160],
  U19:[365,114,20,171,3,140],U20:[294,121,17,195,3,175],
  B01:[327,100,20,168,3,170],B02:[252,112,14,219,4,155],
  B03:[257,127,12,188,3,185],B04:[344,131,18,199,2,160],
  B05:[205,110,11,229,4,235],B06:[203,128,8,272,5,155],
  B07:[215,125,10,240,5,165],B08:[206,110,10,211,4,215],
  B09:[206,204,6,151,2,190],B10:[189,117,11,236,3,200],
  B11:[196,153,12,138,1,225],B12:[142,92,8,230,4,250],
  B13:[240,113,13,197,3,170],B14:[186,99,10,226,5,225],
  B15:[204,105,10,206,4,135],B16:[174,120,7,184,3,140],
  B17:[265,100,14,196,3,135],B18:[209,103,11,220,3,145],
  B19:[198,105,9,213,3,130],B20:[237,96,13,184,4,140],
  A01:[750,122,23,131,2,240],A02:[536,98,20,160,3,230],
  A03:[722,163,18,140,2,230],A04:[555,111,21,180,3,245],
  A05:[255,92,12,244,4,290],A06:[451,137,14,196,3,265],
  A07:[449,133,17,170,2,235],A08:[570,159,15,213,2,225],
  A09:[404,194,10,198,2,270],A10:[584,229,16,121,1,255],
  A11:[301,123,13,227,3,225],A12:[484,225,11,156,1,230],
  A13:[430,121,15,178,2,240],A14:[385,114,13,204,2,215],
  A15:[510,128,18,150,2,225],A16:[294,102,10,218,3,205],
  A17:[435,111,14,172,3,210],A18:[640,121,19,130,2,205],
  A19:[323,92,12,212,3,210],A20:[563,155,16,180,2,215]
};
// Monarch has its own source roster. Apply the approved BETA adjustments
// independently of the optional HP trial, as for the other three factions.
const monarchMovement={M06:4,M08:4,M09:3,M11:4,M12:2,M13:3,M15:3,M17:3,M20:3};
const monarchStats={
  M01:{atk:91,hp:323,cost:250},
  M02:{atk:98,hp:301,cost:235},
  M03:{atk:107,hp:434,cost:245},
  M04:{atk:102,hp:274,cost:205},
  M05:{atk:93,hp:198,cost:275},
  M06:{atk:106,hp:210,cost:225},
  M07:{atk:111,hp:223,cost:245},
  M08:{atk:108,hp:192,cost:200},
  M09:{atk:97,hp:235,cost:275},
  M10:{atk:123,hp:218,cost:225},
  M11:{atk:100,hp:186,cost:185},
  M12:{atk:104,hp:186,cost:260},
  M13:{atk:111,hp:183,cost:220},
  M14:{atk:97,hp:250,cost:240},
  M15:{atk:81,hp:233,cost:255},
  M16:{atk:87,hp:203,cost:195},
  M17:{atk:92,hp:219,cost:225},
  M18:{atk:101,hp:229,cost:205},
  M19:{atk:86,hp:257,cost:235},
  M20:{atk:99,hp:237,cost:185}
};
export const mobileHP=Object.fromEntries(Object.entries(monarchStats).map(([id,s])=>[id,s.hp]));
export function tune(units,{mobile=true,snipers=false}={}){
  const seen=new Set();
  for(const u of units){
    if(seen.has(u.id))throw Error('Duplicate elite '+u.id);
    seen.add(u.id);
    u.rng=basicRange(u.id);
    if(snipers&&u.rng===3)u.role='저격';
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
