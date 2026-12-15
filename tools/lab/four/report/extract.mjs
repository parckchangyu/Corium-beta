import fs from 'node:fs';import vm from 'node:vm';
const root=process.argv[2],read=f=>fs.readFileSync(root+'/'+f,'utf8');
const files=['territos/captains.js',...[...read('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]),'territos/v17/season.js','territos/v17/skill-catalog.js'];
const data=JSON.parse(vm.runInNewContext(files.map(read).join('\n;\n')+`
;const Expedition={available:()=>[{id:'s1'}]},state=null;
JSON.stringify({skills:SkillCatalog.entries().map(s=>({id:s.id,name:s.name,kind:s.kind,facts:SkillCatalog.facts(s),desc:s.description,holders:s.holders.map(u=>u.id)})),
  roster:UNITS.map(({name,id,hp,atk,cost,mov,rng,spd,defense,faction,role,activeSkills,personalPassives})=>({name,id,hp,atk,cost,mov,rng,spd,defense,faction,role,activeSkills,personalPassives}))})`));
fs.writeFileSync(root+'-meta.json',JSON.stringify(data));
