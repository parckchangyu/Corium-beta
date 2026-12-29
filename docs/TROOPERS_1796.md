# 트루퍼 제작 기록 · Three BETA 1.796

## 제작 기준

2026년 12월 29일 기준, 모든 병과는 테리토스의 SF 전장에 속한다. 각 세력의 체형, 도구, 이동 방식과 동력원이 작은 화면에서도 드러나야 한다. 같은 차체의 색상과 재질만 바꿔서 세력을 구분하지 않는다.

|세력|키컬러|소형에서 대형으로|이번 밸런스 초안|
|---|---|---|---|
|연합군|#59cce9|군복과 규격 장비를 갖춘 정규병에서 외골격, 임무별 군용 플랫폼으로|수호병 체력 12% 증가, 화력 사격 간격 8% 감소|
|블랙코멧|#e97e70|갑옷이 거의 없는 비정규군에서 손수레와 폐선의 부속을 고친 증기 장비로|돌격 이동 소요 시간 9% 감소, 제어 사격 간격 9% 감소, 수호 체력 6% 감소|
|아스트라|#a4e69d|식물과 공생하는 작은 동물에서 뿌리와 포자를 쓰는 대형 생물로|지원 체력 10% 증가, 수호 체력 6% 증가, 채굴 작업률 7% 증가|
|모나크|#e3cea0|작은 자율 로봇에서 추와 도르래, 쇠뇌를 쓰는 중세 공성기로|돌격 체력 6% 증가, 저격 사격 간격 8% 감소, 제어 이동 소요 시간 6% 감소|

수치는 해당 병과의 공통 기본값 대비 변화다. 세력별 일반 생산·강화 비용과 공통 이동, 공격, 지원 보정은 별도로 적용한다. 연합군의 인접 분대 협동, 아스트라의 현장 지원 보정은 교전 시점에 계산한다. 소형 화력 1기 기본 체력은 30, 공격력은 5다.

## 전투와 명령 · 1.798 반영

- 양쪽 모두 채굴 1개 분대로 시작한다. 코리움으로 병과별 보유 한도를 1 → 3 → 6 → 10분대로 늘리며 증원 비용은 70, 140, 240이다. 한도 확대와 생산은 각각 따로 명령한다.
- 각 분대는 소형 3기, 중형 2기, 대형 1기로 구성한다. 분대 간 재편은 없다. 규모 강화는 해당 병과 전체에 적용하며 각 분대의 체력 비율을 유지한다.
- 채굴 탭을 열면 세 광산을 바로 선택할 수 있다. 여러 광산을 선택하면 분대를 나누며 분대가 모자라면 마지막으로 선택한 곳부터 채운다. 전투 병과의 광산·캐리어 지정 명령은 친선전에서도 받지 않는다.
- 이동 탭에서 정박지 A~D의 현재 위치와 적 위치, 이동 가능 여부를 확인한다. 커맨드 중 인접한 빈 정박지를 누르면 이동을 예약하고, 예약지를 다시 누르면 취소한다.
- 액션 중에도 분대를 생산하거나 손패에서 엘리트를 출격시킬 수 있다. 분대는 즉시 가동한다. 이때 출격한 엘리트는 다음 커맨드까지 이동·공격·회피·스킬·철수를 할 수 없다.
- 수호·돌격·화력·제어·지원·저격 분대는 생산 직후부터 자동으로 움직인다. 양측 AI가 0.75초마다 전선을 재평가한다. 전방과 후방을 나누고, 채굴 분대와 엘리트에 접근한 적을 요격하며 지원 분대는 부상자를 치료한다. 남는 병력은 적 분대나 캐리어를 압박한다. 캐리어는 피격 시 사거리 안의 공격자에게 반격한다.
- 한 명의 적을 요격하러 보내는 분대는 최대 둘이다. 사거리 안에서 시작하는 자체 교전은 별개다. 이동 중 이미 아군 전투 분대 둘이 지나가는 칸은 우회하거나 기다린다. 기지 출격, 채굴, 정비 귀환에는 이 제한이 없다. 플레이어의 생산·강화·귀환·엘리트 명령은 AI가 대신 사용하지 않는다.
- 생산 탭에서 병과를 선택하고 귀환을 누르면 해당 병과의 체력이 50% 이하인 생존 분대만 돌아온다. 도착 후 초당 최대 체력의 1/8을 회복하며 빈 자리를 순서대로 복구한다. 정비 중에는 재분배에서 제외하고 완료 시 채굴 분대는 현재 선택된 광산으로 복귀하고 전투 분대는 새 임무를 맡는다. 일반적인 자원 반납은 정비를 시작하지 않는다.
- 전투 중 지원은 생존 병사의 부상만 치료한다. 전멸한 분대는 재생산한다. 전사한 엘리트는 해당 경기에서만 재출격이 금지된다. 살아서 철수한 엘리트는 다음 라운드부터 기존 출격 규칙을 따른다.
- 일반 캠페인과 친선전의 전장 20개는 모두 10×10이다. 중앙 대형 광산은 채굴 칸 두 곳, 양쪽 소형 광산은 한 곳씩을 제공한다. 두 소형 광산은 전장 중심을 기준으로 서로 180도 회전한 위치에 놓인다. 기존 지형 자산과 Blender 원본을 보존하고 런타임에 지역별 지면, 외곽, 높이, 채굴 접근 칸과 카메라를 재구성한다. 고정 좌표를 가르치는 일부 옛 수업은 8×8, 스킬 시연은 5×5를 유지한다. 분대 관련 수업은 새 전장을 쓴다.

## 아트 출처와 사용 범위

CORIUM의 기존 4개 세력과 사용자 제작 지시에 따라 OpenAI ImageGen으로 검은 배경에 소형·중형·대형을 함께 배치한 28장의 독자적인 전신 원화를 생성했다. 외부 캐릭터 모델, 유료 3D 변환, 외부 음원은 사용하지 않았다. 아래에는 모델 제작에 사용한 세력별 지시와 개체별 프롬프트를 기록한다.

- 무료 로컬 변환은 [TripoSR](https://github.com/VAST-AI-Research/TripoSR)와 [stabilityai/TripoSR](https://huggingface.co/stabilityai/TripoSR) 체크포인트를 사용했다. MIT 고지는 source-assets/three/squads/TripoSR-LICENSE.txt에 보존했다. 모델 가중치와 추론 환경은 게임에 포함하지 않는다.
- 각 2D 입력에서 별도의 3D 밀도장을 생성했다. 등가면 추출, 연결 성분 정리와 표면 평활화, 삼각형 감축, UV 전개 후 512×512 질감과 법선을 GLB에 저장했다. 원화 정면에서 보이지 않는 부분은 모델 추정이므로 가는 무기, 바퀴 사이와 후면의 형태는 원화보다 단순할 수 있다.
- GLB는 전장용 경량 모델이다. 실제 문양과 키컬러는 전장에서 기존 세력 레지스트리와 본부 문양으로 그린다. 원화와 독립 GLB의 도색은 근사치다. 전장 애니메이션은 실행 시 7개 뼈대를 부여하며 손상, 작업, 공격 및 이동 위상을 개체별로 관리한다. 구동 방식은 모델별로 기록한다.
- 배포 파일은 source-assets/three/squads/manifest.json의 세력, 병과, 단계별 해시로 검증한다. WebP는 해당 GLB의 실제 렌더다. 기존 엘리트 80기와 캐리어 원본은 변경하지 않는다.

## 원화 생성 지시

공통 화면 구성은 검은 배경, 서로 겹치지 않는 세 체형, 전신과 무기 끝까지 보이는 3/4 시점, SF 전략 게임용 미니어처 질감이다. 아래 순서는 소형, 중형, 대형이다.

### 연합군

Earth Union, a disciplined regular expeditionary military: medium dark blue steel (#143655/#225985) with dull silver edge wear against black graphite joints, precisely cyan #59cce9 twin solid downward-pointing chevron insignia in the center of a broad flat plate, a few tiny amber glass sensor lights; weathered layered naval breastplates and helmet with a dark closed face slit. No red, no rescue markings or white stripes. Strong squared bevels, rigorous purposeful kit.

**채굴**

1. Helmeted foot pioneer with chunky auger in one hand and compact ore rucksack.
2. Bipedal bucket-loader walker with spiraling drill arm, mounted ore bin and armored frontal window.
3. Huge rugged six-legged excavator with low balanced body, dual giant drilling arms and ore hopper.

**수호**

1. Shield infantry, an anonymous disciplined five-head-tall helmeted body with a separate thick tall tower shield with eye port held at its side, leaving the head, torso, both legs and boots visible.
2. Wide bipedal defensive walker, conspicuous angular armored central cockpit and massive reinforced shields on BOTH arms, legs with hydraulic muscles, protective reinforced feet, no external pilot.
3. Very broad flat heavily tracked armored landship with three linked vertical folding shields in a wall at its front, low command cupola above, flanks show tracks, no gun barrel.

**돌격**

1. Fast five-head-tall raider in light armor with short forward-hanging impact blade and boosters.
2. Two-legged sprinting lance walker with oversized pile-driver fists, boosters and raptor legs.
3. Giant charging armored quadrupedal siege beast with a heavy prow shaped like a ramming wedge and thrust nozzles.

**화력**

1. Five-head-tall helmeted gunner on foot with a chunky compact rotary machine gun at low ready.
2. Heavy two-legged gun walker with a large rotary gun for an arm and generous ammo box.
3. Low broad tracked landship with twin stubby thick autocannons, armored turret and visible ammunition containers.

**제어**

1. Five-head-tall armored disrupter soldier with compact electric trap projector and a round sensor coil.
2. Stocky two-legged field suppressor walker with big round interference emitters mounted atop both shoulders.
3. Massive four-legged siege walker with a large concave wave emitter dish set into a wide armored rim on its back.

**지원**

1. Five-head-tall armored repair engineer with a projector tool and large backpack fitted with two compact cylinders.
2. Ambulant biped support walker with two integrated rescue clamps and a pair of cylindrical field repair tanks.
3. Massive low tracked mobile worksite vehicle with two folded-up industrial service arms and cylindrical restoration canisters.

**저격**

1. Light scout soldier on foot bearing a long heavy scoped rifle across his body at low ready.
2. Slender tall biped precision walker with rangefinder mast and a large single long-barrel shoulder rifle.
3. Very wide four-legged sniper platform with broad low deck and a single massive long telescoping railgun on top, visible optical rangefinder.

### 블랙코멧

Black Comet: desperate irregular scavengers in a military SF war. Poor unarmored hungry humans with very visible distinct dirty faces, exposed thin limbs, rags, patched ripped red-brown worn cloth and frayed ropes. They steal and strip other peoples junk for their absurd homemade steampunk vehicles. Lots of oxidized brass piping, steam pressure dials, old worn leather, burnt wood, dull rust, faded #8e2c32 cloth with small coral #e97e70 comet-skull mark. Zero armor suits or tactical uniforms. Eccentric, asymmetric, rickety and worn-out, high-end diorama detail.

**채굴**

1. A hunched hollow-cheeked elderly ore prospector in a torn grey tank top, huge copper pickaxe and dented cooking pot pack
2. A barefoot female scrap miner at the handles of an old walking steam jackhammer with one iron flywheel
3. An overloaded coal cart on offset iron wheels, with exposed hand cranks, an improvised rusty steam engine and a big brass rock drill, crew standing on planks

**수호**

1. A skinny freckled man in a ripped red hood, torn sleeves and fingerless gloves, smudged face and bare legs, holding a torn off ROUND salvaged boiler hatch with a broken handle as his only protection
2. A ragged scavenger with his head visible behind a battered, lopsided, hand-pushed steam street barricade made from chained patchwork doors and a big exposed boiler on a rusty cart, bent shove plate at front
3. A ramshackle, much repaired multi-wheel roadster with a ridiculously tall wedge of scavenged crumpled plates, ship hull splinters and worn cow-catcher at front, two skinny hooded raiders perched in an open driver cage

**돌격**

1. Sprinting wild-haired hungry thief in shredded red trousers, wielding one chain and a sharpened spanner, little else
2. Goggle-wearing skinny outlaw spinning forward perched on improvised steam monowheel, beaten tin fender and a bent hook
3. Mad open rat rod racer, skull painted battered steam boiler jutting from hood, improvised giant front saw wheel and tiny hunched rider

**화력**

1. Lanky grubby raider with bald head, goggles pushed up, bare shoulders, belt of mismatched shells, one sawed-off brass scattergun
2. Desperate peasant in a torn undershirt crouched behind a hand-cranked pepperbox cannon mounted on an upturned rusty bicycle chassis with skinny tires
3. A patched junk raft on high eccentric wheels, fitted with a broadside of short salvaged mismatched ship cannons and twin smokestacks, haggard crew

**제어**

1. Ragged trapper with crooked nose, tangled red hair, ancient fishing net and bear trap
2. Goggled raider leaning out of a battered fishing skiff mounted on spring legs carrying enormous winch and tethered steam harpoon
3. Huge copper and wood wheeled electric dynamo topped with coils, loose coiled wire, ragged operator on ladder, a pair of resonating copper forks

**지원**

1. Weary woman field medic in a torn apron holding a stained tool satchel, cracked goggles, distressed hair
2. Emaciated tinker behind a rickety wheelbarrow of bubbling rusty tanks, pliers, scraps of cloth and discarded syringes
3. Open field hospital wagon, red shredded tent, wheeled kettle furnace, anglepoise crane with a brass repair clamp and coils of hose, makeshift cloth awning

**저격**

1. Grubby lone raider wrapped in a shredded red shawl with exposed face, squinting through a monocle, long homemade pipe hunting rifle braced at side
2. Frail scavenger balanced on narrow wooden scaffold stilts, brass telescope and a clumsy long musket at eye level
3. Tall crooked bucket crows nest with a leaning skinny rifleman manning a long salvaged harpoon cannon mounted on a walking tripod of boiler pipe legs

### 아스트라

Astra. Alien living biotechnology from a deep green forest planet. Bark, sinew, pale petrified bone exoskeleton, moss-green leaf canopy (#236452 and #459366), small branching mint #a4e69d antler badge and emerald glowing veins. Naturally grown living armament with crystalline sci-fi technology symbiotically embedded directly into the bark, very substantial woody limbs, slanted luminous eyes, no manmade machines, no humans.

**채굴**

1. Plump little burrowing star-nosed mole with spade hands, pebble teeth and a luminous seed pouch sprouting from its back.
2. Bristle-backed digging stag beetle with two huge forward curling antler jaws and swollen transparent abdomen filled with crystals.
3. A gigantic open pitcher-plant worm mouth rearing from a twisting mass of feeding tentacles, crown of mineral grinding teeth and enormous glowing hanging seed sacs.

**수호**

1. LOW quadrupedal armadillo-like seed guardian, round folded shoulders covered in leaf scales, small pointed face peeking from the shell, four tiny bark paws and curled tail. A shy defensive animal.
2. A broad boar-like six-legged PANGOLIN with a domed spine of layered enormous pine cone scales and a huge mantle of fanned bark across its face like a triceratops frill. A horizontally elongated charging silhouette.
3. MONUMENTAL upright walking ancient banyan tree golem with towering wide emerald bonsai canopy, fiercely expressive glowing knot face, two gigantic root fists hanging from long bent trunk arms to the ground and twisted intertwined roots forming a pair of powerful bipedal legs. A complete standing TREE with humanoid gesture, no manufactured parts.

**돌격**

1. Slender running thorn hare with oversized blade ears and tucked sickle feet.
2. Long leaping sap tiger with aloe blade ridges along the spine, razor foreclaws, forked streaming fern tail.
3. Massive explosive gnarled four-legged forest bison with forward-facing twisted cedar horns, mantle of thorn roses, enormous hunched shoulders and a low-slung forehead.

**화력**

1. Frilled poison frog with raised hollow bamboo tubes naturally sprouting from back.
2. Spiny reptilian living bombardier with a huge sack of bulging spore blisters and six organic bamboo vents facing forward.
3. Thick four-legged elephantine seed bombardier lumbering under a huge open lotus flower projecting clusters of huge seed pods from its center.

**제어**

1. Tiny bulbous floating jellyfish with mushroom cap, trailing tendrils knotting into barbed vines.
2. Striding long-legged spider orchid. A web of bioluminescent silk connects back spokes.
3. Rooted colossal carnivorous sundew blossom with radial coiling tendrils, many suction pads and a pulsing seed pearl pinned at its heart.

**지원**

1. Plump hovering seed fairy with two fan leaves propelling a round pod and fine root whiskers.
2. Orchid crane with an elongated curved neck, drooping white bell flowers and feathery folded wings, two knobby root ankles.
3. Majestic six-legged albino elk with cathedral antlers, hanging medicinal lantern fruits and moss beard.

**저격**

1. Praying mantis with long pointed head spike and narrow blade arms folded against the body.
2. Slender serpentine heron with narrow crystalline needle beak, two bent stalk legs and two vertical blooming crest plumes.
3. A coiled bark serpent leaning back like a bow with a single very long forward-facing spike projecting from between a fan of fleshy leaf sails.

### 모나크

Monarch: an autonomous kingdom of machines. ORIGINAL tiny endearing rounded mechanical service bots operating sophisticated medieval siege engines. No human beings. No humanoid knights. Visible intricate mechanical counterweights, exposed gear trains, spoked wheels, winches and arched royal plate armor. Delicate silver enamel #eae2db, graphite, champagne gold #e3cea0 crown insignia, a single amethyst lens. Medieval European siege technology merged with far-future robotics. Keep shapes chunky, believable, compact, a little whimsical.

**채굴**

1. Smooth brass-banded squat oval utility bot with tiny wheels and short chisel grabbers
2. Automated miniature medieval treadmill crane on wheels, large detailed spoked wheel and ore grabber, little domed eye
3. Giant gold and ivory counterbalanced mining derrick on an ornate medieval stone hauler carriage, enormous slung stone scoop and drop hammer

**수호**

1. Palm-sized stout rounded sentry bot whose porcelain oval head peeks over a round scalloped buckler, one lilac lens, two short rolling feet and two tiny hinged arms
2. A squat sentient medieval covered mantlet with a little domed robot popping up between silver crenellations, huge chevron doors flanking a golden eye, two spoked wheels
3. Majestic MOBILE SIEGE TOWER with crenellations, raised drawbridge, arched lattice windows, tall tiered royal hoardings, four exposed giant spoked iron wheels, a small eye robot on top

**돌격**

1. Short egg-shaped automaton like a heraldic ram with two golden curled horns, single horizontal optical slit, tiny spike and one rolling foot
2. Autonomous mechanical greyhound knight with a sharp low helm and streamlined spear on flank
3. Huge medieval BATTERING RAM swinging inside a sloped roof housing on six golden spoked wheels, front ends in a massive sculpted silver ram head

**화력**

1. Rotund little teapot-shaped automaton with one lilac lens, stubby bolt throwers on each side of porcelain shell, claw feet
2. Autonomous two-wheeled medieval catapult with a short raised spoon cup, lilac energy stone and cute pearl eye governor
3. Magnificent huge decorated royal TREBUCHET with visible counterweight, raised throwing beam, enormous gold-ribbed silver A frame and broad spoked wheels

**제어**

1. Tiny bobbing silver helmet drone with antenna cheeks and small gong hanging under oval shell
2. Ornamental bronze church bell with resonator strikers on four little mechanical crab feet, watchful lilac eye
3. Great mobile royal carillon. A stepped formation of five bells inside a tall mechanical belfry reinforced by flying buttresses on a levitating stone keel

**지원**

1. Pear-shaped helper robot with round eye, little repairs clamp hands, spool on its back and two little brass rollers
2. Medieval supply wagon with tiny egg robot driver and unfolding gold workbench wings and repair pliers
3. Moving siege engineers workshop with peaked roof and a cathedral-inspired mechanical water wheel powering a large suspended repair cradle on a golden gantry

**저격**

1. Tiny rounded spyglass squire with huge single lilac telescopic monocular aperture, squat three little tripod legs under bell body
2. Wheel-mounted arbalest with miniature aiming bot and long horizontal golden bow limbs
3. Enormous siege BALLISTA with double recurved gold bow arms, tension windlass and a single thick silver spear down its long middle rail
