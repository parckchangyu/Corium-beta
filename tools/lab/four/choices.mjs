// Trial values are absolute. Only deployment prices and base combat stats may vary.
const first={
  U01:{cost:225},U17:{cost:155},U18:{cost:175},U12:{atk:151},
  B12:{atk:146},B10:{cost:180},A05:{cost:260},A12:{atk:144},M05:{atk:132}
};
const second={
  ...first,U01:{cost:220},U17:{cost:150,atk:79},U18:{cost:170,atk:91},U12:{atk:155,cost:215},
  U04:{cost:205},U11:{cost:210},U20:{cost:185},U19:{atk:86},U14:{atk:98},
  B12:{atk:142,cost:195},B10:{cost:180,atk:155},
  A05:{cost:265},A18:{atk:76},M05:{atk:130}
};
const third={
  ...second,U01:{cost:215},U17:{cost:145,atk:82},U18:{cost:165,atk:95},U12:{atk:158,cost:210},
  U02:{cost:200},U03:{cost:190},U04:{cost:200,atk:96},U11:{cost:205,atk:166},U14:{atk:99,cost:180},
  U19:{atk:88,cost:145},U20:{cost:180,atk:106},U06:{atk:120},U08:{cost:200},U10:{cost:205},
  B12:{atk:140,cost:200},B10:{cost:185,atk:151},B08:{atk:148},B05:{atk:145},
  A05:{cost:265,atk:120},A19:{cost:200},A18:{atk:78},M05:{atk:129},M15:{atk:113}
};
// Alternatives for the newer command and attack rules. The fourth option reinforces
// weaker Union units at existing prices. The fifth also softens the top outliers.
const fourth={
  ...third,
  U01:{cost:215},U02:{cost:200,atk:88},U03:{cost:190,atk:99},
  U04:{cost:200,atk:97,hp:395},U06:{atk:122,hp:240},U08:{cost:200,atk:115},
  U10:{cost:205,atk:128},U11:{cost:205,atk:170,hp:250},U12:{cost:210,atk:160,hp:250},
  U14:{cost:180,atk:100,hp:375},U15:{hp:235},U17:{cost:145,atk:82,hp:265},
  U18:{cost:165,atk:95,hp:355},U19:{cost:145,atk:89,hp:300},U20:{cost:180,atk:107,hp:270},
  B12:{atk:138,cost:200},B10:{cost:185,atk:149},
  A05:{cost:265,atk:119},A12:{atk:150},A18:{atk:78},M05:{atk:128}
};
const fifth={
  ...fourth,
  U02:{cost:195,atk:90,hp:395},U03:{cost:185,atk:102,hp:425},
  U04:{cost:195,atk:99,hp:405},U06:{cost:145,atk:124,hp:245},U08:{cost:190,atk:117,hp:310},
  U10:{cost:200,atk:131,hp:315},U11:{cost:200,atk:172,hp:255},U12:{cost:205,atk:161,hp:258},
  U14:{cost:170,atk:102,hp:390},U15:{atk:95,hp:240},U17:{cost:140,atk:83,hp:270},
  U18:{cost:160,atk:96,hp:365},U19:{cost:140,atk:90,hp:305},U20:{cost:175,atk:108,hp:275},
  B12:{atk:136,cost:205},B10:{cost:190,atk:148},B08:{atk:145},B05:{atk:143},B11:{atk:177},
  A05:{cost:270,atk:118},A12:{atk:151,hp:325},A18:{atk:79,hp:450},
  M05:{atk:127},M15:{atk:111},M17:{atk:118}
};
export const choices={unchanged:{},third,fourth,fifth};
export function apply(units,option){
  const changes=choices[option];
  if(!changes)throw Error(option);
  const list=structuredClone(units);
  for(const [id,fields] of Object.entries(changes)){
    const u=list.find(x=>x.id===id);
    for(const [key,value] of Object.entries(fields)){
      if(!u||!['hp','atk','cost','spd','defense'].includes(key)||!Number.isFinite(value)||value<=0||(key==='cost'&&value%5))throw Error(id+key);
      u[key]=value;
    }
  }
  return list;
}
