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
