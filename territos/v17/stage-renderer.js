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
  const dust=[
    ['#d8c189','#ffedc2','#594531'], // Shell grit
    ['#af613d','#ffc577','#592c36'], // Ironstone
    ['#84ac45','#d1fda9','#174635'], // Leaves
    ['#be4b29','#ffbf5b','#352543']  // Clinker
  ];
  const tintCache=new Map();
  function tracer(spec,fallback){
    if(!spec?.tint)return fallback;
    if(!tintCache.has(spec.tint))tintCache.set(spec.tint,'#'+spec.tint.toString(16).padStart(6,'0'));
    return tintCache.get(spec.tint);
  }
  const flightTime=kind=>kind==='lob'?.065:kind==='bow'||kind==='spell'?.045:0;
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
    // Only the solid pixel stamps are snapped. The sub-pixel edge of a
    // trail should keep travelling between sprite texels during playback.
    function ribbon(path,from,to,n,w,col,a){
      if(a<.015||to<=from||w<.05)return;
      tint(col,a);g.beginPath();
      const inner=[];
      let p=path(from);
      g.moveTo(p.x,p.y);
      for(let j=1;j<=n;j++){
        const f=j/n,k=from+(to-from)*f,z=path(k);
        const dx=z.x-p.x,dy=z.y-p.y;
        const radius=w*f*(1-.61*f*f)/(hypot(dx,dy)||1);
        g.lineTo(z.x-dy*radius,z.y+dx*radius);
        inner.push(z.x+dy*radius,z.y-dx*radius);
        p=z;
      }
      for(let i=inner.length-2;i>=0;i-=2)g.lineTo(inner[i],inner[i+1]);
      g.closePath();g.fill();
    }
    // A single tapered facet. Use the continuous edge of the projection
    // for fast, thin strokes; snapping both ends erases small units' wakes.
    function facet(tail,tip,width,bend,c,a){
      if(a<.017||width<.16)return;
      const dx=tip.x-tail.x,dy=tip.y-tail.y,len=hypot(dx,dy);
      if(len<.65)return;
      const nx=-dy/len,ny=dx/len;
      tint(c,a);g.beginPath();g.moveTo(tail.x,tail.y);
      const corner=(t,w)=>{
        const z=bend*4*t*(1-t)+w;
        g.lineTo(tail.x+dx*t+nx*z,tail.y+dy*t+ny*z);
      };
      corner(.34,.55*width);corner(.74,width);g.lineTo(tip.x,tip.y);
      corner(.74,-.46*width);corner(.34,-.27*width);g.closePath();g.fill();
    }
    function ground(p,r,c,a){
      if(compact||a<=.01||r<1)return;
      // Compress a local pool of reflected light to the pitch of the floor.
      g.save();
      try{
        g.scale(1,.54);
        glow({x:p.x,y:p.y/.54},r,c,a);
      }finally{g.restore()}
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
    // Connect samples along the signed path of the cutting edge. Taper both
    // colour and width at the end of the ribbon rather than rotating a decal.
    function trail(p,heading,hand,reach,age,col,light){
      if(compact||age>.92)return;
      const sweep=out(age*1.14),travel=hand*(.39+.75*sweep);
      const alpha=(1-age)**1.6,edge=[],inside=[];
      for(let j=0;j<=9;j++){
        const t=j/9,angle=heading-travel*(1-t);
        const r=reach*(.76+.24*t),width=7.6*t*(1-age);
        edge.push(ray(p,angle,r,.89));
        inside.push(ray(p,angle,r-width,.89));
      }
      poly(edge.concat(inside.reverse()),col,.46*alpha);
      poly([edge[6],edge[8],edge[9],inside[0],inside[2]],light,.72*alpha);
    }
    function sparks(p,angle,t,c,a,seed,count=7,spread=TAU,length=26){
      if(compact)count=min(3,count);
      if(t>=1||a<.015)return;
      for(let j=0;j<count;j++){
        const f=(j+.5)/count,d=angle+(f-.5)*spread+.18*sin(seed+j*9.71);
        const r=(.55+.40*abs(sin(12.91*j+seed)))*length;
        const u=clamp(t*(1.06+.19*cos(seed+j*4.17)));
        const flight=z=>offset(ray(p,d,(.14+.98*z*(1.74-.74*z))*r),0,14*z*z-5*z);
        const head=flight(u),tail=flight(max(0,u-.21*(1-u)));
        const col=j%3?c:white;
        if(!compact){
          const normal=heading(tail,head)+PI/2;
          poly([tail,ray(head,normal,1.7*(1-u)),ray(head,normal,-1.7*(1-u))],c,.88*a);
        }
        pixel(head,(j%3?2.9:4.1)*(1-.72*u),col,a*(1-u*u));
      }
    }
    return {pixel,poly,line,glow,mark,cut,halo,crescent,sparks,trail,ribbon,ground,facet};
  }
  // The grip is available after the actor matrix update. Only follow the
  // live wrist during anticipation. Fired rounds have immutable endpoints.
  function wrist(env,actor,hand,fallback){
    return fallback;
  }
  // Each faction stores energy differently. None of these gestures paint a
  // target or expose a planned attack. A cancelled cast simply loses charge.
  function charge(env,p,spec,q,active){
    if(env.compact||q<=0||q>=1||!spec)return;
    const {glow,poly,line,halo,pixel}=env.art;
    const [hot,edge,light]=colors[spec.id[0]],c=tracer(spec,hot);
    const strength=active?1:.74,k=q*q*(3-2*q);
    const fade=strength*(.32+.65*k)*out(q*6);
    const r=4.4+(1-k)*(active?12:8);
    const phase=spec.period*2+spec.hand*k;
    glow(p,(7+10*k)*strength,c,.46*fade);
    if(spec.faction==='union'){
      // Twin induction rails slide into the breech.
      for(const side of [-1,1]){
        const at=offset(p,side*r*.67,0);
        line(offset(at,0,-6),offset(at,0,6),3.5,edge,.79*fade);
        line(offset(at,0,-5),offset(at,0,5),1.6,light,fade);
      }
    }else if(spec.faction==='black_comet'){
      for(let i=0;i<5;i++){
        const angle=phase+2.4*i,step=(q*.96+i*.42)%1;
        const mote=ray(p,angle,(.23+step)*(4+r*.61));
        line(mote,ray(mote,angle,3+4*step),2,i%2?c:gold,fade*(1-step));
      }
    }else if(spec.faction==='astra'){
      for(let i=0;i<3;i++){
        const d=phase+TAU*i/3,base=ray(p,d,r*.42);
        poly([base,ray(p,d+.39,r),ray(p,d+.28,r*1.4),ray(p,d-.06,r)],i===1?light:c,fade);
      }
    }else{
      for(let i=0;i<3;i++)halo(p,r,i===1?edge:c,fade,.81,phase+i*TAU/3,1.23,2.5,4);
    }
    pixel(p,2.5+3*k,light,fade);
  }
  // A physical hit displaces a small fan of local material. Every airborne
  // fragment and its short shadow share one trajectory in the contact plane.
  function scatter(env,foot,angle,q,seed,force){
    if(env.compact||q<=0||q>=1)return;
    const {ground,poly,line}=env.art;
    const [mid,light,shade]=dust[env.region],leaves=env.region===2;
    const a=sin(PI*q)**.72;
    ground(foot,(9+15*out(q))*force,shade,.36*a);
    for(let j=0;j<5;j++){
      const u=clamp(q*(1.03+.16*sin(seed+j*2.11))-.038*j);
      if(!u||u>=1)continue;
      const axis=angle+(j-2)*.76+.38*cos(seed+j*1.1);
      const speed=force*(16+6*sin(j*5.09+seed));
      const floor=ray(foot,axis,speed*u*(1.67-.67*u)+3,.54);
      const h=force*(34+12*cos(seed*1.3+j))*u*(1-u);
      const tip=offset(floor,leaves?sin(u*6+j)*2:0,-h);
      const spin=u*(j%2?4.31:-6.03)+seed*3+j;
      const w=(leaves?3.3:2.5)*force*(1-u*.47);
      line(offset(floor,-w,0),offset(floor,w,0),1.3,shade,.6*a/(1+.1*h));
      const b=ray(tip,spin,-w),t=ray(tip,spin,w*1.3);
      poly([b,ray(tip,spin-1.5,w*.63),t,ray(tip,spin+1.25,w*.51)],mid,.93*a);
      if(j%2===0)line(b,t,1,light,.77*a);
    }
  }
  // One signature per skill, never one per victim. These are open, broken
  // silhouettes in the wake of the release, not extra target/range markers.
  function signatureWake(env,base,family,hot,edge,light,d,hand,q,seed,glyph){
    if(q<=.035||q>=.96)return;
    const {facet,line,poly}=env.art;
    const u=(q-.035)/.925,b=out(u),lift=sin(PI*u);
    const fade=out(6*u)*(1-u*u)*.85;
    const gentle=glyph==='heal'||glyph==='shield'||glyph==='boost';
    const size=gentle?.82:glyph==='burst'?1.17:1;
    const turn=d+hand*(seed*.28+.67*b);
    if(family==='U'){
      // Two counter-sliding rail pairs, cut from light reflected off the bed.
      for(const sign of [-1,1]){
        const angle=d+sign*PI/2;
        const rail=ray(base,angle,(12+12*b)*size,.50);
        const heel=ray(rail,d,-(5+12*b)*size,.50),toe=ray(rail,d,(12-6*u)*size,.50);
        facet(heel,toe,3.4*(1-u),sign*.85,edge,fade);
        facet(mix(heel,toe,.28),toe,1.6*(1-u),sign*.55,light,fade);
        const tab=ray(toe,angle,3.5,.50);
        line(tab,ray(tab,d,-5,.50),1.75,hot,fade);
      }
    }else if(family==='B'){
      // Pressure exhaust breaks into short curling ribbons and cooling cinders.
      for(let j=0;j<4;j++){
        const dir=d+(j%2?1:-1)*(.63+j*.37)+.18*cos(seed+j);
        const r=(9+14*b+4*sin(seed+j*11))*size;
        const tail=offset(ray(base,dir,r*.69,.54),0,-lift*6);
        const tip=offset(ray(base,dir,r,.54),hand*5*u,-lift*(14+8*cos(seed+j)));
        facet(tail,tip,3.1*(1-u),hand*(j%2?3:-3),j%2?hot:edge,.82*fade);
        facet(mix(tail,tip,.56),tip,1.47*(1-u),hand,light,fade);
      }
    }else if(family==='A'){
      // Curl away from the stem on a sloping helix. Each leaf has two faces.
      for(let j=0;j<4;j++){
        const angle=turn+j*PI*.5;
        const r=(12+12*b+2*sin(seed+j))*size;
        const stalk=offset(ray(base,angle,r,.54),0,-lift*(4+j*3));
        const tip=offset(ray(base,angle+.46*hand,r+2,.54),0,-lift*(10+j*3));
        const spin=hand*3.7*cos(angle+2*u);
        facet(stalk,tip,4*(1-u),spin,hot,.86*fade);
        facet(stalk,tip,1.3*(1-u),spin-.4,light,fade);
      }
    }else{
      // Faceted brass shutters hinge up and reveal their violet undersides.
      for(let j=0;j<4;j++){
        const angle=turn+j*PI*.5,r=(15+9*b)*size;
        const pivot=ray(base,angle,r,.51);
        const tip=offset(ray(base,angle,r+6*lift,.51),0,-lift*9);
        const left=ray(pivot,angle+PI/2,4*lift,.52);
        const right=ray(pivot,angle-PI/2,4*lift,.52);
        poly([left,tip,right,pivot],j%2?edge:hot,fade);
        line(left,tip,1.6,light,.91*fade);
      }
    }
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
      halo(target,15,tone,.79,.54,0,TAU,2.2,8);
      if(heal||guard){
        mark(offset(target,0,-16),heal?'cross':'plate',tone,edge,.84,1.75);
        if(!reduced)halo(target,r,tone,.67,.54,0,TAU,2.2,8);
      }else if(glyph==='shot'||glyph==='burst'){
        const sight=project(c,17);
        for(let j=0;j<4;j++){
          const d=j*PI/2;
          line(ray(sight,d,r*.55),ray(sight,d,r*.55+6),3,tone,.9);
        }
      }else if(glyph==='dash'||glyph==='pull'||glyph==='push'){
        const d=heading(project(src,4),target)+(glyph==='pull'?PI:0);
        const tip=ray(target,d,15-r,.54);
        for(const sign of [-1,1])line(tip,ray(tip,d+sign*2.39,16,.65),3,light,.9);
      }else if(glyph==='slash'){
        const d=heading(start,project(c,17)),hand=spec?.hand||side;
        crescent(start,d-hand*(.28+.84*q),18,4.5,tone,.87,.94,.92);
      }else{
        for(let j=0;j<4;j++){
          const d=(j+.5)*PI/2;
          cut(ray(target,d,r+6,.58),ray(target,d,r-3,.58),2.5,tone,.89);
        }
      }
      if(!compact&&spec){
        const actor=view.captains?.find(v=>v.id===id&&v.side===c.side&&v.deployment===c.caster&&!v.hidden);
        charge(env,wrist(env,actor,spec.hand,start),spec,q,true);
        art.ground(project(src,1),9+12*q,tone,.18*q);
      }else if(!reduced)pixel(start,5,light,.82);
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
      const dist=hypot(p.x-anchor.x,p.y-anchor.y)*env.skillScale;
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
        if(hypot(to.x-from.x,to.y-from.y)*env.skillScale<7)return;
        const k=clamp(q*1.87),fade=1-k*k;
        if(!fade)return;
        const axis=heading(from,to),len=hypot(to.x-from.x,to.y-from.y);
        const path=f=>{
          const z=mix(from,to,f),w=sin(f*PI);
          if(style==='spark')return ray(z,axis+PI/2,w*(6+len*.025)*sin(34*f+seed+q*19)*(.93-.48*k));
          if(style==='hook')return ray(z,axis+PI/2,w*(9+len*.025)*side*(1-k));
          if(style==='lob')return offset(z,0,-w*min(33,11+len*.28));
          if(style==='drain')return ray(z,axis+PI/2,side*w*(6+len*.036)*sin(PI*f*.8+k*3.5));
          return z;
        };
        const rt=style==='drain',count=style==='spark'?14:style==='straight'?1:10;
        const advance=k*(1.56-.56*k),head=path(rt?1-advance:advance);
        if(count===1){
          // Keep the narrow hot core and let a longer, dimmer wake
          // retract behind it. Parallel salvos share the same budget.
          if(!simple&&from===anchor&&to===p)
            art.ribbon(path,k*.49,1,4,width*3.7,edge,.38*fade);
          cut(path(k*.72),to,width,color,fade);
        }
        else if(!simple){
          const route=rt?f=>path(1-f):path;
          art.ribbon(route,0,1,count,width*1.86,edge,.56*fade);
          art.ribbon(route,0,1,count,width*.68,color,fade);
          art.ribbon(route,max(0,advance-.46),advance,6,width*1.54,light,fade);
          glow(head,8,color,.39*fade);
        }else art.ribbon(path,0,1,count,width*1.5,light,fade);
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
        if(!simple){
          const pivot=ray(p,angle,-r*.66);
          const wake=f=>ray(pivot,advance-side*(.19+span*(.64-.86*f)),r+2+6*out(k),.91);
          art.ribbon(wake,.34*k,1,11,4*(1-k),light,.86*(1-k));
        }
      };
      const rupture=(n=7,col=hot)=>{
        pulse(col,22);
        if(!simple)scatter(env,base,d,q,seed,1.24);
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
      if(!simple){
        const tint=tracer(spec,hot),flash=(1-q)**3;
        glow(p,22,tint,.25*flash);
        art.ground(base,14+17*b,hot,.38*flash);
        if(c.phase==='release')signatureWake(env,base,family,hot,edge,light,d,
          spec?.hand||side,q,seed,c.glyph||spec?.glyph);
        // The caster vents the charge as the skill is released. Only the
        // original owner gets the light, never a second chain recipient.
        if(c.phase==='release'&&dist>20&&q<.28){
          const first=1-q/.28;
          glow(start,8+8*first,tint,.53*first);
          halo(project(src,1),9+15*(1-first),tint,.67*first,.52,d+.7,4.78,1.6,11);
        }
      }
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
    const p=i?.members?.get(u)?.find(v=>v.index===m.index);
    if(p)return {x:p.x/scale,y:p.y/scale-[0,14,18,23][u.tier||1]};
  }
  // The plane of a parry and the glancing tangent are shared with the
  // incoming weapon. Both use the public contact, never a live actor pose.
  function surface(p,d,result){
    if(result==='intercept')return ray(p,d,-14);
    if(result==='graze')return ray(p,d+PI/2,11);
    return p;
  }
  // Thin off-axis vapour follows the tracer. No extra projectile, flash,
  // or extension beyond either end, including when shooting into a block.
  function slipstream(art,path,d,gain,family,hand,phase,shadow,col,light){
    if(phase>=.82)return;
    const u=phase/.82,fade=1-u*u;
    const start=.035+.43*out(u),end=.93-.15*u;
    for(const sign of [-1,1]){
      const dir=sign*hand;
      const at=(f,h)=>ray(path(f),d+PI/2,dir*h*gain);
      const k=sign>0?1:.71;
      const begin=at(start,1.8+2*u),tip=at(end*k,2+u);
      const lift=family==='A'?4.6:family==='B'?2.8:family==='M'?1.7:.45;
      const bend=dir*lift*gain*fade;
      art.facet(begin,tip,2.7*gain*k*fade,bend,shadow,.5*fade);
      art.facet(at(start+.06,2.3+u),tip,1.24*gain*k*fade,bend,sign===1?light:col,.84*fade);
    }
  }
  function attack(event,age,id,role,team,env,heal=false,member,contact){
    const {art,project,reduced,compact}=env;
    const {pixel,line,cut,halo,sparks,crescent,glow}=art;
    const spec=globalThis.CoriumChoreography?.[id],take=event.take||0;
    const n=id&&globalThis.CoriumAttackPose?globalThis.CoriumAttackPose(id,event.deployment,take):take%6;
    const hand=spec?.hands?.[n]??spec?.hand??(take%2?1:-1);
    const melee=spec?.melee??(event.melee===true||event.kind==='근접'||event.rng===1||role==='guard'||role==='rush');
    const kind=spec?.kinds?.[n]||spec?.kind||(melee?role==='guard'?'shield':'close':role==='fire'?'lob':role==='sniper'?'aim':'shot');
    const from={x:event.sx??event.x,y:event.sy??event.y},to=contact||{x:event.tx,y:event.ty};
    if(!valid(from)||!valid(to))return;
    const origin=member??project(from,id?21:role==='carrier'?22:14),p=project(to,id?17:14);
    const d=heading(origin,p),r=hypot(p.x-origin.x,p.y-origin.y);
    const family=id?.[0]||teams[team]||'U';
    const [base,shadow,light]=colors[family]||colors.U;
    const col=heal?mint:base,span=event.duration||(melee?.31:.25),q=age/span,a=1-q*q;
    if(!(q>=0&&q<1))return;
    const src=ray(ray(origin,d,min(id?11:6,r*.25)),d+PI/2,hand*(id?4:2));
    const gain=reduced?1.16:env.crowded?1.14:compact?1.28:id?1.46:1.3;
    if(event.result==='blocked'){
      // Interrupted at the grip. Do not draw a projectile past the cover.
      line(ray(src,d+PI/2,-5*gain),ray(src,d+PI/2,5*gain),2.6*gain,arcBlue,a);return;
    }
    const miss=event.result==='miss'||event.result==='evade';
    const result=contact?.result??event.result;
    const axis=id?heading(project(from,17),p):d;
    const target=miss?ray(p,d+PI/2,hand*11):surface(p,axis,result);
    if(reduced){pixel(src,5,col,a);if(!miss&&!contact)pixel(target,4,light,a);return}
    if(heal){
      const h=mix(src,target,out(q));line(src,h,1.8*gain,mint,a);pixel(h,5*gain,white,a);return;
    }
    if(melee){
      const k=(id?1:.72)*gain,at=ray(target,d,-7*k);
      if(result==='intercept'||result==='graze'){
        // A stopped blade recoils. Only the amber tangent continues on a
        // graze. Never run a full crescent through a guarded body.
        const stop=result==='intercept',u=clamp(age/.18);
        const edge=f=>ray(ray(target,axis,(-22*(1-f)-(stop?9:0)*out(u))*k),
          axis+PI/2,hand*(1-f)*(kind==='sweep'?13:4)*k);
        art.ribbon(edge,u*.65,1,5,6*k,col,1-u);
        if(!compact)art.ribbon(edge,u*.65,1,5,1.9*k,light,1-u);
        return;
      }
      if(!compact&&id&&kind!=='shield'&&kind!=='pole'&&kind!=='thrust'&&kind!=='slam'){
        const swing=d+hand*(out(q)-.49)*(kind==='sweep'?1.67:.9);
        art.trail(ray(at,d,-10*k),swing,hand,(kind==='sweep'?24:17)*k,q,col,light);
      }
      if(kind==='sweep'){
        const turn=d+hand*(out(q)-.49)*1.67;
        const pivot=ray(at,d,-10*k),width=(1-.72*q)*k;
        if(spec?.weapon==='claw'){
          for(const sign of [-1,1])crescent(pivot,turn+sign*(1-q)*.25,(20+sign*2)*k,3.5*width,col,a,1.7,.91);
        }else{
          // The leading edge is already at contact on the hit frame.
          // Pull the tail through it as the wrist turns into recovery.
          const u=clamp(q*1.22),lead=out(u)*1.46;
          const blade=f=>ray(pivot,d+hand*(lead-(1-f)*(1.36-.79*u)),(18+6*f)*k,.94);
          const n=compact?5:10;
          art.ribbon(blade,0,1,n,10*width,ink,.65*(1-u));
          art.ribbon(blade,0,1,n,7*width,col,1-u*u);
          art.ribbon(blade,.17,1,n,2.5*width,light,1-u*u);
        }
      }else if(kind==='pole'||kind==='thrust'){
        cut(ray(target,d,-23*k),ray(target,d,9*k*(1-q)),3.6*k,col,a);
      }else if(kind==='slam'){
        cut(offset(at,0,-19*k*(1-q)),ray(at,d,8*k),6*k,col,a);
        halo(offset(at,0,11),(9+15*out(q))*k,col,a,.51,0,TAU,2.2*k,10);
      }else if(kind==='shield'){
        crescent(ray(at,d,-7*k),d,12*k+7*out(q)*gain,6*k,col,a,1.86);
      }else{
        cut(ray(at,d+.36*hand,-12*k),ray(at,d,8*k),4.3*k,col,a);
      }
      if(!compact&&!miss&&q<.81){
        // Form the negative edge of a cut, including close-range squad weapons.
        const u=q/.81,force=(1-u*u)*k;
        const across=kind==='sweep'||kind==='close';
        const dir=kind==='slam'?PI/2:d;
        for(const sign of [-1,1]){
          const bend=hand*(across?8:2)*force;
          const side=sign*(across?6:4)*k;
          const h=ray(ray(at,dir,-(13-7*u)*k),dir+PI/2,side);
          const z=ray(ray(at,dir,(3+8*out(u))*k),dir+PI/2,side*1.4);
          art.facet(h,z,2.65*force,bend,sign===hand?light:col,.83*(1-u));
        }
      }
      // Debris only comes from the resolved receipt. A blade passing an
      // empty cell or deflecting off guard cannot emit a second hit.
      return;
    }
    // Direct fire lands on the stamped simulation tick. An after-trace
    // closes behind it. Arrows, orbs and shells get a brief visible arc.
    // Squad damage and its audio are stamped on discharge. Show the
    // ballistic after-trace immediately; only elite shells have flight time.
    const delay=id?flightTime(kind):0,arc=delay>0;
    const t=arc?clamp(age/delay):1,advance=arc?t*(1.24-.24*t):1;
    const tail=arc?max(0,advance-.62*(1-q)):out(q*1.34);
    const height=kind==='lob'?min(27,r*.31):kind==='bow'?6:0;
    const path=f=>{
      const z=mix(src,target,f);
      if(kind==='spell')return ray(z,d+PI/2,hand*5*sin(f*PI));
      return offset(z,0,-4*height*f*(1-f));
    };
    const tip=path(advance),basePos=path(tail);
    const metal=tracer(spec,light);
    if(!compact&&!miss&&r>32&&kind!=='lob'&&!arc){
      slipstream(art,path,d,gain,family,hand,q,shadow,col,light);
    }
    if(!compact&&!id&&kind==='lob'&&!miss&&q<.76){
      const fade=1-q/.76;
      art.ribbon(path,tail,advance,8,7.4*gain,shadow,.65*fade);
      art.ribbon(path,tail,advance,8,4.7*gain,col,.94*fade);
    }
    if(!compact&&id&&arc){
      const part=mix(project(from,0),project(to,0),advance);
      if(t<1)art.ground(part,6*gain,ink,.29*(1-.61*sin(t*PI)));
      art.ribbon(path,tail,advance,7,(kind==='spell'?9:6)*gain,col,.46*a);
      if(kind==='spell')glow(tip,10*gain,metal,.62*a);
    }
    if(!compact&&id&&!arc&&!miss){
      const vent=clamp((q-.18)/.82);
      if(vent>0&&vent<1){
        // Venting steam drifts up from the muzzle after the flash. A
        // spent case tumbles on a separate parabola over the shoulder.
        const plume=f=>offset(ray(src,d,3+11*f),hand*sin(f*4+take)*3,-15*f*f);
        art.ribbon(plume,vent*.73,vent,5,6+6*vent,'#d9e9f5',.32*sin(vent*PI));
        if(spec&&(spec.weapon==='rifle'||spec.weapon==='heavy'||spec.weapon==='dual')){
          const eject=offset(ray(src,d+hand*2.16,17*vent),0,14*vent*vent-27*vent*(1-vent));
          line(eject,ray(eject,d+9*vent,3),1.48,gold,1-vent*vent);
        }
      }
    }
    if(!compact&&!((member||id)&&env.native)&&q<.41&&kind!=='bow'&&kind!=='spell'){
      const flame=1-q/.41,radius=(id?14:10)*flame*gain;
      glow(src,radius*1.35,col,.56*flame);
      art.poly([ray(src,d,-1),ray(src,d+.62,radius*.49),ray(src,d,radius),
        ray(src,d-.55,radius*.42)],light,.85*flame);
      cut(ray(src,d+PI/2,-5*gain*flame),ray(src,d+PI/2,5*gain*flame),2.2*gain*flame,white,flame);
    }
    if(!compact&&env.native&&(member||id)&&kind!=='bow'&&kind!=='spell'&&q<.48){
      // The Unity muzzle mesh owns the ignition. Strip two jets off its
      // flanks and leave the core transparent, even in a three-rifle salvo.
      const u=q/.48,f=1-u*u;
      for(const sign of [-1,1]){
        const theta=d+sign*(.43+.31*u);
        const z=ray(src,theta,min(r*.48,(8+10*out(u))*gain));
        art.facet(ray(src,theta,3+3*u),z,2.7*gain*f,sign*1.55,sign===hand?light:col,.89*f);
      }
    }
    if(kind==='aim'){
      const fade=(1-q)**1.8;
      const pinch=out(q*.82);
      line(path(pinch),target,3.5*gain,shadow,.63*fade);line(path(pinch),target,1.5*gain,light,.96*fade);
      if(!compact&&id&&q<.58&&r>38){
        const jet=f=>ray(path(f),d+PI/2,hand*3.4*sin(f*TAU)*sin(PI*f)*(1-q));
        art.ribbon(jet,pinch*.72,1,8,3.8*gain,metal,.66*fade);
      }
    }else if(kind==='spell'){
      for(let j=1;j<=4;j++)pixel(path(max(0,advance-j*.087)),(5-j)*gain,j%2?col:white,a*.8);
      halo(tip,5*gain,col,a,.81,0,TAU,1.5*gain,6);
    }else if(kind==='lob'){
      art.ribbon(path,tail,advance,6,3.1*gain,metal,a);
      if(t<1)pixel(tip,7*gain,shadow,a);
    }else if(kind==='bow'){
      const direction=heading(path(max(0,advance-.12)),tip);
      art.ribbon(path,tail,advance,6,2.5*gain,col,a);
      if(t<1)for(const sign of [-1,1])line(tip,ray(tip,direction+PI+sign*.43,8*gain),1.5*gain,light,a);
    }else{
      if(tail<.995){
        if(!compact&&id&&r>38)art.ribbon(path,tail*.74,1,4,9*gain,shadow,.36*a);
        cut(basePos,tip,(id?2.05:1.45)*gain,col,a);
      }
      // Offset tracer strips within a single stamped salvo. They meet at
      // the same receipt; no extra target flashes, damage or action clocks.
      const salvo=spec?.salvo||1,spacing=salvo===3?.055:.074;
      if(!compact)for(let j=1;j<salvo;j++){
        const u=(age-spacing*j)/(spec.weapon==='heavy'?.15:.095);
        if(u<0||u>=1)continue;
        const track=f=>ray(path(f),d+PI/2,(j===1?-hand:hand)*20*f*(1-f));
        cut(track(clamp(u*1.48-.48)),track(clamp(u*1.48+.07)),2.05*gain,gold,1-u*u);
      }
    }
    if(arc?t<1:!miss&&!contact)pixel(tip,(id?4:3)*gain,white,a*(1-q));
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
    graze:[gold,.245],intercept:[arcBlue,.255],predicted:['#ff81b5',.46],hit:['#ff775e',.295]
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
    const wait=reduced?0:flightTime(kind);
    const progress=(t-wait)/min(.46-wait,span);
    if(progress<0||progress>=1-1e-9)return;
    // Compress only the first few milliseconds of a predicted impact,
    // then let the shards outrun the fading centre. Never pause the game.
    const q=key==='predicted'&&!reduced?progress*progress*(2-progress):progress;
    const p=project(where,hull?22:17),a=(1-q)**.67;
    const src=valid(data.from)?data.from:{x:data.sx,y:data.sy};
    const d=valid(src)?heading(project(src,17),p):-.53;
    if(reduced){
      // Still, small and legible without color: notch, slash, diamond, cross.
      if(key==='intercept'||key==='blocked'){
        for(const side of [-1,1])line(offset(p,0,4),offset(p,side*7,-4),2.5,arcBlue,a);
      }else if(key==='graze')line(offset(p,-7,4),offset(p,7,-4),2.5,col,a);
      else if(key==='predicted'){halo(p,9,col,a,1,0,TAU,2.5,4);pixel(p,4,white,a)}
      else for(const side of [-1,1])line(offset(p,-5,side*5),offset(p,5,-side*5),2.5,col,a);
      return;
    }
    const gain=env.crowded?1.16:compact?1.32:1.5;
    if(key==='intercept'||key==='blocked'){
      const front=surface(p,d,'intercept'),u=out(q),height=(13+7*u)*gain;
      const vertex=(x,y)=>ray(ray(front,d,x),d+PI/2,y);
      const apex=vertex(3*u,0),back=vertex(13+u,0);
      glow(front,(19-6*q)*gain,arcBlue,.66*a);
      for(const side of [-1,1]){
        const wing=vertex(6+5*u,side*height),rim=vertex(2+3*u,side*height*.63);
        art.poly([apex,rim,wing,back],side<0?'#358fff':'#064c9c',.58*a);
        line(apex,rim,4*gain,arcBlue,a);line(rim,wing,2.4*gain,arcBlue,a);
        if(!compact)line(apex,rim,2.4,white,a);
      }
      // The deflected glints return toward the attacker.
      sparks(front,d+PI,q,arcBlue,a,3,5,2.44,24*gain);return;
    }
    if(key==='graze'){
      const at=surface(p,d,key),u=out(q);
      const slip=f=>ray(ray(at,d,(-13+42*f)*gain),d+PI/2,7*f*f*gain);
      const head=.54+.46*u;
      art.ribbon(slip,q*.76,head,6,7*(1-q)*gain,ink,.7*a);
      art.ribbon(slip,q*.81,head,6,4.8*(1-q)*gain,gold,a);
      if(!compact)art.ribbon(slip,q*.95,head,6,2*(1-q)*gain,white,a);
      sparks(at,d+.28,q,gold,a,1,3,.82,26*gain);return;
    }
    const crit=key==='predicted',size=(crit?20:hull?18:16)*(1-.72*q)*gain;
    const hand=spec?.hands?.[take]??1;
    const heavy=kind==='slam'||kind==='shield'||kind==='lob';
    const piercing=kind==='pole'||kind==='thrust'||kind==='bow'||kind==='aim'||kind==='shot';
    const axis=kind==='sweep'?d+hand*1.12:kind==='slam'?PI/2:d;
    const seed=(data.take||0)+take*7+where.x*1.137+where.y*1.81;
    // A directional chip fan falls away from the receipt. Critical strikes
    // leave a second thin hot edge during the decay, never a second flash.
    if(!compact&&(heavy||crit||hull)){
      const foot=project(where,1),heat=1-out(q);
      art.ground(foot,19+23*out(q),crit?rose:col,.49*a);
      if(!hull)scatter(env,foot,d,q,seed,crit?1.64:1.26);
      const blast=heavy?-PI/2:axis;
      for(let j=0;j<5;j++){
        const angle=blast+(j-2)*.61+.18*sin(seed+j);
        const length=13+12*abs(cos(j*4.7+seed));
        const pos=offset(ray(foot,angle,length*out(q)),0,-32*q*(1-q)+10*q*q);
        const spin=angle+q*(j%2?5:-4),size=(1.2+1.32*abs(sin(j+seed)))*a;
        art.poly([ray(pos,spin,size*1.9),ray(pos,spin+2.4,size),ray(pos,spin-1.8,size)],
          j%2?ink:col,.8*a);
      }
      if(crit){
        const edge=axis+hand*1.06;
        cut(ray(p,edge,-22*heat),ray(p,edge,24+13*q),2.7*a,gold,a);
        // A single hot fracture separates into four bent edges, revealing
        // the recipient through the opening instead of covering the body.
        const lift=out(q),radius=9+27*lift;
        for(let j=0;j<4;j++){
          const bearing=d+PI*.5*j+hand*.37*lift;
          const centre=ray(p,bearing,radius,.79);
          const l=ray(p,bearing-.53*(1-q),radius*.69,.79),r=ray(p,bearing+.53*(1-q),radius*.69,.79);
          art.poly([l,centre,r,ray(p,bearing,radius-6*a,.79)],rose,.91*a);
          line(l,centre,2,white,heat);
        }
        glow(p,24*heat,white,.41*heat);
      }
    }
    glow(p,size*1.29,col,.54*a);
    if(heavy){
      const floor=offset(p,0,7),r=(6+14*out(q))*gain;
      for(const side of [-1,1])halo(floor,r,col,a,.48,side*PI/2-1,2,2.5*gain*(1-q),8);
      cut(ray(p,axis,-size*.55),ray(p,axis,size*.78),size*.33,col,a);
    }else if(kind==='sweep'||piercing){
      cut(ray(p,axis,-size*.74),ray(p,axis,size*1.34),size*.19,col,a);
      if(!compact)cut(ray(p,axis+1.55,-size*.5),ray(p,axis+1.55,size*.51),size*.11,white,a);
    }else if(kind==='spell'){
      for(const side of [-1,1])crescent(p,d+side*PI/2,(6+10*out(q))*gain,3*gain,col,a,1.75,1);
    }else{
      for(const angle of [d+.63,d-.83])cut(ray(p,angle,-size*.85),ray(p,angle,size),size*.2,col,a);
    }
    if(hull||crit&&compact)halo(p,(7+17*out(q))*gain,crit?gold:col,a,.76,d+q*.7,TAU,2.1*gain,8);
    // A hot diamond opens for three ticks, then leaves room for the
    // victim's recoil and separating chips. No second impact on the tracer.
    const hot=clamp(1-(t-wait)/.14),radius=(piercing?10:7)*hot*gain;
    if(!compact&&!heavy&&!crit&&!hull){
      // Two short slivers separate along the weapon axis. The centre
      // clears while the edges keep moving through the normal hit tail.
      const u=out(q);
      for(const side of [-1,1]){
        const drift=axis+side*(piercing?.31:.72);
        const edge=f=>ray(p,drift+side*.18*f,5+19*u+13*f);
        art.ribbon(edge,.68*q,1,4,4.6*(1-q),col,.86*a);
      }
    }
    if(!compact&&q>.012&&q<.9){
      // A broken pressure front skims the surface and separates as the
      // flash dies. Keep the body, health bar and hit symbol unobscured.
      const foot=project(where,hull?12:2);
      const lift=out(q),force=crit?1.42:heavy||hull?1.23:1;
      const r=(7+20*lift)*force,fade=out(8*q)*(1-(q/.9)**2);
      const spray=crit?gold:col;
      if(!(heavy||crit||hull))art.ground(foot,r*.91,spray,.32*fade);
      for(const sign of [-1,1]){
        const drift=axis+sign*(.77+.27*q),far=ray(foot,drift,r,.52);
        const heel=ray(foot,drift+sign*.83,r*.8,.52);
        art.facet(heel,far,4.1*force*fade,-sign*1.64,ink,.58*fade);
        art.facet(heel,far,2.35*force*fade,-sign*1.82,spray,fade);
        const shard=ray(p,axis+sign*(piercing?.29:.61),r*1.19,.9);
        art.facet(mix(p,shard,.42+.5*q),shard,2.3*force*fade,sign,white,.92*fade);
      }
    }
    if(hot>0)art.poly([ray(p,axis,-radius),ray(p,axis+PI/2,radius*.61),
      ray(p,axis,radius*1.35),ray(p,axis-PI/2,radius*.61)],white,hot);
    sparks(p,heavy?-PI/2:axis,q,crit?gold:col,a,seed,crit?9:heavy?7:5,
      piercing?1.16:heavy?2.96:kind==='sweep'?2.23:4.9,(crit?30:heavy?24:19)*gain);
  }
  const validSkill=/^P[UBAM](0[1-9]|1[0-9]|20)$/;
  function draw(g,e,view,time,shots=[],renderer){
    if(!g||!e?.point||!view||!Number.isFinite(time))return;
    const clock=globalThis.CoriumEffects?.forScene(view);
    const since=cue=>clock?clock.age(cue,time):cue==null?Infinity:time-(cue.at??cue);
    const caps=view.captains||[],troops=view.troops||[],cues=view.skillCues||[];
    const scale=e.scale||1,options=globalThis.CORIUM_VIEW;
    const reduced=!!e.reduced;
    // Reserve space for silhouettes in a volley. Count only live visual
    // records; planned orders and stale command receipts never scale FX.
    let pressure=0;
    for(const c of cues){
      if(pressure>=8)break;
      const age=since(c);
      if(c&&age>=0&&age<.62&&validSkill.test(c.id))
        pressure+=c.phase==='cast'?1:2+min(3,(c.points?.length||1)-1);
    }
    if(view.damageCues?.size&&view.damageCues.entries)for(const [u,r] of view.damageCues.entries()){
      if(pressure>=8)break;
      const age=since(r);
      if(u&&!u.hidden&&age>=0&&age<.3)pressure++;
    }
    // Remote snapshots can omit shots entirely. Count actual member
    // discharges too; held commands and stale strikes add no pressure.
    if(pressure<8)for(const unit of troops){
      if(!unit||unit.hidden)continue;
      for(const m of unit.members||[]){
        if(!m?.strike)continue;
        const age=since(m.strike);
        if(age>=0&&age<m.strike.duration)pressure++;
      }
      if(pressure>=8)break;
    }
    const crowded=pressure>=8||shots?.length>12;
    const compact=crowded||reduced||options?.particles===false||options?.quality==='low';
    const project=(p,h)=>{const v=e.point(p.x,p.y);return {x:v.x/scale,y:v.y/scale-h}};
    const region=min(3,max(0,floor(((e.stage||view.stageId||1)-1)/5)));
    const env={art:brush(g,e,compact),project,compact,reduced,crowded,native:!!renderer?.stagePresented,renderer,scale,region};
    // Magnify local strokes, never the gap between world positions. All
    // link endpoints, chain jumps, movement arrows and ground lights stay
    // anchored to the projections in the original camera. Cast footprints
    // keep their original radii, independent of the release artwork.
    const skillScale=reduced?1.16:crowded?1.2:compact?1.36:1.52;
    const release=cues.length?{...env,skillScale,art:brush(g,{scale:scale*skillScale},compact),
      project(p,h){
        const v=e.point(p.x,p.y);
        return {x:v.x/(scale*skillScale),y:(v.y/scale-h)/skillScale};
      }}:null;
    g.save();
    try{
      g.scale(scale,scale);g.imageSmoothingEnabled=false;g.lineCap='butt';g.lineJoin='bevel';
      const issued=new Map(),received=new Set(),repaired=new Set();
      const team=u=>u.faction||view.teams?.[u.side];
      const lane=u=>u.side+'/'+u.lane;
      // Local receipts may carry only the attacker's deployment serial.
      // Recover the actual weapon and take from the same public strike.
      // Empty tiles, skill casts and later attacks cannot claim its flash.
      const impacts=[],direct=new Map();
      const recipient=u=>u.deployment!=null?'elite/'+u.deployment:
        !u.id&&u.lane!=null?'troop/'+lane(u):u;
      function collect(hit,where,age){
        const owner=hit.serial!=null&&caps.find(v=>v.deployment===hit.serial&&
          !v.hidden&&v.strike?.at===hit.at&&v.strike&&v.strike.at>=(v.entryAt??0));
        if(owner){
          const r=owner.strike;
          if(!hit.weaponId)hit={...hit,weaponId:owner.id,stroke:r.take};
          // A splash shares this serial and timestamp. Only route the
          // weapon to its own primary victim, never through bystanders.
          if(valid(where)&&hit.loss!==0&&(!r.result||r.result===hit.result)){
            const prev=direct.get(r),dist=p=>max(abs(r.tx-p.x),abs(r.ty-p.y));
            if(dist(where)<1&&(!prev||dist(where)<dist(prev)))
              direct.set(r,{x:where.x,y:where.y,result:hit.result});
          }
        }
        impacts.push({hit,where,age});
      }
      if(view.damageCues?.[Symbol.iterator])for(const [u,r] of view.damageCues){
        const age=since(r);
        if(!u||u.hidden||!(age>=0&&age<.46)||!(r.amount>0||r.sacrifice>0||r.protected))continue;
        received.add(recipient(u));
        const contacts=r.contacts?Object.values(r.contacts):[];
        if(contacts.length)for(const hit of contacts)collect(hit,valid(hit)?hit:r,age);
        else collect(u.impact?.at===r.at?u.impact:r,valid(r)?r:u,age);
      }
      for(const list of [caps,troops])for(const u of list){
        const h=u?.impact;
        // A bare marker may also be produced by an unsuccessful shot.
        if(!h||u.hidden||received.has(recipient(u))||h.at<(u.entryAt??0)||h.loss===0||
            !(h.loss>0||Object.hasOwn(hitStyle,h.result)))continue;
        const age=since(h);
        if(age>=0&&age<.46)collect(h,valid(h)?h:u,age);
      }
      // shots.life is decremented once in the birth tick. Match that
      // 50 ms skew to the owner's lane rather than rounding a target/time
      // key, which double-painted one squad and swallowed nearby volleys.
      const sameShot=(shot,r,age)=>r&&abs((view.elapsed??time)-r.at-age)<.051&&
        r.tx===shot.tx&&r.ty===shot.ty;
      for(const troop of troops){
        if(troop.hidden)continue;
        for(const m of troop.members||[]){
          const r=m.strike,age=since(r);
          if(!r||!(age>=0&&age<r.duration))continue;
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
        const visibleAge=age+(clock?.offset(shot)||0);
        if(visibleAge<shot.duration)
          attack(shot,max(0,visibleAge),shot.eliteId,shot.counter?'carrier':null,shot.faction,env);
      }
      for(const u of caps){
        if(!compact&&view.phase==='action'&&!u.hidden&&u.live!==false&&u.windup&&valid(u)){
          const spec=globalThis.CoriumChoreography?.[u.id],beat=u.windup;
          const age=since(beat);
          if(spec&&age>=0&&age<beat.duration&&u.strike?.at!==beat.at){
            const q=age/beat.duration;
            const hand=spec.hand;
            const ready=wrist(env,u,hand,offset(project(u,19),hand*7,0));
            charge(env,ready,spec,q,false);
          }
        }
        const r=u.strike;
        if(!r||u.hidden||r.at<(u.entryAt??0))continue;
        const age=since(r);
        if(age>=0&&age<(r.duration||.31))attack({...r,deployment:u.deployment},age,u.id,u.role,team(u),env,false,null,direct.get(r));
      }
      for(const c of cues){
        if(!c||!validSkill.test(c.id)||!valid(c)||!['release','impact','cast'].includes(c.phase))continue;
        const age=since(c);if(!(age>=0&&age<.85))continue;
        if(c.phase==='cast'&&cues.some(v=>v?.phase==='release'&&v.id===c.id&&v.side===c.side&&v.caster===c.caster&&v.at>=c.at&&v.at<=time))continue;
        if(c.phase==='cast')signature(c,view,age,env,false);
        else{
          g.save();
          try{
            g.scale(skillScale,skillScale);
            signature(c,view,age,release,c.id==='PA05'&&c.phase==='release'&&isolated(c,view));
          }finally{g.restore()}
        }
        if(c.phase==='release'&&(c.glyph==='heal'||globalThis.CoriumChoreography?.[c.id.slice(1)]?.glyph==='heal')){
          for(const target of c.points||[c])if(valid(target))repaired.add(c.side+'/'+target.x+'/'+target.y+'/'+c.at);
        }
      }
      for(const {hit,where,age} of impacts)receipt(hit,where,age,env);
      for(const list of [caps,troops])for(const u of list){
        if(!u||u.hidden)continue;
        const age=since(u.healedAt);
        if(age>=0&&age<.58&&valid(u)&&!repaired.has(u.side+'/'+u.x+'/'+u.y+'/'+u.healedAt)){
          const q=age/.58,p=project(u,18+(reduced?0:17*out(q)));
          env.art.mark(p,'cross',mint,'#148776',1-q*q,1.45);
          if(!reduced)env.art.halo(project(u,3),10+9*out(q),mint,1-q,.5,0,TAU,1.65,12);
        }
      }
      for(const side of [0,1]){
        const hit=view.hullHits?.[side],age=since(hit),site=view.site?.[side];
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
// Read-only field information. In solo play the opposing plans exist locally.
// Use the same public inputs as a remote seat even when those plans are present.
;globalThis.CoriumIntel=(()=>{
  'use strict';
  const records=new WeakMap();
  let focus=null;
  function observe(s){
    if(focus&&(focus.scene!==s||s.winner!=null||focus.id&&popup!=='captain'))clear();
    if(!s?.cooldowns||s.winner!=null)return;
    let seen=records.get(s);
    if(!seen){seen=new Map();records.set(s,seen)}
    for(const u of s.captains){
      if(!u.side||!u.live)continue;
      const key=FieldAbilities.key(u);
      for(const suffix of ['/C09','/pursue']){
        const until=s.cooldowns[key+suffix]?.round;
        if(!Number.isInteger(until))continue;
        // These two action commands each have a three-round cooldown.
        // Cooldown records survive round boundaries and reconnects.
        const at=until-3;
        if(at<1||at>s.round)continue;
        const id=key+suffix,uses=seen.get(id);
        if(!uses)seen.set(id,[at]);
        else if(at>uses.at(-1))uses.push(at);
      }
    }
  }
  function history(s,u){
    observe(s);
    const seen=records.get(s),key=FieldAbilities.key(u);
    return {evade:seen?.get(key+'/C09')?.slice()||[],pursue:seen?.get(key+'/pursue')?.slice()||[]};
  }
  function cargo(s,t){
    if(!(t.hp>0&&t.carry>0))return null;
    const bank=s.corium[t.side];
    return {amount:t.carry,winning:bank<CFG.goal&&bank+t.carry>=CFG.goal};
  }
  function cells(s,u,kind){
    if(!u?.side||!(u.id?u.live:u.hp>0))return [];
    const elite=!!u.id,origin=cellKey(u);
    if(kind==='attack'){
      if(!elite&&u.role==='mining')return [];
      const range=elite?FieldAbilities.stat(u,'rng'):u.rng;
      const reach=elite?basicAttackCells(u,range,u):
        attackCells(u,range,u,(a,b)=>valid(b.x,b.y)&&basicAttackInRange(a,b,range)&&
          (u.role==='sniper'||lineOfSight(a,b,false,null,u)));
      if(elite)for(const p of s.environment.rocks)
        if(basicAttackInRange(u,p,range)&&lineOfSight(u,p,true,null,u))reach.push(p);
      return reach.filter(p=>cellKey(p)!==origin);
    }
    if(kind!=='move')return [];
    const steps=elite?Math.floor(FieldAbilities.stat(u,'mov')):1;
    // Use the union of possible moves. A teammate may vacate a tile.
    // movementRoutes reads reserved orders and would reveal who plans to hold.
    const blocked=new Set([origin]),traffic=new Map();
    for(const a of s.captains)if(a.live&&a!==u&&
       (a.side!==u.side||elite&&RolePassives.suppressed(a)))blocked.add(cellKey(a));
    if(!elite)for(const a of s.troops){
      if(a===u||a.hp<=0||a.role==='mining')continue;
      const key=cellKey(a);
      if(a.side!==u.side){if(!baseImmune(a))blocked.add(key)}
      else if(u.role!=='mining'){
        const n=(traffic.get(key)||0)+1;
        traffic.set(key,n);if(n>=2)blocked.add(key);
      }
    }
    const out=[];
    let layer=[u];
    for(let n=0;n<steps&&layer.length;n++){
      const next=[];
      for(const from of layer)for(const p of neighbors(from.x,from.y)){
        if(!valid(p.x,p.y)||blocked.has(cellKey(p)))continue;
        blocked.add(cellKey(p));next.push(p);out.push(p);
      }
      layer=next;
    }
    return out;
  }

  const glyphs={
    move:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M8 16l8-8M9 8h7v7',
    attack:'M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
    history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2'
  };
  function button(doc,mode,label){
    const b=doc.createElement('button');
    b.type='button';b.dataset.intel=mode;
    b.innerHTML='<i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[mode]+'"/></svg></i><span>'+label+'</span>';
    b.setAttribute('aria-label','적 '+label);
    return b;
  }
  function setMode(group,mode){
    group.mode=mode;
    for(const b of group.buttons)b.setAttribute('aria-pressed',String(b.dataset.intel===mode));
    if(group.log)group.log.hidden=mode!=='history';
  }
  function activate(root,u,buttons,log){
    const group=focus={root,scene:state,id:u.id,serial:u.serial,deployment:u.deployment,buttons,log};
    for(const b of buttons)b.onclick=()=>{
      if(group!==focus||group.scene!==state)return;
      if(u.id)closeEliteInfo();
      setMode(group,group.mode===b.dataset.intel?'':b.dataset.intel);
      uiSound('select');
    };
    setMode(group,u.role==='mining'?'move':'attack');
  }
  function sync(root,u){
    if(!u.side||!u.live)return;
    const doc=root.ownerDocument;
    const move=root.querySelector('[data-mode="move"]');
    if(move){
      // Replace disabled command slots, never bind a foreign unit to an order.
      const buttons=[button(doc,'move','이동 범위'),button(doc,'attack','공격 범위'),button(doc,'history','사용 이력')];
      move.replaceWith(buttons[0]);
      root.querySelector('[data-mode="attack"]').replaceWith(buttons[1]);
      root.querySelector('[data-mode="guard"]').replaceWith(buttons[2]);
      const log=doc.createElement('section');
      log.className='intelLog';log.setAttribute('aria-label','적 명령 사용 이력');
      log.innerHTML='<div><strong>긴급 회피</strong><span></span><small></small></div><div><strong>추격</strong><span></span><small></small></div>';
      root.append(log);
      activate(root,u,buttons,log);
    }
    if(focus?.root!==root||!focus.log)return;
    const {evade,pursue}=history(state,u);
    const stamp=[state.round,evade.at(-1),pursue.at(-1)].join('/');
    if(stamp===focus.log.dataset.stamp)return;
    focus.log.dataset.stamp=stamp;
    for(const [i,uses] of [evade,pursue].entries()){
      const row=focus.log.children[i],next=uses.at(-1)+3;
      row.querySelector('span').textContent=uses.length?uses.slice().reverse().map(n=>n+'R').join(' · '):'사용 기록 없음';
      row.querySelector('small').textContent=!uses.length?'':next>state.round?next+'R 재사용':'쿨타임 종료';
    }
  }
  function squad(root,u){
    root.querySelector('.intelSquad')?.remove();
    if(!u.side){focus=null;return}
    const doc=root.ownerDocument,box=doc.createElement('section');
    box.className='intelSquad';
    const buttons=[button(doc,'move','다음 한 칸')];
    if(u.role!=='mining')buttons.push(button(doc,'attack','공격 범위'));
    box.append(...buttons);root.append(box);activate(root,u,buttons,null);
  }
  function ranges(g,e,s,tileLine){
    const f=focus;
    if(!f||f.scene!==s||s!==state||f.root.hidden||s.winner!=null||e.sequence||e.preview||
       selectedTag||selection?.mode||s.pause||!['move','attack'].includes(f.mode))return;
    const u=f.id?popup==='captain'&&selection?.id===f.id&&selection.deployment===f.deployment&&selection:
      s.troops.find(t=>t.side===1&&t.serial===f.serial);
    if(!u||!u.side||f.id&&(!f.root.classList.contains('enemyDock')||!f.buttons[0].isConnected))return;
    const move=f.mode==='move';
    g.save();
    if(move)g.setLineDash([4,2]);
    for(const p of cells(s,u,f.mode)){
      tileLine(g,e,p.x,p.y,move?'#71e4ffed':'#ffaf7fef',move?'#28a8f544':'#ff663d42');
    }
    g.restore();
  }
  function shipments(g,e,s,w,h){
    if(s!==state||s.winner!=null||e.sequence||e.preview)return;
    const loads=[];
    for(const t of s.troops){
      const load=cargo(s,t);
      if(load&&(t.side||load.winning))loads.push({t,...load});
    }
    if(!loads.length)return;
    // Give the decisive load first choice of space. Keep health and command
    // markers readable even when two squads pass through the same cell.
    loads.sort((a,b)=>b.winning-a.winning||b.t.side-a.t.side);
    const hud=u=>globalThis.CoriumStage?.unitHud?.(u),occupied=[];
    for(const u of [...s.troops,...s.captains]){
      const view=hud(u);
      if(!view||view.hidden)continue;
      if(view.rect)occupied.push(view.rect);
      if(view.body)occupied.push(view.body);
    }
    const size=Math.max(11,Math.min(15,Math.round(12*e.scale))),height=size+6;
    g.save();
    g.font='bold '+size+'px system-ui';g.textBaseline='middle';g.textAlign='left';
    g.lineWidth=1.2;
    for(const {t,amount,winning} of loads){
      const view=hud(t);
      if(view?.hidden)continue;
      let cx,top;
      if(view?.bar){
        cx=view.bar.x+view.bar.width/2;top=view.rect?.top??view.bar.y-2;
      }else{
        const pos=CombatArt.position(t,e.time),p=e.gridPoint(pos.x,pos.y);
        cx=p.x;top=p.y-30*e.scale;
      }
      const label=(winning?'입고 시 승리 · ':'')+amount;
      const width=Math.ceil(g.measureText(label).width)+22;
      const line=winning?(t.side?'#ff7e66':'#70ffce'):'#ffc698';
      let box,best=Infinity;
      for(const dy of [0,1,2])for(const dx of [0,-1,1]){
        const left=Math.max(3,Math.min(w-width-3,cx-width/2+dx*(width*.6+5)));
        const y=Math.max(3,Math.min(h-height-3,top-3-height-dy*(height+3)));
        const right=left+width,bottom=y+height;
        const cost=dy+Math.abs(dx)*1.5+occupied.reduce((n,r)=>n+(
          r.left<right+2&&r.right>left-2&&r.top<bottom+2&&r.bottom>y-2?10:0),0);
        if(cost<best){box={left,right,top:y,bottom};best=cost}
      }
      occupied.push(box);
      const {left,right,top:y,bottom}=box,mid=y+height/2;
      g.strokeStyle=line;
      if(best>0){
        g.beginPath();g.moveTo(cx,top);g.lineTo(Math.max(left+5,Math.min(right-5,cx)),bottom);g.stroke();
      }
      g.beginPath();g.roundRect(left,y,width,height,5);
      g.fillStyle=winning?line:'#101b29f5';g.fill();g.stroke();
      g.fillStyle=winning?'#121d2b':'#a6ffed';
      g.beginPath();g.moveTo(left+9,mid-5);g.lineTo(left+13,mid);
      g.lineTo(left+9,mid+5);g.lineTo(left+5,mid);g.closePath();g.fill();
      if(!winning)g.fillStyle='#ffeed9';
      g.fillText(label,left+17,mid+.5);
    }
    g.restore();
  }
  function clear(){focus=null}
  return Object.freeze({observe,history,cargo,cells,sync,squad,ranges,shipments,clear});
})();

;
// Tap targets come from the rendered member pivots, never from private
// destinations. Seats receive fresh object instances on every server packet.
;globalThis.CoriumSquadInspector=(()=>{
  'use strict';
  let sheet,focused=null,points=[],stamp='',last=null;
  function close(){
    if(focused)globalThis.CoriumIntel?.clear();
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
    const load=globalThis.CoriumIntel?.cargo(state,t);
    const sig=[t.side,t.serial,t.tier,activity,t.carry,load?.winning,t.side?null:t.directive,t.repairing,state.phase,state.ready[0],state.pause,hp(t.hp),t.maxhp,t.hp>=t.maxhp,alive[0]?.atk,t.rng,...members.map(m=>hp(m.hp))].join('/');
    if(sig===stamp)return;
    stamp=sig;
    const side=t.side?'적군':'아군',tier=['','★','★★','★★★'][t.tier];
    const value=load?.winning?'입고 시 승리 · '+load.amount:
      t.role==='mining'?'코리움 '+hp(t.carry||0):'1기 공격 '+(alive[0]?.atk??0)+' · 사거리 '+t.rng;
    sheet.dataset.winning=String(!!load?.winning);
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
    sheet.hidden=false;update(t);globalThis.CoriumIntel?.squad(sheet,t);uiSound('open');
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
    for(const [u,members] of i.members){
      if(!(u.hp>0))continue;
      for(const {x,y} of members){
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

;
// Only the displayed rig gets this clock. Simulation, reservations, movement
// distance, damage, cooldowns and fog-of-war all keep using the original unit.
;globalThis.CoriumPoseClock=(()=>{
  const clocks=new WeakMap();
  function frame(view){
    if(!view||view.phase!=='command'||view.winner!=null||!Number.isFinite(view.elapsed))return 0;
    const clock=globalThis.CoriumEffects?.forScene(view);
    const base=clock?.offset(view.elapsed)??0;
    const now=globalThis.performance?.now?.()??0;
    let last=clocks.get(view);
    if(!last||last.round!==view.round||last.elapsed!==view.elapsed||base<last.base){
      last={round:view.round,elapsed:view.elapsed,base,time:base,at:now};
      clocks.set(view,last);
    }
    // Interpolate inside the current tick. Never run ahead of a late online
    // projection by more than one tick or catch up invisible background time.
    const dt=Math.max(0,Math.min(.05,(now-last.at)*.001));
    if(!view.pause&&!globalThis.document?.hidden)
      last.time=Math.max(base,Math.min(base+.05,last.time+dt));
    last.at=now;last.base=base;
    return last.time;
  }
  function sample(u,p,time,battle,tail){
    if(!u.id||u.live===false||!battle||battle.winner!=null||u.awaitLaunch)return;
    const fx=globalThis.CoriumEffects?.forScene(battle);
    if(battle.phase==='command'){
      // Finish already committed public movements but never start a
      // queued preparation or trigger a new hit from a command preview.
      const landed=p.moving&&time+tail>=u.stepAt+u.stepDuration;
      const pose=landed?{...p,moving:false,progress:1,travel:1}:p;
      fx?.offset(u.strike);fx?.offset(u.impact);
      return {u:u.windup?{...u,windup:null}:u,p:pose,time:time+tail,battle};
    }
    // A fast ready vote can resume at the very same simulation time. Old
    // events have already played. Fresh events retain their real timestamp.
    if(!fx||!fx.offset(u.strike)&&!fx.offset(u.impact)&&!fx.offset(u.healedAt)&&
       !fx.offset(u.evadedAt)&&!battle.skillCues?.some(c=>c.caster===u.deployment&&fx.offset(c)))return;
    const shown=fx.unit(u),scene=fx.scene(battle);
    if(shown!==u&&battle.castQueue?.some(c=>c.unit===u)){
      scene.castQueue=battle.castQueue.map(c=>c.unit===u?{...c,unit:shown}:c);
    }
    return {u:shown,p,time,battle:scene};
  }
  return {frame,sample};
})();

;
// Only the visible field owns an arrival. An order can be confirmed in the
// command phase, where battle seconds are stationary and entryAt is in the
// past. Each live deployment gets a single presentation clock across ready.
;globalThis.CoriumIngress=(()=>{
  const books=new WeakMap();
  const {cos,sin,PI,sqrt,min,max}=Math,rad=PI/180,TAU=2*PI;
  const height=42*Math.SQRT2*sqrt(1-(23/42)**2);
  const unitKey=u=>u.side+'/'+u.id+'/'+(u.deployment??u.serial);
  const clamp=x=>min(1,max(0,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
  const craft={
    union:       {touch:.81,open:.52,end:1.14,brace:.75,sound:'boarding',cue:.53,ink:'#69dfff',hot:'#e2fbff'},
    black_comet: {touch:.76,open:.51,end:1.08,brace:.48,sound:'thrust',cue:.21,ink:'#ff7738',hot:'#fff4b4'},
    astra:       {touch:.86,open:.16,end:.89, brace:.71,sound:'resonance',cue:.24,ink:'#54ecbc',hot:'#daffda'},
    monarch:     {touch:.67,open:.64,end:1.00,brace:.58,sound:'docking',cue:.81,ink:'#f2af4e',hot:'#fff4cd'}
  };

  function travel(r,a,p){
    const f=clamp(a/r.model.touch),arc=f===1?0:sin(PI*f),smooth=ease(f);
    const angle=r.yaw*rad;
    let lean=0,ahead=0;
    p.x=r.x;p.y=r.y;p.lift=0;p.scale=1;p.roll=0;p.yaw=r.yaw;
    switch(r.faction){
      case 'union':{
        // The winch crosses a little past the mark before the boots plant.
        const brake=ease((f-.12)/.88);
        p.lift=1.47*(1-brake)+.08*arc;
        lean=-.19*arc;ahead=-.65*(1-smooth)+.10*sin(PI*f*1.8)*arc;
        p.roll=8*sin(f*TAU)*arc;
        break;
      }
      case 'black_comet':{
        const flight=.80*ease(min(1,f*1.18))+.20*smooth;
        p.x+=(r.origin.x-r.x)*(1-flight);p.y+=(r.origin.y-r.y)*(1-flight);
        p.lift=.52*(1-smooth)+.88*arc;lean=.24*arc;
        p.roll=13*sin(f*TAU-.6)*arc;
        break;
      }
      case 'astra':
        // Unfurl inside the 3D sepals, lift, then lower at full scale.
        p.scale=max(.001,ease((f-.09)/.37));
        p.lift=.34*ease(f/.52)*(1-ease((f-.52)/.48));
        p.yaw-=25*(1-ease(f/.82));
        break;
      case 'monarch':
        p.lift=2.12*(1-f**2.15);ahead=-.22*(1-smooth);
        p.roll=-5*arc;
        break;
    }
    p.x+=lean*cos(angle)+ahead*sin(angle);
    p.y+=ahead*cos(angle)-lean*sin(angle);
    return p;
  }

  function begin(view,time,air,reduced,env){
    if(env?.preview||view.matchMode==='skill-demo')return;
    let b=books.get(view);
    if(!b||view.elapsed<b.elapsed||view.round<b.round||b.stage!==view.stageId)
      books.set(view,b={units:new Map(),stage:view.stageId});
    b.elapsed=view.elapsed;b.round=view.round;
    for(const [id,r] of b.units)if(r.seen===false)b.units.delete(id);else r.seen=false;
    return function sample(u,p,origin,yaw,faction){
      if(u.hidden)return;
      const id=unitKey(u);
      let r=b.units.get(id);
      if(!r){
        const command=u.awaitLaunch===true;
        // A newly revealed public seat need not disclose a purchase cost.
        const revealed=view.matchMode==='friend'&&view.phase==='action';
        const liveDrop=Number.isFinite(u.entryAt)&&time-u.entryAt>=-.05&&time-u.entryAt<.65&&
          (revealed||Number.isFinite(u.deploymentCost)||u.waitingRound===view.round&&u.waitingRound!=null);
        if(!craft[faction]||(!command&&!liveDrop))return;
        r={model:craft[faction],faction,x:u.x,y:u.y,origin:{x:origin.x,y:origin.y},yaw,
          age:0,air,wait:0,serial:p.serial,shown:false,landed:false};
        b.units.set(id,r);
      }
      r.seen=true;
      p.ingress=-1;
      if(r.done)return r;
      // Never delay combat, and never move an actor back to its launch cell.
      if(reduced||view.winner!=null||u.stepAt!=null||u.impact||u.strike||u.windup||
        u.boardAt!=null||u.x!==r.x||u.y!==r.y||view.castQueue?.some(q=>q?.unit===u)||
        view.skillCues?.some(c=>c?.side===u.side&&c.caster===p.serial&&c.phase==='release')){
        r.done=true;
        return r;
      }
      const dt=view.pause||globalThis.document?.hidden?0:clamp(air-r.air);
      r.air=air;
      // A new GLB can finish streaming after a pointer-up. Keep the
      // fittings closed briefly while it loads. A missing asset elsewhere
      // on the board cannot strand an unrelated deployment in mid-air.
      const child=globalThis.document?.getElementById?.('corium-match')?.contentWindow;
      const loading=child?.coriumLoaded<child?.coriumExpected;
      if(loading&&r.age<.18&&r.wait<1.3)r.wait+=dt;
      else if(!child||r.shown)r.age+=dt;
      const a=r.age,m=r.model,f=clamp(a/m.touch),after=a-m.touch;
      if(after>.62){r.done=true;return r}
      if(after>.36)return r;
      // These are fractions of the original hand-authored deploy score,
      // not offsets added to individual bones. Hold the brace at contact.
      const brace=m.brace;
      p.ingress=max(.0001,brace*f+(1-brace)*ease(after/.36));
      p.shellRelease=clamp((a-m.open)/(m.end-m.open));
      travel(r,a,p);
      p.contact=p.scale*(1-.8*clamp(p.lift/.8));
      return r;
    };
  }
  function owns(view,u){return !!u&&!!books.get(view)?.units.has(unitKey(u))}
  function hud(view,u){
    const r=books.get(view)?.units.get(unitKey(u));
    if(r)return r.done?1:ease((r.age-r.model.touch-.03)/.17);
  }

  // These are projected particles only. The unit, its equipment, the
  // carrier and every moving part of the transport remain native meshes.
  function mist(g,x,y,size,color,alpha){
    if(!(size>0&&alpha>0))return;
    g.globalAlpha=alpha;
    const plume=g.createRadialGradient(x,y,0,x,y,size);
    plume.addColorStop(0,color);plume.addColorStop(1,color+'00');
    g.fillStyle=plume;g.fillRect(x-size,y-size,size*2,size*2);
  }
  function dash(g,x,y,u,v,width,color,alpha){
    g.globalAlpha=alpha;g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  // Project the two nozzles from the same port/starboard pivots and
  // launch path as the native model. The trails survive an orbit change.
  function engine(e,r,x,y,side,age){
    const p=travel(r,max(0,age),{}),a=p.yaw*rad,m=r.model;
    const k=clamp((age-m.open)/(m.end-m.open));
    const open=ease(k/.68),away=ease((k-.32)/.68),size=1-ease((k-.48)/.52);
    const crane=r.faction==='union';
    const dx=side*(crane?.13+.32*open+.13*size:.28+.34*open);
    const dz=crane?-.08-.45*away-.08*size:-.10-.58*away;
    const lift=crane?.85+.76*away-.2*size:.45+.08*open+.35*away-.30*size;
    const q=e.point(p.x+cos(a)*dx+sin(a)*dz,p.y-sin(a)*dx+cos(a)*dz);
    return {x:(q.x-x)/e.scale,y:(q.y-y)/e.scale-height*(p.lift+lift)};
  }
  function thrusters(g,e,r,x,y){
    const a=r.age,{end,hot,ink}=r.model,crane=r.faction==='union';
    const intensity=(1-ease((a-end+.24)/.21))*(.88+.12*sin(a*58));
    if(intensity<=0)return;
    for(const side of [-1,1]){
      const p=engine(e,r,x,y,side,a);
      let tail=p;
      for(let i=1;i<=5;i++){
        const s=i*.2,prev=engine(e,r,x,y,side,a-s*(crane?.08:.135));
        prev.y+=s*(crane?23:15);
        dash(g,tail.x,tail.y,prev.x,prev.y,7-5*s,ink,.60*intensity*(1-s));
        if(i<3)dash(g,tail.x,tail.y,prev.x,prev.y,3.6-4*s,hot,.95*intensity);
        tail=prev;
      }
      mist(g,p.x,p.y+2,9,ink,.59*intensity);
      dash(g,p.x,p.y,p.x,p.y+2,3,hot,intensity);
    }
  }
  function petals(g,r){
    const k=clamp(r.age/.99),glow=ease(k/.3)*(1-ease((k-.63)/.37));
    for(let j=0;j<14;j++){
      const f=(j*.379+k*.7)%1,a=j*2.4+k*3.7;
      const ring=14+7*sin(PI*f);
      const x=ring*cos(a),y=-f*46+ring*.43*sin(a);
      dash(g,x,y,x-sin(a)*3,y-2.4,2,j%3?r.model.ink:r.model.hot,glow*sin(PI*f));
    }
    mist(g,0,-2,22,r.model.ink,glow*.55);
  }
  function descent(g,r,p){
    const t=clamp(r.age/r.model.touch),f=1-ease((t-.81)/.19);
    for(let j=0;j<7;j++){
      const x=sin(j*2.37)*15,y=-height*p.lift-18+cos(j*3.73)*6;
      const d=(10+15*t)*(.72+.28*sin(r.age*37+j));
      dash(g,x,y-5,x+2,y-5-d,j%2?2:1.2,j%3?'#ffe3a0':'#bb9aff',.78*f*t);
    }
  }

  function impact(g,e,r,d){
    // Dust picks up a little of the local ground colour. Use a fixed seed
    // per deployment, ballistic grit and fast horizontal dissipation.
    const dirt=['#e0c28d','#af8e76','#92b281','#9d8290'][Math.floor((e.stage-1)/5)]||'#c3ab95';
    const strength=r.faction==='monarch'?1.17:r.faction==='astra'?.77:1;
    const n=e.low?10:15,m=r.model;
    const shock=clamp(d/.33),ring=6+32*(1-(1-shock)**3)*strength;
    g.globalAlpha=.8*(1-shock)**2;g.strokeStyle=m.hot;g.lineWidth=2.6-2*shock;
    g.beginPath();g.ellipse(0,0,ring,ring*.54,0,0,PI);g.stroke();
    mist(g,0,-3,25,m.ink,.68*(1-shock)**3);
    for(let j=0;j<n;j++){
      const a=j*2.4+r.serial*.317;
      const t=clamp(d/(.4+.21*(.5+.5*sin(j*3.79))));
      const radius=(6+(1-(1-t)**3)*(18+8*sin(j*7.2))*strength);
      const x=cos(a)*radius,y=sin(a)*radius*.55,fade=(1-t)**1.7;
      if(!(j%2))mist(g,x,y-7*t,7+10*t,dirt,.72*fade);
      const lift=(9+3*cos(j*8.3))*4*t*(1-t);
      dash(g,x,y-lift,x+cos(a)*3,y-lift+2*t-1,j%3?1.5:2.3,j%4?m.hot:m.ink,fade);
    }
  }

  function draw(g,e,view,i){
    const book=books.get(view);
    if(!book?.units.size||e.reduced)return;
    for(const u of view.captains){
      const r=book.units.get(unitKey(u));
      if(!r||r.done||!u.live||u.hidden||!r.seen)continue;
      const p=i.poses.find(p=>p.member===-1&&p.serial===r.serial&&p.side===u.side&&p.id===u.id);
      if(!p)continue;
      r.shown=true;
      const mark=p.slotX||p.slotY?{...r,x:r.x+p.slotX,y:r.y+p.slotY}:r;
      const {x,y}=e.point(mark.x,mark.y),d=r.age-r.model.touch;
      if(d>=0&&!r.landed){
        r.landed=true;
        if(typeof audio==='function')audio('landing',u);
      }
      if(r.age>=r.model.cue&&!r.sounded){
        r.sounded=true;
        if(typeof audio==='function')audio(r.model.sound,u);
      }
      g.save();
      g.translate(x,y);g.scale(e.scale,e.scale);
      g.lineCap='round';
      if(d<0){
        const weight=ease(1+d/r.model.touch);
        g.globalAlpha=.10+.27*weight;g.fillStyle='#25252d';
        g.beginPath();g.ellipse(0,0,16-5*weight,8-2*weight,0,0,TAU);g.fill();
        if(r.faction==='monarch')descent(g,r,p);
      }
      if(r.faction==='union'||r.faction==='black_comet')thrusters(g,e,mark,x,y);
      else if(r.faction==='astra')petals(g,r);
      if(d>=0)impact(g,e,r,d);
      g.restore();
    }
  }
  return {begin,owns,hud,draw};
})();

;
// Only the root in board coordinates crosses the frame boundary. Unity
// samples its own skeletons and motion banks. Never read a queued command,
// private target, or the other seat's intended destination for facing.
;globalThis.CoriumNativePoses=(()=>{
  const history=new WeakMap(),rad=Math.PI/180,deg=1/rad;
  const clamp=t=>Math.min(1,Math.max(0,t));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  const heading=(x,y,fallback)=>Math.abs(x)+Math.abs(y)>.001?Math.atan2(x,y)*deg:fallback;
  const turn=(a,b,t)=>a+Math.atan2(Math.sin((b-a)*rad),Math.cos((b-a)*rad))*deg*t;
  function berth(view,side,environment){
    if(environment&&!environment.preview&&typeof TerritosWorld!=='undefined'){
      const hull=TerritosWorld.pose(environment,side);
      if(Number.isFinite(hull?.wx)&&Number.isFinite(hull?.wy))return {x:hull.wx,y:hull.wy};
    }
    const n=view.boardSize||10,mid=(n-1)*.5,site=view.site?.[side]??(side?2:0);
    return {x:site===1?n:site===3?-1:mid,y:site===0?n:site===2?-1:mid};
  }
  // Each launch has a fixed origin, even if the carrier leaves this berth.
  function arrive(p,origin,age,faction){
    const f=clamp(age/.58),arc=Math.sin(Math.PI*f),angle=p.yaw*rad;
    let lateral=0,ahead=0;
    p.scale=1;
    if(faction==='union'){
      const fall=f<.61?1-1.59*f*f:.408361*(1-(f-.61)/.39)**1.72;
      p.lift=1.68*fall;lateral=-.12*arc;ahead=-.51*(1-ease(f));
      p.roll=.15*Math.sin(f*Math.PI*2)*arc*deg;
    }else if(faction==='black_comet'){
      const remain=1-.87*ease(f*1.16)-.13*ease((f-.60)/.40);
      p.x+=(origin.x-p.x)*remain;p.y+=(origin.y-p.y)*remain;
      p.lift=.53*(arc+remain);lateral=.19*arc;
      p.roll=.21*Math.sin(f*Math.PI*2)*arc*deg;
    }else if(faction==='astra'){
      p.scale=Math.max(.001,ease((f-.30)/.43));
      p.lift=.19*(1-ease((f-.64)/.36));
    }else if(faction==='monarch')p.lift=1.67*(1-clamp(age/.38)**1.84);
    p.x+=lateral*Math.cos(angle)+ahead*Math.sin(angle);
    p.y+=ahead*Math.cos(angle)-lateral*Math.sin(angle);
  }
  const exits={union:[.22,1,.81,.61],black_comet:[.27,1,.86,.36],
    astra:[.24,.86,.18,.22],monarch:[.39,.98,.47,.42]};
  function depart(p,port,age,faction,reduced){
    const f=clamp(age/.58),[start,end,stow,arc]=exits[faction]||exits.union;
    const k=reduced?0:ease((f-start)/(end-start));
    p.x+=(port.x-p.x)*k;p.y+=(port.y-p.y)*k;
    p.lift=reduced?0:arc*Math.sin(Math.PI*f)+.16*k;
    p.scale=Math.max(.001,1-ease((f-stow)/(1-stow)));
  }
  function nearest(u,scene){
    let best=null,limit=Math.min(5,Math.max(1.55,u.rng||0)+.5)**2;
    for(const targets of [scene.captains,scene.troops]){
      if(!targets)continue;
      for(const v of targets){
        if(!valid(v)||v.side===u.side||v.live===false||(v.curhp??v.hp??1)<=0)continue;
        const d=(v.x-u.x)**2+(v.y-u.y)**2;
        if(d>.001&&d<limit){limit=d;best=v}
      }
    }
    return best;
  }
  return function nativePoses(view,time,air=0,reduced=false,environment){
    if(!view||!Number.isFinite(time))return [];
    const plan=view.phase==='command',effects=globalThis.CoriumEffects?.forScene(view);
    const age=e=>e==null?Infinity:effects?effects.age(e,time):time-(e.at??e);
    const tail=plan?(globalThis.CoriumPoseClock?.frame(view)??effects?.offset(view.elapsed)??0):0;
    const before=history.get(view);
    const prior=before&&time>=before.time&&(view.round??0)>=before.round?before:null;
    const dt=prior?Math.max(0,plan?air-prior.air:time-prior.time):0;
    const rows=[],next=new Map(),ports=[];
    const ingress=globalThis.CoriumIngress?.begin(view,time,air,reduced,environment);
    function add(u,exit){
      if(!valid(u)||!u.id||!exit&&u.live===false)return;
      const id=u.side+'/'+u.id,last=prior?.actors.get(id);
      const serial=u.deployment??u.serial??last?.serial;
      if(!Number.isFinite(serial)||exit&&next.get(id)?.serial===serial)return;
      const prev=last?.serial===serial?last:null;
      const finish=exit==='death'?age(u):exit?age(u.boardAt):0;
      if(exit&&(finish<0||finish>=(exit==='death'?1.2:1.04)))return;
      const pos=exit||u.stepAt==null?u:CombatArt.position(u,time+tail);
      const faction=u.faction||view.teams?.[u.side];
      const port=ports[u.side]??=berth(view,u.side,environment),landing=time-(u.entryAt??-10);
      const origin=prev&&prev.entry===u.entryAt?prev.origin:port;
      const outbound=heading(u.x-origin.x,u.y-origin.y,u.side?0:180);
      const p={side:u.side,id:u.id,serial,member:-1,x:pos.x,y:pos.y,
        yaw:prev?.yaw??outbound,lift:0,roll:0,scale:0,contact:1};
      const state={serial,origin,entry:u.entryAt,yaw:p.yaw};
      if(!exit)ingress?.(u,p,origin,outbound,faction);
      if(exit==='death'){
        p.contact=1-ease((finish-.87)/.33);
      }else if(exit){
        depart(p,port,finish,u.recalledAt===u.boardAt?'astra':faction,reduced);
        p.contact=p.scale;
      }else if(!p.ingress&&!plan&&!u.awaitLaunch&&landing>=0&&landing<.58&&u.stepAt==null&&!u.strike&&!u.impact){
        p.yaw=outbound;
        if(reduced)p.scale=1;
        else arrive(p,origin,landing,faction);
        p.contact=p.scale;
      }else if(!(p.ingress>0)){
        // A committed attack takes the aim exactly on contact. Before
        // that, interpolate from one latched angle across the plant.
        const strike=u.strike,wind=u.windup,ago=age(strike);
        const winding=!plan&&wind&&wind.at>(strike?.at??-1)&&time>=wind.at&&
          time-wind.at<(wind.duration??.18)+.05;
        const firing=ago>=0&&ago<.45&&!(pos.moving&&u.stepAt>strike.at);
        const cue=view.skillCues?.findLast(c=>c?.phase==='release'&&c.side===u.side&&
          c.caster===serial&&c.effect!=='trap'&&valid(c)&&c.at<=time&&age(c)<.32&&
          (!firing||c.at>=strike.at)&&(!winding||c.at>=wind.at)&&(c.src?.x!==c.x||c.src?.y!==c.y));
        const aim=cue||(winding?wind:firing?strike:null);
        let target=p.yaw,hold=false;
        if(aim){
          target=heading((aim.tx??aim.x)-pos.x,(aim.ty??aim.y)-pos.y,p.yaw);
          if(winding&&aim===wind){
            state.pivotAt=wind.at;
            state.from=prev?.pivotAt===wind.at?prev.from:p.yaw;
            const span=Math.min(.15,.78*Math.max(.001,wind.duration??.18));
            target=turn(state.from,target,ease((time-wind.at)/span));
          }
        }else if(pos.moving){
          target=heading(u.x-u.sx,u.y-u.sy,p.yaw);
          state.stepAt=u.stepAt;
          state.from=prev?.stepAt===u.stepAt?prev.from:p.yaw;
          target=turn(state.from,target,ease((pos.progress??1)/.32));
        }else if(!plan&&!u.awaitLaunch&&landing>=1.26){
          const v=nearest(u,view);
          if(v)target=heading(v.x-pos.x,v.y-pos.y,p.yaw);
          hold=true;
        }
        p.yaw=prev&&(view.pause||dt===0&&prior.plan===plan)?prev.yaw:
          hold&&prev&&!reduced&&dt<.25?turn(prev.yaw,target,1-Math.exp(-dt*14)):target;
      }
      state.yaw=p.yaw;
      if(!exit||!next.has(id))next.set(id,state);
      rows.push(p);
    }
    for(const u of view.captains||[])add(u,null);
    for(const u of view.boarders||[])add(u,'retreat');
    for(const u of view.fallen||[])add(u,'death');
    history.set(view,{time,air,actors:next,plan,round:view.round??0});
    return rows;
  };
})();

;
// Unity owns the camera, world, models, lighting, animation and depth buffer.
// This adapter only positions HTML hit targets and draws the 2D command HUD.
;globalThis.CoriumStage=(()=>{
  const {sin,cos,PI,max,min,abs,hypot}=Math,rad=PI/180;
  const unitHeight=42*Math.SQRT2*Math.sqrt(1-(23/42)**2);
  const slots=[[],[[.246,.246],[-.251,.135],[.181,-.249]],[[-.246,.110],[.246,-.110]],[[0,0]]];
  const extent={union:[3.05,1.733,1.242],black_comet:[3.096,1.387,1.793],astra:[3.02,1.13,1.048],monarch:[3.18,2.096,.719]};
  const cache=new WeakMap();
  const beds=new WeakMap();
  let last,failed='',sequence=0;
  // Match Battlefield.Height on the native field. The parent samples the
  // same 97×97 bed for health bars, hit targets, muzzle and impact anchors.
  // Only height is returned in CSS pixels at scale 1. The picking plane
  // stays flat through zoom, pan, carrier travel and fractional orbit.
  function surface(stage,size=10){
    if(size!==10)return null;
    const bed=globalThis.document?.getElementById('corium-match')?.contentWindow?.coriumTerrainBed;
    if(!bed||bed.stage!==stage||bed.samples!==97||bed.heights?.length!==97*97)return null;
    if(beds.has(bed))return beds.get(bed);
    const q=bed.heights,n=bed.samples;
    const ease=t=>{t=max(0,min(1,(t-.15)/.7));return t*t*(3-2*t)};
    function standingHeight(x,y){
      if(!(x>-.5&&y>-.5&&x<9.5&&y<9.5))return 0;
      const u=(x+.5)*9.6,v=(y+.5)*9.6;
      if(stage<=5){
        const a=u/12-.5,b=v/12-.5;
        if(a<=0||b<=0||a>=7||b>=7)return 0;
        const i=Math.floor(a),j=Math.floor(b),k=6+12*i+(6+12*j)*n,next=k+12*n;
        const fx=ease(a-i),fy=ease(b-j);
        return unitHeight*((q[k]*(1-fx)+q[k+12]*fx)*(1-fy)+(q[next]*(1-fx)+q[next+12]*fx)*fy);
      }
      const i=min(n-2,Math.floor(u)),j=min(n-2,Math.floor(v)),a=u-i,b=v-j,k=j*n+i;
      return unitHeight*(a+b<=1?(1-a-b)*q[k]+a*q[k+1]+b*q[k+n]:
        (a+b-1)*q[k+n+1]+(1-a)*q[k+n]+(1-b)*q[k+1]);
    }
    const data={standingHeight,tileHeight:()=>0};
    beds.set(bed,data);
    return data;
  }
  function hull(points){
    const sorted=points.slice().sort((a,b)=>a.x-b.x||a.y-b.y);
    function half(list){
      const path=[];
      for(const p of list){
        while(path.length>=2){
          const b=path.at(-1),a=path.at(-2);
          if((b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)>1e-7)break;
          path.pop();
        }
        path.push(p);
      }
      path.pop();return path;
    }
    return [...half(sorted),...half(sorted.reverse())];
  }
  function carrierVisual(e,side,p){
    if(e.preview||!e.state)return p;
    let row=cache.get(e);
    if(!row)cache.set(e,row=[]);
    if(row[side])return row[side];
    const faction=e.state.teams[side],mid=((e.boardSize||10)-1)*.5;
    const [length,width,height]=extent[faction]||extent.union;
    const nx=p.wx-mid,nz=p.wy-mid,l=hypot(nx,nz)||1;
    const a=Math.atan2(nx,nz)+PI/2,c=cos(a),s=sin(a),turn=(e.rotation||0)*PI/2;
    const origin=e.plane(p.wx,p.wy),offset=(p.x-origin.x)/(84*e.scale);
    const fall=e.state.carrierHP?.[side]<=0?min(1,max(0,(e.time-e.state.elapsed)/1.15)):0;
    const lift=max(.39,(origin.y-p.y)/e.scale/unitHeight-min(height*.5,e.stage>5?.45:.18))+
      (p.lift||0)/unitHeight+(e.reduced?0:.024*sin(1.62*e.time+side))-.48*fall;
    const startX=nx+offset*(cos(turn)+sin(turn)),startZ=nz+offset*(sin(turn)-cos(turn));
    const gap=(e.boardSize||10)*.5+.12;
    const ground=[],screen=[];
    let pushX=0,pushZ=0;
    for(const along of [-.49,.49])for(const across of [-.48,.48])for(const top of [0,.78]){
      const dx=along*length*s+across*width*c,dz=along*length*c-across*width*s;
      const drop=-(lift+top*height)*unitHeight/46;
      const x=startX+dx+drop*(cos(turn)-sin(turn)),z=startZ+dz+drop*(cos(turn)+sin(turn));
      ground.push({x,z});
      pushX=max(pushX,gap-x*Math.sign(nx));
      pushZ=max(pushZ,gap-z*Math.sign(nz));
    }
    const push=min(abs(nx)<.001?Infinity:pushX*l/abs(nx),abs(nz)<.001?Infinity:pushZ*l/abs(nz));
    const x=startX+nx*push/l,z=startZ+nz*push/l;
    for(const v of ground){
      v.x+=x-startX;v.z+=z-startZ;
      screen.push(e.plane(v.x+mid,v.z+mid));
    }
    const at=e.plane(x+mid,z+mid);
    const clearance=max(min(...ground.map(v=>Math.sign(nx)*v.x)),min(...ground.map(v=>Math.sign(nz)*v.z)))-(e.boardSize||10)*.5;
    const visual={x,y:lift,z,hull:hull(screen),scale:faction==='black_comet'?1.2:1,
      rotation:[fall*.22,a,p.roll||0],clearance,push,footprint:ground,side,faction};
    return row[side]={...p,x:at.x,y:at.y-(lift+height*.32)*unitHeight*e.scale,
      wx:x+mid,wy:z+mid,logicalWx:p.wx,logicalWy:p.wy,visual};
  }
  function carrierHit(p,x,y){
    const h=p?.visual?.hull;
    return !!h?.length&&h.every((a,j)=>{const b=h[(j+1)%h.length];return (b.x-a.x)*(y-a.y)>=(b.y-a.y)*(x-a.x)-.001});
  }
  // An elite can share a berth with its own miners. Give the two silhouettes
  // opposite sides of the projected cell. Work from displayed centres so the
  // wedge opens during approach and closes gradually on the first stride.
  // No commands, logical coordinates, reservations or target cells are moved.
  function makeRoom(i,e,view,t,list){
    const crews=new Map();
    if(e.preview||!view.troops.length||!view.captains.length)return crews;
    const turn=(e.rotation||0)*PI/2,c=cos(turn),s=sin(turn);
    const nx=c+s,ny=s-c;
    for(const u of view.captains){
      if(!u.live||u.hidden)continue;
      const pose=list.find(v=>v.member===-1&&v.side===u.side&&v.id===u.id);
      if(!pose)continue;
      const at=pose.ingress>0?u:pose;
      let strongest=0;
      for(const crew of view.troops){
        if(!(crew.hp>0)||crew.hidden||crew.side!==u.side||!Number.isFinite(crew.serial??crew.lane))continue;
        const centre=CombatArt.position(crew,t);
        const distance=hypot(centre.x-at.x,centre.y-at.y);
        if(!(distance<.82))continue;
        const k=min(1,(.82-distance)/.76),weight=k*k*(3-2*k);
        strongest=max(strongest,weight);
        // Keep every boot centre inside the original cell at rest, even
        // with the camera half way between two cardinal directions.
        const f=pose.ingress>0?min(1,pose.ingress/.24):1;
        const spread=weight*f*f*(3-2*f);
        if(spread>(crews.get(crew)?.spread??0)){
          const shift=(u.side?1:-1)*min(.214,.233/max(abs(nx),abs(ny)))*spread;
          crews.set(crew,{spread,x:centre.x+nx*shift,y:centre.y+ny*shift});
        }
      }
      if(strongest>0){
        const shift=(u.side?-1:1)*.315*strongest;
        pose.slotX=nx*shift;pose.slotY=ny*shift;
        pose.x+=pose.slotX;pose.y+=pose.slotY;
      }
    }
    if(crews.size)i.crewOffsets=Array.from(crews,([u,p])=>({
      side:u.side,serial:u.serial??u.lane,x:p.x,y:p.y
    }));
    return crews;
  }
  function poses(i,e,view,t,air){
    const list=CoriumNativePoses(view,t,air,e.reduced,e);
    i.crewOffsets=undefined;
    const crews=makeRoom(i,e,view,t,list);
    if(!e.preview)for(const side of [0,1]){
      const p=TerritosWorld.pose(e,side),v=p.visual;
      if(v)list.push({side,serial:0,member:-2,x:p.wx,y:p.wy,
        lift:v.y,yaw:v.rotation[1]/rad,pitch:v.rotation[0]/rad,roll:v.rotation[2]/rad});
    }
    i.contacts=list.slice();i.members=new Map();i.hud=new Map();
    for(const u of [...view.captains,...view.troops]){
      if(u.id?!u.live:!(u.hp>0))continue;
      const pos=u.id?list.find(v=>v.side===u.side&&v.id===u.id):crews.get(u)||CombatArt.position(u,t);
      if(!pos)continue;
      const pt=e.point(pos.x,pos.y),scale=e.scale;
      const foot=pt.y-(u.id?pos.lift||0:0)*unitHeight*scale;
      const top=foot-(u.id?(u.faction==='astra'?52:45):[0,45,59,69][u.tier||1])*scale;
      const width=(u.id?28:15)*scale,height=max(2.1,3*scale);
      const icons=[];
      if(u.id&&view.squadIds?.[u.side]?.[0]===u.id)
        icons.push({text:'♛',size:13*scale,color:'#ffdc82',x:pt.x-7*scale,y:top-10*scale});
      if(u.id&&!u.side&&view.phase==='command'&&u.commands?.length)
        icons.push({text:'✓',size:12*scale,color:'#88ffe4',x:pt.x+7*scale,y:top-10*scale});
      const bar={x:pt.x-width/2,y:top,width,height};
      const body={left:pt.x-15*scale,right:pt.x+15*scale,top:top+height+1,bottom:foot+3*scale};
      i.hud.set(u,{bar,body,rect:body,x:pt.x,headY:body.top+5*scale,headRadius:5*scale,icons});
      if(u.id&&pos.ingress)i.hud.get(u).ingressAlpha=globalThis.CoriumIngress?.hud(view,u);
      if(u.id)continue;
      // Native member transforms own gait, recoil, death, and support.
      // Only the projected squad formation is needed for HUD selection.
      const dots=[];
      for(const m of u.members||[{hp:u.hp,index:0}]){
        if(!(m?.hp>0))continue;
        const o=slots[u.tier||1]?.[m.index]||[0,0],sign=u.side?-1:1;
        const x=pos.x+sign*o[0],y=pos.y+sign*o[1];
        dots.push({...e.point(x,y),index:m.index});
        i.contacts.push({side:u.side,serial:u.serial,member:m.index,x,y,scale:1,lift:0});
      }
      i.members.set(u,dots);
    }
    i.poses=list;return list;
  }
  const surfaceAPI={
    modeFor:()=>true,resolveRotation:(_,r)=>r,surface,
    regularGrid(point,unproject,size){
      const tileOutline=(x,y)=>[point(x-.5,y-.5),point(x+.5,y-.5),point(x+.5,y+.5),point(x-.5,y+.5)];
      return {tileOutline,segments:(x,y)=>{const a=tileOutline(x,y);return a.map((p,j)=>[p,a[(j+1)%4]])},
        pick:(x,y)=>{const p=unproject(x,y),u=Math.round(p.x),v=Math.round(p.y);
          return u>=0&&v>=0&&u<size&&v<size?{x:u,y:v}:{x:-1,y:-1}}};
    }
  };
  function begin(input,w,h,ratio,e,view,t,showcase,shots){
    if(!input||!view||!(w>0&&h>0))return null;
    const g=input.getContext('2d',{alpha:true});if(!g)return null;
    if(input.width!==Math.round(w*ratio))input.width=Math.round(w*ratio);
    if(input.height!==Math.round(h*ratio))input.height=Math.round(h*ratio);
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
    const i=last={canvas:input,input,w,h,e,view,active:false,stagePresented:false,frames:++sequence};
    try{
      if(!e.plane)e={...e,plane:e.gridPoint||e.point};
      // Skill exhibits supply a standalone, flat projection. Their grid
      // still uses that projection while bodies share the terrain datum.
      if(e.preview&&!e.surface){
        const bed=surface(e.stage,e.boardSize),plane=e.plane;
        if(bed)e={...e,surface:bed,point:(x,y)=>{
          const p=plane(x,y);return {x:p.x,y:p.y-bed.standingHeight(x,y)*e.scale};
        }};
      }
      i.e=e;
      if(!window.CoriumPaintStage(i,e,view,t,w,h))return null;
      i.active=true;i.stagePresented=true;
      if(!e.preview&&!showcase){
        const mode=e.gridMode==='targeting'?'targeting':view.phase==='action'?'action':'idle';
        window.CoriumStraightGrid(g,e,{mode,outer:.23,inner:mode==='targeting'?.14:.042});
      }
      if(!e.preview&&!showcase)globalThis.CoriumIngress?.draw(g,e,view,i);
      globalThis.CoriumSkillFX?.draw(g,e,view,t,shots,i);
      if(!e.preview&&!showcase)globalThis.CoriumSquadInspector?.frame(i,e,view,g);
      return g;
    }catch(err){
      if(!failed)console.error('Unity presentation',err);
      failed=err.message||String(err);return null;
    }
  }
  // Destination rings stay on the tactical plane, including a fractional
  // orbit. Only local plans enter this lookup. No duplicate 3D body is made.
  function destination(g,p,scale,u,focused){
    if(!last||u.side||!u.live)return;
    const r=15*scale;
    const ring=last.destinations??=new Map();
    ring.set(u,{x:p.x,y:p.y,r});
    g.save();g.translate(p.x,p.y);
    g.scale(scale,scale);
    const edge=focused?'#e7ff9a':'#8ef9e6';
    g.fillStyle='rgba(9,36,46,.75)';g.strokeStyle=edge;g.lineWidth=1.55;
    g.beginPath();g.ellipse(0,0,15,8,0,0,2*PI);g.fill();g.stroke();
    g.beginPath();g.moveTo(-5,0);g.lineTo(-1,3.2);g.lineTo(6,-3);g.lineWidth=2.25;g.stroke();
    g.restore();
  }
  function ghostHit(x,y,owners){
    let best=null,d=Infinity;
    for(const u of owners){
      const p=last?.destinations?.get(u);
      if(!p||u.side||!u.live)continue;
      const r=hypot(x-p.x,(y-p.y)*1.6);
      if(r<d&&r<=max(12,p.r)){best=u;d=r}
    }
    return best;
  }
  function bodyHit(canvas,view,x,y){
    if(last?.input!==canvas||last.view!==view||!last.active)return null;
    let best=null,depth=-Infinity;
    for(const u of view.captains){
      const h=last.hud.get(u);
      if(!h||!u.live||h.body.bottom<=depth)continue;
      const m=h.headRadius*1.35,at=min(h.body.bottom-m,max(h.headY,y));
      if(hypot(x-h.x,y-at)<=m){depth=h.body.bottom;best=u}
    }
    return best;
  }
  function release(input){if(!input||last?.input===input){window.CoriumReleaseStage?.();last=null;failed=''}}
  function fieldAvailability(input,s){
    if(failed||window.CoriumStageError?.(s))return 'failed';
    if(last?.view!==s||last.input!==input)return 'ready';
    if(last.active)return 'painted';
    return window.CoriumStageWait?.(s)==='pending'?'loading':'ready';
  }
  function state(){
    const w=document.getElementById('corium-match')?.contentWindow;
    const err=failed||w?.coriumStageFailed||window.CoriumStageError?.(last?.view);
    return {mode:err?'failed':'unity',loadState:err?'failed':'ready',reason:failed,frames:last?.frames||0,
      stage:last?.e.stage,boardSize:last?.e.boardSize,externalElites:{},loaded:w?.coriumLoaded,expected:w?.coriumExpected};
  }
  function actorInfo(){
    if(!last?.active)return [];
    return [...last.hud.keys()].map(u=>({id:u.id,side:u.side,role:u.role,visible:true,awaitingExternal:false}));
  }
  queueMicrotask(()=>globalThis.dispatchEvent(new Event('corium-unity-ready')));
  return {poses,begin,state,destination,ghostHit,bodyHit,actorInfo,surfaceAPI,carrierVisual,carrierHit,fieldAvailability,release,
    graphicsFailure:()=>!!failed,dispose:()=>release(),retryField:()=>release(),
    gridInfo:()=>last&&({columns:10,rows:10,cells:100,overlaySegments:22}),
    projected:(x,y,z=0)=>{if(!last)return null;const p=last.e.plane(x,y);
      return {x:p.x,y:p.y-z*last.e.scale*unitHeight}},
    unitHud:u=>last?.hud?.get(u)??null,
    unitHudInfo:()=>[...(last?.hud||[])].map(([u,h])=>({id:u.id,side:u.side,...h}))};
})();

;
// The existing account application owns every screen, order and save.
// Only its board is presented by Unity. The board never captures a pointer.
(()=>{
  'use strict';
  const query=new URLSearchParams(location.search);
  let wantsRoom=query.get('mode')==='friends'&&!location.hash;
  const activeBuild='75770bec3482bb1529';
  const capable='yes'==='yes';
  const doc=document.documentElement;
  // Keep compatibility mode for this match only. A later sortie may have
  // a healthy WebGL context. Never start a new player on every failed frame.
  let failed=new WeakSet();
  let frame=null, board=null, active=false, sample=null, onlinePreview=false;
  let lastPaint=0, stopTimer, preload=false;
  // The command application owns the sole WebGL slot. Book and treasury
  // srcdocs register their *outer* frame here, as does the dossier. A stage
  // never waits for an old preview's next IntersectionObserver notification.
  const preview=!!globalThis.CORIUM_SKILL_PREVIEW;
  const players=preview?parent.CoriumPlayers:(window.CoriumPlayers=playerOwner());
  function playerOwner(){
    const views=new Set();
    let showing=null,closing=0,watch;
    function deactivate(){
      const old=showing;
      showing=null;
      if(old)old.change(false);
    }
    function refresh(){
      const main=document.getElementById?.('main');
      const blocked=document.hidden||main?.classList.contains('hide');
      const modal=document.querySelector?.('dialog[open]');
      let next=null;
      for(const item of views){
        if(!item.node.isConnected){item.remove();continue}
        if(!blocked&&item.inView&&item.media?.matches!==false&&
           (!modal||modal.contains(item.node)))next=item;
      }
      if(showing===next)return;
      deactivate();
      if(!next||closing)return;
      // Going to the menu can leave a warm board for up to a second.
      if(frame)stop();
      if(closing||!views.has(next))return;
      showing=next;
      next.change(true);
    }
    function observe(node,change,media){
      const item={node,change,media,inView:typeof IntersectionObserver==='undefined'};
      const observer=item.inView?null:new IntersectionObserver(([entry])=>{
        item.inView=entry.isIntersecting;
        refresh();
      });
      item.remove=()=>{
        if(!views.delete(item))return;
        observer?.disconnect();
        media?.removeEventListener('change',refresh);
        if(showing===item)deactivate();
        if(!views.size){
          watch?.disconnect();watch=null;
          document.removeEventListener('visibilitychange',refresh);
        }
        queueMicrotask(refresh);
      };
      if(!views.size){
        document.addEventListener('visibilitychange',refresh);
        watch=new MutationObserver(refresh);
        watch.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','open','hidden']});
      }
      views.add(item);
      media?.addEventListener('change',refresh);
      observer?.observe(node);
      refresh();
      return item.remove;
    }
    function retire(child,container=child){
      if(!child)return;
      child.id='';
      child.style.opacity='0';
      let done;
      try{done=child.contentWindow?.CoriumQuit?.()}catch{}
      if(!done?.then||container.isConnected===false){container.remove();return}
      // Unity's Quit() finishes on the next engine tick. Keep the owning
      // document around for that tick but never trap someone on a lost GPU.
      closing++;
      let settled=false;
      function finish(){
        if(settled)return;
        settled=true;
        clearTimeout(timer);
        container.remove();
        closing--;
        refresh();
      }
      const timer=setTimeout(finish,850);
      done.then(finish,finish);
    }
    return {observe,retire,allowed:node=>showing?.node===node&&!closing,
      battle(){deactivate();return !closing}};
  }
  function stop(){
    clearTimeout(stopTimer);
    const old=frame;
    terrain=null;frame=null;active=false;sample=null;board=null;onlinePreview=false;delete doc.dataset.coriumStage;
    if(old)players.retire(old);
  }
  function fallback(){
    if(sample?.view)failed.add(sample.view);
    stop();
    doc.dataset.coriumStage='failed';
    return false;
  }
  function ready(child){
    return !!child?.CoriumStage&&!!child.CoriumGame&&child.coriumView==='battle'&&
      child.coriumExpected>0&&child.coriumLoaded===child.coriumExpected;
  }
  let terrain;
  function landscape(stage){
    if(typeof Image!=='function'||!(stage>=1&&stage<=20))return;
    const pic=new Image(),name=['coast','quarry','grove','core'][Math.floor((stage-1)/5)];
    pic.fetchPriority='high';
    pic.src='terrain-'+name+'.webp?rev='+activeBuild;
    const low=globalThis.CORIUM_VIEW?.quality==='low'||!!globalThis.navigator?.connection?.saveData;
    return {pic,stage,low,deadline:performance.now()+14000,air:0,contacts:CoriumContactField()};
  }
  // Three short-range pools of indirect light. Sample only public, confirmed
  // events; follow the same time and projectile delay as the foreground FX.
  // Each lamp is [x,z,1/r^2,gain,red,green,blue,rim fraction].
  function surfaceLamps(terrain,view,e,time,poses){
    if(!terrain)return;
    const dst=terrain.lamps??=new Float32Array(24);
    dst.fill(0);
    if(e.reduced||terrain.low||globalThis.CORIUM_VIEW?.particles===false)return;
    const clock=globalThis.CoriumEffects?.forScene(view);
    const age=c=>clock?clock.age(c,time):time-c.at;
    const limit=3;
    function spot(p,r,intensity,tone,wave){
      if(!p||p.hidden||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!(intensity>.009&&intensity<=1))return;
      const x=p.x-4.5,z=p.y-4.5;
      if(Math.abs(x)>5.5||Math.abs(z)>5.5)return;
      let place=0,weak=Infinity;
      for(let i=0;i<limit;i++){
        const k=8*i;
        if(dst[k+3]&&(dst[k]-x)**2+(dst[k+1]-z)**2<.0625){
          if(dst[k+3]>=intensity)return;
          place=k;break;
        }
        if(dst[k+3]<weak){weak=dst[k+3];place=k}
      }
      if(dst[place+3]>=intensity)return;
      dst[place]=x;dst[place+1]=z;dst[place+2]=1/(r*r);dst[place+3]=intensity;
      dst[place+4]=(tone>>16)/255;dst[place+5]=((tone>>8)&255)/255;
      dst[place+6]=(tone&255)/255;dst[place+7]=wave;
    }
    function house(v){return v==='U'?0x61dcff:v==='B'?0xff6834:v==='A'?0x86ff98:0xffc056}
    for(const cue of view.skillCues||[]){
      if(!cue||cue.hidden||!/^P[UBAM]\d\d$/.test(cue.id)||!['release','impact'].includes(cue.phase))continue;
      const t=age(cue)/.448;
      if(!(t>=0&&t<1))continue;
      const tone=cue.glyph==='heal'?0x62ffb0:house(cue.id[1]);
      const spread=1-(1-t)**3;
      spot(cue,.88+.86*spread,.68*(1-t)**1.54,tone,spread);
      if(cue.points?.length)for(const pt of cue.points)spot(pt,.75+.46*spread,.37*(1-t)**2,tone,spread);
    }
    const contact=(hit,u,fallback,elapsed)=>{
      if(!hit||u.hidden||hit.loss===0||!(hit.loss>0||hit.amount>0||hit.protected)||hit.result==='miss'||hit.result==='evade')return;
      const spec=globalThis.CoriumChoreography?.[hit.weaponId];
      const take=spec?globalThis.CoriumAttackPose?.(hit.weaponId,hit.serial,hit.stroke||0):0;
      const kind=spec?.kinds?.[take]||spec?.kind;
      const t=elapsed-(kind==='lob'?.065:kind==='bow'||kind==='spell'?.045:0);
      const big=hit.result==='predicted',metal=hit.result==='blocked'||hit.result==='intercept';
      const q=t/(big?.355:metal?.264:.20);
      if(!(q>=0&&q<1))return;
      const where=Number.isFinite(hit.x)&&Number.isFinite(hit.y)?hit:Number.isFinite(fallback.x)?fallback:u;
      spot(where,(big?1.04:metal?.8:.64)*(.76+.48*q),
        (big?.56:metal?.28:hit.result==='graze'?.111:.257)*(1-q)**2,
        big?0xff6743:metal?0x74eaff:0xffc56e,0);
    };
    if(view.damageCues?.size&&view.damageCues.entries)for(const [u,c] of view.damageCues){
      if(!u||u.hidden||!c)continue;
      const elapsed=age(c);
      if(!(elapsed>=0&&elapsed<.46))continue;
      if(c.contacts)for(const key in c.contacts)contact(c.contacts[key],u,c,elapsed);
      else contact(u.impact?.at===c.at?u.impact:c,u,c,elapsed);
    }
    for(const group of [view.captains,view.troops])if(group)for(const u of group){
      if(!u||u.hidden||!u.impact||view.damageCues?.has?.(u)||u.impact.at<(u.entryAt??0))continue;
      contact(u.impact,u,u,age(u.impact));
    }
    for(const p of poses||[])if(p?.member===-1&&p.ingress>0&&p.shellRelease>=0&&p.shellRelease<1){
      const t=p.shellRelease,h=Math.max(0,p.lift||0);
      spot(p,.77+.47*t,.44*(1-t)/(1+5*h*h),house(p.id?.[0]),t);
    }
  }
  // The dock and grid are floor paint. Upload only the two PUBLIC occupied
  // sites, local selection mode and a four-bit mask of legal home cells.
  // During a voyage neither the old dock nor the destination is marked.
  function deckPaint(terrain,view,e){
    if(!terrain||e.preview||!view.site||typeof dockedSite!=='function')return;
    const home=dockedSite(view,0),away=dockedSite(view,1);
    const deck=terrain.deck??=new Float32Array(4);
    deck[0]=home==null?0:home+1;
    deck[1]=away==null?0:away+1;
    deck[2]=e.gridMode==='targeting'?3:view.phase==='action'?2:1;
    deck[3]=typeof popup!=='undefined'&&popup==='carrier'?1:0;
    if(typeof selectedTag!=='undefined'&&selectedTag){
      deck[3]=2;
      if(home!=null){
        const cells=border(home);
        for(let k=0;k<4;k++)if(deploymentCell(0,cells[k]))deck[3]+=1<<k;
      }
    }
  }
  function open(i){
    terrain=landscape(sample.view.stageId);
    if(terrain)terrain.mines=sample.view.mines;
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
    return w.CoriumGame.BindField(sample.view,sample.time,sample.camera,globalThis.CoriumEffects.forScene(sample.view));
  }
  globalThis.CoriumEffects=(function effectClock(){
  const clocks=new WeakMap();
  const elapsed=(event,time)=>event==null?Infinity:time-(event.at??event);
  const live={age:elapsed,offset:()=>0,stamp:t=>t,nativeClock:t=>t,
    cue:e=>e,scene:s=>s,unit:u=>u};
  function cycle(){
    let edge,extra=0,remote=false,command=false;
    const old=new WeakSet();
    function offset(event){
      const object=event!=null&&typeof event==='object';
      const at=object?event.at??event.friendAt:event;
      if(command&&object)old.add(event);
      if(at>edge)return 0;
      // Local damage can be reported on the very first frame of the next
      // action, at exactly the same clock as the last hit. Online snapshots
      // replace object identities, but keep their public event timestamps.
      return command||remote&&at===edge||!object||at<edge||old.has(event)?extra:0;
    }
    const stamp=at=>at==null?at:at-offset(at);
    const age=(event,time)=>elapsed(event,time)+offset(event);
    // BattleEffects.Present caches its line mesh and skips rebuilding it
    // when BattleFrame.clock is unchanged. Already emitted lines have
    // their own start time, so shifting subsequent actor cues is not enough.
    // The longest mark lives .67 s. Give that batch up to .7 s to finish.
    // On resume, converge over one second without rewinding the pool.
    function nativeClock(t){
      if(!(extra>0&&edge>0&&t>=edge))return t;
      return t+Math.min(.7,extra)*Math.max(0,1-(t-edge));
    }
    function cue(e){
      const shift=e&&offset(e);
      return shift?{...e,at:e.at-shift}:e;
    }
    function unit(u){
      if(!u)return u;
      const strike=cue(u.strike),impact=cue(u.impact),energyPulse=cue(u.energyPulse);
      if(!extra)return u;
      const v={...u,strike,impact,energyPulse};
      for(const k of ['fellAt','chippedAt','healedAt','evadedAt','boardAt'])if(u[k]!=null)v[k]=stamp(u[k]);
      if(u.members)v.members=u.members.map(unit);
      return v;
    }
    function casualty(b){
      if(!b)return b;
      // An earlier casualty can be halfway through its fall when the
      // last soldier goes down. Keep each death's original separation.
      const shown=cue(b),lastHit=cue(b.lastHit);
      if(!extra)return b;
      if(!b.members&&lastHit===b.lastHit)return shown;
      const v={...shown};
      if(lastHit)v.lastHit=lastHit;
      if(Array.isArray(b.members))v.members=b.members.map(unit);
      return v;
    }
    function scene(s,listsOnly=false){
      // Preserve unit identity for the renderer, the aura map and controls.
      // Only the short-lived draw lists have their timestamps rebased.
      // The iframe only consumes the public cue lists and must never walk
      // private, possibly getter-backed properties on the account graph.
      const v=extra?(listsOnly?{}:{...s}):s;
      for(const k of ['skillCues','passiveCues','ultimateCues','fallen','hullHits']){
        const a=s[k];
        if(!Array.isArray(a)||!a.length)continue;
        const shift=k==='fallen'?casualty:cue;
        if(extra)v[k]=a.map(shift);else a.forEach(shift);
      }
      return v;
    }
    const row={offset,stamp,age,cue,scene,unit,nativeClock,
      update(s){
        command=s.phase==='command';
        remote=s.matchMode==='friend'||s.matchMode==='duel';
        edge=s.elapsed;
        const span=typeof CFG==='undefined'?30:CFG.command;
        extra=Math.max(extra,Math.min(span,span-s.left));
      },
      resume(){command=false}
    };
    return row;
  }
  function forScene(s){
    if(!s||!Number.isFinite(s.elapsed)||!Number.isFinite(s.left)||globalThis.CORIUM_SKILL_PREVIEW)return live;
    let record=clocks.get(s);
    if(record&&(s.elapsed<record.edge||s.round<record.round)){clocks.delete(s);record=null}
    if(s.phase==='command'){
      if(!record||s.round!==record.round){
        record={clock:cycle(),edge:s.elapsed,round:s.round};
        clocks.set(s,record);
      }
      record.clock.update(s);
    }else if(record){
      // After all tails have also aged out on the action clock, drop the
      // wrapper. Never advance a weapon, voyage, skill cooldown or step.
      if(s.elapsed>record.edge+5){clocks.delete(s);return live}
      record.clock.resume();
    }
    return record?.clock||live;
  }
  return {forScene};
})();
  window.CoriumStageWait=view=>{
    if(!frame||active||sample?.view!==view)return null;
    const child=frame.contentWindow;
    if(child?.coriumStageFailed||ready(child))return 'paint';
    return onlinePreview?null:'pending';
  };
  window.CoriumAttachStage=w=>{
    if(!capable||!frame||w!==frame.contentWindow||!sample)return false;
    try{
      w.coriumFieldBed=terrain;
      return push(w);
    }catch{return fallback()}
  };
  window.CoriumStageError=s=>failed.has(s);
  window.CoriumReleaseStage=()=>{failed=new WeakSet();stop()};
  window.CoriumPaintStage=(i,e,view,time,w,h)=>{
    if(!capable||!view||failed.has(view)||(!e.preview&&(view!==state||i.input.id!=='stage'))||!w||!h)return false;
    try{
      if(board&&(board!==i.canvas||!e.preview&&sample?.view!==view))stop();
      if(!frame&&!(preview?players.allowed(frameElement):players.battle()))return false;
      const stamp=performance.now();
      if(terrain&&!view.pause&&!e.reduced&&!document.hidden)
        terrain.air+=Math.max(0,Math.min(100,stamp-lastPaint))*.001;
      lastPaint=stamp;
      const camera=CoriumStageCamera(e,w,h);
      camera.reduced=!!e.reduced;
      camera.authored=!!window.CoriumSkillFX?.active;
      camera.selected=typeof selection!=='undefined'&&selection?.id||'';
      camera.air=terrain?.air||0;camera.low=!!terrain?.low;
      camera.inspect=!!window.CoriumInspectJoints;camera.unityActor=true;
      camera.poses=globalThis.CoriumStage.poses(i,e,view,time,camera.air);
      if(i.crewOffsets)camera.crewOffsets=i.crewOffsets;
      sample={view,time,camera};
      if(!frame){open(i);camera.low=!!terrain?.low;}
      // Never sample queued orders or destination ghosts. Only the body
      // transforms about to be displayed and the currently surviving cover.
      deckPaint(terrain,view,e);
      surfaceLamps(terrain,view,e,time,camera.poses);
      terrain?.contacts.update(i.contacts,view.obstacles,view.mines);
      const child=frame.contentWindow;
      if(child.coriumStageFailed)return fallback();
      if(!child.CoriumStage||!child.CoriumGame)return false;
      
      if(!push(child))return fallback();
      // Never replace a responsive running board with loading placeholders.
      if(!active&&ready(child)){
        if(terrain&&!terrain.pic.complete&&lastPaint<terrain.deadline)return false;
        child.coriumFinishGround?.();
        if(child.coriumStageFailed)return fallback();
        clearTimeout(stopTimer);onlinePreview=false;active=true;frame.style.opacity='1';doc.dataset.coriumStage='unity';
      }
      e.groundMarks=!!(active&&terrain?.deck&&child.coriumDeckReady);
      return active;
    }catch(ex){console.warn('CORIUM field fallback',ex);return fallback()}
  };
  // Draw one continuous segment per edge on the logical plane. The terrain
  // still has height; its silhouettes cannot bend a legal move or grid line.
  window.CoriumStraightGrid=(ctx,e,style)=>{
    if(e.groundMarks)return;
    const size=e.boardSize||10;
    ctx.save();


    ctx.lineWidth=Math.max(.65,Math.min(1.12,e.scale*.82));
    const ink=e.stage>=16?'242,214,183':e.stage>=6?'27,22,35':'21,39,34';
    for(const rim of [false,true]){
      const contrast=style.mode==='action'?.048:style.mode==='idle'?.089:.03;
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
    if(preview)return;
    if(frame&&(!state||!board?.isConnected||(!document.hidden&&performance.now()-lastPaint>750&&
       !document.getElementById('main')?.classList.contains('hide')))){
      stop();
    }
    if(!frame&&!globalThis.CORIUM_SKILL_PREVIEW&&!state&&doc.dataset.coriumStage==='failed')delete doc.dataset.coriumStage;
    if(!window.FriendLink)return;
    if(wantsRoom&&FriendLink.available()&&!document.querySelector('#coriumBoot,dialog[open]')&&!FriendField.active()){
      wantsRoom=false;
      if(!FriendLink.room()&&!FriendLink.code()&&!document.querySelector('.friendLobby')){
        showMenu('stages');Expedition.friendsScreen();
      }
    }
    if(capable&&!frame&&!preload&&!navigator.connection?.saveData&&
       (FriendLink.room()?.seat!=null||document.getElementById('main')?.dataset.screen==='stages')){
      preload=true;
      for(const url of ["./unity-beta/r-22013cc2c5f874f454abe2d1236e45cf41cc4a42-52853306164/Build/Build-Web.data","./unity-beta/r-22013cc2c5f874f454abe2d1236e45cf41cc4a42-52853306164/Build/Build-Web.wasm"]){
        const link=document.createElement('link');link.rel='prefetch';link.as='fetch';link.href=url;
        link.crossOrigin='anonymous';document.head.append(link);
      }
    }
  }
  if(!preview)setInterval(maintain,330);
  addEventListener('pagehide',stop);
})();

// A single 64 KiB light mask, sampled by the ground before the tactical
// lines. The mask lives on the XZ plane, not on the rotating camera.
// Reuse the typed arrays and only rasterize a changed set of footprints.
function CoriumContactField(){
  const pixels=new Uint8Array(256*256),density=16;
  let seen=new Int32Array(256),index=0,count=-1,changed=false;
  const field={pixels,version:0,update};
  function remember(v){
    if(index===seen.length){
      const more=new Int32Array(index*2);more.set(seen);seen=more;
    }
    if(seen[index]!==v){changed=true;seen[index]=v}
    index++;
  }
  // Minor overlap darkens the penumbra. The umbra is bounded even when
  // several members cross a cell as a formation.
  function spot(x,y,width,length,sine,cosine,opacity){
    const r=Math.max(width,length)*density;
    const a=(x+3.5)*density-.5,b=(y+3.5)*density-.5;
    const i0=Math.max(0,Math.ceil(a-r)),i1=Math.min(255,Math.floor(a+r));
    const j0=Math.max(0,Math.ceil(b-r)),j1=Math.min(255,Math.floor(b+r));
    const ux=cosine/(density*width),uy=-sine/(density*width);
    const vx=sine/(density*length),vy=cosine/(density*length);
    for(let j=j0;j<=j1;j++){
      let u=(j-b)*uy+(i0-a)*ux,v=(j-b)*vy+(i0-a)*vx,offset=j*256+i0;
      for(let i=i0;i<=i1;i++,u+=ux,v+=vx,offset++){
        const m=1-u*u-v*v;
        if(m<=0)continue;
        const alpha=opacity*m*m;
        pixels[offset]+=Math.round((255-pixels[offset])*alpha);
      }
    }
  }
  function track(x,y,r,k){
    remember(Math.round(x*96));remember(Math.round(y*96));remember(r);remember(k);
  }
  // StageMotion uses scale=0 on an elite to keep its normal animated
  // transform. A crew member uses scale=0 for a fully collapsed body.
  // Use the same interpretation for cache invalidation and rasterization.
  function footprint(v){
    const scale=v.contact??(v.member===-1&&v.scale===0?1:v.scale??1);
    return Math.max(0,Math.min(1,scale));
  }
  function update(poses,cover,mines){
    index=0;changed=false;
    if(cover)for(const p of cover)track(p[0],p[1],0,1);
    if(mines)for(const p of mines)track(p[0],p[1],0,2);
    for(const v of poses){
      const hull=v.member===-2;
      track(v.x,v.y,hull?Math.round(v.yaw*2):Math.round((v.lift||0)*24),
        hull?-1:(v.member===-1?64:0)+Math.round(footprint(v)*30));
    }
    if(!changed&&index===count)return false;
    count=index;pixels.fill(0);
    if(cover)for(const p of cover){
      spot(p[0]+.17,p[1]-.11,.48,.77,.82,-.572,.61);
      spot(p[0],p[1],.44,.42,0,1,.85);
    }
    if(mines)for(let i=0;i<mines.length;i++){
      const p=mines[i],r=i===0?1.23:1;
      spot(p[0]+.13*r,p[1]-.09*r,.47*r,.68*r,.82,-.572,.54);
      spot(p[0],p[1],.39*r,.39*r,0,1,.84);
    }
    for(const v of poses){
      const x=v.x,y=v.y;
      if(v.member===-2){
        const theta=v.yaw*Math.PI/180;
        spot(x+.1,y-.09,.99,1.89,Math.sin(theta),Math.cos(theta),.84);
        continue;
      }
      const elite=v.member===-1,pressure=footprint(v)/
        (1+3.8*Math.max(0,v.lift||0));
      if(pressure<=.02)continue;
      const stride=elite?1:.67;
      spot(x+.205*stride,y-.143*stride,.29*stride,.59*stride,.82,-.572,.67*pressure);
      spot(x,y,.31*stride,.27*stride,0,1,.92*pressure);
    }
    field.version++;return true;
  }
  return field;
}

