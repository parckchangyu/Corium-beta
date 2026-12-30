// Visual record of the 80 signed elite miniatures, independent of combat RNG.
// Campaign skill IDs come from FieldAbilities, not the old portrait skill slots.
// "gear" follows the scan during movement and skills. "weapon" is the contact
// grip in armament.attackFitting for basic attacks and overwatch only.
// Neither carried gear nor a skill's reach determines projectile delivery.
;(()=>{
  'use strict';
  const roster=Object.create(null);
  const frozen=Object.freeze;
  function elite(id,name,faction,role,
    [motif,weaponName,identity],
    [range,gear,weapon,hand,alternating,kind,sequence,fused,mounted,salvo],
    [skill,skillName,effect,target,shape,glyph,skillRange,castTime,actions],
    [style,lead,arc,rise,load,peak,carry,tint,attackSpan,temper,preferred,period]){
    // Hand signs are in model space (-1 right, +1 left). Thrust/cut variants
    // are indexed by pose, never by frame or by how often a repaint occurs.
    const hands=frozen(Array.from({length:6},(_,i)=>alternating&&i%2?-hand:hand));
    const kinds=frozen(Array.from({length:6},(_,i)=>sequence[i]==='T'?'thrust':sequence[i]==='S'?'sweep':kind));
    const melee=range===1;
    roster[id]=frozen({
      id,name,faction,role,motif,weaponName,identity,
      range,gear,weapon,hand,alternating,kind,sequence,hands,kinds,fused,mounted,salvo,
      melee,delivery:melee?'melee':'ranged',
      skill,skillName,effect,target,shape,glyph,skillRange,castTime,actions:frozen(actions),
      style,lead,arc,rise,load,peak,carry,tint,attackSpan,temper,preferred,period
    });
  }

  // union
  elite("U01","존 머서","union","수호",["shield-bridge","대형 방패","청색 중갑과 세로로 긴 직사각 군용 방패"],
    [1,"shield","shield",-1,false,"shield","",false,false,1],
    ["PU01","방패 전개","heal","ally","guard","shield",1,0.25,["s85","c25"]],
    ["wall","L",-18,4,24,0.37,0.74,0x79dfff,0.52,"veteran","check",5.72]);
  elite("U02","아다 오코예","union","수호",["wing-cover","전완 방호기","양쪽 팔뚝에 덧댄 날개형 방호판과 투사기"],
    [1,"shield","shield",1,false,"shield","",false,false,1],
    ["PU02","기동 엄호","heal","ally","patient","shield",3,0.25,["join","s90"]],
    ["wall","L",35,12,17,0.44,0.58,0x98f8e6,0.52,"precise","signature",4.06]);
  elite("U03","서진혁","union","수호",["patrol-shove","제압 완갑","머리띠와 주먹을 감싸는 육중한 양팔 장갑"],
    [1,"fist","fist",1,true,"close","",false,false,1],
    ["PU03","순찰 밀기","damage","enemy","sweep","push",1,0.25,["h55","push"]],
    ["cut","R",52,-24,16,0.28,0.87,0xffbc87,0.52,"veteran","adjust",5.38]);
  elite("U04","나디아 누르","union","수호",["blast-shutter","방폭 투사총","목 양옆으로 솟은 방사판과 짧은 총열"],
    [2,"rifle","rifle",-1,false,"shot","",false,false,2],
    ["PU04","방폭 격벽","heal","ally","squad","shield",2,0.25,["c32","clean"]],
    ["snap","R",15,7,12,0.22,0.61,0x76cbff,0.52,"careful","signature",3.74]);
  elite("U05","루카스 리마","union","돌격",["armor-break","충격 권갑","한쪽 팔에 치우친 두꺼운 충격 주먹"],
    [1,"fist","fist",-1,true,"close","",false,false,1],
    ["PU05","철갑 분쇄","damage","enemy","single","slash",1,0.25,["strip","h120","k9"]],
    ["punch","R",34,8,22,0.21,0.95,0xffc27d,0.41,"fiery","check",3.42]);
  elite("U06","후지타 나오","union","돌격",["cross-draw","발도검","짧은 단발과 낮게 늘어뜨린 직선 검날"],
    [1,"blade","blade",1,false,"sweep","SSTSST",false,false,1],
    ["PU06","교차 발도","damage","enemy","pair","slash",1,0.25,["h70","h42"]],
    ["cut","L",-63,29,14,0.18,1.1,0x73fff7,0.41,"tense","tilt",2.93]);
  elite("U07","아르준 메논","union","돌격",["fault-hammer","돌입 망치","한 손에 내린 짧은 자루와 각진 해머 머리"],
    [1,"hammer","hammer",-1,false,"slam","",true,false,1],
    ["PU07","지반 파쇄","damage","enemy","blast","slash",1,0.25,["h78","k5"]],
    ["drop","R",12,-68,31,0.42,1.2,0xffab54,0.41,"careful","shift",4.21]);
  elite("U08","잉가 달","union","제어",["pike-lock","군용 장창","곧게 세운 가는 장창과 긴 외투"],
    [1,"pole","pole",-1,false,"pole","",false,false,1],
    ["PU08","저지창","damage","enemy","line","bind",2,0.25,["h80","bind"]],
    ["drive","R",-9,13,23,0.32,0.82,0x83caff,0.41,"precise","check",4.73]);
  elite("U09","클라라 볼프","union","저격",["still-line","정밀 소총","어깨를 감싸는 망토와 긴 정밀 총열"],
    [3,"rifle","rifle",-1,false,"aim","",false,false,1],
    ["PU09","숨 멎는 선","damage","enemy","far","shot",3,0.32,["h112","m25"]],
    ["sight","R",4,3,18,0.49,0.51,0xc6f9ff,0.47,"careful","scan",4.47]);
  elite("U10","마테오 레온","union","화력",["cross-barrage","다총열 기관총","굵은 총열 묶음과 묵직한 어깨 장갑"],
    [2,"heavy","heavy",-1,false,"shot","",true,false,3],
    ["PU10","십자 탄막","damage","enemy","single","burst",2,0.25,["cross","h105"]],
    ["brace","R",9,-7,25,0.35,0.95,0xffb04a,0.47,"proud","shift",3.63]);
  elite("U11","린 메이전","union","화력",["emplacement","등짐 곡사포","등 뒤의 곡사포와 손에 쥔 조준 단말"],
    [2,"mount","mount",1,false,"lob","",true,true,1],
    ["PU11","진지 사격","damage","enemy","cone","burst",2,0.25,["h65","w20"]],
    ["lob","L",-19,48,28,0.46,1.1,0xffce8b,0.47,"veteran","scan",6.05]);
  elite("U12","사미르 알리","union","저격",["iron-core","철심 장총","긴 총신과 흰색 가슴 장갑"],
    [3,"rifle","rifle",-1,false,"aim","",true,false,1],
    ["PU12","철심 탄두","damage","enemy","line","shot",3,0.32,["strip","h98"]],
    ["sight","R",-6,11,21,0.31,1.2,0x77acff,0.47,"proud","tilt",5.36]);
  elite("U13","니아 키마니","union","화력",["breakaway","관측용 사격 장치","어깨 관측 렌즈와 가느다란 장거리 표적 지시기"],
    [2,"rifle","rifle",1,false,"shot","",false,false,2],
    ["PU13","이탈 사격","damage","enemy","pair","burst",2,0.25,["h85","retreat"]],
    ["scan","L",-24,13,9,0.35,0.41,0x84f4ff,0.54,"precise","scan",4.35]);
  elite("U14","파리드 아민","union","수호",["magnetic-plate","자기 소거기","구리색 어깨 코일과 백색 흉갑"],
    [2,"heavy","heavy",1,false,"shot","",true,false,3],
    ["PU14","장갑 보강","heal","ally","patient","shield",2,0.25,["s115","c20"]],
    ["brace","L",-15,18,24,0.42,1.06,0x97a1ff,0.54,"fiery","tilt",3.81]);
  elite("U15","알마 세라노","union","제어",["radio-cut","통신 단말","등 뒤로 뻗은 안테나와 한 손의 단말기"],
    [2,"device","device",1,false,"shot","",false,false,1],
    ["PU15","무전 차단","damage","enemy","blast","drain",2,0.25,["drain25","w25"]],
    ["scan","L",-41,-6,11,0.24,0.68,0xff8d82,0.54,"tense","tilt",3.31]);
  elite("U16","쩐 민득","union","제어",["mine-seal","공병 타격구","크게 고리를 이룬 중장비와 납작한 공병 장구"],
    [1,"heavy","hammer",1,false,"slam","",false,false,1],
    ["PU16","채굴 봉쇄","damage","enemy","cargo","bind",2,0.25,["bind","h90"]],
    ["drop","L",-21,4,14,0.27,0.72,0x5ff5d2,0.54,"precise","adjust",4.57]);
  elite("U17","노라 베넷","union","지원",["field-suture","의무 투사기","흰색 의료 장갑과 전완 길이의 발사기"],
    [2,"rifle","rifle",1,false,"shot","",false,false,1],
    ["PU17","긴급 지혈","heal","ally","patient","heal",3,0.25,["critical","r105"]],
    ["snap","L",-19,24,16,0.45,0.63,0x80ffc7,0.57,"veteran","adjust",5.14]);
  elite("U18","엘리 아사레","union","수호",["recoil-plate","반발 권갑","한쪽 어깨 뒤에 세운 축전기와 굵은 손목 장치"],
    [1,"device","fist",-1,false,"close","",false,false,1],
    ["PU18","반발 장갑","damage","enemy","single","push",1,0.25,["push","wall","h85","self75"]],
    ["punch","L",-30,16,18,0.26,0.83,0x88e6ff,0.57,"careful","check",3.98]);
  elite("U19","마르타 노박","union","지원",["field-supply","정비용 타격구","한쪽 어깨에 걸친 대형 정비 공구"],
    [1,"mount","hammer",-1,false,"slam","",false,false,1],
    ["PU19","현장 보급","heal","ally","convoy","heal",2,0.25,["r55","s48"]],
    ["drop","L",16,-24,15,0.38,0.77,0xffcf77,0.57,"precise","signature",4.96]);
  elite("U20","뤼크 모렐","union","지원",["breaching-signal","지휘 완갑","긴 지휘관 외투와 허리 쪽에 든 지휘 단말"],
    [1,"device","fist",1,false,"close","",false,false,1],
    ["PU20","돌입 신호","heal","ally","lead","boost",3,0.25,["b42","e20"]],
    ["punch","L",-34,8,10,0.17,0.54,0xa4caff,0.57,"veteran","signature",5.93]);
  // black_comet
  elite("B01","통뼈","black_comet","수호",["hatch-lock","해치 방패","한쪽에 몰린 폐선 장갑과 두꺼운 기계팔"],
    [1,"shield","shield",1,false,"shield","",false,false,1],
    ["PB01","해치 잠금","heal","self","self","shield",0,0.25,["s125","count"]],
    ["hook","L",-43,-12,26,0.43,1.16,0xff973a,0.52,"veteran","shift",5.42]);
  elite("B02","누더기","black_comet","돌격",["cargo-pounce","견인 장대","어깨 견인 릴과 갈래가 진 긴 장대"],
    [1,"pole","pole",1,false,"pole","",false,false,1],
    ["PB02","화물 덮치기","damage","enemy","cargo","dash",2,0.25,["dash","h110","steal"]],
    ["drive","L",-25,11,20,0.24,0.99,0xff7245,0.52,"proud","adjust",4.15]);
  elite("B03","콧김","black_comet","화력",["boiler-vent","증기 장대","등 뒤의 압력관과 곧게 세운 뾰족한 배관봉"],
    [1,"pole","pole",-1,false,"pole","",false,false,1],
    ["PB03","증기 분출","damage","enemy","sweep","slash",1,0.25,["h66","w30"]],
    ["drive","R",16,20,24,0.45,1.22,0xffa13f,0.52,"fiery","signature",3.32]);
  elite("B04","큰입","black_comet","수호",["live-baton","전격 완갑","어깨 위 확성기와 굵은 충격봉형 팔 장갑"],
    [1,"fist","fist",-1,true,"close","",false,false,1],
    ["PB04","전기 곤봉","damage","enemy","single","drain",1,0.25,["h88","k12","drain15"]],
    ["lift","R",25,25,18,0.36,1.15,0xffcb4c,0.52,"proud","tilt",3.96]);
  elite("B05","왕손","black_comet","돌격",["rivet-burst","리벳 주먹","정비용 등틀과 한쪽에 집중된 거대 기계 권갑"],
    [1,"fist","fist",1,true,"close","",false,false,1],
    ["PB05","리벳 터뜨리기","damage","enemy","single","slash",1,0.25,["shatter","h100","m15"]],
    ["punch","L",-14,-9,25,0.32,1.12,0xff632a,0.41,"precise","check",4.32]);
  elite("B06","히죽","black_comet","돌격",["shearing-jaws","쌍가위","두 손의 긴 집게날과 가느다란 기계 다리"],
    [1,"claw","claw",1,false,"sweep","",false,false,1],
    ["PB06","끝가위","damage","enemy","weak","slash",1,0.25,["finish","h95"]],
    ["cut","R",67,16,16,0.16,1.03,0xff9655,0.41,"careful","check",4.24]);
  elite("B07","장다리","black_comet","돌격",["stake-line","말뚝 창","장대처럼 높은 기계 다리와 날이 큰 창"],
    [1,"pole","pole",1,false,"pole","",false,false,1],
    ["PB07","꼬치 꿰기","damage","enemy","line","pull",2,0.25,["h85","pull"]],
    ["drive","L",-18,-24,30,0.38,0.96,0xffcb6e,0.41,"proud","signature",4.64]);
  elite("B08","성깔","black_comet","돌격",["piston-rush","피스톤 권갑","짧은 머리와 양팔을 덮은 대형 피스톤"],
    [1,"fist","fist",-1,true,"close","",false,false,1],
    ["PB08","과열 돌진","damage","enemy","far","dash",3,0.25,["dash","h100","burn"]],
    ["punch","R",27,23,19,0.18,0.94,0xff782c,0.41,"fiery","check",2.87]);
  elite("B09","돌부처","black_comet","저격",["scrap-ricochet","폐철 장총","긴 외투와 세로로 내린 긴 총열"],
    [3,"rifle","rifle",-1,false,"aim","",false,false,1],
    ["PB09","폐철 도탄","damage","enemy","chain","shot",3,0.32,["h82"]],
    ["sight","R",13,-3,21,0.47,0.64,0xffcc89,0.47,"veteran","scan",6.27]);
  elite("B10","납작코","black_comet","돌격",["point-blank","쌍산탄총","양손 바깥으로 내려뜨린 짧은 이중 화기"],
    [2,"dual","dual",-1,true,"shot","",false,false,1],
    ["PB10","턱밑 산탄","damage","enemy","cone","burst",2,0.25,["close","h73"]],
    ["snap","R",26,12,17,0.22,0.95,0xff9137,0.41,"tense","tilt",2.81]);
  elite("B11","뻥쟁이","black_comet","화력",["wreck-salvo","폐함포","한쪽 어깨를 덮는 넓은 포구와 탄띠"],
    [2,"mount","mount",1,false,"lob","",false,true,1],
    ["PB11","폐함 일제사","damage","enemy","blast","push",2,0.25,["h96","push"]],
    ["lob","R",7,58,30,0.48,1.24,0xff622c,0.47,"proud","tilt",4.73]);
  elite("B12","까칠","black_comet","화력",["coil-discharge","코일 권갑","한쪽 팔에 얹은 뾰족한 축전 코일"],
    [1,"device","fist",-1,false,"close","",false,false,1],
    ["PB12","축전 방전","damage","enemy","chain","drain",1,0.25,["h64","drain20"]],
    ["punch","R",26,-9,15,0.25,0.91,0xc5a2ff,0.47,"fiery","adjust",3.06]);
  elite("B13","거머리","black_comet","제어",["winch-tear","견인 갈고리","두 손에 달린 안쪽으로 굽은 큰 갈고리"],
    [1,"claw","claw",1,false,"sweep","",false,false,1],
    ["PB13","끌어 뜯기","damage","enemy","far","pull",3,0.25,["pull","h75","bind"]],
    ["hook","L",-52,16,23,0.39,1.05,0xffbd65,0.54,"careful","scan",3.71]);
  elite("B14","잔챙이","black_comet","제어",["ankle-snare","덫 장갑","몸통을 가로지른 덫 장비와 짧은 기계 다리"],
    [1,"device","fist",-1,false,"close","",false,false,1],
    ["PB14","발목 덫","damage","enemy","pair","bind",1,0.25,["bind","m30"]],
    ["punch","R",43,31,11,0.21,0.72,0xff8f55,0.54,"tense","scan",2.74]);
  elite("B15","입방정","black_comet","제어",["signal-theft","송신봉","어깨 위 안테나와 끝이 길게 솟은 송신봉"],
    [1,"staff","club",1,false,"sweep","",false,false,1],
    ["PB15","주파수 절도","damage","enemy","charged","drain",2,0.25,["drain35","h70"]],
    ["cut","L",-30,-16,13,0.25,0.57,0xffd140,0.54,"fiery","tilt",3.58]);
  elite("B16","뺀질이","black_comet","제어",["gap-awl","조사봉","겹친 조준경과 끝이 가늘게 꺾인 조사봉"],
    [1,"staff","club",1,false,"sweep","",false,false,1],
    ["PB16","틈새 송곳","damage","enemy","weak","slash",1,0.25,["h88","m42"]],
    ["cut","L",-37,13,12,0.19,0.77,0xff924f,0.54,"proud","scan",4.26]);
  elite("B17","잔소리","black_comet","지원",["patchwork","수리 권갑","등 뒤에서 양쪽 어깨 위로 뻗는 수리용 집게팔"],
    [1,"mount","fist",1,false,"close","",false,false,1],
    ["PB17","땜질","heal","ally","patient","heal",2,0.25,["r73","stealguard"]],
    ["punch","R",26,12,19,0.51,0.68,0xffc276,0.57,"fiery","shift",3.24]);
  elite("B18","약팔이","black_comet","제어",["escape-lock","다트 발사기","어깨 펌프와 가느다란 주입관이 연결된 손잡이"],
    [2,"device","device",-1,false,"shot","",false,false,1],
    ["PB18","후퇴 금지","damage","enemy","far","bind",2,0.25,["bind","w35","h55"]],
    ["snap","R",22,6,17,0.29,0.96,0xff5c36,0.57,"proud","check",4.18]);
  elite("B19","딴죽","black_comet","제어",["input-fault","단말 사격기","두꺼운 손목 부품과 가슴 앞 단말"],
    [2,"rifle","rifle",-1,false,"shot","",false,false,2],
    ["PB19","입력 오류","damage","enemy","charged","push",2,0.25,["k8","push","drain12"]],
    ["scan","R",41,5,12,0.23,0.66,0xffb24e,0.57,"precise","adjust",4.52]);
  elite("B20","짠돌이","black_comet","지원",["reserve-cell","전지 집게","등짐 배터리와 한쪽으로 길게 늘어진 집게팔"],
    [1,"rifle","claw",1,false,"sweep","",false,false,1],
    ["PB20","비상 전지","heal","ally","battery","shield",3,0.25,["e48","s45"]],
    ["hook","L",-21,30,21,0.31,1.13,0xff7f42,0.57,"tense","check",3.47]);
  // astra
  elite("A01","아르바녹","astra","수호",["citadel-root","수피 방패","갈라진 뿔과 두꺼운 수피를 겹친 방호 완갑"],
    [1,"shield","shield",1,false,"shield","",false,false,1],
    ["PA01","성채 뿌리","damage","enemy","sweep","bind",1,0.25,["bind","self110"]],
    ["wall","R",13,-4,29,0.49,0.76,0x66ffc0,0.52,"veteran","check",6.16]);
  elite("A02","베실리아","astra","수호",["crescent-guard","반월 완갑","팔을 감싼 밝은 반월 모양의 겹수피"],
    [1,"fist","fist",1,true,"close","",false,false,1],
    ["PA02","반월 호위","damage","enemy","sweep","slash",1,0.25,["h70","team45"]],
    ["cut","R",44,27,18,0.31,0.74,0xbefca5,0.52,"careful","check",4.61]);
  elite("A03","오르사네온","astra","수호",["bark-rain","수피 방사봉","머리 뒤의 나이테 환판과 굽은 가지형 방사봉"],
    [2,"staff","staff",1,false,"spell","",false,false,1],
    ["PA03","나무껍질 비","heal","ally","squad","shield",2,0.25,["s62"]],
    ["lift","L",-27,22,14,0.52,0.69,0xf5db8c,0.52,"veteran","signature",5.79]);
  elite("A04","세르카엘","astra","수호",["sentry-maul","파수 망치","한쪽 망치와 반대쪽의 넓은 보호 완갑"],
    [1,"hammer","hammer",-1,false,"slam","",false,false,1],
    ["PA04","파수의 망치","damage","enemy","single","slash",1,0.25,["k8","h90","nurse55"]],
    ["drop","R",35,-54,27,0.38,1.13,0x72f3ab,0.52,"precise","tilt",4.68]);
  elite("A05","루네비르","astra","돌격",["blade-echo","쌍검","양손에 길이가 다른 두 개의 목질 검날"],
    [1,"twin","twin",-1,true,"sweep","SSSTSS",false,false,1],
    ["PA05","잔향","damage","enemy","single","slash",1,0.25,["h73","echo"]],
    ["cut","R",72,-13,13,0.19,1.18,0x96ffcf,0.41,"fiery","shift",3.68]);
  elite("A06","타르마에스","astra","제어",["thorn-fence","가시 삼지창","세 갈래로 길게 갈라진 창끝과 어깨 망토"],
    [1,"pole","pole",1,false,"pole","",false,false,1],
    ["PA06","가시 울타리","damage","enemy","cone","push",1,0.25,["bind","h64","push"]],
    ["drive","L",-20,21,17,0.29,0.97,0xe8ff84,0.41,"careful","adjust",4.57]);
  elite("A07","이브락","astra","돌격",["knot-flurry","옹이 권갑","양손에 덧씌운 커다랗고 울퉁불퉁한 옹이"],
    [1,"fist","fist",-1,true,"close","",false,false,1],
    ["PA07","옹이 난타","damage","enemy","single","push",1,0.25,["h44","h44","h44","push"]],
    ["punch","R",23,-15,21,0.34,1.09,0x78ffad,0.41,"fiery","signature",3.88]);
  elite("A08","나이세라","astra","지원",["halfmoon-warmth","반월창","초승달을 세운 듯한 날틀과 긴 자루"],
    [1,"pole","pole",1,false,"pole","",false,false,1],
    ["PA08","반달의 온기","heal","ally","guard","heal",2,0.25,["r66","b22"]],
    ["cut","L",-57,37,23,0.41,1.25,0xc6fe89,0.41,"veteran","adjust",5.61]);
  elite("A09","엘루미안","astra","저격",["starlight-bow","광시위 활","끝이 안쪽으로 휘어든 긴 활과 시위"],
    [3,"bow","bow",1,false,"bow","",false,false,1],
    ["PA09","별빛 활시위","damage","enemy","far","shot",3,0.32,["distance","h66"]],
    ["draw","L",-24,7,15,0.48,0.87,0xe4ff9b,0.47,"careful","scan",5.32]);
  elite("A10","바르카논","astra","화력",["heartwood-shell","심재 중포","굵은 목질 포신이 어깨 위로 크게 돌출된 형상"],
    [2,"mount","mount",1,false,"lob","",false,true,1],
    ["PA10","심재 포격","damage","enemy","blast","burst",2,0.25,["h82","m18"]],
    ["lob","R",15,38,26,0.43,1.17,0x89ffb6,0.47,"proud","shift",5.22]);
  elite("A11","시아레트","astra","화력",["prism-spin","쌍원반","양손에 한 개씩 든 속이 빈 광륜 원반"],
    [1,"dual","twin",-1,true,"sweep","",false,false,1],
    ["PA11","분광 회전","damage","enemy","chain","slash",1,0.25,["h70","nurse35"]],
    ["cut","R",56,3,11,0.23,0.96,0xffd978,0.47,"precise","adjust",4.99]);
  elite("A12","노르에실","astra","저격",["sap-arrow","심재 투사포","한쪽 어깨에서 정면을 향한 수액 렌즈 포신"],
    [3,"mount","mount",-1,false,"aim","",false,true,1],
    ["PA12","수액 화살","damage","enemy","line","shot",3,0.32,["h82","leech"]],
    ["sight","L",-11,6,13,0.43,0.61,0x63fce5,0.47,"precise","scan",4.48]);
  elite("A13","메르바인","astra","제어",["vein-knot","뿌리 매듭봉","가지 끝이 소용돌이로 말린 목질 매듭 지팡이"],
    [2,"staff","staff",1,false,"spell","",false,false,1],
    ["PA13","광맥 얽기","damage","enemy","blast","bind",2,0.25,["bind","h58"]],
    ["hook","L",-49,-19,19,0.35,1.01,0xb4ff75,0.54,"tense","tilt",3.54]);
  elite("A14","에사리엘","astra","지원",["refractor","굴절 조율봉","길게 갈라진 뿔과 뾰족하고 가느다란 조율봉"],
    [2,"staff","staff",1,false,"spell","",false,false,1],
    ["PA14","빛 굴절","heal","ally","patient","boost",2,0.25,["s86","b35"]],
    ["scan","L",-34,18,11,0.31,0.72,0x93ffe0,0.54,"careful","tilt",4.77]);
  elite("A15","카르에바","astra","제어",["tree-ring","나이테 공명봉","어깨 뒤의 큰 나이테 고리와 굵은 손잡이"],
    [2,"staff","staff",-1,false,"spell","",false,false,1],
    ["PA15","나이테 파동","damage","enemy","rim","pull",2,0.25,["h88","pull","w18"]],
    ["lift","R",21,28,22,0.5,0.82,0xffdc83,0.54,"tense","signature",3.61]);
  elite("A16","로에니크","astra","제어",["afterglow-trail","음차 공명봉","끝이 두 갈래로 뻗은 음차형 공명봉"],
    [1,"pole","pole",1,false,"pole","",false,false,1],
    ["PA16","잔광 추적","damage","enemy","pair","heal",2,0.25,["m20","h63","reveal"]],
    ["cut","L",-42,22,14,0.26,0.95,0x6cf3c3,0.54,"precise","shift",4.04]);
  elite("A17","아일메라","astra","지원",["seed-pulse","회복핵 지팡이","열린 씨방처럼 갈라져 회복핵을 품은 가지"],
    [2,"staff","staff",1,false,"spell","",false,false,1],
    ["PA17","맥동","heal","ally","squad","heal",2,0.25,["r58","clean"]],
    ["lift","L",-33,26,15,0.46,0.82,0xa3ff9a,0.57,"proud","check",5.19]);
  elite("A18","벨루가스","astra","지원",["woven-bark","직조 완갑","등 뒤의 굽은 가지틀과 나무결이 굵은 팔"],
    [1,"device","fist",1,false,"close","",false,false,1],
    ["PA18","수피 엮기","heal","ally","duo","heal",2,0.25,["s67","r35"]],
    ["punch","R",37,9,20,0.41,0.93,0xbafacb,0.57,"proud","adjust",4.86]);
  elite("A19","이오베나","astra","지원",["petal-path","가지관 조율구","어깨 너머의 짧은 가지관과 열린 손바닥"],
    [2,"device","device",-1,false,"spell","",false,false,1],
    ["PA19","꽃길","heal","ally","convoy","heal",3,0.25,["clean","r67","b25"]],
    ["scan","R",44,11,10,0.34,0.52,0xffee93,0.57,"careful","signature",4.91]);
  elite("A20","테라비온","astra","지원",["branch-chorus","합주 지휘봉","등에서 부채처럼 펼쳐진 가지와 가느다란 지휘봉"],
    [2,"staff","staff",-1,false,"spell","",false,false,1],
    ["PA20","한목소리","heal","ally","squad","boost",2,0.25,["b22","e12"]],
    ["lift","R",46,37,16,0.39,1.06,0xa8ff79,0.57,"veteran","signature",6.38]);
  // monarch
  elite("M01","제7대 아르덴","monarch","수호",["crest-relay","문장 방패","왕관 모양 가로 눈금과 길게 접히는 문장판"],
    [1,"shield","shield",1,false,"shield","",false,false,1],
    ["PM01","문장 교대","heal","ally","patient","shield",2,0.25,["join","s72","clean"]],
    ["wall","L",-28,-7,25,0.42,0.83,0xffdc79,0.52,"veteran","check",5.97]);
  elite("M02","제4대 로웬","monarch","수호",["twin-banner","기수 방패","양쪽 어깨의 작은 깃발과 비대칭 망토"],
    [1,"shield","shield",-1,false,"shield","",false,false,1],
    ["PM02","쌍기 진군","heal","ally","guard","boost",2,0.25,["b32","c12"]],
    ["lift","R",18,33,19,0.39,0.75,0xffca59,0.52,"proud","shift",4.56]);
  elite("M03","제9대 발테르","monarch","수호",["wing-phalanx","날개 방패","삼각 투구와 양팔에서 포개지는 날개 장갑"],
    [1,"shield","shield",1,false,"shield","",false,false,1],
    ["PM03","날개 방진","heal","ally","squad","shield",1,0.25,["s58","count"]],
    ["wall","R",16,-15,32,0.51,1.12,0xffebae,0.52,"veteran","adjust",6.24]);
  elite("M04","제2대 에크란","monarch","수호",["parallel-drive","동력 권갑","낮은 이마선과 평행하게 뻗은 두 동력축"],
    [1,"fist","fist",-1,true,"close","",false,false,1],
    ["PM04","평행 동력","heal","ally","duo","shield",2,0.25,["c25","e18"]],
    ["wall","R",32,8,15,0.24,0.89,0xffcd64,0.52,"tense","scan",3.11]);
  elite("M05","제6대 카이르","monarch","돌격",["lance-boost","가속창","앞으로 기운 외뿔과 낮게 겨눈 굵은 기병창"],
    [1,"pole","pole",-1,false,"pole","",false,false,1],
    ["PM05","가속 관통","damage","enemy","far","dash",3,0.25,["dash","h95","push"]],
    ["drive","R",7,-8,26,0.3,1.12,0xffb242,0.41,"fiery","shift",3.28]);
  elite("M06","제3대 벨릭","monarch","돌격",["heir-blade","계승검","갈라진 턱받이와 곧게 늘어진 검날"],
    [1,"blade","blade",-1,false,"thrust","TTSTST",false,false,1],
    ["PM06","물려받은 칼","damage","enemy","weak","dash",2,0.25,["dash","h85","inherit"]],
    ["cut","R",54,-31,14,0.23,1.05,0xffdb85,0.41,"careful","scan",3.93]);
  elite("M07","제8대 이솔트","monarch","돌격",["orbital-cut","공전검","머리 위로 휘날리는 긴 술과 가느다란 검"],
    [1,"blade","blade",1,false,"thrust","TSTSTS",false,false,1],
    ["PM07","공전 참격","damage","enemy","single","dash",2,0.25,["dash","h80","spin"]],
    ["drive","L",-16,7,22,0.32,0.91,0xffd98e,0.41,"precise","signature",4.19]);
  elite("M08","제5대 제른","monarch","돌격",["lone-duel","결투검","한쪽으로 기울어진 대형 견갑과 넓은 검신"],
    [1,"blade","blade",-1,false,"sweep","SSSTTS",false,false,1],
    ["PM08","단독 결투","damage","enemy","single","slash",1,0.25,["h95","alone"]],
    ["cut","R",61,21,15,0.29,1.14,0xffbc52,0.41,"proud","tilt",4.09]);
  elite("M09","제17대 트리스","monarch","돌격",["gilt-breach","돌파 망치","세로 홈이 파인 금빛 면갑과 짧은 자루의 망치"],
    [1,"hammer","hammer",-1,false,"slam","",false,false,1],
    ["PM09","금면 돌파","damage","enemy","single","dash",3,0.25,["dash","h90","self65"]],
    ["drop","R",21,-63,30,0.46,1.17,0xffb73d,0.41,"veteran","shift",5.91]);
  elite("M10","제2대 레온","monarch","돌격",["lion-roar","사자 권갑","투구를 감싼 갈기형 방열판과 두꺼운 주먹"],
    [1,"fist","fist",1,true,"close","",false,false,1],
    ["PM10","사자 포효","damage","enemy","cone","slash",1,0.25,["h93","k6"]],
    ["punch","R",29,14,24,0.23,1.17,0xffcd53,0.41,"fiery","adjust",3.04]);
  elite("M11","제4대 오르트","monarch","돌격",["crescent-pass","반월검","반월형 투구 벼슬과 길게 뻗은 가는 검"],
    [1,"blade","blade",1,false,"thrust","TSTTST",false,false,1],
    ["PM11","초승달 궤적","damage","enemy","weak","dash",2,0.25,["dash","h105","retreat"]],
    ["cut","L",-48,13,12,0.15,0.94,0xffe193,0.41,"fiery","scan",2.92]);
  elite("M12","제3대 헤리온","monarch","저격",["sight-ring","관측포","한쪽 어깨에서 앞으로 돌출된 커다란 조준환"],
    [3,"mount","mount",-1,false,"aim","",false,true,1],
    ["PM12","조준환","damage","enemy","far","shot",3,0.32,["m22","h104","retreat"]],
    ["sight","R",8,9,17,0.44,0.71,0xffd787,0.47,"precise","scan",5.12]);
  elite("M13","제3대 셀윈","monarch","화력",["binocular-fire","쌍완포","둥근 겹투구와 양팔 바깥쪽에 달린 포신"],
    [2,"dual","dual",1,true,"shot","",false,false,1],
    ["PM13","쌍안 포화","damage","enemy","pair","burst",2,0.25,["h60","h39"]],
    ["brace","R",16,8,19,0.26,0.84,0xffba48,0.47,"careful","tilt",3.84]);
  elite("M14","제5대 라비엔","monarch","제어",["no-entry","신호 타격구","등 뒤의 긴 깃발 한 줄과 손에 쥔 신호등"],
    [1,"device","hammer",1,false,"slam","",false,false,1],
    ["PM14","진입 금지","damage","enemy","line","push",2,0.25,["push","bind"]],
    ["drop","R",25,-11,17,0.43,0.67,0xffed9f,0.54,"precise","check",4.38]);
  elite("M15","제5대 타렌","monarch","제어",["resonance-split","공진판","양쪽 어깨에 동심원을 그리는 원형 공진판"],
    [1,"shield","shield",-1,false,"shield","",false,false,1],
    ["PM15","공진 분열","damage","enemy","sweep","push",1,0.25,["push","wall","h61"]],
    ["wall","R",36,2,26,0.4,0.91,0xffca78,0.54,"proud","signature",5.02]);
  elite("M16","초대 니벨","monarch","제어",["perimeter-seal","격리 방패","가느다란 안테나와 팔에 밀착된 격리 장치"],
    [1,"rifle","shield",-1,false,"shield","",false,false,1],
    ["PM16","외곽 격리","damage","enemy","rim","bind",2,0.25,["bind","m27"]],
    ["wall","R",23,9,14,0.32,0.68,0xffb953,0.54,"tense","tilt",2.96]);
  elite("M17","제2대 가렌스","monarch","제어",["triple-shade","차광 권갑","세 겹으로 포개진 차광판과 검은 무릎 고리"],
    [1,"fist","fist",1,true,"close","",false,false,1],
    ["PM17","삼중 차광","damage","enemy","sweep","drain",1,0.25,["w32","drain16"]],
    ["hook","R",44,-15,24,0.33,1.02,0xffad4c,0.54,"careful","scan",4.14]);
  elite("M18","제3대 브레아","monarch","제어",["rear-silence","침묵 권갑","양옆으로 열린 월계 수신기와 가느다란 팔 덮개"],
    [1,"heavy","fist",1,false,"close","",false,false,1],
    ["PM18","후열 침묵","damage","enemy","far","drain",3,0.25,["k10","drain24"]],
    ["punch","R",32,17,15,0.31,0.76,0xffde91,0.54,"precise","tilt",4.23]);
  elite("M19","제4대 엘리온","monarch","지원",["orbit-repair","정비 송곳","등 뒤에서 접히는 두 정비 팔과 짧은 장갑 치마"],
    [1,"mount","tool",1,false,"thrust","",false,false,1],
    ["PM19","궤도 복원","heal","ally","lead","heal",3,0.25,["r85","e25","clean"]],
    ["drive","R",13,26,18,0.48,0.73,0xffeeac,0.57,"veteran","signature",5.67]);
  elite("M20","제2대 밀렌","monarch","지원",["escort-wings","공구 권갑","둥근 눈창 한 쌍과 양쪽으로 펼치는 공구 수납 날개"],
    [1,"dual","fist",1,true,"close","",false,false,1],
    ["PM20","시종 호송","heal","ally","convoy","shield",2,0.25,["s72","c18"]],
    ["punch","R",21,-6,12,0.25,0.59,0xffc468,0.57,"tense","adjust",3.36]);

  // The original six-pose phrases alternate hands and rotate the lead.
  // The pose clock belongs to the attack packet (deployment, take).
  const phrases=[
   [0,3,4,1,2,5],[2,1,0,5,4,3],[4,5,0,3,2,1],
   [0,5,2,1,4,3],[4,3,2,5,0,1],[2,3,0,1,4,5]
  ];
  function attackPose(id,deployment,take){
   // Adjacent roster slots often deploy together. Keep their opening hands
   // staggered even when both the unit number and deployment increment.
   const seed=deployment==null?0:deployment*7+Number(id.slice(1))*8+id.charCodeAt(0);
   const phrase=phrases[(Math.floor(take/18)+Math.floor(seed/6))%phrases.length];
   return (phrase[take%6]+seed+2*Math.floor(take/6))%6;
  }
  globalThis.CoriumAttackPose=attackPose;
  globalThis.CoriumChoreography=frozen(roster);
})();

;
// The last pose pass before hand/foot IK. The rig sees public events only.
// No per-frame counters, no speculative contacts or additional strikes.
;globalThis.CoriumEliteAction=(()=>{
  'use strict';
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const span=(t,a,b)=>ease((t-a)/(b-a));
  const wave=(t,a,b,c)=>span(t,a,b)*(1-span(t,b,c));
  const limit=(n,min,max)=>Math.max(min,Math.min(n,max));
  // Start of extension during windup, hold and end of the main reach
  // after contact, chest pitch, counter-turn, lateral bank, compression.
  // All timing is relative to the individual strike's public duration.
  const strokes={
    close: [.66,.115,.59, 28,23, 7,.029],
    sweep: [.52,.167,.76, 21,46,14,.018],
    pole:  [.59,.182,.78, 31,17, 4,.025],
    thrust:[.63,.143,.68, 29,21, 6,.021],
    slam:  [.44,.301,.86, 40,14,10,.053],
    shield:[.48,.277,.80, 34,10, 4,.045],
    bow:   [.15,.307,.87, 11,34, 7,.011],
    spell: [.42,.193,.89, 24,27,11,.020],
    shot:  [.22,.088,.54, 17,13, 5,.018],
    aim:   [.10,.126,.72, 15, 7, 3,.016],
    lob:   [.24,.214,.83, 22,12, 9,.042]
  };
  function add(pose,key,x,y,z){
    const a=pose[key]??=[0,0,0];
    a[0]+=x;a[1]+=y;a[2]+=z;
  }
  // Constrain the combined upper-body pose. Earlier layers already account
  // for injury, left/right grips, pursuit and cover. Simply adding rotations
  // here would bury the face in a shield or break the sight axis.
  function steer(pose,pitch,yaw,bank,mix){
    if(!mix)return;
    const hip=pose.pelvis,chest=pose.chest??=[0,0,0],head=pose.head??=[0,0,0];
    for(let j=0;j<3;j++){
      const old=(hip?.[j]||0)+chest[j],target=j===0?pitch:j===1?yaw:bank;
      const bound=j===0?44:j===1?59:29;
      const change=limit(old+mix*(target-old),-bound,bound)-old;
      chest[j]+=change;
      head[j]=limit(head[j]-change*(j===2?.56:.79),-47,47);
    }
  }
  // The clip hand repeats after six poses. Keep the path, but carry the
  // previous foot plant and weapon mass into this particular exchange.
  function cadence(u,v,event){
    const strike=u.strike,previous=v.prep?strike?.at:strike?.at-strike?.interval;
    const gap=event.at-previous;
    const chain=gap>0&&gap<.68 ? 1-span(gap,.18,.68) : 0;
    const landed=event.at-(u.stepAt+u.stepDuration);
    const arrival=u.locomotion&&landed>=0&&landed<.24?1-span(landed,0,.24):0;
    const take=(strike?.take??-1)+(v.prep?1:0);
    const beat=take*2.399963+(u.deployment||0)*.917+Number(u.id.slice(1))*.743;
    const lift=Math.sin(beat),bank=Math.cos(beat);
    const fast=chain*.48+arrival*.29;
    return {lift,bank,fast};
  }
  // A dropped frame must not restart a 75 ms blend halfway through a
  // 150 ms windup. Keep ordinary idles and cancelled poses on their splice.
  function splice(plan,u,motion,previous,now){
    const at=plan.phase==='windup'?u.windup?.at:
      plan.name==='hit'?u.impact?.at:plan.delivery?.attack?u.strike?.at:
      motion.skillId?motion.startedAt:plan.gait?u.stepAt:null;
    return Number.isFinite(at)&&at>=previous&&at<=now?at:now;
  }

  // A swept grip can cross the IK pole, flipping the free elbow almost
  // 180 degrees in one sample. Take a bounded arc in local joint space.
  // Never filter the root or legs, nor delay an unsignalled first contact.
  const limits=[
    ['chest',15],['head',13],
    ['right_upper_arm',25],['right_forearm',29],['right_hand',33],
    ['left_upper_arm',25],['left_forearm',29],['left_hand',33]
  ];
  function settle(r,plan,u,now,field){
    if(!field||plan.forced||plan.relock||plan.outcome||plan.collapse||
       plan.name==='deploy'||plan.name==='dodge'||!Number.isFinite(now)){
      r.jointTravel=null;
      return;
    }
    const s=r.jointTravel??={at:-Infinity,axes:limits.map(([name,rate])=>{
      const q=r.nodes.get(name).quaternion;
      return {q,previous:q.clone(),rate};
    })};
    const dt=now-s.at;
    const active=s.deployment===u.deployment&&dt>=0&&dt<.125&&!plan.rewind;
    const contact=plan.phase==='impact'&&u.strike?.at>s.at&&s.phase!=='windup'||
      plan.phase==='release'&&s.phase!=='gather'&&s.phase!=='release';
    // Repeated samples of a paused frame neither coast nor advance.
    const repeat=active&&!dt&&s.key===r.key;
    const impulse=plan.phase==='impact'||plan.phase==='release'||plan.name==='hit';
    const scale=dt*(impulse?1.17:1);
    for(const {q,previous,rate} of s.axes){
      if(repeat)q.copy(previous);
      else if(active&&dt>0&&!contact){
        const arc=rate*scale;
        if(arc<Math.PI&&Math.abs(q.dot(previous))<Math.cos(.5*arc)){
          const a=q.angleTo(previous);
          if(a>arc)q.slerp(previous,1-arc/a).normalize();
        }
      }
      previous.copy(q);
    }
    s.at=now;s.deployment=u.deployment;s.key=r.key;s.phase=plan.phase;
  }

  // Behind the lead boot the second ankle used to follow nearly half
  // of the lunge, even on a rifle shot. Anchor it at bind, lift the free
  // foot on a single arc and drive the body between those two supports.
  // Angles are applied by the existing leg solver on the final hip pose.
  function plant(plan,spec,t,fast,variation){
    const g=plan.balance,v=plan.delivery;
    if(!g||!plan.shift||plan.arrival||v.brace)return;
    const {prep,kind,shot,hand,i}=v;
    const heavy=kind==='slam'||kind==='shield',tip=kind==='pole'||kind==='thrust';
    const reach=shot?0:heavy?.174:tip?.134:kind==='sweep'?.15:.19;
    const stride=reach*(1-.28*fast+.08*variation+.08*(i%3-1));
    const landing=heavy?.74:tip?.81:.70;
    const reset=heavy?.55:tip?.32:.43;
    const lead=prep?span(t,.06,landing):1-span(t,reset,1);
    const push=prep?span(t,.29,.98):1-span(t,heavy?.26:.17,heavy?.92:.79);
    const support=prep?span(t,0,.27):1-span(t,.81,1.12);
    const arc=4*lead*(1-lead);
    const gather=prep?wave(t,0,heavy?.55:.42,1):0;
    const catchUp=prep?0:wave(t,.01,heavy?.32:.22,.72);
    const load=(spec.load/34)*.024+(heavy?.026:shot?.009:.015);
    const lower=support*(load+.026*gather+.021*catchUp);
    g.depth=limit(.45*g.depth+lower,0,.142);
    g.front=stride*lead;
    g.back=0;g.width=0;
    g.lift=(prep?.24:.19)*stride*arc;
    g.support=support;
    g.travel=stride*.58*push;
    const shift=plan.shift;
    shift[0]=limit(.55*shift[0]+hand*(.019*push-.03*gather),-.086,.086);
    shift[1]=limit(.44*shift[1]-.023*gather+.011*catchUp,-.062,.061);
    // A short pre-turn comes from the waist. The shoulders delay their
    // reversal until the loaded leg is under the body.
    const torque=kind==='sweep'?10:shot?3:heavy?5:7;
    const coil=hand*torque*(gather-.51*catchUp);
    add(plan.offsets,'pelvis',2*gather,-coil,hand*(1.5*gather-.85*catchUp));
    add(plan.offsets,'chest',-2*gather,coil*.82,-hand*1.5*gather);
  }

  function stride(plan,spec,u,p){
    const g=plan.gait;
    if(!g||!plan.shift||!Number.isFinite(g.phase)||!g.load||p.backStep||
       u.passing||plan.reaction||plan.recoveryLayer)return;
    // Weight crosses the stance after each heel plant. Read the real
    // distance phase shared with foot IK, including a shortened last step.
    const phase=Math.PI*2*g.phase;
    const mass=g.heavy?1.17:spec.faction==='astra'?.84:1;
    const machine=spec.faction==='monarch',loose=spec.faction==='black_comet';
    const a=phase-(machine?.12:g.heavy?.46:.30);
    const load=g.load*(g.bend?.54:1);
    const side=-g.lead*Math.sin(a)*load;
    const step=Math.sin(2*a)*load;
    const lag=-g.lead*Math.sin(a-.46)*load;
    const settle=load*(1-Math.cos(2*(a-.12)))*.5;
    const swing=(machine?.74:loose?1.21:1)*mass;
    plan.shift[0]+=side*.018*mass;
    g.compression=(g.compression||0)+settle*(machine?.011:.008)*mass;
    const o=plan.offsets;
    add(o,'pelvis',.86*step,1.9*lag,2.6*side);
    add(o,'chest',1.9*step*mass,-4.7*lag*swing,-4.3*side);
    add(o,'head',-2.1*step,2.7*lag*swing,1.8*side);
    if(spec.fused||spec.mounted||plan.linked||
       !['fist','claw','blade','twin','shield','dual'].includes(spec.gear))return;
    for(const sign of [-1,1]){
      const arm=sign>0?'left_':'right_';
      const free=sign!==spec.hand||spec.alternating;
      const force=swing*(free?1:.36);
      add(o,arm+'upper_arm',sign*4.8*lag*force,0,sign*3.4*settle*force);
      add(o,arm+'forearm',-force*(4*settle+3.1*sign*side),0,0);
      add(o,arm+'hand',2.6*force*sign*lag,0,sign*force*1.7*step);
    }
  }

  // Stationary skills used to move both ankles with the casting pelvis.
  // Keep the feet in place through cast -> release. A walking cast retains
  // the route solver; shields keep their own wider guard stance.
  function plantSkill(plan,spec,motion){
    const v=plan.delivery;
    if(!v?.skill||v.brace||!plan.shift||plan.balance||plan.arrival||
       spec.skill!==motion.skillId||!plan.variant?.startsWith(spec.id+'/'))return;
    const t=v.t,casting=plan.name==='cast';
    if(!Number.isFinite(t)||!casting&&plan.name!=='skill')return;
    const support=casting?span(t,0,.32):1-span(t,.72,1);
    const press=casting?wave(t,0,.48,1):wave(t,0,spec.peak,.85);
    const step=plan.shift;
    const lean=Math.hypot(step[0],step[1]);
    const depth=support*(.036+spec.load*.0013+.027*press)+.23*lean;
    plan.balance={lead:spec.hand,support,pivot:0,width:0,travel:0,front:0,
      back:0,depth:Math.min(.144,depth),lift:0};
  }
  function attack(plan,u,now,spec){
    const v=plan.delivery,{kind,prep,hand,shot,i}=v;
    const profile=strokes[kind],event=prep?u.windup:u.strike;
    if(!profile||!event||!(event.at>=Math.max(u.entryAt??0,u.deployedAt??0))||
      !(event.duration>0&&event.at<=now)||(!prep&&
      !['hit','predicted','structure','graze','blocked','intercept'].includes(event.result)))return;
    const [start,hold,end,lean,twist,side,dip]=profile;
    const t=(now-event.at)/event.duration;
    const machine=spec.faction==='monarch',rough=spec.faction==='black_comet';
    const caster=kind==='spell',draw=kind==='bow',gun=shot&&!draw&&!caster;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const sweep=kind==='sweep',cross=sweep&&v.family!=='twin'&&i%2?-hand:hand;
    const late=(plan.name==='critical'||event.finishing) ? .09 : 0;
    const {lift,bank,fast}=cadence(u,v,event);
    const rhythm=([0,.03,-.025,.043,.025,-.036][i]||0)+.023*lift-.044*fast;
    const strength=(plan.reaction?.5:1)*(event.result==='graze'?.65:1);
    const sink=event.result==='blocked'||event.result==='intercept';
    const intent=prep?span(t,0,.44):1-span(t,.52+late,1.07+late);

    // One reach per event. The previous layers blended distinct clocks and
    // could re-extend a withdrawn weapon in the second half of a stroke.
    const extension=prep?span(t,start+rhythm,(gun||draw) ? .81 : 1):
      1-span(t,hold+rhythm+late,end+rhythm+late-(sink?.10:0));
    v.drive=extension;
    if(!prep&&t>=1.12+late)return;
    const wind=prep?intent*(1-extension):0;
    const weight=prep?0:wave(t,0,heavy?.28:.17,.64+late);
    const catchUp=prep?0:wave(t,hold+late,heavy?.71:.57,1.07+late);
    const load=(prep?.74*wind:weight+.46*catchUp)*strength;
    const balance=plan.balance;
    if(balance&&balance.support>0&&!plan.arrival){
      // Apply before plantFeet so both boots retain the authored targets.
      balance.depth=Math.min(.164,balance.depth+dip*load*balance.support);
    }
    let pitch,yaw,roll;
    if(gun){
      // Brace during the sight picture. Kicks on a burst are already fitted
      // to individual muzzle stamps. Let the stock settle after the volley.
      const kick=prep?0:wave(t,-.036,kind==='lob'?.224:.129,kind==='lob'?.64:.47);
      const recoil=spec.salvo>1?.52*kick+.48*v.kick:kick;
      pitch=prep?lean*intent:lean*(1-span(t,0,.22))-lean*1.39*recoil+11*catchUp;
      yaw=hand*(twist*(prep?intent:extension)-14*recoil+7*catchUp);
      roll=hand*side*(.64*intent+recoil-.83*catchUp);
    }else if(draw){
      pitch=prep?-lean*intent:-lean*extension+12*catchUp;
      yaw=hand*(twist*intent+11*wind-17*weight);
      roll=hand*side*(weight-intent);
    }else{
      const pull=kind==='slam'?32:kind==='shield'?11:sweep?16:20;
      pitch=lean*extension-pull*wind+(heavy?9:-11)*catchUp;
      yaw=cross*(twist*wind-(sweep?19:twist*.82)*extension-
        (sweep?37:caster?10:5)*weight+17*catchUp);
      roll=cross*side*(wind-.63*extension+(sweep?1.42:.46)*weight-.58*catchUp);
    }
    // The hands arrive first with a point. Heavy blades continue down,
    // long shafts retract on axis and a shield meets resistance squarely.
    // The counterweight is a separate, slower beat with no further reach.
    const brace=prep?0:wave(t,.03,heavy?.36:.24,.74+late);
    const settle=prep?0:wave(t,.34,heavy?.82:.71,1.10+late);
    const returning=settle*(1-fast*.55);
    const steel=kind==='pole'||kind==='thrust';
    const oppose=sink?1.32:event.result==='graze'?.48:1;
    const tension=wind+brace-.68*returning;
    const weightShift=heavy?7.5:gun?3.3:5;
    pitch+=weightShift*((heavy?.81:.45)*brace-returning*.62+
      lift*tension*.56-fast*wind)*oppose;
    yaw+=cross*(sweep?11:steel?3.5:6.5)*(bank*tension-.63*returning);
    roll+=cross*(gun?3:5)*lift*(wind+returning-.47*brace);
    if(balance?.support>0&&!plan.arrival&&!plan.reaction){
      const k=balance.support*strength;
      // plantFeet re-solves both soles after this short redistribution.
      plan.shift[0]=limit(plan.shift[0]+k*cross*(.018*bank*wind-.023*returning),-.14,.14);
      const resist=gun?-.019:heavy?-.024:steel?-.013:.009;
      plan.shift[1]=limit(plan.shift[1]+k*(resist*oppose*brace-.016*returning),-.14,.14);
      balance.depth=Math.min(.164,balance.depth+k*.014*returning);
    }
    // Oppose the weapon through the neck and trailing shoulder. Keep the
    // original stance accents, especially adjacent left/right-hand strikes.
    const mix=strength*intent*(spec.salvo>1?.51:machine?.79:.72);
    steer(plan.offsets,pitch,yaw,roll,mix);
    plant(plan,spec,t,fast,lift);
    if(!mix||spec.fused||spec.mounted||plan.linked||gun||draw)return;
    const grip=v.kineticGrip??={};
    const lead=grip.lead??=[0,0,0,0,0,0];
    const arc=sweep?wind-weight:0,stop=kind==='slam'?wind-weight:0;
    lead[0]+=cross*.071*arc*mix;
    lead[1]+=(.072*stop+.024*wind-.033*catchUp)*mix;
    lead[2]+=(.024*extension-.045*wind-.058*catchUp)*mix;
    lead[3]+=(-18*stop+8*catchUp)*mix;
    lead[4]+=cross*18*arc*mix;
    // Break the weapon line only after contact. A shaft stays parallel,
    // a shield rolls out and a blade follows the cutting shoulder.
    if(!prep&&!steel){
      const drift=returning*mix;
      const tip=kind==='slam'?15:kind==='shield'?-7:sweep?10:4;
      lead[3]+=tip*drift;
      lead[4]+=cross*(sweep?17:kind==='shield'?12:6)*drift;
      lead[1]+=(kind==='slam'?-.064:kind==='close'?.057:.033)*drift;
    }
    // Never move a secondary hand off a shared shaft.
    if(v.family==='fist'||v.family==='claw'||v.family==='twin'){
      const off=grip.other??=[0,0,0,0,0,0];
      off[0]-=hand*(rough?.052:.034)*weight*mix;
      off[1]+=.063*extension*mix;
      off[2]-=.062*extension*mix;
    }
  }
  // Only the resolved receipt is authoritative. Its source and victim
  // coordinates stay valid if either unit has since moved or disappeared.
  const windows={intercept:.16,graze:.225,hit:.295,predicted:.46};
  function receive(plan,u,p,now,spec){
    const hit=u.impact;
    if(!hit||!(hit.loss>0&&u.hp>0)||hit.result!==plan.reaction||
       !(hit.at>=Math.max(0,u.entryAt??0,u.deployedAt??0)))return;
    const t=(now-hit.at)/windows[hit.result];
    if(!(t>=0&&t<1))return;
    const dx=hit.sx-hit.x,dz=hit.sy-hit.y,len=Math.hypot(dx,dz);
    if(!(len>1e-4&&Number.isFinite(len)))return;
    const a=p.yaw||0,cs=Math.cos(a),sn=Math.sin(a);
    const side=(dx*cs-dz*sn)/len,front=(dx*sn+dz*cs)/len;
    const braced=plan.delivery?.brace;
    const guard=hit.result==='intercept',glance=hit.result==='graze';
    const critical=hit.result==='predicted',machine=spec.faction==='monarch';
    const shield=spec.weapon==='shield';
    const seed=hit.at*1.37+(hit.stroke||0)*2.4+(hit.take||0)*1.61+
      (hit.serial||0)*.39+(u.deployment||0)*1.06;
    const turn=Math.sin(seed),lean=Math.cos(seed);
    const near=Math.abs(side)>.15?Math.sign(side):turn>0?1:-1;
    const weapon=globalThis.CoriumChoreography?.[hit.weaponId];
    const kind=weapon?.kinds?.[globalThis.CoriumAttackPose?.(hit.weaponId,hit.serial,hit.stroke||0)]||weapon?.kind;
    const blunt=kind==='slam'||kind==='shield'||kind==='lob';
    const cut=kind==='sweep',point=kind==='pole'||kind==='thrust'||kind==='aim';
    // One dominant reaction for simultaneous strikes. A rapid second hit
    // catches a loaded leg instead of repeating another full extension.
    let previous=Infinity;
    for(const e of globalThis.CoriumContact400?.get(u)||[]){
      const dt=hit.at-e.at;
      if(e.loss>0&&dt>1e-6&&e.at>=(u.entryAt??0))previous=Math.min(previous,dt);
    }
    const stagger=1-span(previous,.09,.39);
    const intensity=span(Math.sqrt(hit.loss/u.hp),.08,.55);
    const power=(.53+.57*intensity)*(machine?.88:1)*(1-.27*stagger);
    const start=point?.079:blunt?.143:.108;
    const impact=wave(t,-.055,start+.023*turn,.44+.035*lean);
    const lag=wave(t,.055,start+.13,.54);
    const catchUp=wave(t,.18,machine?.42:.54+.042*lean,.85);
    const restore=wave(t,.48,.746+.035*turn,1);
    const force=power*(critical?1.19:guard?.57:glance?.71:1);
    const blow=impact*force,recoil=lag*force,load=catchUp*force;
    const push=(blunt?1.17:point?.87:1)*(critical?1.23:1);
    const individual=plan.name==='hit'&&!p.moving&&!plan.arrival&&!braced;
    const torso=plan.offsets;
    if(individual){
      let pitch,twist,bank;
      if(guard){
        pitch=(shield?12:8)*blow+6*load;
        twist=near*(13*blow-6*load);
        bank=near*(5*recoil-3*load);
      }else if(glance){
        pitch=8*blow-5*restore;
        twist=near*(40*blow+12*recoil-15*load);
        bank=near*(18*recoil-7*load);
      }else{
        const arc=push*(point?34:31)*blow;
        pitch=-front*arc+(blunt?26:19)*load+turn*6*recoil-6*restore;
        twist=near*((cut?28:point?9:15)*blow+(6+8*lean)*recoil-11*load);
        bank=side*arc+near*((cut?10:4)*recoil-5*load);
      }
      steer(torso,pitch,twist,bank,(.81-.15*intensity)*(1-span(t,.78,1)));
      // Hit clips have no locomotion IK by default. Keep the bind stance
      // under both hips while the knees take the load and the far foot
      // catches it. Raise only a heel on a heavy impact. No grid offset.
      if(!plan.delivery&&!plan.balance&&plan.shift){
        const anchor=1-span(t,.74,1);
        const contact=guard?.018:glance?.027:critical?.099:.065;
        const dip=contact*(.22*blow+.52*recoil+load*(1+.33*stagger));
        const shift=plan.shift;
        const lateral=glance?near*.035*lag:0;
        shift[0]=limit(.47*shift[0]-.045*side*blow-lateral*front,-.102,.102);
        shift[1]=limit(.47*shift[1]-.039*front*blow+lateral*side,-.112,.112);
        plan.balance={lead:near,support:anchor,pivot:0,travel:0,width:0,
          front:0,back:0,depth:Math.min(.148,dip+.34*Math.hypot(...shift)),
          lift:critical&&!machine?.023*recoil:0};
        plan.delivery={e:0};
      }
      if(!spec.fused&&!spec.mounted&&!plan.linked){
        // Let the exposed arm yield first. The other arm closes across the
        // centre later. Preserve the grip of any two-handed prop.
        const paired=spec.weapon==='pole'||spec.weapon==='bow'||spec.weapon==='rifle'||
          spec.weapon==='heavy'||spec.weapon==='staff';
        if(!paired)for(const sign of [-1,1]){
          const arm=sign===1?'left_':'right_',same=sign===near;
          const raise=(same?recoil:load)*(shield&&sign===spec.hand?1.21:1);
          const cast=(same?blow:recoil)*(glance?-1:1);
          add(torso,arm+'upper_arm',13*cast-17*raise,near*(7*cast-4*raise),sign*9*raise);
          add(torso,arm+'forearm',-15*raise+5*restore,sign*6*cast,-near*4*raise);
          add(torso,arm+'hand',-6*cast+5*raise,near*4*raise,sign*6*cast);
        }
      }
    }else if(braced){
      // Keep both shield grips and the brace solver, absorb into the rear
      // knee, then tip the outer edge back toward the source.
      braced.depth=Math.min(.206,braced.depth+.031*(recoil+.74*load));
      braced.flinch=Math.min(1,braced.flinch+.48*blow);
      add(torso,'chest',-9*front*blow+6*load,near*(8*blow-4*load),side*8*recoil);
    }else{
      // A moving or attacking unit keeps its gait and fitted contact.
      const k=p.moving?.66:.43;
      add(torso,'chest',k*(-10*front*blow+4*load),k*near*7*recoil,k*side*10*blow);
    }
    // The eyes return before the weight comes off the catching foot.
    const k=individual?1:.56;
    add(torso,'head',k*(guard?9*blow:-6*front*recoil+8*load),
      k*near*(8*load-6*restore),-k*near*5*recoil);
  }
  function alert(plan,u,now,spec){
    if(plan.phase!=='idle'||plan.name!=='idle'||plan.reaction||plan.inertia||
      plan.watch?.turning||plan.company||plan.alert||plan.culture||u.windup||u.rejoining)return;
    const since=now-Math.max(u.entryAt??0,u.deployedAt??0,u.impact?.at??0,u.strike?.at??0,
      Number.isFinite(u.stepAt)?u.stepAt+(u.stepDuration||0):0);
    const amount=span(since,.2,.61);
    if(!amount)return;
    const seed=Number(spec.id.slice(1))*1.931+(u.side||0)*3.07+(u.deployment||0)*2.53;
    const loop=(now/spec.period+seed)%1;
    const machine=spec.faction==='monarch',scout=spec.preferred==='scan';
    const organic=spec.faction==='astra',h=spec.hand;
    const flick=wave(loop,.085,machine?.15:.24,.48)-.62*wave(loop,.57,.685,.89);
    const eyes=span(loop,.045,.107)-span(loop,.34,.423)-
      .63*(span(loop,.542,.633)-span(loop,.78,.93));
    const breath=machine?0:Math.sin(now*(2.06+.23*Math.sin(seed))+seed);
    const set=amount*(machine?.71:organic?1.18:1);
    const sway=h*(spec.preferred==='shift'?8:4)*flick;
    const dip=spec.preferred==='check'||spec.preferred==='adjust'?5:2;
    // A quick look leads the slower carriage of armour. Mechanical rigs
    // lock on the bearing instead of sharing an organic breathing cycle.
    add(plan.offsets,'head',set*(dip*flick-1.25*breath),set*h*(scout?16:10)*eyes,-set*sway*.71);
    add(plan.offsets,'chest',set*(1.68*breath-dip*flick*.46),set*h*6*flick,set*sway);
  }
  function apply(id,plan,u,p,now,battle,motion){
    const spec=globalThis.CoriumChoreography?.[id];
    if(!spec||!p.field||u.hidden||u.live===false||u.curhp<=0||battle?.winner!=null||
       p.backStep||p.forced||p.relock||p.pivot||p.miss||p.lookAhead||motion.walk||
       plan.forced||plan.status||plan.collapse||plan.relock||plan.pivot||plan.turnStep||
       plan.outcome||plan.name==='death'||plan.name==='dodge'||plan.name==='deploy'||plan.name==='retreat')return;
    if(!motion.skillId&&plan.reaction&&battle?.phase==='action')receive(plan,u,p,now,spec);
    if(plan.gait&&p.moving&&plan.name==='walk')stride(plan,spec,u,p);
    if(p.moving||plan.delivery?.brace||plan.gait)return;
    if(motion.skillId){
      const v=plan.delivery;
      plantSkill(plan,spec,motion);
      if(!v?.skill||spec.fused||spec.mounted||plan.linked||plan.name==='dodge')return;
      // A glance to the active hand before release, then back to the target.
      // Never change the cast endpoints or the authored grip.
      const mark=wave(v.t,0,v.casting?.62:.32,1);
      if(mark)add(plan.offsets,'head',(v.casting?4:-3)*mark,spec.hand*5*mark,-spec.hand*2*mark);
      return;
    }
    if(plan.delivery?.attack){
      if(battle.phase==='action')attack(plan,u,now,spec);
    }else if(!globalThis.CoriumBearing)alert(plan,u,now,spec);
  }
  return Object.freeze({apply,splice,settle});
})();

;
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
  function pose(key,cast,t,rig,set,shift){
    if(key?.[0]!=='P')return;
    const id=key.slice(1),line=score[id],fit=globalThis.CoriumChoreography?.[id];
    if(!line||!fit)return;
    const [style,lean,coil,through,arm,off,wide,bend,advance,arrest]=line;
    const swipe=slices.has(style),heavy=style==='maul',aim=aimed.has(style);
    const back=style==='hook'||style==='draw',high=style==='bloom'||style==='signal';
    const hand=fit.hand,join=locked.has(id),multi=style==='cross'||style==='double'||style==='echo';
    // Cast and release meet at the exact same sample. The simulation remains
    // authoritative even for a frame that skips directly to the follow-through.
    const track=(a,b,c,lag=0)=>{
      if(cast)return t<.65?mix(0,a,(t-lag)/(.65-lag)):mix(a,b,(t-.65-lag)/(.35-lag));
      const stop=arrest+lag;
      if(t<stop)return mix(b,c,(t-lag)/arrest);
      const settle=stop+(1-stop)*.77;
      return t<settle?mix(c,-.055*c,(t-stop)/(settle-stop)):mix(-.055*c,0,(t-settle)/(1-settle));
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
    shift([.0009*turn,.01*step]);
    set('pelvis',pitch*.29,turn*.37,bank*.24);
    set('chest',pitch*.71,turn*.63,bank*.76);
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
      const flex=track(style==='bow'&&!main?-67:-37,back?-51:-12,heavy?-9:-28,.085);
      set(label+'upper_arm',w*push,w*(sweep+s*spread*.16),s*w*spread);
      set(label+'forearm',flex*w,w*s*(style==='weave'?turn*.59:spread*.12),w*bank*.39);
      set(label+'hand',w*track(9,-10,6,.10),w*sweep*.31,w*s*spread*.28);
      const knee=load*(main?1:.74),reach=(main?1:-1)*step*1.58,open=s*weight*(swipe?7:4);
      set(label+'thigh',-knee-reach,-open*.62,open);
      set(label+'shin',knee*1.78,0,0);
      set(label+'foot',reach-.78*knee,0,-open);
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

;
// Local secondary motion, sampled from the same clip time as combat-motion.
// The clip owns contact, reach, stepping, aim and the two-handed grip solve.
;globalThis.CoriumSkillStrokes=(()=>{
  'use strict';
  // Each skill has a distinct braking pose. Shoulder catch (fraction of
  // release), torso pitch, twist, wrist roll (degrees in the leading hand).
  // A negative pitch opens the chest, e.g. venting steam or raising a signal.
  const catchPose={
    U01:[.43, 8,-3,  5], U02:[.31, 7, 8, -6], U03:[.32, 6,14, -9], U04:[.46, 6,-4,  0],
    U05:[.26,10, 7, -8], U06:[.40, 7,15, 13], U07:[.38,13, 6,  0], U08:[.25,10, 4, -5],
    U09:[.27,-3,-2,  0], U10:[.37,-6,-4,  0], U11:[.35,-5, 5,  0], U12:[.31,-5,-2,  0],
    U13:[.40,-6, 6,  0], U14:[.47, 6,-5,  0], U15:[.44,-4,-9, 11], U16:[.36, 8,-5,  0],
    U17:[.50, 7, 4,  0], U18:[.31, 9, 8, -5], U19:[.52, 5, 8,  8], U20:[.47,-8,-3, 12],
    B01:[.37, 9,-5, -6], B02:[.25,11, 8, -4], B03:[.43,-9,-9,  5], B04:[.27,10,11, -9],
    B05:[.23,10,-9, -8], B06:[.28, 7,11,-14], B07:[.34,-9,-9,-12], B08:[.31,12, 5, -9],
    B09:[.25,-5, 3,  0], B10:[.28,-8,-6,  0], B11:[.35,-8, 3,  0], B12:[.40,-7,10, 13],
    B13:[.38,-8,13,-14], B14:[.32,11, 7,-10], B15:[.46,-7, 9, -9], B16:[.21, 9,-9, -5],
    B17:[.42, 8,-9, -7], B18:[.37, 6, 8,-11], B19:[.28, 5,-8,  0], B20:[.37, 4, 7,  0],
    A01:[.55,10, 4, -5], A02:[.41,-3,16, 10], A03:[.57,-9,-6, 12], A04:[.37,12,-7, -6],
    A05:[.44, 6,14, 10], A06:[.38, 7,-8, -5], A07:[.49, 9,11, -7], A08:[.52,-6, 8,  9],
    A09:[.29,-3,-4,  0], A10:[.41,-7, 3,  0], A11:[.45, 4,-16, 9], A12:[.35,-3, 4,  0],
    A13:[.41,12,-6, -8], A14:[.54,-4,11, 13], A15:[.51,-6,-12,-9], A16:[.39, 4,-7,  0],
    A17:[.50,-8,-4, 14], A18:[.49, 4,-10,12], A19:[.55, 6,12, -9], A20:[.56,-10,4, 10],
    M01:[.34, 8,-7, -5], M02:[.45,-6, 6,  7], M03:[.49,-4,-3,  8], M04:[.40, 3,-11,10],
    M05:[.23,12, 5, -6], M06:[.29, 8,15,-12], M07:[.39, 7,16, 11], M08:[.22, 9,-12,-8],
    M09:[.30,12, 7, -6], M10:[.34,-9, 6, 10], M11:[.35,-5,-15,12], M12:[.24,-4,-2,  0],
    M13:[.33,-6, 5,  0], M14:[.37, 7,-9,  7], M15:[.33, 6,15,  6], M16:[.41, 5,-11, 0],
    M17:[.48,-5, 8, -9], M18:[.32,-4, 6,  0], M19:[.46, 4,-6, 10], M20:[.44, 4,11,  8]
  };
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const wave=(t,a,b,c)=>ease((t-a)/(b-a))*(1-ease((t-b)/(c-b)));
  const holds=new Set(['wall','cover','lock','root','mend','snare']);
  const rolls=new Set(['bloom','weave','signal','arc','draw','vent']);
  const clamp=(x,m)=>Math.max(-m,Math.min(m,x));
  function add(o,k,x,y,z){
    const r=o[k]??=[0,0,0];
    r[0]+=x;r[1]+=y;r[2]+=z;
  }
  function apply(id,plan,u,p,now,battle,motion,progress){
    if(!motion.skillId||!p.field||u.hidden||u.live===false||u.curhp<=0||
       battle?.winner!=null||p.backStep||p.forced||p.relock||p.pivot||p.miss||
       plan.forced||plan.status||plan.collapse||plan.relock||plan.pivot||
       plan.turnStep||plan.outcome||!plan.delivery?.skill)return;
    const spec=globalThis.CoriumChoreography?.[id],casting=motion.name==='cast';
    if(!spec||spec.skill!==motion.skillId||!plan.variant?.startsWith(id+'/')||
       (!casting&&motion.name!=='skill'))return;
    const t=progress??plan.delivery.t;
    if(!(0<t&&t<1))return; // exact original pose on both sides of the splice
    const style=plan.variant.slice(id.length+1),[stop,lean,turn,roll]=catchPose[id];
    const fixed=spec.fused||spec.mounted||plan.linked||!roll;
    const sight=plan.delivery.aim,hold=holds.has(style),flow=rolls.has(style);
    const walking=!!(p.moving||motion.walk||plan.gait),brace=plan.delivery.brace;
    // Derive variation from the public cue, independent of render history.
    // Reconstruct the release stamp for the gather, even on skipped frames.
    const stamp=Math.round(1000*((motion.startedAt??0)+(casting?spec.castTime:0)));
    const actor=(u.deployment||0)*83+id.charCodeAt(0)*37+Number(id.slice(1));
    const seed=Math.imul(stamp+actor,0x9e3779b1)>>>0;
    const take=seed/4294967296,side=((seed>>>8)&255)/127.5-1;
    const force=(.84+take*.32)*(plan.reaction?.33:brace?.58:walking?.72:1);
    const organic=spec.faction==='astra',machine=spec.faction==='monarch';
    const lag=(organic?.088:machine?.035:.061)+.016*side;
    const load=(sight?.34:flow?.48:.53)+.1*side;
    const stopAt=stop+.042*side,returnAt=stopAt+(1-stopAt)*(hold?.68:flow?.60:.42);
    // Hips change direction before the chest. Shields sustain pressure,
    // heavy impacts compress early, blooms unfold out to the fingertips.
    const plant=casting?wave(t,0,load*.72,.92):wave(t,0,stopAt*.59,returnAt);
    const set=casting?wave(t,.025,load,sight?.78:1):0;
    const push=casting?0:wave(t,0,sight?.14:stopAt,returnAt);
    const holdWeight=!casting&&hold?wave(t,stopAt*.55,stopAt+.13,returnAt+.07):0;
    const catchBack=casting?wave(t,.56,.79,1):wave(t,stopAt,returnAt,1);
    // Follow the authored alternating beats, including a cross cut changing
    // shoulder at .31. Never replay a conditional hit or emit a new shot.
    let reverse=0;
    if(!casting){
      if(style==='cross'||style==='double')reverse=-1.45*wave(t,.05,.31,.63);
      if(style==='triple'||style==='shutter'||style==='barrage')
        reverse=wave(t,.01,.16,.30)-1.4*wave(t,.21,.37,.59);
      if(style==='weave')reverse=-.81*wave(t,.12,.31,.54);
    }
    const drive=push-.82*set-.39*catchBack+.34*holdWeight;
    const rotation=drive+reverse;
    const hip=walking||brace||plan.reaction?0:force*(sight?.35:1);
    const x=hip*lean*.30*plant*(casting?-1:1);
    const y=hip*turn*.33*plant*(casting?-1:1);
    const z=hip*spec.hand*(1.8+side)*plant;
    const o=plan.offsets;
    add(o,'pelvis',x,y,z);
    const pitch=force*lean*drive;
    const twist=force*turn*rotation;
    const bank=force*(sight?.14:1)*(turn*.30*rotation+spec.hand*(side*4*drive-2*plant));
    add(o,'chest',pitch,twist,bank);
    // Eyes acquire first and skim ahead of the recovery. Two-handed
    // sights keep the head and both grips registered to their weapon.
    const look=casting?wave(t,0,.25,.62):wave(t,stopAt*.74,returnAt,1);
    const glance=sight||plan.reaction?0:force*look;
    add(o,'head',-.71*(x+pitch)+clamp(-spec.rise*.09,5)*glance,
        -.82*(y+twist)+glance*(side*4+turn*.24),-.65*(z+bank));
    if(fixed||brace||plan.reaction)return;
    // Let the elbow absorb momentum before the wrist unwinds. Retracting
    // hooks pull through the elbow, shields stay up while the torso settles.
    const pull=style==='hook'||style==='draw';
    const open=flow||style==='crescent';
    for(const s of [-1,1]){
      const main=s===spec.hand,key=s===1?'left_':'right_';
      const trail=lag*(main?1:1.55);
      const strength=force*(main?1:(spec.gear==='twin'||spec.gear==='dual')?.88:.52);
      const elbow=casting?-wave(t,trail,load+trail,1):
        wave(t,trail,stopAt+trail,returnAt+trail*.42)+.52*reverse;
      const wrist=casting?-wave(t,trail,.58+trail,1):
        wave(t,trail,stopAt+1.45*trail,1)-.44*wave(t,returnAt,.92,1);
      const arc=strength*(main?1:-1)*(elbow+.45*reverse);
      add(o,key+'upper_arm',(pull?9:open?-8:-5)*arc,turn*.45*arc,
        s*strength*((open?11:hold?5:-4)*elbow+side*3*catchBack));
      add(o,key+'forearm',strength*((pull?-14:hold?-4:7)*elbow-6*catchBack),s*roll*.5*arc,0);
      add(o,key+'hand',-4*strength*wrist,roll*.29*arc,s*roll*strength*wrist);
    }
  }
  return Object.freeze({apply});
})();

;
// Secondary acting on the public pose timeline, before grip and foot IK.
// No hidden orders, wall clock, per-frame random choices or extra targets.
;globalThis.CoriumBearing=(()=>{
  'use strict';
  const clip=n=>n<=0?0:n>=1?1:n;
  const smooth=n=>{const t=clip(n);return t*t*(3-2*t)};
  const rise=(t,a,b)=>smooth((t-a)/(b-a));
  const beat=(t,a,b,c,d)=>rise(t,a,b)*(1-rise(t,c,d));
  const priority={scan:0,check:1,adjust:1,shift:2,tilt:3,signature:3};
  // Two different orders with the same first pose. Neighbouring phrases
  // cannot repeat, even across a shuffle boundary.
  const order=[[0,2,1,3],[0,1,3,2],[0,3,2,1]];
  function add(o,key,x,y,z){
    const q=o[key]??=[0,0,0];
    q[0]+=x;q[1]+=y;q[2]+=z;
  }
  function pivot(spec,o,arc,t,moving,aiming){
    if(!Number.isFinite(t)||!(t>0&&t<1)||!Number.isFinite(arc)||Math.abs(arc)<.055)return;
    const clock=spec.faction==='monarch',weight=spec.gear==='heavy'||spec.gear==='hammer'||spec.gear==='shield';
    const force=Math.min(1,Math.abs(arc)*.65)*(moving?.85:aiming?.7:1);
    const side=Math.sign(arc),dir=side*force;
    const eye=beat(t,0,clock?.12:.18,.21,.58);
    const swivel=beat(t,.04,weight?.38:.29,.43,.78);
    const catchFoot=beat(t,.34,.65,.70,1);
    const check=beat(t,.62,clock?.77:.83,.85,1);
    // Eyes break first. The loaded shoulder lags one beat, the pelvis
    // resists and the upper body brakes on the receiving foot.
    add(o,'head',force*(1.4*swivel-2*check),dir*(9*eye-4*swivel-2*check),-dir*2.8*catchFoot);
    add(o,'chest',force*((weight?5:3)*catchFoot-1.7*check),
      dir*(7.5*swivel-(clock?1:4)*check),dir*(3.8*catchFoot-2.2*swivel));
    if(aiming)return;
    add(o,'pelvis',1.2*force*catchFoot,-dir*4.5*swivel,dir*1.4*catchFoot);
    if(!spec.fused&&!spec.mounted&&spec.melee&&spec.gear!=='pole'){
      const near=side>0?'left_':'right_';
      add(o,near+'upper_arm',3.8*force*catchFoot,-dir*4*swivel,dir*3*check);
      add(o,near+'forearm',force*(-5*catchFoot+2*check),0,0);
    }
  }
  function rest(spec,plan,u,p,now){
    if(plan.name!=='idle'||plan.phase!=='idle'||plan.gait||plan.inertia||plan.arrival||
       plan.delivery?.attack||plan.delivery?.brace||plan.recoveryLayer||plan.company||
       plan.culture||plan.alert||u.windup||u.rejoining||p.watch?.turning)return;
    const seed=Number(spec.id.slice(1))*41+spec.id.charCodeAt(0)*17+(u.deployment||0)*13+(u.side||0)*11;
    const elapsed=now-(u.entryAt??0);
    const last=Math.max((u.entryAt??0)+1.04,u.strike?.at??-1,u.impact?.at??-1,u.healedAt??-1,
      Number.isFinite(u.stepAt)?u.stepAt+(u.stepDuration||0):-1);
    const force=rise(now-last,.24,.64)*((plan.combatRest||plan.duel)?.42:1);
    if(!force)return;
    const clock=elapsed/spec.period+(seed%89)/89,slot=Math.floor(clock);
    const take=(seed+Math.floor(slot/4))%3;
    const gesture=(order[take][slot%4]+priority[spec.preferred])%4;
    const hash=(seed*37+slot*71+Math.floor(slot/3)*29)%101;
    const k=hash/100,sign=(hash%2?1:-1)*spec.hand;
    const mech=spec.faction==='monarch',bio=spec.faction==='astra',rogue=spec.faction==='black_comet';
    const drive=force*(bio?1.16:rogue?1.08:1),o=plan.offsets;
    const t=clip((clock-slot-(.06+.22*k))/(.59-.21*k));
    if(t<=0||t>=1)return;
    const first=beat(t,.01,mech?.096:.17,.37,.61);
    const echo=beat(t,.51,mech?.64:.71,.76,.94);
    const roll=beat(t,.10,.34,.48,.87);
    const settle=beat(t,.39,.54,.66,1);
    const glance=drive*sign*(first-(mech?.24:.51)*echo);
    const momentum=drive*sign*(roll-(mech?.15:.39)*settle);
    const target=Math.min(1,Math.abs(p.watch?.gaze??0)/16);
    const free=1-.82*target;
    if(gesture===0){
      // Check the flank, then the near edge. A moving threat owns the eyes.
      add(o,'head',drive*(2*echo-first),free*(spec.role==='저격'?18:13)*glance,-2*momentum);
      add(o,'chest',.8*drive*roll,free*6.5*momentum,1.6*momentum);
    }else if(gesture===1){
      // Check the active hand. Never break a two-handed or fused grip.
      const hand=spec.hand,prefix=hand>0?'left_':'right_';
      add(o,'head',free*drive*(8*first-2*echo),free*hand*drive*6*roll,hand*drive*3*roll);
      add(o,'chest',drive*(3*roll-2*settle),-hand*drive*3*roll,0);
      if(!spec.fused&&!spec.mounted&&['shield','fist','blade','dual','device','claw'].includes(spec.gear)){
        const brace=spec.gear==='shield'?1.33:1;
        add(o,prefix+'upper_arm',-drive*6*roll*brace,0,hand*drive*3*roll);
        add(o,prefix+'forearm',-drive*10*settle*brace,hand*drive*4*roll,0);
        add(o,prefix+'hand',drive*4*settle,0,hand*drive*5*echo);
      }
    }else if(gesture===2){
      // Change the loaded leg without moving the root or the planted toes.
      add(o,'pelvis',1.4*drive*roll,-2*momentum,2.7*momentum);
      add(o,'chest',-2*drive*settle,5*momentum,-6*momentum);
      add(o,'head',drive*settle,-3*momentum,2*momentum);
    }else{
      // Servo indexing, checking the sights, a wary glance over one shoulder,
      // or a lifted chin and unfurling chest on living Astra rigs.
      const lift=bio?-7:rogue?4:mech?2:-2;
      add(o,'head',drive*lift*(first-.38*echo),free*(mech?16:rogue?15:7)*glance,(rogue?6:2)*momentum);
      add(o,'chest',drive*(bio?-5:2)*roll,(rogue?8:4)*momentum,(bio?5:2)*momentum);
    }
  }
  function apply(id,plan,u,p,now,battle,motion){
    const spec=globalThis.CoriumChoreography?.[id];
    if(!spec||!p.field||!plan.offsets||!Number.isFinite(now)||u.live===false||u.hidden||
       u.curhp<=0||battle?.winner!=null||p.forced||p.backStep||p.relock||p.pivot||p.miss||
       plan.reaction||plan.forced||plan.status||plan.collapse||plan.outcome||plan.pivot||
       motion.skillId||u.locomotion?.regroup&&p.moving||
       !['idle','walk','guard'].includes(plan.name))return;
    if(p.sightTurn)return pivot(spec,plan.offsets,p.sightTurn.arc,p.sightTurn.t,false,true);
    if(p.turnStep||p.moving){
      const t=p.moving?(p.progress??1)/.32:p.turnProgress??p.turnStep.progress;
      return pivot(spec,plan.offsets,p.turnStep?.turn??p.turn,t,p.moving,false);
    }
    rest(spec,plan,u,p,now);
  }
  return Object.freeze({apply});
})();

;
// An original relief pass over the verified Unity player. All coordinates are
// in battlefield cells. Nothing in this file participates in the pick graph.
;globalThis.CoriumFrontier=(()=>{
  'use strict';
  const {sin,cos,PI,hypot,abs,min,max,floor}=Math,TAU=2*PI;
  const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const blend=(a,b,t)=>plus(mul(a,1-t),mul(b,t));
  const norm=a=>mul(a,1/(hypot(...a)||1));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const up=[0,1,0],rgb=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
  const palettes=[
    [0x1d3745,0x385569,0x607775,0x879882,0xded7a4,0xd5f6cb,0x51e8db],
    [0x3d2631,0x763a37,0xb95638,0xe38b4f,0xffc072,0xffefa4,0x57e9e4],
    [0x152339,0x163c42,0x296052,0x60973e,0xb0d964,0xe2fc89,0x8dffda],
    [0x19172d,0x2e2844,0x473751,0x645177,0x99819a,0xfab14f,0xff4a16]
  ];
  function sculpt(stage,low=false){
    const region=floor((stage-1)/5),variant=(stage-1)%5;
    const coast=region===0,iron=region===1,wood=region===2,core=region===3;
    const ink=palettes[region],points=[],tones=[],motion=[];
    let seed=0,dx,dz;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const range=(a,b)=>a+rnd()*(b-a);
    const radial=(p,a,r,h=0)=>plus(p,[r*cos(a),h,r*sin(a)]);
    const key=norm([-.68,.91,.34]);
    function face(a,b,c,hex,shade=1,kind=0,d=null){
      let v=norm(cross(diff(b,a),diff(c,a)));
      if(v[1]<0)v=mul(v,-1);
      const noon=max(0,v[0]*key[0]+v[1]*key[1]+v[2]*key[2]);
      let k=shade*(.72+.11*v[1]+.31*noon);
      const t=mul(rgb(hex),k);
      const tone=kind===2||kind===3?blend(t,rgb(hex),.54):t;
      for(const p of d?[a,b,c,a,c,d]:[a,b,c]){
        // Clamp at the creative boundary, never at a camera-dependent edge.
        const x=max(2.34,p[0]),z=max(2.34,p[2]);
        const X=dx*x,Z=dz*z;
        const px=x>z?max(X*dx,5.04)*dx:X,pz=z>=x?max(Z*dz,5.04)*dz:Z;
        const y=p[1];
        points.push(px,y,pz);
        const occlusion=max(.44,min(1,.89+.20*y));
        const a=kind===2||kind===3?1:occlusion;
        tones.push(tone[0]*a,tone[1]*a,tone[2]*a+.036*(1-a));
        motion.push(kind);
      }
    }
    // Strata share a broken outline. Each cut has an underside, an illuminated
    // bevel and a sloping lid, with the thin bedding planes kept in register.
    function column(p,w,d,h,top,band=0,n=7){
      const a=rnd()*TAU,q=range(-.21,.24),spin=range(-.35,.35);
      const foot=[],slope=range(-.15,.16);
      for(let j=0;j<n;j++){
        const r=range(.79,1.16),u=cos(a+j*TAU/n)*w*r,v=sin(a+j*TAU/n)*d*r;
        foot.push([u*cos(spin)-v*sin(spin),range(-.044,.044)+slope*u,v*cos(spin)+u*sin(spin)]);
      }
      const ring=(height,r)=>foot.map(([x,y,z])=>plus(p,[x*r+q*w*height,y+h*height,z*r]));
      const layers=band?[[0,1.04,0],[.34,.99,1],[.4,.98,band],[.45,.96,0],[.48,1,1],[.81,.97,2],[.93,.96,1],[1,.84,3]]:
        [[0,1.05,0],[.72,1,1],[.9,.95,2],[1,.75,3]];
      let prev=ring(...layers[0]);
      for(let j=1;j<layers.length;j++){
        const [height,r,k]=layers[j],cur=ring(height,r);
        for(let s=0;s<n;s++){
          const t=(s+1)%n;
          face(prev[s],cur[s],cur[t],ink[k],range(.76,1.13),k===6?3:0,prev[t]);
        }
        prev=cur;
      }
      const head=plus(p,[q*w,h+.025,0]);
      for(let s=0;s<n;s++)face(prev[s],head,prev[(s+1)%n],top,range(.92,1.07));
      return head;
    }
    // Tapered strips share their spine, so roots, limbs and veins can bend.
    function limb(path,width,hex,taper=.16,kind=0,n=5){
      let prev,axis=[1,0,0];
      for(let j=0;j<path.length;j++){
        const p=path[j],v=norm(diff(path[min(path.length-1,j+1)],path[max(0,j-1)]));
        if(abs(v[0])>.97&&j===0)axis=up;
        const side=norm(cross(v,axis));axis=norm(cross(side,v));
        const r=width*(1-(1-taper)*j/(path.length-1)),ring=[];
        for(let s=0;s<n;s++)ring.push(plus(p,plus(mul(axis,r*cos(TAU*s/n)),mul(side,r*sin(TAU*s/n)))));
        if(prev)for(let s=0;s<n;s++){
          const t=(s+1)%n;
          face(prev[s],prev[t],ring[t],hex,.83+.06*s,kind,ring[s]);
        }
        prev=ring;
      }
    }
    function shard(p,h,w,lean,angle,c,light){
      const a=radial(p,angle,h*lean,h*.70),tip=radial(p,angle,h*lean*1.32,h);
      for(let j=0;j<5;j++){
        const s=angle+j*TAU/5,t=s+TAU/5;
        const l=radial(a,s,w*.83,cos(s)*w*.46),r=radial(a,t,w*.83,cos(t)*w*.46);
        const b=radial(p,s,w),d=radial(p,t,w);
        face(b,d,r,c,.56+abs(sin(s*1.63))*.5,0,l);
        face(l,r,tip,j%3?c:light,1.15,2);
        if(j%2)face(l,blend(l,r,.14),blend(l,b,.78),light,.98,2);
      }
    }
    function tuft(p,h,base,tip,petals=false){
      for(let j=0;j<(low?5:9);j++){
        const a=j*2.4+p[0]*3,d=range(.38,1.04)*h,w=h*(petals?.18:.085);
        const elbow=radial(p,a,d*.46,d*.62),end=radial(p,a,d,range(.44,1.15)*d);
        const b=radial(elbow,a+PI*.5,w),c=radial(elbow,a-PI*.5,w);
        face(p,b,c,base,1,1);face(b,c,end,tip,range(.79,1.17),petals?2:1);
      }
    }
    function fan(p,w,high,dark,light,kind=1){
      const a=rnd()*TAU,peak=plus(p,[.03,high,0]);
      const at=j=>radial(p,a+j*TAU/9,w*(.88+.12*cos(j*4)),sin(j*5)*.053);
      for(let j=0;j<9;j++){
        const b=at(j),c=at((j+1)%9),v=blend(b,peak,.45),t=blend(c,peak,.45);
        face(b,c,t,dark,.91+.13*cos(j),kind,v);
        face(v,t,peak,light,1+.14*sin(j),kind);
        face(b,c,plus(p,[0,-.08,0]),dark,.56,kind);
      }
    }
    function pine(p,h,side){
      const trunk=[p,plus(p,[.13*side,h*.48,-.05]),plus(p,[.27*side,h,-.04])];
      limb(trunk,h*.063,0x503e35);
      for(let k=0;k<4;k++){
        const t=.26+k*.16,l=blend(p,trunk[2],t),r=h*(.33-.055*k);
        fan(l,r,h*.34,k%2?0x135256:0x175844,k===3?0x88bc68:0x4a9b71);
      }
    }
    function crown(p,s){
      const a=rnd()*TAU,stalk=0x533546;
      const bend=radial(p,a,s*.32,s*.84),high=radial(p,a+.4,s*.30,s*1.55);
      limb([p,radial(p,a-.28,s*.04,s*.44),bend,high],s*.29,stalk,.24,0,7);
      for(let j=0;j<6;j++){
        const b=a+2.4*j,end=radial(p,b,s*range(.7,1.2),-.28);
        limb([bend,radial(p,b,s*.34,s*.32),radial(p,b,s*.69,.07),end],s*.157,j%2?0x784331:stalk);
      }
      for(let j=0;j<5;j++){
        const b=a+2.4*j,v=radial(bend,b,s*.59,.23*s),cap=radial(v,b,s*.17,range(.22,.65)*s);
        limb([bend,v,cap],s*.11,stalk);
        const colors=[[0x156066,0x6db55d],[0x176367,0x4ab080],[0x28496f,0x7da45a],[0x367855,0xb4bd47],[0x3d4180,0xc378b7]][variant];
        fan(cap,s*.70,s*.40,...colors);
        for(let k=0;k<3;k++){
          const tip=radial(cap,b+k*1.8,s*.35,range(.06,.26)*s);
          fan(tip,s*range(.24,.46),s*.29,...colors);
        }
        const drop=radial(cap,b,s*.56,.02);
        const end=plus(drop,[.07,s*range(-.89,-.47),.09]);
        limb([drop,blend(drop,end,.55),end],.027,0x76ad4e,.52,1,3);
        shard(plus(end,[0,-.2,0]),.23,.076,.05,b,0xff9951,0xffef90);
      }
    }
    function falls(p,w,h){
      for(let i=0;i<5;i++){
        const a=w*(i-2)*.36,f=range(.09,.32),d=h*range(.86,1.1);
        const bank=(x,y,z)=>plus(p,[x+a,y,z+.025*sin(i)]);
        const ribbon=[bank(0,0,0),bank(0,-.17,.28),bank(-.07,-d*.45,.36),bank(.09,-d,.56)];
        limb(ribbon,w*f,core?(i%2?0xffac35:0xee3d17):(i%2?0x8bece7:0x26a6bd),.7,3,4);
        if(!low)tuft(ribbon[3],.25,0x486779,core?0xff9f30:0xd0fff3,true);
      }
    }
    for(let k=0;k<4;k++){
      dx=k%2?1:-1;dz=k<2?-1:1;
      seed=93061*stage+107*k;
      const special=(k+variant)%3===0,amp=range(.91,1.12);
      // Asymmetrical shoulders leading from the flat landing corridor out
      // to a broad summit. No duplicate shelves mirrored about a dock.
      for(let side=0;side<2;side++){
        const local=(r,y,z)=>side?[z,y,r]:[r,y,z];
        for(let j=0;j<6;j++){
          const t=j/5,u=3.0+t*2.91,r=5.75+.42*t+range(-.15,.17);
          const h=(.10+.45*t+range(0,.34))*amp;
          const base=local(r,-1.10,u);
          const top=column(base,side?.59:.75,side?.76:.59,1.1+h,ink[wood?3:2],core?6:iron?4:0,core?6:8);
          if(j%2===0||wood)tuft(top,range(.22,.54),ink[2],ink[wood?4:3]);
          if(wood&&j%2===1)tuft(top,.37,0xa84d90,0xffb4bf,true);
          for(let f=0;f<(low?2:4);f++){
            const b=local(5.24+rnd()*.24,-.30,u+range(-.46,.46)),w=range(.12,.35);
            const q=column(b,w,w*.8,.33+w*range(.25,.79),ink[3],0,5);
            if(f%2===1)tuft(q,range(.13,.34),ink[2],ink[4]);
          }
        }
        // Eroded foot of the cliff. Lower stacks lead into the outer plate.
        for(let j=0;j<(low?4:12);j++){
          const v=range(2.69,4.69),rad=range(5.48,7.86),w=range(.16,.56);
          const p=local(rad,-1.26,v-.44);
          const cap=column(p,w,w*1.28,range(.63,1.53),ink[2],0,6);
          if(j%3===0)tuft(cap,.32,ink[1],ink[3]);
        }
        for(let j=0;j<3;j++){
          const reach=6.94+j*.83;
          const b=local(reach,-1.45,range(3.78,5.23)),h=range(.54,1.38)+.15*j;
          const peak=column(b,range(.67,1.11),.87,1.45+h,ink[2],core?6:iron?4:0,core?6:8);
          for(let m=0;m<(low?3:7);m++){
            const a=m*2.4,q=radial(peak,a,range(.24,.66),-.19);
            const cap=column(q,range(.13,.3),.17,range(.19,.39),ink[3],0,5);
            if(core||iron)shard(cap,range(.1,.39),.084,.42,a,ink[6],ink[5]);
            else tuft(cap,.29,ink[3],ink[4]);
          }
          if(wood)crown(peak,.71);
          if(coast&&j!==1)pine(peak,range(.87,1.56),dx);
          if(iron&&j!==1||core&&j===1)shard(peak,.88,.19,.3,k,ink[6],ink[5]);
        }
      }
      const summit=column([6.64,-1.52,6.44],1.61,1.39,2.38,ink[3],core?6:iron?4:0,9);
      if(coast){
        for(let j=0;j<3;j++){
          const q=column([6.91+j*.33,-.15,5.18+j*.87],.76,.79,1.94-j*.28,0x75a668,0,7);
          pine(q,amp*(j===1?1.91:1.21),j%2?1:-1);
        }
        falls([6.29,1.13,6.82],.63,2.05);
        for(let j=0;j<5;j++)shard([5.47+.33*rnd(),.3,5.58+.76*rnd()],range(.42,.98),.17,.33,j,0x42aebd,0xbbfff1);
      }else if(iron){
        // Thin eroded pillars with iron-rich bedding and exposed geodes.
        const vein=[0x35c5c6,0xf29a54,0x83cae7,0xe9776c,0x74dea6][variant];
        for(let j=0;j<4;j++){
          const p=radial(summit,j*1.89,.9,-.93),w=range(.43,.83);
          const ledge=column(p,w,w*.84,(j===1?2.65:range(1.11,1.78))*amp,0xe59350,4);
          column(ledge,w*.75,w*.72,range(.12,.31),0xf4ae62,0,7);
        }
        for(let j=0;j<7;j++)shard(radial(summit,j*1.27,range(.2,.83)),j===0?1.98:range(.46,1.38),
          j===0?.40:.21,j===0?.18:.66,j*1.27,vein,0xfff9d4);
      }else if(wood){
        crown(summit,special?1.47:1.22);
        for(let j=0;j<8;j++){
          const p=radial(summit,j*2.4,1.07,-.28);
          const cap=plus(p,[.14,range(.14,.59),.12]);
          limb([p,cap],.078,0xc7b890,.66);
          fan(cap,range(.26,.48),.26,0x8e356b,0xff80a5,2);
          tuft(p,.51,0x177168,0x85d968);
        }
      }else{
        for(let j=0;j<8;j++){
          const base=radial(summit,j*TAU/8,1.24,-1.62);
          const h=range(1.1,2.73)+(j===0?.7:0);
          const q=column(base,.52,.54,h,0x654262,6,6);
          if(j%2===0)shard(q,range(.82,1.79),.3,.24,j*.79,0x301b3d,0xff8034);
        }
        for(let j=0;j<4;j++)shard(radial(summit,j*1.57,.41),range(.4,1.26),.24,.4,j*1.57,0xff6016,0xffed85);
        falls([6.3,1.12,6.96],.56,2.35);
      }
    }
    // A small height buffer bakes skylight occlusion into the vertices once.
    // No shadow-map pass or per-frame ray casts on mobile.
    const field=new Float32Array(256*256).fill(-2),samples=[2,-2,512,-512,766,-770,771,-765];
    for(let j=0;j<points.length;j+=3){
      const id=roundCell(points[j])+256*roundCell(points[j+2]);
      if(points[j+1]>field[id])field[id]=points[j+1];
    }
    function roundCell(v){return min(248,max(7,128+Math.round(v*11)))}
    for(let j=0;j<points.length;j+=3){
      if(motion[j/3]>1)continue;
      const p=roundCell(points[j])+256*roundCell(points[j+2]),h=points[j+1];
      let shade=0;
      for(const d of samples)
        shade+=min(1,max(0,(field[p+d]-h-.05)*2.7));
      const k=1-shade*.063;
      tones[j]*=k;tones[j+1]*=k;tones[j+2]*=.25+.75*k;
    }
    return {points,tones,motion};
  }
  // The eye's horizontal projection times cot(pitch) gives the exact offset
  // to the pick plane. Shorten silhouettes on approach, then reject any
  // remaining overlap behind the camera-facing lip and both ship footprints.
  const vertexShader=`
    attribute vec3 paint;
    attribute float drift;
    uniform float clock;
    uniform vec2 parallax;
    varying vec3 pigment,world;
    varying vec2 flatPos;
    varying float kind;
    void main(){
      vec3 p=position;
      if(drift==1.){
        p.x+=.018*sin(clock*1.91+dot(p.xz,vec2(.87,.6)))*clamp(p.y+.18,0.,1.5);
      }

      float approach=dot(normalize(p.xz),parallax);
      float trim=smoothstep(.48,1.47,approach);
      float back=smoothstep(.36,1.16,-approach);
      p.y*=p.y>0.?1.-.74*trim:1.-.88*back;
      p.y-=.11*trim;
      flatPos=p.xz-parallax*p.y;
      pigment=paint;world=p;kind=drift;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`;
  const fragmentShader=`
    uniform float clock;
    uniform vec4 hullA,hullB;
    uniform sampler2D mineral;
    uniform vec3 bounce;
    varying vec2 flatPos;
    varying vec3 pigment,world;
    varying float kind;
    float clearOf(vec4 h){
      vec2 gap=flatPos-h.xy;
      return length(vec2(gap.x-gap.y,gap.x+gap.y)/h.zw);
    }
    float grain(vec3 p){
      p=fract(p*vec3(.1031,.1030,.0973));
      p+=dot(p,p.yxz+33.33);
      return fract((p.x+p.y)*p.z);
    }
    void main(){
      float gap=max(abs(flatPos.x),abs(flatPos.y))-5.;
      if(gap<.012)discard;
      float ships=min(clearOf(hullA),clearOf(hullB));
      if(ships<1.)discard;
      vec3 c=pigment;
      float n=grain(floor(world*vec3(11.,24.,11.)))*.055-.026;
      float seam=sin(16.*world.y+world.z*1.7+sin(world.x*3.));
      if(kind<.5){
        vec2 uv=vec2(dot(world.xz,vec2(.48,-.36)),.28*(world.z+world.x)+world.y*.43);
        float textureLight=sqrt(texture2D(mineral,uv).g);
        c*=.72+.61*textureLight+n+.062*seam;
        c+=vec3(.084,.045,.014)*max(0.,sin(world.x*1.73-world.z*.65+world.y*1.7))*.9;
        c+=vec3(.04,.038,.039)*smoothstep(.92,1.,seam);
      }else if(kind<1.5){
        c*=1.+.06*sin(dot(world.xz,vec2(.5,1.3))+clock)+n;
      }else{
        float t=clock*(kind>2.5?3.6:1.8);
        float spark=.5+.5*sin(t+world.y*6.+dot(world.xz,vec2(1.4,2.7)));
        c+=spark*spark*vec3(.18,.104,.043);
      }
      float foot=smoothstep(-1.32,-.13,world.y+.063*seam);
      float air=smoothstep(6.6,10.2,max(abs(world.x),abs(world.z)));
      // Colour reflected by surf, ferric dust, moss or lava, strongest on
      // the exposed underside and kept off the playable ground.
      float rimLight=(.6+.4*sin(world.z*3.3+world.y+.86*clock))*(1.-smoothstep(-.83,.58,world.y));
      c+=bounce*rimLight;
      c+=vec3(.08,.13,.14)*(1.-foot);
      c*=.74+.26*smoothstep(-.83,.49,world.y);
      c=mix(c,vec3(.081,.123,.218),air*.52);
      float alpha=smoothstep(.012,.116,gap)*smoothstep(1.,1.32,ships)*foot;
      if(alpha<.025)discard;
      gl_FragColor=vec4(c,alpha);
    }`;
  function mount(T,i,e,ownMesh,mineral){
    const low=globalThis.CORIUM_VIEW?.quality==='low',data=sculpt(e.stage,low);
    const geometry=new T.BufferGeometry();
    for(const [key,values,n] of [['position',data.points,3],['paint',data.tones,3],['drift',data.motion,1]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,n));
    const bounce=rgb([0x168e97,0xc95d2e,0x225239,0xff5314][floor((e.stage-1)/5)]);
    const uniforms={mineral:{value:mineral},bounce:{value:bounce},clock:{value:0},parallax:{value:new T.Vector2()},
      hullA:{value:new T.Vector4()},hullB:{value:new T.Vector4()}};
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,side:T.DoubleSide,forceSinglePass:true,toneMapped:false});
    const mesh=ownMesh(i.ground,geometry,mat);
    mesh.name='CORIUM / outer relief';
    mesh.scale.set(1/i.ground.scale.x,1,1/i.ground.scale.z);
    mesh.visible=false;mesh.renderOrder=-32;
    mesh.userData.noCast=true;
    function step(view){
      const a=(view.rotation||0)*PI/2,c=cos(a),s=sin(a),k=Math.sqrt((42/23)**2-1)/Math.SQRT2;
      uniforms.parallax.value.set((c-s)*k,(c+s)*k);
      uniforms.clock.value=view.reduced||low?0:floor(view.time*20)/20;
      for(let j=0;j<2;j++){
        const h=(j?uniforms.hullB:uniforms.hullA).value;
        const hull=i.ships[j]?.visual?.hull;
        if(!hull?.length){h.set(100,100,1,1);continue}
        const origin=view.plane(4.5,4.5);
        let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
        for(const p of hull){
          const x=(p.x-origin.x)/(42*view.scale),y=(p.y-origin.y)/(23*view.scale);
          const u=(x*(c+s)+y*(c-s))*.5,v=(x*(s-c)+y*(c+s))*.5;
          x0=min(x0,u-v);y0=min(y0,u+v);x1=max(x1,u-v);y1=max(y1,u+v);
        }
        h.set((x0+x1+y0+y1)*.25,(y0+y1-x0-x1)*.25,(x1-x0)*.71+.09,(y1-y0)*.71+.09);
      }
    }
    return {mesh,step};
  }
  // Catch lights are projected on the camera plane beyond the four corners.
  // No particle can wander onto an order, a ship, or a unit's silhouette.
  const glints=['#a1fef6','#ffe1a8','#e4ff9d','#ffab48'];
  function atmosphere(g,e){
    if(e.reduced||e.preview||!e.scale||globalThis.CORIUM_VIEW?.particles===false||
       globalThis.CORIUM_VIEW?.quality==='low'||e.stage<1||e.stage>20)return;
    const zone=floor((e.stage-1)/5),t=e.time||0,glow=glints[zone];
    const k=e.scale,cloud=zone===2,fire=zone===3;
    g.save();
    try{
      g.fillStyle=glow;
      for(let j=0;j<64;j++){
        const i=j+e.stage*7,delta=i*2.39996;
        const age=(i*.618034+t*(fire?.32:cloud?.12:.18))%1;
        const r=5.63+sin(delta*3.41)*1.68;
        const d=6.05+.72*cos(delta*4.17)+age*(cloud?.27:.73);
        const dx=j%2?-1:1,dz=j%4<2?-1:1;
        const a=d+.19*sin(delta+t),b=r+.13*cos(delta+t*1.32);
        const p=e.plane(4.5+dx*(j%8<4?a:b),4.5+dz*(j%8<4?b:a));
        const alpha=sin(age*PI)**2;
        const w=(.91+.53*sin(i))*k*(fire?1:1.6);
        g.globalAlpha=alpha*.16;
        g.fillRect(p.x-w*1.6,p.y-w*1.6,w*3.2,w*3.2);
        g.globalAlpha=alpha*.91;
        g.fillRect(p.x-w*.5,p.y-w*.5,w,fire?w*2:w);
        if(j%3===0&&alpha>.63){
          g.globalAlpha=alpha*.65;
          g.fillRect(p.x-2.2*w,p.y-.24*w,w*4.4,w*.48);
          g.fillRect(p.x-.24*w,p.y-2.2*w,w*.48,w*4.4);
        }
      }
    }finally{g.restore()}
  }
  return Object.freeze({mount,sculpt,atmosphere});
})();

;
// Paint a single continuous sheet in map space. Silhouette cutouts are
// composited on a private surface, never erased from the live HUD canvas.
;globalThis.CoriumTileArt=(()=>{
  'use strict';
  const {floor,sin,cos,round,abs,min,max,PI}=Math;
  const banks=[
    // Salt-dark basalt, wet slate, sea glass and shell sand.
    ['#192b2f','#344944','#6d7e68','#b4b88e','#ffe8aa','#2d898a','#a6ecda'],
    // Ironstone, hematite, oxidized flakes and fresh ochre cuts.
    ['#48232c','#7e3931','#ae5842','#e79658','#ffdaa0','#703b42','#ffd184'],
    // Damp undergrowth, old bark and bifurcated fronds.
    ['#0c252a','#14433c','#237458','#81b75e','#d5ed88','#38635a','#7fdbaf'],
    // Obsidian, mica chips, hot basalt fractures and a cooling crust.
    ['#16152f','#2a2242','#433653','#74618b','#bda7be','#f5552b','#ffb957']
  ];
  let atlas=null;
  function buffer(width){
    const c=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(width,width):
      globalThis.document?.createElement?.('canvas');
    if(c&&c.width!==width)c.width=width;
    if(c&&c.height!==width)c.height=width;
    return c;
  }
  // Continuous painted ground. Index by three-dimensional geography (district,
  // stage, local position), never by tile ID. Broad pools of light define the
  // routes. Fine strata and broken edges live in the same space as the props.
  const strata=[
    ['#1d4c58','#357674','#689784','#99b481','#c2c89a','#d4c99a','#f3dda3'],
    ['#522e41','#7e423d','#aa5841','#c7764e','#d89060','#e4a473','#ffcc87'],
    ['#123847','#18564f','#337759','#5c905d','#8da965','#aaad76','#ded390'],
    ['#2c1e3b','#44314d','#51405d','#625676','#736d88','#938292','#ba8893']
  ];
  function paintBed(g,size,stage,region){
    if(!g.createImageData)return;
    const variant=(stage-1)%5;
    const ramp=strata[region].map(c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)));
    const tint=[[1.02,1,.98],[.88,.99,1.11],[.96,1.07,.98],[1.08,.94,.89],[.97,.92,1.11]][variant];
    // Generate once at the viewed texel density. The larger atlas carries
    // native-resolution cut edges and fine highlights for close inspection.
    const dim=min(size,600),b=dim===size?g:buffer(dim)?.getContext('2d');
    if(!b)return;
    const pixels=b.createImageData(dim,dim),dst=pixels.data;
    const N=128,values=new Float32Array(N*N);
    let seed=stage*97531;
    for(let i=0;i<values.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      values[i]=seed/2147483648-1;
    }
    function field(x,y){
      const u=floor(x),v=floor(y),s=x-u,t=y-v;
      const a=(v&127)*N,b=((v+1)&127)*N,j=u&127,k=(u+1)&127;
      return (values[a+j]*(1-s)+values[a+k]*s)*(1-t)+(values[b+j]*(1-s)+values[b+k]*s)*t;
    }
    const angle=variant*.46-.89,co=cos(angle),si=sin(angle);
    let i=0;
    for(let row=0;row<dim;row++)for(let col=0;col<dim;col++){
      const x=10*(col+.5)/dim-5,y=10*(row+.5)/dim-5;
      const u=co*x-si*y,v=si*x+co*y;
      const low=field(u*.63+7,v*.72),med=field(u*1.7,v*2.7),grain=field(u*9,v*13);
      const warp=.31*med+.54*low+.095*grain;
      const stone=field(u*2.4+warp,v*5.1+.51*low);
      const side=max(abs(x),abs(y)),corner=min(abs(x),abs(y));
      const inner=1-min(1,max(0,(corner+.68*side-4.41+warp)*.33));
      const edge=min(1,(5-side)*4.25);
      const path=abs(v+.55*low+.21*med+.30*stone);
      const light=.57*field(.4*x+10,.47*y+6)+.22*med;
      let tone=1.13+inner*2.43+.36*stone+.16*grain+light-.14*x-.075*y;
      if(region===0){
        // Shallow, glassy pockets give way to meadow and sunlit sandstone.
        tone+=min(1,max(0,1.15-path*.76))*.87+.41*low;
        tone+=max(0,side-3.75)*.46*inner;
        if(corner>2.4&&tone<2.22)tone-=.46;
      }else if(region===1){
        const bed=v*2.21+warp+u*.38;
        tone+=.45*low+.24*(bed-floor(bed))+.39*min(1,path*.45);
      }else if(region===2){
        const patches=field(u*1.1+.53*grain,v*1.7+.6*med);
        tone+=.63*patches+.49*low+max(0,1-path*.7)*1.23-.26;
      }else{
        tone+=.51*low-.36*abs(stone)+.25*field(u*3.77,v*2.15);
      }
      const stepped=min(5.999,max(0,tone*.57+round(3*tone)*.143));
      const a=floor(stepped),t=stepped-a;
      const lightEdge=grain*.021+.022*field(x*36,y*41);
      for(let k=0;k<3;k++)
        dst[i++]=(ramp[a][k]*(1-t)+ramp[a+1][k]*t)*(tint[k]+lightEdge);
      dst[i++]=round(255*(.62+.36*edge));
    }
    b.putImageData(pixels,0,0);
    if(b!==g)g.drawImage(b.canvas,0,0,size,size);
  }
  function relief(stage,n,unit){
    const region=min(3,max(0,floor((stage-1)/5))),ink=banks[region];
    const coast=region===0,iron=region===1,wood=region===2,core=region===3;
    const size=n*unit,stone=buffer(size),sheet=buffer(size);
    const g=stone?.getContext('2d'),mask=sheet?.getContext('2d');
    if(!g||!mask)return;
    let seed=stage*731+n*193;
    function next(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    const noise=()=>2*next()-1;
    const pt=(x,y)=>[round(x*unit),round(y*unit)];
    const offset=(p,u,v)=>[p[0]+u,p[1]+v];
    function facet(points,c,a){
      g.globalAlpha=a;g.fillStyle=ink[c];g.beginPath();
      g.moveTo(...points[0]);
      for(let j=1;j<points.length;j++)g.lineTo(...points[j]);
      g.closePath();g.fill();
    }
    function cut(points,c,a,w){
      g.globalAlpha=a;g.strokeStyle=ink[c];g.lineWidth=w*unit;g.beginPath();
      g.moveTo(...points[0]);
      for(let j=1;j<points.length;j++)g.lineTo(...points[j]);
      g.stroke();
    }
    function glow(x,y,size,c,a){
      const r=size*unit,dx=x*unit,dy=y*unit;
      const ramp=g.createRadialGradient(dx,dy,0,dx,dy,r);
      ramp.addColorStop(0,ink[c]);ramp.addColorStop(1,ink[c]+'00');
      g.globalAlpha=a;g.fillStyle=ramp;
      g.fillRect(dx-r,dy-r,2*r,2*r);
    }
    function shard(x,y,r,theta,amount){
      const a=r*cos(theta),b=r*sin(theta),depth=.31+.37*next();
      const drift=.17+.5*next();
      const point=(u,v)=>pt(x+a*u-b*v*depth,y+b*u+a*v*depth);
      const top=[point(-1,-.24),point(-drift,-.57-next()*.47),point(.53,-.44-next()*.37),
        point(1,.14),point(drift,.36+next()*.44),point(-.45-next()*.4,.58)];
      const level=max(1,round(unit*r*.33));
      const front=top.map(p=>offset(p,0,level));
      facet(front,0,amount*.92);
      facet([top[3],front[3],front[4],top[4]],1,amount);
      facet(top,2,amount);
      facet([top[0],top[1],top[2],point(.23,-.12)],3,amount*.96);
      cut(top.slice(0,3),4,.86*amount,min(.039,.18*r));
    }
    function stem(x,y,r,angle,amp){
      const a=r*cos(angle),b=r*sin(angle);
      const leaf=(u,v)=>pt(x+a*u-b*v,y+b*u+a*v);
      const root=leaf(0,0),end=leaf(1,-.26),elbow=leaf(.64,-.04);
      cut([root,elbow,end],1,.84*amp,.024);
      for(let j=1;j<=4;j++)for(const sign of [-1,1]){
        const t=.16*j,reach=sign*(.47-.38*t)*(.78+next()*.42);
        const heel=leaf(t,-.11*t),tip=leaf(t+.24,reach-.06);
        const spine=leaf(t+.19,reach*.63);
        facet([heel,spine,tip,leaf(t+.065,reach*.61)],1,amp);
        facet([heel,spine,tip,leaf(t+.21,reach*.31)],j===4?4:3,.9*amp);
      }
      cut([root,elbow,end],6,.65*amp,.014);
    }
    function pool(x,y,r,angle){
      const a=cos(angle),b=sin(angle);
      const ptAt=(u,v)=>pt(x+(u*a-v*b)*r,y+(u*b+v*a)*r);
      const floor=[ptAt(-1,0),ptAt(-.55,-.37),ptAt(.2,-.49),ptAt(.98,-.23),
        ptAt(.87,.19),ptAt(.11,.37),ptAt(-.4,.34)];
      facet(floor,1,.55);
      facet(floor.slice(1),5,.50);
      cut(floor.slice(3),6,.63,.037);
      for(let j=0;j<6;j++){
        const u=noise()*.54,v=noise()*.25;
        cut([ptAt(u,v),ptAt(u+.06+.22*next(),v-.03)],j<4?6:4,.77,.023);
      }
    }
    // Independent strata cross cell boundaries. Fractures and rivulets
    // branch inwards from the corners, never across the carrier frontages.
    function seam(x,y,angle,count,radius,side){
      let a=angle;
      const chain=[pt(x,y)],links=[];
      for(let k=0;k<count;k++){
        a=angle+noise()*(iron?.58:wood?.52:.81);
        const run=(.20+next()*.29)*(side?.72:1);
        x+=cos(a)*run;y+=sin(a)*run;
        if(x<0||y<0||x>n||y>n)break;
        chain.push(pt(x,y));links.push([x,y,a]);
      }
      if(chain.length<2)return;
      const dim=side?.64:1;
      // A broad fracture fades into hairline tributaries. Overlapping
      // round joins keep the banks connected when the width changes.
      function taper(color,alpha,w,offsetY=0){
        const rise=offsetY?chain.map(q=>offset(q,0,offsetY)):chain;
        for(let k=1;k<rise.length;k++){
          const width=radius*w*(1.10-.94*k/rise.length);
          cut([rise[k-1],rise[k]],color,alpha*dim,width);
        }
      }
      taper(0,.23,2.8);
      taper(wood?3:4,.39,.64,-max(1,round(radius*unit*.68)));
      taper(0,.72,1);
      if(core){
        taper(5,.92,.73);
        taper(6,.89,.31);
      }else if(wood||coast)taper(wood?2:5,.87,.58);
      for(let j=0;j<links.length;j++){
        const [mx,my,t]=links[j],sign=next()<.5?-1:1;
        if(core&&!side&&j%2===0)glow(mx,my,.34,5,.37);
        if(!side&&j%4===2)seam(mx,my,t+sign*(.7+next()*.62),3+floor(4*next()),radius*.48,true);
        if(side)continue;
        const dx=mx-sin(t)*sign*.21,dy=my+cos(t)*sign*.21;
        if(wood)stem(dx,dy,.21+next()*.29,t+sign,.95);
        else if(j%2===1)shard(dx,dy,.11+next()*.16,t,.70);
        if(coast&&j%5===1)pool(mx,my,.32+next()*.29,t);
      }
    }
    // Break up the low-frequency baked paint with small, flat planes.
    // All contours share the local grain, including their lit upper lip.
    // No repeating tile outline. The silhouette mask below clips the
    // complete relief under troops, ore and tactical markers.
    function outcrop(x,y,angle,amount){
      const a=cos(angle),b=sin(angle),span=.19+.42*next();
      const deep=(wood?.21:iron?.29:.35)*span;
      const project=(s,t)=>pt(x+s*a*span-t*b*deep,y+s*b*span+t*a*deep);
      const ridge=[project(-1,.03),project(-.61,-.41),project(-.16,-.19),
        project(.15,-.53),project(.63,-.31),project(1,-.57)];
      facet([...ridge,project(.32,.72),project(-.56,.36)],1,.21*amount);
      facet([ridge[2],ridge[3],ridge[4],project(.51,.16)],3,.39*amount);
      const start=next()<.5?0:1,edge=ridge.slice(start,start+4);
      const shadow=edge.map(p=>offset(p,0,max(1,round(unit*.016))));
      cut(shadow,0,.67*amount,.022);
      cut(edge,core?6:4,.68*amount,.014);
      const branches=1+floor(next()*3);
      for(let j=0;j<branches;j++){
        const q=.34*noise(),v=.43+j*.31,run=.18+next()*.39;
        const line=[project(q-run,v+.21),project(q,v),project(q+run*.43,v+.12)];
        cut(line,wood?2:0,.57*amount,.012);
        if(!j)cut([line[1],line[2],project(q+run*.84,v-.12)],wood?3:4,.72*amount,.013);
      }
    }
    // Natural bedding follows an offset fracture network. Cut the cells by
    // neighbouring half-planes, then lose selected edges under sand and moss.
    function flagstones(){
      const spacing=core?.88:wood?.69:iron?.81:.76;
      const m=Math.ceil(n/spacing)+3,nodes=[];
      for(let j=0;j<m;j++)for(let k=0;k<m;k++)
        nodes.push([(k-1+.38*noise())*spacing,(j-1+.34*noise())*spacing]);
      for(let j=1;j<m-1;j++)for(let k=1;k<m-1;k++){
        const index=j*m+k,[x,y]=nodes[index],r=spacing*1.6;
        let pts=[[-r,-r],[r,-r],[r,r],[-r,r]];
        for(let v=max(0,j-2);v<=min(m-1,j+2);v++)for(let u=max(0,k-2);u<=min(m-1,k+2);u++){
          const q=v*m+u;if(q===index)continue;
          const dx=nodes[q][0]-x,dy=nodes[q][1]-y,d=(dx*dx+dy*dy)/2;
          const nextPts=[];
          for(let n=0;n<pts.length;n++){
            const a=pts[n],b=pts[(n+1)%pts.length],da=a[0]*dx+a[1]*dy-d,db=b[0]*dx+b[1]*dy-d;
            if(da<=0)nextPts.push(a);
            if((da<=0)!==(db<=0)){
              const p=da/(da-db);
              nextPts.push([a[0]+p*(b[0]-a[0]),a[1]+p*(b[1]-a[1])]);
            }
          }
          pts=nextPts;
        }
        const near=min(x,y,n-x,n-y),corner=Math.max(min(x,n-x),min(y,n-y))<2.1;
        const fade=(near<1.6?.93:.60)*(corner?1.2:1);
        if(next()<(wood?.63:coast?.35:iron?.17:.11))continue;
        const depth=wood?.22:coast?.34:.46;
        const opacity=fade*(.52+.48*next())*depth;
        const edge=pts.map(([a,b])=>pt(x+a*.973,y+b*.973));
        facet(edge,next()<.48?0:4,opacity*.31);
        for(let s=0;s<edge.length;s++){
          const a=edge[s],b=edge[(s+1)%edge.length];
          const t=pt(x,y);
          const mix=(p,q,f)=>[p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])];
          const start=mix(a,b,next()*.18),end=mix(a,b,.69+.31*next());
          if(s===2||next()<.14)facet([a,b,t],1,opacity*.22);
          if(next()<.33)continue;
          const top=(a[0]-b[0])+(b[1]-a[1])*.54<0;
          facet([start,end,mix(end,t,.04+.20*next()),mix(start,t,.06)],top?4:0,opacity*.62);
          cut([start,end],0,opacity,.022);
          if(top)cut([mix(start,t,.074),mix(end,t,.074)],4,opacity*1.28,.018);
        }
      }
    }
    paintBed(g,size,stage,region);
    flagstones();
    g.lineJoin='bevel';g.lineCap='round';
    // Distinct ground by stage. Keep optical mass at the shoulders of
    // the board and let the inherited surface show through the centre.
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const u=x+.5,v=y+.5;
      const edge=min(u,v,n-u,n-v);
      const frontage=edge<1&&min(abs(u-n*.5),abs(v-n*.5))<2;
      const amount=frontage?.17:edge<1?.64:edge<2?.49:.21;
      const a=region*.63+stage*.22+sin(x*.71+y*.43)*.87;
      const cx=u+.39*noise(),cy=v+.39*noise();
      glow(cx,cy,.34+next()*.38,next()<.61?1:3,.115*amount);
      // Low, irregular bedding planes. No rectangular paving or board bevel.
      const count=floor(next()*(wood?3:4));
      for(let k=0;k<count;k++){
        const dx=cx+noise()*.24,dy=cy+noise()*.23;
        if(wood)stem(dx,dy,.19+next()*.24,a+1.2*k,amount);
        else shard(dx,dy,.08+next()*(iron?.23:.16),a+.57*noise(),amount*(k===0?.93:.68));
      }
      for(let j=0;j<6;j++){
        const dx=cx+noise()*.42,dy=cy+noise()*.42;
        const w=1+floor(next()*.046*unit);
        const [sx,sy]=pt(dx,dy);
        g.globalAlpha=.76*amount;g.fillStyle=ink[0];g.fillRect(sx,sy+1,w+1,2);
        g.fillStyle=ink[j<7?3:j<10?4:6];g.fillRect(sx,sy,w,1+floor(w/2));
      }
    }
    // A second pass keeps the existing seeded veins and props in place.
    const veins=seed;
    g.lineCap='butt';
    for(let k=0;k<n*n;k++){
      const x=next()*n,y=next()*n,d=min(x,n-x,y,n-y);
      if(d<1&&min(abs(x-n*.5),abs(y-n*.5))<2.1)continue;
      outcrop(x,y,region*.63+stage*.22+.29*noise()+.74*sin(x*.71+y*.43),
        (.56+.44*next())*(d>2?.24:.51));
    }
    g.lineCap='round';
    seed=veins;
    for(let corner=0;corner<4;corner++){
      const x=corner===1||corner===2?n:0,y=corner>=2?n:0;
      const direction=Math.atan2(n/2-y,n/2-x);
      for(const arm of [-1,1]){
        if(arm===1&&next()<(coast?.6:wood?.32:.24))continue;
        const a=direction+arm*(.06+.44*next());
        const length=(.47+.41*next())*(wood?1.16:coast?.84:1);
        const ux=x+(x?-1:1)*(arm<0?.07:next()*.77);
        const uy=y+(y?-1:1)*(arm>0?.07:next()*.77);
        seam(ux,uy,a,floor(n*length),coast?.136:iron?.093:wood?.115:.128,false);
      }
      for(let j=0;j<6;j++){
        const dx=x+(x?-1:1)*(.11+next()*1.25),dy=y+(y?-1:1)*(.13+next()*1.14);
        if(wood)stem(dx,dy,.27+.25*next(),direction+noise()*.91,1);
        else shard(dx,dy,.12+.23*next(),direction+noise(),.86);
      }
    }
    // Along exposed sides, leave a broken, raking lip of gravel and grass.
    for(let side=0;side<4;side++)for(let j=0;j<n*5;j++){
      const s=(j+next())/5;
      if(abs(s-n*.5)<2.2||next()<.28)continue;
      const w=.04+.15*next();
      const x=side===0?w:side===1?n-w:s,y=side===2?w:side===3?n-w:s;
      if(wood)stem(x,y,.27+next()*.23,side*1.39+noise(),.82);
      else shard(x,y,.08+.16*next(),(side<2?PI/2:0)+noise()*.25,.72);
    }
    // Raking shadows at the shoulders, sun-flecks and narrow mineral glints.
    // Match the day in each district, keeping the four landing approaches bare.
    for(let corner=0;corner<4;corner++){
      const sx=corner&1?1:-1,sy=corner&2?1:-1;
      const root=[sx>0?0:n,sy>0?0:n];
      const local=(x,y)=>pt(root[0]+x*sx,root[1]+y*sy);
      for(let j=0;j<13;j++){
        const u=next()*2.66,v=next()*.64;
        const bank=(a,b)=>j%2?local(a,b):local(b,a);
        const reach=1.1-.28*u+next()*.27;
        const q=[bank(u-.42,v-.72),bank(u+.26,v-.55),bank(u+.32,v+reach*.21),
          bank(u+.04,v+reach*.77),bank(u-.21,v+reach),bank(u-.41,v+reach*.23)];
        facet(q,0,.09+next()*.105);
        if(wood||coast){
          for(let m=0;m<6;m++){
            const x=u+noise()*.38,y=v+.72*next();
            const w=.05+.11*next();
            const a=bank(x,y),b=bank(x+w,y-.034),c=bank(x+w*1.27,y+w*.31);
            facet([a,b,c,bank(x+.03,y+w*.34)],3,.32+next()*.43);
            cut([b,c],4,.62,.021);
          }
        }else if(core){
          const line=[bank(u-.28,v-.21),bank(u-.09,v+.12),bank(u+.08,v+.21),bank(u+.19,v+.58)];
          cut(line,5,.29,.11);cut(line,5,.72,.039);cut(line.slice(0,3),6,.95,.021);
        }
      }
    }
    return {stone,sheet,mask,stage,n,unit,holes:[],token:[]};
  }

  function clearActors(cache,e){
    const {mask:g,stone,unit,n}=cache;
    const s=e.state||{},holes=cache.holes,token=cache.token;
    const a=(e.rotation||0)*PI/2,x=cos(a)-sin(a),y=cos(a)+sin(a);
    let j=0,dirty=false;
    const write=k=>{if(token[j]!==k)dirty=true;holes[j++]=k};
    function hole(u,v,r,h){
      if(!Number.isFinite(u)||!Number.isFinite(v))return;
      write(round((u+.5-x*h)*unit));write(round((v+.5-y*h)*unit));write(round(r*unit));
    }
    for(const p of s.mines||[]){
      hole(p[0],p[1],.59,.14);
      if(s.mineFaces)hole(p[0],p[1],.51,.46);
    }
    for(const row of s.mineFaces||[])for(const p of row)hole(p.x,p.y,.68,.02);
    for(const p of s.obstacles||[]){
      hole(p[0],p[1],.60,.15);
      if(s.mineFaces)hole(p[0],p[1],.41,.37);
    }
    function cover(list,elite){
      if(!list)return;
      for(const u of list){
        if(u.hidden||(elite?u.live===false:u.hp<=0))continue;
        const p=typeof CombatArt!=='undefined'&&CombatArt.position?CombatArt.position(u,e.time):u;
        hole(p.x,p.y,elite?.74:.82,elite?.32:.21);
        // Include the actual animated head and the width of a platoon, even
        // on elevated ground and while turning or striking.
        const body=globalThis.CoriumThree?.unitHud?.(u)?.body;
        if(body&&e.scale>0){
          const center=e.plane(p.x,p.y),w=(body.right-body.left)/(84*e.scale);
          const r=min(1.03,max(elite?.56:.65,w+.26));
          const tx=(body.left+body.right-2*center.x)/(168*e.scale);
          const h=min(1,max(0,(center.y-body.top)/(46*e.scale)-.21));
          hole(p.x+tx*y,p.y-tx*x,r,h);
          if(h>.48)hole(p.x+tx*y,p.y-tx*x,r,h*.53);
        }
      }
    }
    cover(s.captains,true);cover(s.troops,false);
    if(!dirty&&j===token.length&&cache.ready)return;
    holes.length=j;cache.holes=token;cache.token=holes;cache.ready=true;
    g.globalCompositeOperation='copy';
    g.drawImage(stone,0,0);
    if(!j)return;
    g.globalCompositeOperation='destination-out';
    if(!cache.brush){
      const dot=cache.brush=buffer(96),brush=dot.getContext('2d');
      const fade=brush.createRadialGradient(48,48,0,48,48,48);
      fade.addColorStop(0,'#000');fade.addColorStop(.58,'#000');fade.addColorStop(1,'#0000');
      brush.fillStyle=fade;brush.fillRect(0,0,96,96);
    }
    for(let i=0;i<j;i+=3){
      const r=holes[i+2];g.drawImage(cache.brush,holes[i]-r,holes[i+1]-r,r*2,r*2);
    }
  }

  function surface(stage,n=10){
    if(!Number.isInteger(stage)||stage<1||stage>20)return;
    const unit=globalThis.CORIUM_VIEW?.quality==='low'?56:112;
    if(!atlas||atlas.stage!==stage||atlas.n!==n||atlas.unit!==unit)atlas=relief(stage,n,unit);
    return atlas?.stone;
  }
  function draw(g,e,style){
    if(!g||!e?.plane||e.preview||!e.stage)return;
    const n=e.boardSize||10;
    if(!surface(e.stage,n))return;
    clearActors(atlas,e);
    const p=e.plane(-.5,-.5),a=e.plane(.5,-.5),b=e.plane(-.5,.5);
    g.save();
    try{
      g.transform(a.x-p.x,a.y-p.y,b.x-p.x,b.y-p.y,p.x,p.y);
      g.globalAlpha*=style?.mode==='targeting'?.27:style?.mode==='action'?.34:.41;
      g.imageSmoothingEnabled=true;
      g.drawImage(atlas.sheet,0,0,n,n);
    }finally{g.restore()}
  }
  return Object.freeze({draw,surface});
})();

;
// Field presentation only. The simulation owns the route, clock and arrival.
;globalThis.CoriumFieldPolish=(()=>{
  'use strict';
  const ease=q=>q<=0?0:q>=1?1:q*q*(3-2*q);
  function returning(u,p){
    return u.locomotion?.regroup&&u.locomotion.at===u.stepAt&&u.stepDuration>0&&
      p.field&&!p.relock&&!p.forced&&!p.backStep&&!u.passing;
  }
  function turn(u,p){
    if(!p.moving||!returning(u,p)||!Number.isFinite(p.progress)||!Number.isFinite(p.turn))return;
    // A half-turn needs a longer plant than a small correction. The travel
    // clock is untouched, including both acceleration ramps at route ends.
    const weight=ease((Math.abs(p.turn)-.24)/(Math.PI-.24));
    p.rejoinSpan=.32+weight*(u.id[0]==='A'?.16:u.id[0]==='M'?.115:.14);
    return ease(p.progress/p.rejoinSpan);
  }
  function body(plan,u,p,now){
    if(!returning(u,p))return;
    const span=p.rejoinSpan,gait=plan.gait;
    if(span&&gait?.bend){
      const start=u.locomotion.entry?0:.045,end=u.locomotion.exit?0:.045;
      const strike=start+gait.beats.front*(1-start-end);
      gait.bend.turned=p.turn*ease(p.progress/span);
      gait.bend.atHeel=p.turn*(1-ease(strike/span));
    }
    if((plan.name!=='walk'&&plan.name!=='idle')||plan.contact||u.windup||p.miss||
       now-(u.impact?.at??-Infinity)<.32||now-(u.strike?.at??-Infinity)<.32)return;
    // The eyes find the post first. The shoulders follow the gaze, while the
    // opposite hip holds the supporting leg. Settle across walk -> idle.
    const arc=span?p.turn/Math.PI:0;
    const lead=span?arc*ease(p.progress/(span*.34))*(1-ease((p.progress/span-.34)/.66)):0;
    const end=now-u.stepAt-u.stepDuration;
    const stop=u.locomotion.exit?0:ease((end+.11)/.11)*(1-ease(end/.17));
    if(!lead&&!stop)return;
    const add=(name,x,y,z)=>{
      const v=plan.offsets[name]??=[0,0,0];
      v[0]+=x;v[1]+=y;v[2]+=z;
    };
    add('head',-1.45*stop,11*lead,.8*lead);
    add('chest',2.2*stop,6*lead,-3.1*lead);
    add('pelvis',-.75*stop,-2.5*lead,1.35*lead);
  }

  // Unity replaces the opaque terrain pass. Reproject only fresh contacts,
  // never the whole trail, and cap the cost during a dense exchange.
  function tracks(g,e,i,time,contact,low){
    const marks=i.stageSteps,region=Math.max(0,Math.min(3,Math.floor((e.stage-1)/5)));
    if(!marks?.length||!i.stageWind||!e.point||e.reduced||globalThis.CORIUM_VIEW?.particles===false)return;
    const k=e.scale||1;
    let left=low?6:14;
    function fleck(x,y,z,w,h,c,o){
      if(o<.055||!left)return;
      const p=e.point(x,y),a=Math.max(1,Math.round(w*46*k)),b=Math.max(1,Math.round(h*46*k));
      const px=Math.round(p.x-a*.5),py=Math.round(p.y-b*.5-z*45*k);
      if(px>i.w||py>i.h||px+a<0||py+b<0)return;
      g.fillStyle='#'+c.toString(16).padStart(6,'0');
      g.globalAlpha=o*.84;
      g.fillRect(px,py,a,b);left--;
    }
    function ground(x,y,w,h,a,c,o){fleck(x,y,0,w,h,c,o*.78)}
    g.save();
    try{
      for(let n=marks.length-1;n>=0&&left;n--){
        const m=marks[n],age=time-m.at;
        if(age>=0&&age<.55)contact(m,age,region,i.stageWind,ground,fleck,low);
      }
    }finally{g.restore()}
  }
  return {turn,body,tracks};
})();

;
// CORIUM / battle overlay. The battle owns all contact times, receipts and
// target tiles. Drawing the same packet twice does not advance any emitter.
;globalThis.CoriumSkillFX=(()=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,{sin,cos,min,max,abs,floor,hypot,round}=Math;
  const clamp=n=>max(0,min(1,n)),out=n=>1-(1-clamp(n))**3;
  const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
  const mix=(a,b,q)=>({x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q});
  const offset=(p,x,y)=>({x:p.x+x,y:p.y+y});
  const ray=(p,a,r,aspect=1)=>offset(p,cos(a)*r,sin(a)*r*aspect);
  const heading=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const ink='#101630',white='#fffee4',mint='#78ffc0',gold='#ffda66',rose='#ff608c',arcBlue='#78ddff';
  const colors={
    U:['#4de0ff','#2568df','#e2ffff'],B:['#ff9144','#bd2a4c','#fff1a6'],
    A:['#72f7a0','#039f8a','#e7ffc4'],M:['#ffda68','#9f5fee','#fffac1']
  };
  const teams={union:'U',black_comet:'B',astra:'A',monarch:'M'};
  // Pixel silhouettes use lit edges, shaded metal and a one-pixel border.
  // They appear on the performer, never on an unconfirmed victim.
  const sprites={
    cross:['   ###   ','   #@#   ','   #@#   ','###@@@###','#@@@@@@@#','###@@@###','   #@#   ','   #@#   ','   ###   '],
    plate:['    @    ','  @@#@@  ','@@#####@@','@###+##+@','@###+##+@',' @##+#+@ ',' @+##++@ ','  @+++@  ','   @+@   ','    @    '],
    thunder:['     @@ ','    @#@ ','   @#@  ','  @##@  ',' @####@@',' @@@##@ ','   @#@  ','  @#@   ','  @@    '],
    pennant:[' @#   @@',' @@@@@#@',' @####+@',' @+###++',' @ @@@++',' @    @@',' @      ',' @      ',' +      '],
    crown:['     @     ','@    #    @','@#  @#@  #@','@##@###@##@',' @###@###@ ',' @+#@@@#+@ ',' @+++#+++@ ','  @@@@@@@  '],
    leaf:['      @@','    @@#@','  @@##+@',' @###@+@',' @##@++@',' @#@++@ ',' @@@@+  ','@       '],
    skull:['  @@@@@  ',' @#####@ ','@#######@','@#++#++#@','@#++#++#@',' @##+##@ ','  @###@  ','  @+@+@  '],
    wing:['@@        ','+@@@      ',' +##@@   @','  +###@@@#','@@++++###+',' +###++##+','  +++###+ ','    @#++  ','     +    '],
    chain:['     @@@ ','    @###@','   @#@ +@','   @+ @@ ','  @@ @@  ',' @@ +@   ','@+ @#@   ','@###@    ',' @@@     '],
    star:['    @    ','    #    ','  @ # @  ','   @@@   ','@##@@@##@','   @@@   ','  @ # @  ','    #    ','    @    ']
  };
  const stamps=new Map();
  function stamp(name,tint,shade){
    const key=name+tint+shade;
    if(stamps.has(key))return stamps.get(key);
    if(!globalThis.document)return null;
    const data=sprites[name],im=document.createElement('canvas');
    im.width=data[0].length+2;im.height=data.length+2;
    const g=im.getContext('2d');
    for(let pass=0;pass<2;pass++)data.forEach((line,y)=>{
      for(let x=0;x<line.length;x++)if(line[x]!==' '){
        g.fillStyle=!pass?ink:line[x]==='@'?white:line[x]==='#'?tint:shade;
        if(pass)g.fillRect(x+1,y+1,1,1);else g.fillRect(x,y,3,3);
      }
    });
    stamps.set(key,im);return im;
  }
  function brush(g,e,compact){
    const s=e.scale||1,unit=1/s,alpha=g.globalAlpha;
    const snap=v=>round(v*s)*unit;
    function tint(c,a=1){g.fillStyle=c;g.globalAlpha=alpha*clamp(a)}
    function pixel(p,size,c,a=1){
      if(size<=0||a<=0)return;
      const d=max(unit,snap(size));tint(c,a);g.fillRect(snap(p.x-d/2),snap(p.y-d/2),d,d);
    }
    function poly(path,c,a=1){
      if(a<=.01)return;
      tint(c,a);g.beginPath();g.moveTo(snap(path[0].x),snap(path[0].y));
      for(let i=1;i<path.length;i++)g.lineTo(snap(path[i].x),snap(path[i].y));
      g.closePath();g.fill();
    }
    function line(p,q,w,c,a=1){
      if(a<=.01)return;
      g.strokeStyle=c;g.globalAlpha=alpha*clamp(a);g.lineWidth=max(unit,w);
      g.beginPath();g.moveTo(snap(p.x),snap(p.y));g.lineTo(snap(q.x),snap(q.y));g.stroke();
    }
    function glow(p,r,c,a){
      if(compact||r<=0||a<=.01)return;
      const v=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      v.addColorStop(0,c);v.addColorStop(1,c+'00');
      tint(v,a);g.fillRect(p.x-r,p.y-r,2*r,2*r);
    }
    function mark(p,name,c,d,a,size=1.7){
      const im=stamp(name,c,d);if(!im||a<.025)return;
      const k=max(1,round(size*s))/s;
      g.globalAlpha=alpha*clamp(a);
      g.drawImage(im,snap(p.x-im.width*k/2),snap(p.y-im.height*k/2),im.width*k,im.height*k);
    }
    // A beveled stroke with a dark outside key and a lit inner facet.
    function cut(p,q,w,c,a=1){
      if(a<=.01||w<=0)return;
      const n=heading(p,q)+PI/2,h=mix(p,q,.36),l=ray(h,n,w),r=ray(h,n,-w);
      poly([p,ray(h,n,w+1.35),q,ray(h,n,-w-1.35)],ink,.76*a);
      poly([p,l,q,r],c,a);poly([p,h,mix(q,h,.12),r],white,.96*a);
    }
    function halo(p,r,c,a=1,aspect=.50,begin=0,span=TAU,w=1.4,n=20){
      if(a<=.01||r<=0)return;
      g.globalAlpha=alpha*clamp(a);g.strokeStyle=c;g.lineWidth=max(unit,w);g.beginPath();
      for(let i=0;i<=n;i++){
        const v=ray(p,begin+span*i/n,r,aspect);
        if(!i)g.moveTo(snap(v.x),snap(v.y));else g.lineTo(snap(v.x),snap(v.y));
      }
      g.stroke();
    }
    function crescent(p,angle,r,w,c,a,span=2.12,h=.85){
      const band=(amount,bias,tone,opacity)=>{
        const points=[];
        for(let j=0;j<=14;j++)points.push(ray(p,angle+span*(j/14-.5),r+bias,h));
        for(let j=13;j>0;j--)points.push(ray(p,angle+span*(j/14-.5),r+bias-amount*sin(PI*j/14),h));
        poly(points,tone,opacity);
      };
      if(!compact)band(w+3,1.5,ink,.78*a);band(w,0,c,a);band(w*.38,0,white,a);
    }
    function sparks(p,angle,t,c,a,seed,count=7,spread=TAU,length=26){
      if(compact)count=min(3,count);
      if(t>=1||a<.015)return;
      for(let j=0;j<count;j++){
        const f=(j+.5)/count,d=angle+(f-.5)*spread+.18*sin(seed+j*9.71);
        const r=(.55+.40*abs(sin(12.91*j+seed)))*length;
        const head=offset(ray(p,d,(.22+.84*out(t))*r),0,9*t*t);
        const col=j%3?c:white;
        if(!compact)line(ray(head,d,-(1-t)*r*.27),head,1.6,col,.88*a*(1-t));
        pixel(head,(j%3?3.5:5)*(1-.65*t),col,a);
      }
    }
    return {pixel,poly,line,glow,mark,cut,halo,crescent,sparks};
  }
  // Cast reticles bind to committed skill cues. A cancelled wind-up fades
  // without ever entering the release path. Chain and blast links follow
  // the original targets, not the current occupants of their old squares.
  function signature(c,view,t,env,echo){
    const {art,project,compact,reduced}=env;
    const {pixel,poly,line,glow,mark,cut,halo,crescent,sparks}=art;
    const id=c.id.slice(1),family=id[0],spec=globalThis.CoriumChoreography?.[id];
    const [hot,edge,light]=colors[family];
    const shape=c.shape||spec?.shape,src=valid(c.src)?c.src:c;
    const side=c.side?-1:1,seed=Number(id.slice(1)),start=project(src,21);
    const cast=c.phase==='cast';
    if(cast){
      const span=c.castSpan||c.castTime||spec?.castTime||(spec?.glyph==='shot'?.32:.25);
      if(t>=span)return;
      // Pin the footprint to the ordered cell. Only the weapon and sight
      // marks close in. A shield or healing cast should not look like fire.
      const target=project(c,4),q=reduced?1:t/span,r=24-10*out(q);
      const glyph=c.glyph||spec?.glyph,heal=glyph==='heal',guard=glyph==='shield';
      const tone=heal?mint:hot;
      halo(target,15,tone,.74,.54,0,TAU,1.5,8);
      if(heal||guard){
        mark(offset(target,0,-15),heal?'cross':'plate',tone,edge,.84,1.23);
        if(!reduced)halo(target,r,tone,.67,.54,0,TAU,1.6,8);
      }else if(glyph==='shot'||glyph==='burst'){
        const sight=project(c,17);
        for(let j=0;j<4;j++){
          const d=j*PI/2;
          line(ray(sight,d,r*.45),ray(sight,d,r*.45+4),2,tone,.9);
        }
      }else if(glyph==='dash'||glyph==='pull'||glyph==='push'){
        const d=heading(project(src,4),target)+(glyph==='pull'?PI:0);
        const tip=ray(target,d,15-r,.54);
        for(const sign of [-1,1])line(tip,ray(tip,d+sign*2.39,12,.65),2,light,.9);
      }else if(glyph==='slash'){
        const d=heading(start,project(c,17)),hand=spec?.hand||side;
        crescent(start,d-hand*(.28+.84*q),13,3,tone,.87,.94,.92);
      }else{
        for(let j=0;j<4;j++){
          const d=(j+.5)*PI/2;
          cut(ray(target,d,r+4,.58),ray(target,d,r-2,.58),1.75,tone,.89);
        }
      }
      if(!reduced){glow(start,12,hot,.22);pixel(start,3,light,.82)}
      return;
    }
    const list=c.points?.length?c.points:[c];
    let previous=start;
    for(let index=0;index<list.length;index++){
      const item=list[index];if(!valid(item))continue;
      const anchor=shape==='chain'?previous:shape==='blast'&&index&&valid(list[0])?project(list[0],17):start;
      const p=previous=project(item,17),base=project(item,3);
      const age=t-(shape==='chain'?index*.073:0);
      if(age<0||age>=.62)continue;
      const q=age/.62,b=out(q),wave=sin(PI*q),a=1-q*q;
      const dist=hypot(p.x-anchor.x,p.y-anchor.y);
      const d=dist>2?heading(anchor,p):side>0?-.88:2.26;
      const simple=compact||index>0;
      if(reduced){halo(base,16,hot,.82*a,.52,0,TAU,2,8);pixel(p,4,light,a);continue}
      if(index>0&&(compact||index>4)){
        halo(base,13+6*b,hot,a,.52,0,TAU,1.8,6);
        if(shape==='chain')cut(anchor,p,2,hot,a);
        pixel(offset(p,0,-8*b),5,light,a);
        continue;
      }
      const burst=(color=hot,strength=1,spread=TAU)=>{
        const k=clamp(q*1.85);
        if(k>=1)return;
        const intensity=1-k,sz=(8+10*intensity)*strength;
        glow(p,sz*1.4,color,.60*intensity);
        cut(ray(p,d,-sz*.43),ray(p,d,sz),sz*.25,color,intensity);
        cut(ray(p,d+PI/2,-sz*.8),ray(p,d+PI/2,sz*.78),sz*.16,white,intensity);
        sparks(p,d,k,color,intensity,seed,simple?4:9,spread,28*strength);
      };
      function link(color=hot,style='straight',width=2.8,from=anchor,to=p){
        if(hypot(to.x-from.x,to.y-from.y)<7)return;
        const k=clamp(q*1.87),fade=1-k*k;
        if(!fade)return;
        const axis=heading(from,to),len=hypot(to.x-from.x,to.y-from.y);
        const path=f=>{
          const z=mix(from,to,f),w=sin(f*PI);
          if(style==='spark')return ray(z,axis+PI/2,w*(6+len*.025)*sin(34*f+seed+floor(q*10)*2));
          if(style==='hook')return ray(z,axis+PI/2,w*(9+len*.025)*side*(1-k));
          if(style==='lob')return offset(z,0,-w*min(33,11+len*.28));
          return z;
        };
        const rt=style==='drain',count=style==='spark'?14:style==='straight'||rt?1:10;
        if(count===1)cut(path(k*.72),to,width,color,fade);
        else for(let i=0;i<count;i++){
          const l=path(i/count),r=path((i+1)/count);
          line(l,r,width+2,edge,.77*fade);line(l,r,width,light,fade);
        }
        const head=path(rt?1-k:k);
        pixel(head,6,color,fade);pixel(head,3,white,fade);
      }
      const glyph=(name,col=hot,at=p)=>mark(offset(at,0,-8-12*b),name,col,edge,a,1.8);
      const pulse=(color=hot,size=24,at=base)=>{
        halo(at,7+size*b,edge,a*.83,.54,0,TAU,3.2,16);
        halo(at,6+size*b,color,a,.54,0,TAU,1.55,16);
      };
      const block=(count=5,col=hot,at=p)=>{
        // Two visible faces per plate; leave the centre clear for the model.
        const origin=offset(at,0,13),r=17+3*b;
        for(let j=0;j<count;j++){
          const u=(j+.04)*TAU/count-.5*PI,v=(j+.96)*TAU/count-.5*PI;
          const l=ray(origin,u,r,.53),rgt=ray(origin,v,r,.53);
          const h=7+15*out(q*3)-3*q,t1=offset(l,0,-h),t2=offset(rgt,0,-h);
          poly([l,rgt,t2,t1],col,(j<count/2?.13:.22)*a);
          line(t1,t2,3,edge,a);line(t1,t2,1.3,light,a);line(t1,l,1.45,col,.84*a);
          pixel(t1,3,col,a);
        }
      };
      const chevrons=(at=p,col=hot,angle=-PI/2,n=2)=>{
        for(let j=0;j<n;j++){
          const tip=ray(at,angle,9+j*7+11*b);
          for(const sign of [-1,1]){
            const end=ray(tip,angle+sign*2.2,12-2*j);
            line(tip,end,4,edge,a);line(tip,end,2,col,a);
          }
        }
      };
      const cleave=(angle=d,r=24,delay=0,col=hot,span=2.5)=>{
        const k=(q-delay)*1.75;
        if(k<0||k>=1)return;
        const advance=angle+side*(out(k)-.42)*1.54;
        crescent(ray(p,angle,-r*.66),advance,r,8*(1-k*.72),col,1-k*k,span,.91);
        if(!simple)crescent(ray(p,angle,-r*.66),advance-.23*side,r+4,1.8,light,.8*(1-k),span*.86,.91);
      };
      const rupture=(n=7,col=hot)=>{
        pulse(col,22);
        for(let j=0;j<n;j++){
          const u=j*TAU/n+.15*seed;
          const m=ray(base,u,12*b,.54),tip=ray(m,u+.38,18*b,.54);
          line(base,m,3,ink,a);line(m,tip,3,ink,a);line(offset(m,0,-1),offset(tip,0,-1),1.5,col,a);
          pixel(offset(tip,0,-9*wave),4,edge,a);
        }
      };
      const lock=(r=19,col=hot)=>{
        const size=r+6-7*b;
        for(let j=0;j<4;j++){
          const u=j*PI/2+q*.52;
          halo(p,size,col,a,1,u-.44,.88,2.2,5);
          line(ray(p,u,size-4),ray(p,u,size+5),1.7,light,a);
        }
        pixel(p,4,col,a);
      };
      const bind=(n=4,col=hot)=>{
        const r=21-10*b;
        halo(base,r,col,a,.54,0,TAU,2.5,8);
        for(let j=0;j<n;j++){
          const u=j*TAU/n+side*.53*b;
          const l=ray(base,u,19,.49),tip=offset(ray(base,u+.51,r,.56),0,-(10+12*wave));
          cut(l,tip,3.2,col,a);
        }
        halo(offset(base,0,-10*wave),r+2,light,a,.49,0,TAU,1.55,8);
      };
      const leaves=(n,at=base,col=hot)=>{
        for(let j=0;j<n;j++){
          const u=j*TAU/n+1.34*b,r=15+5*cos(seed+j),x=offset(ray(at,u,r,.63),0,-22*b);
          cut(x,ray(x,u+.76,11),3,col,a);
        }
      };
      const bolts=(n=3,width=7)=>{
        for(let j=0;j<n;j++){
          const off=(j-(n-1)/2)*width;
          const start=ray(anchor,d+PI/2,off*.35),to=ray(p,d+PI/2,off);
          link(j%2?light:hot,'straight',2.25,start,to);
        }
      };
      const flare=(at=p,col=hot)=>{
        const r=11+12*(1-q);
        cut(offset(at,0,-r*1.4),offset(at,0,r),3.3,col,a);
        cut(offset(at,-r*.76,0),offset(at,r*.76,0),2.5,light,a);
      };
      const ring=(r,col=hot,n=6,at=p)=>{
        halo(at,r,edge,a*.8,.93,q,TAU,3.3,n);halo(at,r,col,a,.93,q,TAU,1.6,n);
      };
      const detour=(col=hot)=>{
        if(index||!valid(c.arrival))return;
        const end=project(c.arrival,12);
        for(const h of [-5,1,6])cut(offset(start,0,h),offset(end,0,h),2,col,.72*a);
      };
      if(!simple)glow(p,24,hot,.24*a);
      switch(id){
        // Union: ceramic plates, mass drivers and medical radio.
        case 'U01':block(6);glyph('plate');break;
        case 'U02':detour();link();block(4);break;
        case 'U03':cleave(d,29);chevrons(p,light,d,1);break;
        case 'U04':block(8);pulse(white);break;
        case 'U05':rupture(5,gold);burst(gold,1.35);break;
        case 'U06':cleave(d-.85);cleave(d+.86,26,.18,light);break;
        case 'U07':rupture(9);flare();break;
        case 'U08':cut(ray(p,d,-31),ray(p,d,15+17*b),5.5,hot,a);bind(2);break;
        case 'U09':link(white,'straight',1.6);lock(16);flare(p,gold);break;
        case 'U10':bolts(2,9);cleave(d+PI/3,18);cleave(d-PI/3,18);break;
        case 'U11':bolts(4);sparks(p,d,q,hot,a,seed,9,1.55);break;
        case 'U12':link(light,'straight',5);cut(p,ray(p,d,19*b),4,gold,a);burst(hot,.9,1.1);break;
        case 'U13':detour();link(gold);burst(hot,.86);break;
        case 'U14':block(5);ring(12+3*b,light,6);break;
        case 'U15':for(let j=0;j<3;j++)halo(p,8+j*6,hot,a,.9,-2.22,1.51,2,8);cut(offset(p,-11,-8),offset(p,13,11),3,rose,a);break;
        case 'U16':bind(4);rupture(4,gold);break;
        case 'U17':link(mint);pulse(mint);glyph('cross',mint);break;
        case 'U18':chevrons(p,hot,d);burst(light,1,1.7);if(!index)block(5,hot,start);break;
        case 'U19':block(4,mint);glyph('cross');break;
        case 'U20':chevrons(p,gold);glyph('pennant');break;
        // Black Comet: ratchets, pressure valves, improvised arc coils.
        case 'B01':block(8);ring(12,light,4);glyph('chain',gold);break;
        case 'B02':detour();cleave(d+.32,26);link(gold,'drain');break;
        case 'B03':for(let j=-1;j<=1;j++)halo(offset(p,j*9,-b*(12+abs(j)*8)),5+6*b,light,a*.8,1,j,4.55,3,10);pulse();break;
        case 'B04':link(arcBlue,'spark');glyph('thunder',arcBlue);burst(gold,.86);break;
        case 'B05':burst(gold,1.28);for(let j=0;j<5;j++)ring(3,hot,4,ray(p,j*TAU/5,11+15*b));break;
        case 'B06':cleave(d-1,23);cleave(d+1,23,0,gold);glyph('skull');break;
        case 'B07':link(hot,'hook');chevrons(p,light,d+PI,1);break;
        case 'B08':detour(gold);sparks(p,d+PI,q,gold,a,seed,13,1.36,43);burst(hot,1.34);break;
        case 'B09':link(gold,'straight',3);burst(white,.71,2.1);break;
        case 'B10':bolts(5,6);sparks(p,d,q,gold,a,seed,8,2);break;
        case 'B11':if(!index)link(gold,'lob',4);rupture(6);burst(gold,1.18);break;
        case 'B12':link(arcBlue,'spark',3.3);ring(9+6*b,arcBlue,7);break;
        case 'B13':link(hot,'hook');bind(3);glyph('chain');break;
        case 'B14':bind(6);lock(14,rose);break;
        case 'B15':link(rose,'drain',3);for(let j=0;j<3;j++)halo(p,10+5*j,hot,a,.67,d+1.96,2.41,2);break;
        case 'B16':cut(ray(p,d,-23),ray(p,d,27*b),5,gold,a);lock(12,rose);break;
        case 'B17':link(mint,'spark',1.6);sparks(p,-PI/2,q,gold,a,seed,8,1.9);glyph('cross',mint);break;
        case 'B18':bind(5);glyph('skull',rose);break;
        case 'B19':for(let j=-2;j<=2;j++)cut(offset(p,-14+j*2,j*5),offset(p,15+j*2,j*5),1.9,j%2?arcBlue:rose,a);chevrons(p,hot,d,1);break;
        case 'B20':link(gold,'spark');block(4);glyph('thunder');break;
        // Astra: interlocking boughs, refraction and botanical growth.
        case 'A01':bind(5);leaves(5);if(!index)block(6,hot,start);break;
        case 'A02':cleave(d,31,0,mint,PI);leaves(4);break;
        case 'A03':block(5);leaves(3);glyph('leaf');break;
        case 'A04':rupture(6);burst(gold);leaves(3);break;
        case 'A05':cleave(d+.26,25);if(echo)cleave(d-.54,28,.25,light);break;
        case 'A06':bind(3);for(let j=-1;j<=1;j++)cut(ray(base,d+j*.55,-9),ray(base,d+j*.55,20*b),4,hot,a);break;
        case 'A07':for(let j=0;j<3;j++){
          const k=(q-j*.19)*3;if(k<0||k>=1)continue;
          const at=ray(p,d+PI/2,(j-1)*8);cut(ray(at,d,-19),ray(at,d,8),5,j===2?gold:hot,1-k*k);
          sparks(at,d,k,hot,1-k,seed+j,5,1.92);
        }break;
        case 'A08':crescent(base,PI/2,25,6,mint,a,PI,.54);glyph('cross',gold);break;
        case 'A09':link(light,'lob',2.8);flare();cut(ray(p,d,-15),ray(p,d,11),4,gold,a);break;
        case 'A10':if(!index)link(gold,'lob',4);leaves(7);lock(16,gold);break;
        case 'A11':link(mint,'hook');ring(12,light,8);crescent(p,d+5*b,16,4,hot,a,PI);break;
        case 'A12':link(hot,'straight',3);link(gold,'drain',1.4);leaves(3);break;
        case 'A13':bind(7);pulse();leaves(3);break;
        case 'A14':for(let j=0;j<3;j++)ring(12+j*3,[hot,arcBlue,gold][j],3,offset(p,j*2-2,-j*2));break;
        case 'A15':for(let j=0;j<3;j++)halo(base,34-17*b-j*6,j===1?light:hot,a,.51,0,TAU,1.65);chevrons(p,hot,d+PI,1);break;
        case 'A16':lock(18,gold);glyph('star');break;
        case 'A17':pulse(mint,27);pulse(white,17);glyph('cross',mint);break;
        case 'A18':block(6);for(let j=0;j<2;j++)crescent(p,j*PI+3*b,21,4,mint,a,2.37);break;
        case 'A19':leaves(6);for(let j=0;j<3;j++)mark(ray(base,j*TAU/3+b,18,.58),'star',mint,edge,a,1.1);break;
        case 'A20':for(let j=0;j<3;j++)halo(offset(p,0,-b*20+j*7),16-j*3,j===1?gold:hot,a,.47,0,TAU,1.8);glyph('leaf',gold);break;
        // Monarch: hinged wings, laurel facets and radial siege apertures.
        case 'M01':detour();block(5);glyph('crown');break;
        case 'M02':for(const s of [-1,1])mark(offset(p,10*s,-13-9*b),'pennant',s<0?hot:edge,edge,a);pulse();break;
        case 'M03':block(6);for(const s of [-1,1])for(let j=0;j<3;j++)cut(offset(p,s*9,j*4),offset(p,s*(28-4*j),-16+7*j),3.6,hot,a);break;
        case 'M04':for(const s of [-1,1])cut(offset(p,s*11,11),offset(p,s*11,-26*b),3.6,s<0?edge:hot,a);glyph('thunder');break;
        case 'M05':detour();cut(ray(p,d,-26),ray(p,d,22*b),6,gold,a);chevrons(p,hot,d);break;
        case 'M06':detour();cleave(d-.92,30);crescent(p,d+.67,20,3,edge,a);break;
        case 'M07':detour();for(let j=0;j<2;j++)crescent(p,j*PI+5*b,28,7,hot,a,2.91,.61);break;
        case 'M08':ring(25,hot,4);cleave(d+.76,28,0,light);break;
        case 'M09':detour();burst(gold,1.26,2.7);if(!index)block(4,hot,valid(c.arrival)?project(c.arrival,17):start);break;
        case 'M10':for(let j=0;j<3;j++)crescent(ray(p,d,-14),d,13+j*8+6*b,4.7,j===1?light:hot,a,1.93);break;
        case 'M11':detour(edge);cleave(d-.31,32,0,gold,3.65);break;
        case 'M12':detour();link(white);lock(18);ring(11,edge,8);break;
        case 'M13':link(hot,'straight',4.8,ray(anchor,d-PI/2,6),p);
          if(q>=.15)link(light,'straight',2.1,ray(anchor,d+PI/2,6),p);burst(gold,.9);break;
        case 'M14':for(const sign of [-1,1])cut(ray(p,d+PI/2,sign*19),p,4,gold,a);bind(4,edge);break;
        case 'M15':for(let j=0;j<4;j++)chevrons(p,j%2?hot:light,d+j*PI/2,1);pulse();break;
        case 'M16':lock(21);bind(4);glyph('chain');break;
        case 'M17':for(let j=0;j<3;j++)crescent(p,j*TAU/3-2*b,21,7,edge,a,1.97);link(hot,'drain');break;
        case 'M18':link(edge,'drain',3);ring(14,hot,6);cut(offset(p,-15,14),offset(p,15,-14),4,gold,a);break;
        case 'M19':link(mint,'lob',2);glyph('cross',mint);crescent(p,b*TAU,22,4,gold,a,4.22,.52);break;
        case 'M20':block(8);glyph('wing',gold);pulse(edge);break;
      }
      if(valid(item.end)){
        const end=project(item.end,12);
        line(p,end,1.4,hot,.57*a);chevrons(end,light,heading(p,end),1);
      }
    }
  }

  // Physical strikes use the same attackFitting hand and six-take stance as
  // the rig. No centre-to-target gun line is ever used by a melee family.
  // Project the member's actual firing shoulder. The group tile may be
  // half a cell away from the gun, especially while turning or in traffic.
  function shoulder(i,u,m,scale){
    const n=i?.actorsByUnit?.get(u)?.platoon?.find(v=>v.index===m.index);
    if(!n?.pivot.visible||!n.deck?.matrixWorld||!n.h)return;
    const p=n.deck.position.clone().set(0,n.h*.62,0).applyMatrix4(n.deck.matrixWorld).project(i.camera);
    return {x:(1+p.x)*i.w/(2*scale),y:(1-p.y)*i.h/(2*scale)};
  }
  function attack(event,age,id,role,team,env,heal=false,member){
    const {art,project,reduced,compact}=env;
    const {pixel,line,cut,halo,sparks,crescent,glow}=art;
    const spec=globalThis.CoriumChoreography?.[id],take=event.take||0;
    const n=id&&globalThis.CoriumAttackPose?globalThis.CoriumAttackPose(id,event.deployment,take):take%6;
    const hand=spec?.hands?.[n]??spec?.hand??(take%2?1:-1);
    const melee=spec?.melee??(event.melee===true||event.kind==='근접'||event.rng===1||role==='guard'||role==='rush');
    const kind=spec?.kinds?.[n]||spec?.kind||(melee?role==='guard'?'shield':'close':role==='fire'?'lob':role==='sniper'?'aim':'shot');
    const from={x:event.sx??event.x,y:event.sy??event.y},to={x:event.tx,y:event.ty};
    if(!valid(from)||!valid(to))return;
    const origin=member??project(from,id?21:role==='carrier'?22:14),p=project(to,id?17:14);
    const d=heading(origin,p),r=hypot(p.x-origin.x,p.y-origin.y);
    const [base,shadow,light]=colors[id?.[0]]||colors[teams[team]]||colors.U;
    const col=heal?mint:base,span=event.duration||(melee?.31:.25),q=age/span,a=1-q*q;
    if(!(q>=0&&q<1))return;
    const src=ray(ray(origin,d,min(id?11:6,r*.25)),d+PI/2,hand*(id?4:2));
    if(event.result==='blocked'){
      // Interrupted at the grip. Do not draw a projectile past the cover.
      line(ray(src,d+PI/2,-5),ray(src,d+PI/2,5),2.6,arcBlue,a);return;
    }
    const miss=event.result==='miss'||event.result==='evade';
    const target=miss?ray(p,d+PI/2,hand*11):p;
    if(reduced){pixel(src,4,col,a);if(!miss)pixel(target,3,light,a);return}
    if(heal){
      const h=mix(src,target,out(q));line(src,h,1.6,mint,a);pixel(h,5,white,a);return;
    }
    if(melee){
      const k=id?1:.72,at=ray(target,d,-7*k);
      if(kind==='sweep'){
        const turn=d+hand*(out(q)-.49)*1.67;
        const pivot=ray(at,d,-10*k),width=(1-.72*q)*k;
        if(spec?.weapon==='claw'){
          for(const sign of [-1,1])crescent(pivot,turn+sign*(1-q)*.25,(20+sign*2)*k,3.5*width,col,a,1.7,.91);
        }else{
          crescent(pivot,turn,21*k,6*width,col,a,2.24,.91);
          if(!compact)crescent(pivot,turn-hand*.22,24*k,2*width,light,a*.68,1.81,.91);
        }
      }else if(kind==='pole'||kind==='thrust'){
        cut(ray(target,d,-23*k),ray(target,d,9*k*(1-q)),3.6*k,col,a);
      }else if(kind==='slam'){
        cut(offset(at,0,-19*(1-q)),ray(at,d,8),6,col,a);
        halo(offset(at,0,11),9+15*out(q),col,a,.51,0,TAU,2.2,10);
      }else if(kind==='shield'){
        crescent(ray(at,d,-7*k),d,12*k+7*out(q),6*k,col,a,1.86);
      }else{
        cut(ray(at,d+.36*hand,-12*k),ray(at,d,8),4.3*k,col,a);
      }
      // Debris only comes from the resolved receipt. A blade passing an
      // empty cell or deflecting off guard cannot emit a second hit.
      return;
    }
    // Direct fire lands on the stamped simulation tick. An after-trace
    // closes behind it. Arrows, orbs and shells get a brief visible arc.
    const arc=kind==='bow'||kind==='lob'||kind==='spell';
    const t=clamp(age/(kind==='lob'?.086:.064)),advance=arc?out(t):1;
    const tail=arc?max(0,advance-.66*(1-q)):out(q*1.34);
    const path=f=>offset(mix(src,target,f),0,kind==='lob'?-sin(PI*f)*min(27,r*.31):kind==='bow'?-sin(PI*f)*6:0);
    const tip=path(advance),basePos=path(tail);
    if(!compact&&!(member&&env.native)&&q<.41&&kind!=='bow'&&kind!=='spell'){
      glow(src,10,col,.4*a);cut(ray(src,d+PI/2,-5),ray(src,d+PI/2,5),2.2,light,a);
    }
    if(kind==='aim'){
      const fade=(1-q)**1.8;
      line(src,target,2.9,shadow,.51*fade);line(src,target,1.25,light,.89*fade);
    }else if(kind==='spell'){
      for(let j=1;j<=4;j++)pixel(path(max(0,advance-j*.087)),5-j,j%2?col:white,a*.8);
      halo(tip,5,col,a,.81,0,TAU,1.5,6);
    }else if(kind==='lob'){
      for(let j=1;j<6;j++)line(path(tail+(advance-tail)*(j-1)/5),path(tail+(advance-tail)*j/5),2.1,col,a);
      pixel(tip,7,shadow,a);
    }else if(kind==='bow'){
      cut(basePos,tip,2.5,col,a);for(const sign of [-1,1])line(tip,ray(tip,d+PI+sign*.43,8),1.5,light,a);
    }else{
      if(tail<.995)cut(basePos,tip,id?2.05:1.45,col,a);
      // Offset tracer strips within a single stamped salvo. They meet at
      // the same receipt; no extra target flashes, damage or action clocks.
      const salvo=spec?.salvo||1,spacing=salvo===3?.055:.074;
      if(!compact)for(let j=1;j<salvo;j++){
        const u=(age-spacing*j)/(spec.weapon==='heavy'?.15:.095);
        if(u<0||u>=1)continue;
        const track=f=>ray(path(f),d+PI/2,(j===1?-hand:hand)*20*f*(1-f));
        cut(track(clamp(u*1.48-.48)),track(clamp(u*1.48+.07)),2.05,gold,1-u*u);
      }
    }
    if(!miss||advance<.98)pixel(tip,id?4:3,white,a*(1-q));
  }
  const echoByCue=new WeakMap();
  function isolated(c,state){
    if(typeof c.echo==='boolean')return c.echo;
    if(echoByCue.has(c))return echoByCue.get(c);
    const target=c.points?.[0]||c;
    // resolve784 uses the Chebyshev neighbourhood of the victim. Include
    // occupied diagonals and same-cell allies. Sample once, never re-evaluate
    // after a subsequent move while the echo is finishing.
    // A casualty is removed before the frame is painted. The battle keeps
    // its logical tile in the same-tick receipt until the contact fades.
    const candidates=new Set([...(state.captains||[]),...(state.troops||[])]);
    const hitAt=new Set();
    if(state.damageCues?.[Symbol.iterator])for(const [u,receipt] of state.damageCues){
      if(u&&receipt?.at===c.at){candidates.add(u);hitAt.add(u)}
    }
    const nearby=[...candidates].filter(u=>
      u.side!==c.side&&!u.hidden&&(hitAt.has(u)||(u.id?u.live:u.hp>0))&&
      max(abs(u.x-target.x),abs(u.y-target.y))<=1);
    const victim=nearby.find(u=>target.x===u.x&&target.y===u.y);
    const wall=(x,y)=>state.wallCells?.has?.(y*(state.boardSize||10)+x)||
      state.obstacles?.some(p=>p[0]===x&&p[1]===y)||state.mines?.some(p=>p[0]===x&&p[1]===y);
    const solo=!!victim&&!nearby.some(u=>u!==victim&&!(u.x!==target.x&&u.y!==target.y&&
      wall(u.x,target.y)&&wall(target.x,u.y)));
    echoByCue.set(c,solo);return solo;
  }
  const hitStyle={
    graze:[gold,.225],intercept:[arcBlue,.16],predicted:['#ff81b5',.46],hit:['#ff775e',.295]
  };
  function receipt(data,where,t,env,hull=false){
    if(!(t>=0&&t<.46)||!valid(where)||data.loss===0)return;
    const {project,art,reduced,compact}=env,{glow,cut,halo,crescent,sparks,pixel,line}=art;
    const key=data.result;
    if(key==='evade'||key==='miss')return;
    const [col,span]=Object.hasOwn(hitStyle,key)?hitStyle[key]:hitStyle.hit;
    const spec=globalThis.CoriumChoreography?.[data.weaponId];
    const take=spec&&globalThis.CoriumAttackPose?globalThis.CoriumAttackPose(data.weaponId,data.serial,data.stroke||0):0;
    const kind=spec?.kinds?.[take]||spec?.kind;
    const wait=reduced?0:kind==='lob'?.065:kind==='bow'||kind==='spell'?.045:0;
    const q=(t-wait)/span;if(q<0||q>=1)return;
    const p=project(where,hull?22:17),a=(1-q)**.67;
    const src=valid(data.from)?data.from:{x:data.sx,y:data.sy};
    const d=valid(src)?heading(project(src,17),p):-.53;
    if(reduced){
      // Still, small and legible without color: notch, slash, diamond, cross.
      if(key==='intercept'||key==='blocked'){
        for(const side of [-1,1])line(offset(p,0,3),offset(p,side*5,-3),2,arcBlue,a);
      }else if(key==='graze')line(offset(p,-5,3),offset(p,5,-3),2,col,a);
      else if(key==='predicted'){halo(p,7,col,a,1,0,TAU,2,4);pixel(p,3,white,a)}
      else for(const side of [-1,1])line(offset(p,-4,side*4),offset(p,4,-side*4),2,col,a);
      return;
    }
    if(key==='intercept'||key==='blocked'){
      crescent(p,d+PI,14+6*q,5,arcBlue,a,1.94);sparks(p,d+PI,q,arcBlue,a,3,5,1.7,16);return;
    }
    if(key==='graze'){
      const at=ray(p,d+PI/2,8);
      cut(ray(at,d,-9),ray(at,d,9+9*q),2,gold,a);sparks(at,d,q,gold,a,1,3,1.12,19);return;
    }
    const crit=key==='predicted',size=(crit?20:hull?18:12)*(1-.72*q);
    const hand=spec?.hands?.[take]??1;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const piercing=kind==='pole'||kind==='thrust'||kind==='bow'||kind==='aim';
    const axis=kind==='sweep'?d+hand*1.12:kind==='slam'?PI/2:d;
    const seed=(data.take||0)+take*7;
    glow(p,size*1.29,col,.54*a);
    if(heavy){
      const floor=offset(p,0,7),r=6+14*out(q);
      for(const side of [-1,1])halo(floor,r,col,a,.48,side*PI/2-1,2,2.5*(1-q),8);
      cut(ray(p,axis,-size*.55),ray(p,axis,size*.78),size*.33,col,a);
    }else if(kind==='sweep'||piercing){
      cut(ray(p,axis,-size*.74),ray(p,axis,size*1.34),size*.19,col,a);
      if(!compact)cut(ray(p,axis+1.55,-size*.5),ray(p,axis+1.55,size*.51),size*.11,white,a);
    }else if(kind==='spell'){
      for(const side of [-1,1])crescent(p,d+side*PI/2,6+10*out(q),3,col,a,1.75,1);
    }else{
      for(const angle of [d+.63,d-.83])cut(ray(p,angle,-size*.85),ray(p,angle,size),size*.2,col,a);
    }
    if(crit||hull)halo(p,7+17*out(q),crit?gold:col,a,.76,d+q*.7,TAU,2.1,8);
    pixel(p,6*(1-q),white,a);
    sparks(p,heavy?-PI/2:axis,q,crit?gold:col,a,seed,crit?9:heavy?7:5,
      piercing?1.16:heavy?2.96:kind==='sweep'?2.23:4.9,crit?30:heavy?24:19);
  }
  const validSkill=/^P[UBAM](0[1-9]|1[0-9]|20)$/;
  function draw(g,e,view,time,shots=[],renderer){
    if(!g||!e?.point||!view||!Number.isFinite(time))return;
    const caps=view.captains||[],troops=view.troops||[],cues=view.skillCues||[];
    const scale=e.scale||1,options=globalThis.CORIUM_VIEW;
    const reduced=!!e.reduced,compact=reduced||options?.particles===false||options?.quality==='low'||shots?.length>18;
    const project=(p,h)=>{const v=e.point(p.x,p.y);return {x:v.x/scale,y:v.y/scale-h}};
    const env={art:brush(g,e,compact),project,compact,reduced,native:!!renderer?.stagePresented};
    g.save();
    try{
      g.scale(scale,scale);g.imageSmoothingEnabled=false;g.lineCap='butt';g.lineJoin='bevel';
      const issued=new Map(),received=new Set(),repaired=new Set();
      const team=u=>u.faction||view.teams?.[u.side];
      const lane=u=>u.side+'/'+u.lane;
      // shots.life is decremented once in the birth tick. Match that
      // 50 ms skew to the owner's lane rather than rounding a target/time
      // key, which double-painted one squad and swallowed nearby volleys.
      const sameShot=(shot,r,age)=>r&&abs((view.elapsed??time)-r.at-age)<.051&&
        r.tx===shot.tx&&r.ty===shot.ty;
      for(const troop of troops){
        if(troop.hidden)continue;
        for(const m of troop.members||[]){
          const r=m.strike,age=time-r?.at;
          if(!(age>=0&&age<r.duration))continue;
          const aid=troop.role==='support'&&troops.some(v=>v.side===troop.side&&v.healedAt===r.at&&v.x===r.tx&&v.y===r.ty);
          const shot=!aid&&troop.strike?.at===r.at?troop.strike:r;
          if(!aid&&troop.lane!=null){
            const key=lane(troop);
            if(!issued.has(key))issued.set(key,[]);
            issued.get(key).push(shot);
          }
          attack(shot,age,null,troop.role,team(troop),env,aid,shoulder(renderer,troop,m,scale));
        }
      }
      // The renderer supplies shots with remaining lifetime. The network
      // snapshot can omit that array, but still carries the public strike.
      for(const shot of shots||[]){
        if(!shot||!(shot.duration>0&&shot.life>0))continue;
        const age=shot.duration-shot.life;if(age<-.0001)continue;
        if(shot.eliteId){
          const u=caps.find(v=>v.id===shot.eliteId&&v.side===shot.side&&
            (shot.deployment==null||shot.deployment===v.deployment));
          if(u?.hidden)continue;
          if(sameShot(shot,u?.strike,age))continue;
        }else if(!shot.counter&&issued.get(lane(shot))?.some(r=>sameShot(shot,r,age)))continue;
        attack(shot,max(0,age),shot.eliteId,shot.counter?'carrier':null,shot.faction,env);
      }
      for(const u of caps){
        const r=u.strike;
        if(!r||u.hidden||r.at<(u.entryAt??0))continue;
        const age=time-r.at;
        if(age>=0&&age<(r.duration||.31))attack({...r,deployment:u.deployment},age,u.id,u.role,team(u),env);
      }
      for(const c of cues){
        if(!c||!validSkill.test(c.id)||!valid(c)||!['release','impact','cast'].includes(c.phase))continue;
        const age=time-c.at;if(!(age>=0&&age<.85))continue;
        if(c.phase==='cast'&&cues.some(v=>v?.phase==='release'&&v.id===c.id&&v.side===c.side&&v.caster===c.caster&&v.at>=c.at&&v.at<=time))continue;
        signature(c,view,age,env,c.id==='PA05'&&c.phase==='release'&&isolated(c,view));
        if(c.phase==='release'&&(c.glyph==='heal'||globalThis.CoriumChoreography?.[c.id.slice(1)]?.glyph==='heal')){
          for(const target of c.points||[c])if(valid(target))repaired.add(c.side+'/'+target.x+'/'+target.y+'/'+c.at);
        }
      }
      if(view.damageCues?.[Symbol.iterator])for(const [u,r] of view.damageCues){
        const age=time-r?.at;
        if(!u||u.hidden||!(age>=0&&age<.46)||!(r.amount>0||r.sacrifice>0||r.protected))continue;
        received.add(u);
        const contacts=r.contacts?Object.values(r.contacts):[];
        if(contacts.length)for(const hit of contacts)receipt(hit,valid(hit)?hit:r,age,env);
        else receipt(u.impact?.at===r.at?u.impact:r,valid(r)?r:u,age,env);
      }
      for(const list of [caps,troops])for(const u of list){
        if(!u||u.hidden)continue;
        const h=u.impact;
        if(h&&!received.has(u)&&h.at>=(u.entryAt??0)&&h.loss!==0)receipt(h,valid(h)?h:u,time-h.at,env);
        const age=time-u.healedAt;
        if(age>=0&&age<.58&&valid(u)&&!repaired.has(u.side+'/'+u.x+'/'+u.y+'/'+u.healedAt)){
          const q=age/.58,p=project(u,18+(reduced?0:17*out(q)));
          env.art.mark(p,'cross',mint,'#148776',1-q*q,1.45);
          if(!reduced)env.art.halo(project(u,3),10+9*out(q),mint,1-q,.5,0,TAU,1.65,12);
        }
      }
      for(const side of [0,1]){
        const hit=view.hullHits?.[side],age=time-hit?.at,site=view.site?.[side];
        if(!(age>=0&&age<.42&&hit.amount>0)||!Number.isInteger(site))continue;
        const mid=((view.boardSize||e.boardSize||10)-1)/2;
        const p={x:mid+[0,1,0,-1][site]*(mid+.92),y:mid+[1,0,-1,0][site]*(mid+.92)};
        // Snap along the contacted face, keeping the flash on the hull.
        if(valid(hit.from)){
          const axis=site%2?'y':'x';p[axis]=max(mid-1.18,min(mid+1.18,hit.from[axis]));
        }
        receipt(hit,p,age,env,true);
      }
    }finally{g.restore()}
  }
  return Object.freeze({draw,active:true});
})();

;
// Tap targets come from the rendered member pivots, never from private
// destinations. Seats receive fresh object instances on every server packet.
;globalThis.CoriumSquadInspector=(()=>{
  'use strict';
  let sheet,focused=null,points=[],stamp='',last=null;
  function close(){
    focused=null;stamp='';
    if(sheet)sheet.hidden=true;
  }
  function action(t){
    if(t.mode==='repair')return '정비 중';
    if(t.repairing)return '정비 복귀';
    if(!t.side&&t.directive===3)return t.mode==='combat'?'캐리어 공격':'강습 이동';
    if(!t.side&&t.role!=='mining'&&t.directive>=0&&t.directive<=2)return (t.directive+1)+'번 광산 '+(t.mode==='combat'?'교전':'수비');
    if(t.mode==='back'||t.carry>0)return '자원 운반';
    if(t.mode==='mining')return '채굴 중';
    if(t.role==='mining')return t.side?'채굴 임무':t.mine==null?'대기 중':(t.mine+1)+'번 광산 이동';
    if(t.mode==='combat')return t.role==='support'?'전투 지원':'교전 중';
    return (!t.side&&({front:'전선 유지',aid:'아군 지원',escort:'아군 호위',intercept:'적군 차단',push:'진격 중'})[t.duty])||'자동 전투';
  }
  const hp=n=>Math.max(0,Math.ceil(n));
  function text(node,value){
    if(node.textContent!==value)node.textContent=value;
  }
  function update(t){
    const members=t.members,alive=members.filter(m=>m.hp>0),size=members.length;
    const activity=action(t);
    const count=alive.length;
    const sig=[t.side,t.serial,t.tier,activity,t.carry,t.directive,t.repairing,state.phase,state.ready[0],state.pause,hp(t.hp),t.maxhp,t.hp>=t.maxhp,alive[0]?.atk,t.rng,...members.map(m=>hp(m.hp))].join('/');
    if(sig===stamp)return;
    stamp=sig;
    const side=t.side?'적군':'아군',tier=['','★','★★','★★★'][t.tier];
    const value=t.role==='mining'?'적재 '+hp(t.carry||0):'1기 공격 '+(alive[0]?.atk??0)+' · 사거리 '+t.rng;
    sheet.dataset.team=t.side;
    sheet.dataset.tier=t.tier;
    text(sheet.querySelector('strong'),TrooperCorps.labels[t.role]+' 트루퍼');
    text(sheet.querySelector('small span'),side+' '+(t.serial+1)+'분대');
    text(sheet.querySelector('small i'),tier);
    text(sheet.querySelector('small b'),count+'/'+size+'기');
    text(sheet.querySelector('em'),(!t.side&&t.directive<0&&activity!=='자동 전투'?'자동 · ':'')+activity);
    text(sheet.querySelector('.squadHP'),'HP '+hp(t.hp)+' / '+hp(t.maxhp));
    text(sheet.querySelector('footer'),value);
    const orders=sheet.querySelector('nav');
    orders.hidden=!!t.side;
    if(!t.side){
      const ready=canManageField()&&state.winner==null&&!t.repairing&&(state.phase==='action'||!state.ready[0]);
      for(const b of orders.children){
        const id=Number(b.dataset.squadOrder);
        b.setAttribute('aria-pressed',String(t.directive===id));
        b.disabled=!ready||id===3&&t.role==='mining'||id===4&&t.hp>=t.maxhp;
      }
    }
    const bars=sheet.querySelector('ol');
    if(bars.children.length!==size){
      bars.replaceChildren();
      for(let i=0;i<size;i++){
        const cell=document.createElement('li');
        cell.innerHTML='<span></span><b></b><i aria-hidden="true"></i>';
        bars.append(cell);
      }
    }
    for(const [k,m] of members.entries()){
      const cell=bars.children[k];
      text(cell.firstChild,(m.index+1)+'호기');
      text(cell.children[1],m.hp>0?hp(m.hp)+'/'+hp(m.maxhp):'결원');
      cell.style.setProperty('--life',Math.min(1,hp(m.hp)/m.maxhp));
      cell.dataset.condition=m.hp<=0?'out':m.hp*2<=m.maxhp?'low':'ok';
    }
  }
  function open(t){
    hidePanels();last=state;
    if(!sheet){
      sheet=document.createElement('aside');
      sheet.id='squadInspect';sheet.setAttribute('aria-label','트루퍼 분대 상태');
      sheet.innerHTML='<div><strong></strong><small><span></span><i></i><b></b></small><em></em><footer></footer></div>'+
        '<b class="squadHP"></b><ol></ol><button type="button" aria-label="분대 상태 닫기">×</button>'+
        '<nav aria-label="분대 배치">'+
        ['광산 1','광산 2','광산 3','강습','정비'].map((name,i)=>
          '<button type="button" data-squad-order="'+i+'" aria-pressed="false"'+(i===3?' aria-description="적 캐리어 직접 공격"':i===4?' aria-description="본진에서 체력과 결원 회복"':'')+'>'+name+'</button>').join('')+'</nav>';
      sheet.querySelector('nav').onclick=ev=>{
        const b=ev.target.closest('[data-squad-order]');
        if(!b||b.disabled||!focused||focused.side||!state?.corps)return;
        const t=state.troops.find(v=>!v.side&&v.serial===focused.serial&&v.hp>0);
        if(!t)return close();
        const choice=Number(b.dataset.squadOrder),index=t.directive===choice?-1:choice;
        if(!TrooperCorps.orderSquad(0,t.serial,index))return rejectAction('지금은 명령할 수 없습니다');
        uiSound('route');
        if(state.matchMode!=='friend')update(t);
      };
      sheet.querySelector('button').onclick=close;
      document.getElementById('app').append(sheet);
      document.addEventListener('keydown',ev=>{if(ev.key==='Escape')close()});
    }
    focused={side:t.side,serial:t.serial,round:state.round,mode:state.matchMode};
    sheet.hidden=false;update(t);uiSound('open');
  }
  function tap(x,y,tile){
    if(!state?.corps||selection?.mode||selectedTag||state.pause||state.winner!=null)return false;
    const candidates=state.troops.filter(t=>t.hp>0&&t.members?.length);
    let best=1,match=null;
    for(const p of points){
      const k=((x-p.x)/p.rx)**2+((y-p.y)/p.ry)**2;
      if(k>best)continue;
      const t=candidates.find(v=>v.side===p.side&&v.serial===p.serial);
      if(t){best=k;match=t}
    }
    if(!match)match=candidates.find(t=>t.x===tile.x&&t.y===tile.y);
    if(!match)return false;
    open(match);return true;
  }
  function frame(i,e,view,g){
    if(!view||view!==state||i.input.id!=='stage'||e.preview)return;
    points.length=0;
    if(!view.corps||view.winner!=null||!document.getElementById('main').classList.contains('hide')){close();return}
    if(last!==view&&view.matchMode!=='friend')close();
    last=view;
    const t=focused&&focused.mode===view.matchMode&&view.round>=focused.round&&view.troops.find(
      a=>a.side===focused.side&&a.serial===focused.serial&&a.hp>0&&a.members?.length);
    if(focused&&!t)close();
    if(t)update(t);
    g.save();
    // Only an explicit friendly mine order gets a destination cue.
    // Use the same projected corners as the grid. No route guesses through fog.
    const mine=t&&!t.side&&!t.repairing&&t.directive>=0&&t.directive<3&&view.mines?.[t.directive];
    if(mine&&e.tileOutline){
      const corners=e.tileOutline(mine[0],mine[1]);
      g.beginPath();
      for(let j=0;j<4;j++){
        const a=corners[(j+3)%4],b=corners[j],c=corners[(j+1)%4];
        g.moveTo(b.x+.21*(a.x-b.x),b.y+.21*(a.y-b.y));
        g.lineTo(b.x,b.y);
        g.lineTo(b.x+.21*(c.x-b.x),b.y+.21*(c.y-b.y));
      }
      g.strokeStyle='rgba(4,25,32,.82)';g.lineWidth=3.4;g.stroke();
      g.strokeStyle='#adfff0';g.lineWidth=1.6;g.stroke();
    }
    for(const [u,row] of i.actorsByUnit){
      if(!row.g.visible||!row.platoon||!(u.hp>0))continue;
      for(const n of row.platoon){
        if(!n.pivot.visible||!(u.members?.[n.index]?.hp>0))continue;
        const v=n.pivot.position.clone().setFromMatrixPosition(n.pivot.matrixWorld);
        const p=v.project(i.camera),x=(p.x+1)*i.w/2,y=(1-p.y)*i.h/2;
        const radius=[0,9,12,16][u.tier]*e.scale;
        points.push({x,y:y-radius*.73,rx:Math.max(10,radius),ry:Math.max(12,radius*1.22),side:u.side,serial:u.serial});
        if(t&&u.side===t.side&&u.serial===t.serial){
          // A short break at each side keeps adjacent rings distinct.
          g.beginPath();
          for(const a of [0,Math.PI]){
            g.moveTo(x+radius*Math.cos(a+.16),y+.49*radius*Math.sin(a+.16));
            g.ellipse(x,y,radius,.49*radius,0,a+.16,a+Math.PI-.16);
          }
          g.strokeStyle='rgba(4,21,32,.78)';g.lineWidth=3.1;g.stroke();
          g.strokeStyle=u.side?'#ff9e86':'#affff0';g.lineWidth=1.45;g.stroke();
        }
      }
    }
    g.restore();
  }
  return {frame,tap,close,open};
})();

;
// Read the final painted environment, including presentation pans, fractional
// orbit, pinch and the snapped CSS-pixel origin. The parent owns all picking.
;globalThis.CoriumStageCamera = function CoriumStageCamera(e,w,h) {
  if(!e && typeof viewEnv==='function')e=viewEnv();
  if(w==null && typeof W==='number')w=W;
  if(h==null && typeof H==='number')h=H;
  if(!e || !(w>0 && h>0 && e.scale>0))return null;
  const boardSize=e.boardSize??e.state?.boardSize??10;
  const mid=(boardSize-1)*.5;
  // The picking datum is flat. e.point includes actor elevation and would
  // shift the entire board if the middle of this stage sits on a hill.
  const center=(e.plane||e.gridPoint||e.point)(mid,mid);
  const k=42*Math.SQRT2*e.scale;
  const turn=e.rotation??0,x=center.x/w,y=center.y/h,width=w/k,height=h/k;
  if(![turn,x,y,width,height].every(Number.isFinite))return null;
  return {turn,x,y,width,height,boardSize};
};

// Read the authored pose, including interruption, nearest-target turns and
// procedural layers. No account or unrevealed order is sent to the player.
globalThis.CoriumStagePoses=(()=>{
  const names=['pelvis','chest','head','right_upper_arm','right_forearm','right_hand',
    'left_upper_arm','left_forearm','left_hand','right_thigh','right_shin','right_foot',
    'left_thigh','left_shin','left_foot'];
  const skeleton=new WeakMap(),deg=180/Math.PI;
  function palette(scene){
    if(!scene)return;
    if(!skeleton.has(scene)){
      const joints=names.map(k=>scene.getObjectByName(k));
      skeleton.set(scene,joints.every(Boolean)?joints:null);
    }
    const bones=skeleton.get(scene);
    if(!bones)return;
    const q=[];
    for(const bone of bones)q.push(bone.quaternion.x,bone.quaternion.y,bone.quaternion.z,bone.quaternion.w);
    const pos=bones[0].position;q.push(pos.x,pos.y,pos.z);
    return q;
  }
  return function stagePoses(i,e){
    const rows=[],mid=((e.boardSize||10)-1)*.5;
    for(const [u,row] of i.actorsByUnit){
      if(!row.g?.visible)continue;
      const g=row.g,x=g.position.x+mid,y=g.position.z+mid,yaw=g.rotation.y;
      if(u.id){
        rows.push({id:u.id,side:u.side,serial:u.deployment,member:-1,x,y,yaw:yaw*deg,
          lift:row.appearance?.lift||0,scale:row.appearance?Math.max(.001,row.appearance.size):0,
          roll:-(row.appearance?.bank||0)*deg,joints:palette(row.external?.scene)});
      }else if(row.platoon){
        const cs=Math.cos(yaw),sn=Math.sin(yaw);
        for(const n of row.platoon){
          if(!n.pivot.visible)continue;
          const p=n.pivot.position,t=n.deck.rotation,d=n.deck.position;
          rows.push({side:u.side,serial:u.serial,member:n.index,
            x:x+cs*p.x+sn*p.z,y:y+cs*p.z-sn*p.x,yaw:(yaw+n.pivot.rotation.y)*deg,
            pitch:t.x*deg,twist:t.y*deg,roll:t.z*deg,dx:d.x,dy:d.y,dz:d.z,scale:n.deck.scale.x});
        }
      }
    }
    for(const [side,row] of i.ships.entries()){
      if(!row?.g)continue;
      const g=row.g,p=g.position,r=g.rotation;
      // Both loaders normalize every carrier's bow to local +Z. The board
      // transform already points down the berth, including turns in transit.
      // StageMotion mirrors board Z with 180 - yaw, as it does for units.
      // Three centers the hull, Unity roots it at the keel. Retain hover,
      // banking and sinking by correcting a constant amount per model.
      // The coast has reefs up to .363 above its berth datum.
      const inset=Math.min((row.size?.y||0)*.5,e.stage>5?.45:.18);
      rows.push({side,member:-2,serial:0,x:p.x+mid,y:p.z+mid,yaw:r.y*deg,
        pitch:r.x*deg,roll:r.z*deg,lift:p.y-inset});
    }
    return rows;
  };
})();

// The existing account application owns every screen, order and save.
// Only its board is presented by Unity. The board never captures a pointer.
(()=>{
  'use strict';
  const query=new URLSearchParams(location.search);
  let wantsRoom=query.get('mode')==='friends'&&!location.hash;
  const activeBuild='c09313afd9b5593418';
  const capable='yes'==='yes';
  const doc=document.documentElement;
  // Keep compatibility mode for this match only. A later sortie may have
  // a healthy WebGL context. Never start a new player on every failed frame.
  const failed=new WeakSet();
  let frame=null, board=null, active=false, sample=null, onlinePreview=false;
  let lastPaint=0, stopTimer, preload=false;
  function stop(){
    clearTimeout(stopTimer);
    const old=frame;
    frame=null;active=false;sample=null;board=null;onlinePreview=false;delete doc.dataset.coriumStage;
    if(!old)return;
    try{
      const player=old.contentWindow;
      player.CoriumGame?.BindField(null);
      player.CoriumQuit?.();
    }catch{}
    old.remove();
  }
  function fallback(){
    if(sample?.view)failed.add(sample.view);
    stop();
    doc.dataset.coriumStage='compatibility';
    return false;
  }
  function ready(child){
    return !!child?.CoriumStage&&!!child.CoriumGame&&child.coriumView==='battle'&&
      child.coriumExpected>0&&child.coriumLoaded===child.coriumExpected;
  }
  function open(i){
    frame=document.createElement('iframe');
    frame.title='코리움 전장';frame.id='corium-match';frame.tabIndex=-1;
    frame.setAttribute('aria-hidden','true');frame.setAttribute('inert','');
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;pointer-events:none;z-index:'+(i.canvas.style.zIndex||'0');
    frame.src='./unity-beta/?stage='+activeBuild;
    board=i.canvas;
    board.parentNode.insertBefore(frame,board);
    doc.dataset.coriumStage='warming';
    // A slow or failed player cannot leave a player trapped under the cover.
    // The server's clock continues in online rooms.
    const online=['friend','duel'].includes(sample.view.matchMode);
    const timeout=()=>{
      if(active||!frame)return;
      if(document.hidden){stopTimer=setTimeout(timeout,1000);return}
      const player=frame.contentWindow;
      if(ready(player))return;
      // Two WebGL players can take longer to warm on a shared GPU. Release
      // input at the normal deadline. Keep a healthy, pending player around
      // until the solo deadline so the polished map can still take over.
      if(online&&!onlinePreview&&player?.CoriumStage&&!player.coriumStageFailed){
        onlinePreview=true;
        stopTimer=setTimeout(timeout,33000);
        return;
      }
      fallback();
    };
    stopTimer=setTimeout(timeout,online?12000:45000);
  }
  function push(w){
    return w.CoriumGame.BindField(sample.view,sample.time,sample.camera);
  }
  window.CoriumStageWait=view=>{
    if(!frame||active||sample?.view!==view)return null;
    const child=frame.contentWindow;
    if(child?.coriumStageFailed||ready(child))return 'paint';
    return onlinePreview?null:'pending';
  };
  window.CoriumAttachStage=w=>{
    if(!capable||!frame||w!==frame.contentWindow||!sample)return false;
    try{
      w.coriumFieldBed=globalThis.CoriumTileArt?.surface(sample.view.stageId);
      return push(w);
    }catch{return fallback()}
  };
  // An elite can be deployed after the field opened. The first frame
  // still reports the PREVIOUS population until the player consumes our
  // packet. Use the warm, already animated rig for that gap as well.
  function launchModels(i,child,poses,time){
    const loans=i.launchModels??=new Set();
    loans.clear();
    if(!i.actorsByUnit)return;
    const synced=ready(child);
    for(const [u,row] of i.actorsByUnit){
      if(!u.id||u.live===false||!row.g.visible||!Number.isFinite(u.entryAt))continue;
      const age=time-u.entryAt;
      if(row.launchAt!==u.entryAt){
        row.launchAt=u.entryAt;
        row.pendingLaunch=active&&age>=0&&age<1.32;
        row.popBefore=child.coriumExpected;
        row.observedAt=time;
      }
      if(!row.pendingLaunch)continue;
      if(age<0||age>10||synced&&(child.coriumExpected!==row.popBefore||time-row.observedAt>.12)){
        row.pendingLaunch=false;
        continue;
      }
      if(!row.external?.scene)continue;
      const pose=poses.find(v=>v.id===u.id&&v.side===u.side&&v.serial===u.deployment);
      if(!pose?.joints)continue;
      loans.add(row.g);
      // The player still receives and imports this actor, with its complete
      // pose. Both renderers must not display an opaque body on the same frame.
      pose.scale=.001;
    }
  }
  window.CoriumPaintStage=(i,e,view,time,w,h)=>{
    if(!capable||!view||failed.has(view)||view!==state||e.preview||i.input.id!=='stage'||!w||!h)return false;
    try{
      if(board&&(board!==i.canvas||sample?.view!==view))stop();
      lastPaint=performance.now();
      const camera=CoriumStageCamera(e,w,h);
      camera.reduced=!!e.reduced;
      camera.authored=!!window.CoriumSkillFX?.active;
      camera.selected=typeof selection!=='undefined'&&selection?.id||'';
      camera.poses=CoriumStagePoses(i,e);
      sample={view,time,camera};
      if(!frame)open(i);
      const child=frame.contentWindow;
      if(child.coriumStageFailed)return fallback();
      if(!child.CoriumStage||!child.CoriumGame)return false;
      launchModels(i,child,camera.poses,time);
      if(!push(child))return fallback();
      // Never replace a responsive running board with loading placeholders.
      if(!active&&ready(child)){
        child.coriumFinishGround?.();
        if(child.coriumStageFailed)return fallback();
        clearTimeout(stopTimer);onlinePreview=false;active=true;frame.style.opacity='1';doc.dataset.coriumStage='unity';
      }
      return active;
    }catch(ex){console.warn('CORIUM field fallback',ex.name);return fallback()}
  };
  // Preserve the familiar planned silhouettes and authored skill overlays. Skip
  // the old terrain, model and post-processing passes once Unity is presenting.
  // The launch rig lives in i.fx. It is independent of skill cues. The
  // detached comet vehicle still needs frames if its pilot dies or moves.
  window.CoriumTacticalLayer=(i,e,view)=>{
    const r=i.renderer,s=i.scene,hidden=[],bg=s.background,alpha=r.getClearAlpha();
    try{
      const relief=i.frontier;
      s.background=null;r.setClearAlpha(0);
      if(relief){
        relief.step(e);
        for(const obj of i.ground.children)if(obj.visible&&obj!==relief.mesh){
          obj.visible=false;hidden.push(obj);
        }
        relief.mesh.visible=true;
      }
      for(const obj of s.children)if(obj.visible&&!obj.isLight&&obj!==i.actors&&obj!==i.fx&&(!relief||obj!==i.ground)){
        obj.visible=false;hidden.push(obj);
      }
      for(const obj of i.actors.children)if(obj.visible&&!obj.userData.plannedGhost&&!i.launchModels?.has(obj)){
        obj.visible=false;hidden.push(obj);
      }
      r.setRenderTarget(null);
      if(relief||i.stageArrival||i.launchModels?.size||i.planGhosts.size||view?.skillCues?.length||view?.ultimateCues?.length||e.sequence)
        r.render(s,i.camera);
      else r.clear();
    }finally{
      if(i.frontier)i.frontier.mesh.visible=false;
      for(const obj of hidden)obj.visible=true;
      s.background=bg;r.setClearAlpha(alpha);
    }
  };
  // Draw one continuous segment per edge on the logical plane. The terrain
  // still has height; its silhouettes cannot bend a legal move or grid line.
  window.CoriumStraightGrid=(ctx,e,style)=>{
    const size=e.boardSize||10;
    ctx.save();
    if(!active||!frame?.contentWindow?.coriumBedReady)globalThis.CoriumTileArt?.draw(ctx,e,style);
    globalThis.CoriumFrontier?.atmosphere(ctx,e);
    ctx.lineWidth=Math.max(.65,Math.min(1.12,e.scale*.82));
    const ink=e.stage>=16?'242,214,183':e.stage>=6?'27,22,35':'21,39,34';
    for(const rim of [false,true]){
      const contrast=style.mode==='action'?.055:style.mode==='idle'?.042:0;
      ctx.strokeStyle='rgba('+ink+','+((rim?style.outer:style.inner)+contrast)+')';
      ctx.beginPath();
      for(let k=0;k<=size;k++){
        if((k===0||k===size)!==rim)continue;
        for(const col of [false,true]){
          const a=col?e.plane(k-.5,-.5):e.plane(-.5,k-.5);
          const b=col?e.plane(k-.5,size-.5):e.plane(size-.5,k-.5);
          ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  };
  function maintain(){
    if(!frame&&!state&&doc.dataset.coriumStage==='compatibility')delete doc.dataset.coriumStage;
    if(!window.FriendLink)return;
    if(wantsRoom&&FriendLink.available()&&!document.querySelector('#coriumBoot,dialog[open]')&&!FriendField.active()){
      wantsRoom=false;
      if(!FriendLink.room()&&!FriendLink.code()&&!document.querySelector('.friendLobby')){
        showMenu('stages');Expedition.friendsScreen();
      }
    }
    if(frame&&(!state||!board?.isConnected||(!document.hidden&&performance.now()-lastPaint>750&&
       !document.getElementById('main')?.classList.contains('hide')))){
      stop();
    }
    if(capable&&!frame&&!preload&&!navigator.connection?.saveData&&
       (FriendLink.room()?.seat!=null||document.getElementById('main')?.dataset.screen==='stages')){
      preload=true;
      for(const url of ["./unity-beta/r-c5a2ed952b8f71e3e88e44d2aa21e4e00a66690c-52497108833/Build/Build-Web.data","./unity-beta/r-c5a2ed952b8f71e3e88e44d2aa21e4e00a66690c-52497108833/Build/Build-Web.wasm"]){
        const link=document.createElement('link');link.rel='prefetch';link.as='fetch';link.href=url;
        link.crossOrigin='anonymous';document.head.append(link);
      }
    }
  }
  setInterval(maintain,330);
  addEventListener('pagehide',stop);
})();

// Keep CPU, command time and the launch sequence available to the player.
// While WebGL starts we don't redraw the hidden compatibility scene every tick.
;globalThis.CoriumEntry=(()=>{
  const cover=document.getElementById('coriumEntry'),main=document.getElementById('main');
  const html=document.documentElement;
  let current=null,released=null;
  function clear(){
    if(!current)return;
    current=null;cover.hidden=true;delete html.dataset.fieldEntry;
  }
  function sync(){
    if(!state||state.winner!=null||!main.classList.contains('hide')){
      released=null;clear();return;
    }
    if(current===state||released===state)return;
    current=state;
    cover.dataset.region=String(Math.min(3,Math.max(0,Math.floor(((state.stageId||1)-1)/5))));
    html.dataset.fieldEntry='';cover.hidden=false;
  }
  new MutationObserver(sync).observe(main,{attributes:true,attributeFilter:['class']});
  function hold(now){
    sync();
    // Recovery owns initial field setup, graphics errors, and existing saves.
    if(globalThis.CoriumRecovery?.hold(now))return true;
    if(!current)return false;
    const wait=globalThis.CoriumStageWait?.(current);
    if(wait==='pending')return true;
    if(wait==='paint'){
      if(!resize())return true;
      cam.paintedAt=current.elapsed;
      TerritosWorld.render(c,W,H,current,current.stageId,cam,cam.paintedAt,false,DPR);
      return true;
    }
    released=current;clear();
    // The launch clock begins only after a complete presentation.
    return true;
  }
  return {hold};
})();
// Pointer-up already commits a board tap. Don't let the browser synthesize
// another click at those coordinates on a control that was just mounted.
document.getElementById('stage')?.addEventListener('touchend',ev=>{
  if(ev.cancelable&&document.querySelector('#modal.open,#squadInspect:not([hidden])'))ev.preventDefault();
},{passive:false});
