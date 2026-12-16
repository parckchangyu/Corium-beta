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
export const choices={first,second,third};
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
