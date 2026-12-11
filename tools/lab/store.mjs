import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync,existsSync,readdirSync,copyFileSync,renameSync,rmSync} from 'node:fs';
import path from 'node:path';
import {engineSignature,readEconomy} from './sim.mjs';

export const stats=['hp','atk','defense','spd','rng','mov','cost'];
const hard={hp:[1,20000],atk:[1,5000],defense:[0,.95],spd:[1,500],rng:[1,8],mov:[1,8],cost:[1,5000]};
export const digest=value=>createHash('sha256').update(value).digest('hex');
const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sorted(v[k])])):v;
export const fingerprint=v=>digest(JSON.stringify(sorted(v)));
export function check(ok,msg,status=400){if(!ok)throw Object.assign(new Error(msg),{status})}
export function json(file,fallback=null){try{return JSON.parse(readFileSync(file,'utf8'))}catch(e){if(e.code==='ENOENT')return fallback;throw e}}
export function catalog(source){
  const marker=/const\s+UNITS\s*=\s*/,m=marker.exec(source);
  check(m,'UNITS 원본 형식 오류');const a=m.index+m[0].length,b=source.indexOf('\n];',a);
  check(b>a,'UNITS 배열 끝을 찾을 수 없습니다.');
  return {units:JSON.parse(source.slice(a,b+2)),suffix:source.slice(b+3)};
}
export function archiveBuild(dist,root){
  const files=[];
  function walk(dir){for(const e of readdirSync(path.join(dist,dir),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
    const n=path.posix.join(dir,e.name);if(e.isDirectory())walk(n);else if(e.isFile())files.push(n);
  }}
  files.push('index.html');for(const name of ['assets','territos'])walk(name);
  const hashes=files.map(n=>[n,digest(readFileSync(path.join(dist,n)))]);
  const id=fingerprint(hashes),dir=path.join(root,'builds',id);
  if(!existsSync(dir)){
    const temp=dir+'-'+randomUUID();mkdirSync(temp,{recursive:true});
    try{for(const n of files){const target=path.join(temp,n);mkdirSync(path.dirname(target),{recursive:true});copyFileSync(path.join(dist,n),target)}
      for(const [n,hash] of hashes)check(digest(readFileSync(path.join(temp,n)))===hash,'빌드 캡처 중 파일이 변경됐습니다.',409);
      renameSync(temp,dir);
    }finally{rmSync(temp,{force:true,recursive:true})}
  }
  const engine=engineSignature(dir);
  return {id,dir,engine};
}
function defaults(units){
  return Object.fromEntries(units.map(u=>[u.id,Object.fromEntries(stats.map(k=>{
    const quantum=k==='defense'?.01:1,step=Math.max(quantum,k==='defense'?.02:Math.round(u[k]*.035));
    return [k,{locked:!['hp','atk'].includes(k),min:hard[k][0],max:hard[k][1],step,cap:Math.max(step,k==='defense'?.06:Math.round(u[k]*.12))}];
  }))]));
}
function sanitiseRule(stat,rule) {
  check(rule&&typeof rule.locked==='boolean','잠금 값을 확인하세요.');
  for(const k of ['min','max','step','cap'])check(Number.isFinite(rule[k])&&(stat==='defense'||Number.isInteger(stat==='atk'?rule[k]*2:rule[k])),'범위와 변경량에 유효한 숫자를 입력하세요.');
  check(rule.min>=hard[stat][0]&&rule.max<=hard[stat][1]&&rule.min<=rule.max&&rule.step>=0&&rule.cap>=0&&rule.step<=rule.cap,'최소·최대·1회·누적 범위를 확인하세요.');
  return {locked:rule.locked,min:rule.min,max:rule.max,step:rule.step,cap:rule.cap};
}
function validateChanges(base,anchor,units,rules) {
  check(Array.isArray(units)&&units.length===base.length,'유닛 수 불일치');
  const index=new Map(anchor.map(u=>[u.id,u]));
  for(let i=0;i<base.length;i++){
    const u=units[i],old=base[i];check(u?.id===old.id&&index.has(u.id),'유닛 ID 불일치');
    const fixed={...u};for(const k of stats)fixed[k]=old[k];
    check(fingerprint(fixed)===fingerprint(old),'세력·이름·스킬과 역할은 연구소 수정 대상에서 제외됩니다.');
    for(const k of stats){if(u[k]===old[k])continue;
      const r=rules[u.id][k],v=u[k];
      if(k==='cost')check(v%5===0,'소환 비용은 5단위로 입력하세요');
      check(!r.locked&&Number.isFinite(v)&&(k==='defense'||Number.isInteger(k==='atk'?v*2:v))&&v>=r.min&&v<=r.max&&Math.abs(v-old[k])<=r.step+1e-9&&Math.abs(v-index.get(u.id)[k])<=r.cap+1e-9,u.id+' '+k+' 잠금 또는 범위 초과');
    }
  }
}
export class LabStore {
  constructor(root,dist,external){
    this.root=root;mkdirSync(root,{recursive:true,mode:0o700});
    this.db=new DatabaseSync(path.join(root,'lab.sqlite'));this.db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=FULL;PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS snaps(id TEXT PRIMARY KEY,units TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS control(id INTEGER PRIMARY KEY,doc TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS history(n INTEGER PRIMARY KEY,at TEXT,kind TEXT,version TEXT,label TEXT);
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,spec TEXT,epoch INTEGER,created TEXT);
      CREATE TABLE IF NOT EXISTS releases(id TEXT PRIMARY KEY,doc TEXT);
    `);
    const columns=this.db.prepare("PRAGMA table_info(snaps)").all();
    if(!columns.some(c=>c.name==='economy'))this.db.exec('ALTER TABLE snaps ADD COLUMN economy TEXT');
    this.defaultEconomy=readEconomy(dist);
    this.build=archiveBuild(dist,root);this.external=external;
    const original=catalog(readFileSync(path.join(this.build.dir,'territos/captains.js'),'utf8')).units;
    const first=this.snap(original,this.defaultEconomy);
    this.design=units=>fingerprint(units.map(u=>Object.fromEntries(Object.entries(u).filter(([k])=>!stats.includes(k)))));
    this.designId=this.design(original);
    if(!this.db.prepare('SELECT id FROM control').get()){
      this.write({rev:1,epoch:1,lab:first,anchor:first,beta:first,build:this.build.id,engine:this.build.engine,
        public:null,validation:null,approval:null,operation:null,rules:defaults(original)});
      this.log('초기 BETA 스냅샷',first,'');
    }else this.transaction(()=>{
      const s=this.get();
      if(s.build!==this.build.id){
        if(s.operation){this.build={id:s.build,engine:s.engine,dir:path.join(root,'builds',s.build)};return}
        if(this.design(this.units(s.beta))!==this.designId){
          this.log('저장',s.lab,'이전 로스터 LAB · '+s.build.slice(0,8));
          this.log('이전 BETA',s.beta,s.build);
          s.beta=this.snap(original,this.economy(s.beta)||this.defaultEconomy);
          s.lab=this.snap(original,this.economy(s.lab)||this.defaultEconomy);
          s.anchor=s.lab;s.rules=defaults(original);
          this.log('로스터 교체',s.beta,this.build.id);
        }
        // Make shipped tuning selectable without replacing an operator's pinned trial or BETA.
        if(!this.db.prepare('SELECT 1 FROM history WHERE version=? LIMIT 1').get(first))
          this.log('저장',first,'빌드 기본 밸런스 · '+this.build.id.slice(0,8));
        s.build=this.build.id;s.engine=this.build.engine;s.validation=s.approval=null;s.epoch++;s.rev++;this.write(s);this.log('BETA 빌드 변경',s.beta,s.build);
      }
    });
  }
  transaction(fn){this.db.exec('BEGIN IMMEDIATE');try{const v=fn();this.db.exec('COMMIT');return v}catch(e){this.db.exec('ROLLBACK');throw e}}
  write(s){this.db.prepare('INSERT OR REPLACE INTO control VALUES(1,?)').run(JSON.stringify(s))}
  get(){return JSON.parse(this.db.prepare('SELECT doc FROM control WHERE id=1').get().doc)}
  economy(id){
    const row=this.db.prepare('SELECT economy FROM snaps WHERE id=?').get(id);
    check(row,'경제 스냅샷을 찾을 수 없습니다.',404);
    return row.economy?JSON.parse(row.economy):null;
  }
  snap(units,economy=null){
    const custom=economy?.factions?economy:economy&&fingerprint(economy)!==fingerprint(this.defaultEconomy)?economy:null;
    const id=fingerprint(custom?{units,economy:custom}:units);
    this.db.prepare('INSERT OR IGNORE INTO snaps(id,units,economy) VALUES(?,?,?)').run(id,JSON.stringify(units),custom?JSON.stringify(custom):null);
    return id;
  }
  units(id){const v=this.db.prepare('SELECT units FROM snaps WHERE id=?').get(id);check(v,'스냅샷을 찾을 수 없습니다.',404);return JSON.parse(v.units)}
  log(kind,version,label){this.db.prepare('INSERT INTO history(at,kind,version,label) VALUES(?,?,?,?)').run(new Date().toISOString(),kind,version,(label||'').slice(0,160))}
  change(rev,kind,fn){return this.transaction(()=>{const s=this.get();check(s.rev===rev,'다른 작업에서 버전이 변경됐습니다. 새로고침하세요.',409);check(!s.operation,'공개 배포 작업 처리 중',409);const v=fn(s);s.rev++;this.write(s);this.log(kind,s.lab,'');return v})}
  updateLab(s,units){validateChanges(this.units(s.lab),this.units(s.anchor),units,s.rules);s.lab=this.snap(units,this.economy(s.lab));s.epoch++}
  job(id){const row=this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id);check(row,'작업을 찾을 수 없습니다.',404);return {...row,spec:JSON.parse(row.spec)}}
  action(kind,p){
    return this.change(p.rev,kind,s=>{
      if(kind==='edit'){const u=this.units(s.lab),row=u.find(v=>v.id===p.id);check(row&&stats.includes(p.stat),'유닛/스탯 오류');row[p.stat]=p.value;this.updateLab(s,u)}
      else if(kind==='economy'){
        const e=p.economy,integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
        check(e&&integer(e.recruitCost,1,5000)&&Array.isArray(e.capacity)&&e.capacity.length===10&&
          e.capacity.every((n,i)=>integer(n,3,64)&&(!i||n>e.capacity[i-1]))&&
          Array.isArray(e.expansionCost)&&e.expansionCost.length===9&&e.expansionCost.every(n=>integer(n,1,5000)),
          '생산·강화 비용은 1~5,000, 수용량은 3~64 범위에서 레벨마다 증가해야 합니다.');
        const mineCrowdingPercent=e.mineCrowdingPercent??this.economy(s.lab)?.mineCrowdingPercent??this.defaultEconomy.mineCrowdingPercent;
        check(integer(mineCrowdingPercent,0,100),'채굴 소요 시간 증가율은 0~100%입니다.');
        const deliveryHealPercent=e.deliveryHealPercent??this.economy(s.lab)?.deliveryHealPercent??this.defaultEconomy.deliveryHealPercent;
        check(integer(deliveryHealPercent,0,100),'납품 회복률은 0~100%입니다.');
        const old=this.economy(s.lab),environment=e.environment??old?.environment??this.defaultEconomy.environment;
        const carrierHP=e.carrierHP??old?.carrierHP??this.defaultEconomy.carrierHP;
        if(this.defaultEconomy.environment){
          const {rockfall:r,vein:v,pulse:p}=environment||{};
          check(r&&v&&p&&[r,v,p].every(rule=>integer(rule.period,1,30))&&integer(r.count,1,7)&&integer(r.max,1,7)&&integer(r.hits??3,1,30)&&
            Number.isFinite(v.multiplier)&&v.multiplier>=1&&v.multiplier<=5&&integer(p.size,1,4)&&integer(p.damage,1,500)&&integer(carrierHP,100,20000),'환경 및 캐리어 설정 범위를 확인하세요');
        }
        const previousCombat=this.economy(s.lab)?.trooperCombat??this.defaultEconomy.trooperCombat;
        const trooperCombat={attackPercent:previousCombat.attackPercent??100,...(e.trooperCombat??previousCombat)};
        check(trooperCombat&&Object.keys(trooperCombat).length===4&&integer(trooperCombat.attackPercent,1,200)&&integer(trooperCombat.hpPerLevel,0,50)&&
          integer(trooperCombat.contactDamage,1,100)&&integer(trooperCombat.eliteDamageTakenPercent,25,250),'트루퍼 전투 수치 범위를 확인하세요.');
        const tactics=e.tactics??this.economy(s.lab)?.tactics??this.defaultEconomy.tactics;
        if(this.defaultEconomy.tactics){
          const ratios=['hit','predicted','graze','intercept','evade'];
          check(tactics&&Object.keys(tactics).length===7&&ratios.every(k=>Number.isFinite(tactics[k])&&tactics[k]>=0&&tactics[k]<=(k==='predicted'?2:1))&&integer(tactics.guardRange,1,3)&&integer(tactics.guardUses,1,3),'전술 피해는 0~100%, 엘리트 예측 피해는 0~200%, 경계 범위와 횟수는 1~3입니다.');
        }
        const rolePassives=e.rolePassives??this.economy(s.lab)?.rolePassives??this.defaultEconomy.rolePassives;
        if(this.defaultEconomy.rolePassives)check(rolePassives&&Object.keys(rolePassives).length===4&&
          ['sacrifice','splash','aid'].every(k=>Number.isFinite(rolePassives[k])&&rolePassives[k]>=0&&rolePassives[k]<=1)&&
          integer(rolePassives.suppression,0,3),'병과 비율은 0~100%, 제압 설정은 0(꺼짐) 또는 양수(켜짐, 기존 값 1~3)입니다.');
        const skillDefaults=this.defaultEconomy.skills;
        const skills=e.skills??this.economy(s.lab)?.skills??skillDefaults;
        if(skillDefaults){
          const bounds={range:[0,7],radius:[0,2],power:[0,3],duration:[0,12],castTime:[0,2],cooldownRounds:[1,12]};
          check(skills&&Object.keys(skills).length===Object.keys(skillDefaults).length,'스킬 ID 오류');
          for(const [id,base] of Object.entries(skillDefaults)){
            const row=skills[id];check(row&&Object.keys(row).length===Object.keys(base).length&&Object.entries(bounds).every(([key,[min,max]])=>
              Number.isFinite(row[key])&&row[key]>=min&&row[key]<=max&&(!['range','radius','cooldownRounds'].includes(key)||Number.isInteger(row[key]))),'스킬 수치 범위를 확인하세요.');
            if(['C08','FA02'].includes(id))check(Number.isInteger(row.duration)&&row.duration>=1,'턴제 스킬의 지속 시간은 정수 1턴 이상이어야 합니다.');
            if(['C08','FU01','FU02','SB01'].includes(id))check(row.power<=1,'보정 비율은 100% 이하입니다.');
          }
        }
        const factions=e.factions||this.economy(s.lab)?.factions||this.defaultEconomy.factions;
        for(const [id,base] of Object.entries(this.defaultEconomy.factions||{})){
          check(factions?.[id]&&Object.keys(factions[id]).length===Object.keys(base).length&&Object.keys(base).every(k=>Number.isFinite(factions[id][k])&&factions[id][k]>=0&&factions[id][k]<=1),'세력 패시브 비율은 0~100%입니다.');
        }
        check(Object.keys(factions||{}).length===Object.keys(this.defaultEconomy.factions||{}).length,'세력 설정 오류');
        s.lab=this.snap(this.units(s.lab),{...(environment?{environment,carrierHP}:{}),recruitCost:e.recruitCost,mineCrowdingPercent,deliveryHealPercent,trooperCombat,...(skills?{skills}:{}),...(tactics?{tactics}:{}),...(rolePassives?{rolePassives}:{}),capacity:e.capacity,expansionCost:e.expansionCost,...(factions?{factions,strategies:this.economy(s.lab)?.strategies||this.defaultEconomy.strategies}:{})});s.epoch++;
      }
      else if(kind==='rule'){check(s.rules[p.id]&&stats.includes(p.stat),'규칙 대상 오류');s.rules[p.id][p.stat]=sanitiseRule(p.stat,p.rule);s.epoch++}
      else if(kind==='lock-unit'){check(s.rules[p.id]&&typeof p.locked==='boolean','유닛 잠금 대상 오류');for(const k of stats)s.rules[p.id][k].locked=p.locked;s.epoch++}
      else if(kind==='save'){check(typeof p.label==='string'&&p.label.trim(),'스냅샷 이름이 필요합니다.');this.log('저장',s.lab,p.label.trim())}
      else if(kind==='restore'||kind==='clone'||kind==='reset'){
        let id=kind==='restore'?p.id:kind==='reset'?s.anchor:p.channel==='BETA'?s.beta:p.channel==='PUBLIC'?s.public?.balanceVersion:null;
        if(kind==='clone'&&p.channel==='PUBLIC'&&!s.public){check(this.external?.compatible===true&&Array.isArray(this.external.units),'현재 PUBLIC 계보는 호환 가능한 전체 60기 스냅샷이 없습니다.',409);id=this.snap(this.external.units)}
        check(typeof id==='string','복제할 버전이 없습니다.',409);check(this.design(this.units(id))===this.designId,'이전 로스터 스냅샷은 해당 빌드에서 복구하세요.',409);s.lab=id;if(kind==='clone')s.anchor=id;s.epoch++;
      }else if(kind==='apply-beta'){
        check(p.version===s.lab,'LAB 버전 불일치',409);s.beta=s.lab;s.validation=s.approval=null;
      }else if(kind==='validate'){
        check(p.build===s.build&&p.version===s.beta,'검증할 빌드가 변경됐습니다.',409);
        check(typeof p.note==='string'&&p.note.trim(),'테스트 기기 및 결과를 입력하세요.');
        s.validation={build:s.build,engine:s.engine,version:s.beta,note:p.note.slice(0,500),at:new Date().toISOString()};s.approval=null;
      }else if(kind==='result'){
        const job=this.job(p.id),res=json(path.join(this.root,'jobs',job.id,'results.json'));
        check(job.epoch===s.epoch&&job.spec.balanceVersion===s.lab&&job.spec.engineVersion===s.engine,'작업 생성 이후 데이터·규칙·엔진이 변경됐습니다.',409);
        check(res&&Array.isArray(res.candidate),'검증된 개선 후보가 없습니다.',409);this.updateLab(s,res.candidate);
      }else throw Object.assign(new Error('지원하지 않는 작업'),{status:404});
    });
  }
}
