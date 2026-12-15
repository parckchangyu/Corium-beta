import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {readRoster} from '../sim.mjs';
const [root,lab]=process.argv.slice(2);
const src=f=>fs.readFileSync(path.join(lab,f),'utf8');
const roster=readRoster(root),units=readRoster(lab);
const sheet=JSON.parse(fs.readFileSync(new URL('../../monarch/trial-values.json',import.meta.url)));

assert.equal(units.length,80);
for(const [i,u] of units.entries()){
  const {hp,atk,cost,mov,rng,...protectedKeys}=u,old=roster[i];
  assert.equal(mov,sheet.movement?.[u.id]??old.mov);
  assert.equal(rng,sheet.range?.[u.id]??old.rng);
  assert.deepEqual([hp,atk,cost],sheet.stats[u.id]);
  assert(Math.abs(mov-old.mov)<=1&&Math.abs(rng-old.rng)<=1);
  assert.deepEqual({...protectedKeys,rng:old.rng,mov:old.mov,hp:old.hp,atk:old.atk,cost:old.cost},old);
  assert(cost%5===0&&hp>0&&atk>0&&cost>0&&cost<=300);
}
const files=['territos/captains.js',...[...src('index.html').matchAll(/src="\.\/(territos\/factions\/[a-z0-9_]+\.js)/g)].map(m=>m[1]),'territos/v17/season.js','territos/v17/skill-catalog.js'];
const test=vm.runInNewContext(files.map(src).join('\n;\n')+`
  ;const state={phase:'action',mines:[[0,0]],captains:[],troops:[],passiveMetrics:{},passiveCues:[],round:1,elapsed:1,economy:globalThis.CORIUM_RELEASE.economy};
  const Expedition={available:()=>[{id:'s1'}]};
  function attackDistance(a,b){return Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))}
  function audio(){}
  FactionRegistry.validate();
  ((assert)=>{
    const make=(id,x=1,y=1)=>({...UNITS.find(u=>u.id===id),curhp:1,x,y,side:0,live:true});
    const rule=id=>FieldAbilities.definitions('passive').find(p=>p.id===id);
    const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b);
    for(const hp of [200,400,560]){
      const m=make('A04'),a={...make('A01'),hp},b={...make('A07'),curhp:200};
      state.captains=[m,a,b];rule('medic').events.actionEnd(m);rule('medic').events.actionEnd(m);
      close(a.curhp,1+hp*.12*.8);assert.equal(b.curhp,200);
      state.round++;a.curhp=hp-1;b.curhp=b.hp;rule('medic').events.actionEnd(m);close(a.curhp,hp);
      const c={...make('A13'),hp};rule('root').events.actionEnd(c);close(c.curhp,1+hp*.08);
      state.round++;c.x=3;rule('root').events.actionEnd(c);close(c.curhp,1+hp*.08);
    }
    for(const maxhp of [35,62]){
      const m=make('M20'),t={side:0,hp:1,maxhp,x:3,y:1};
      state.troops=[t];rule('workshop').events.actionEnd(m);close(t.hp,1+maxhp*.75);
      state.round++;t.hp=maxhp-1;rule('workshop').events.actionEnd(m);close(t.hp,maxhp);
    }
    const link=make('U01');state.captains=[link];
    for(const [i,k] of [1,1.3,1.5].entries()){
      close(FieldAbilities.stat(link,'atk'),link.atk*k);close(FieldAbilities.stat(link,'defense'),link.defense*k);
      if(i<2)state.captains.push(make(i?'U05':'U03',i+1,2));
    }
    const rows=SkillCatalog.entries();
    assert.equal(rows.filter(x=>x.kind==='active').length,23);assert.equal(rows.filter(x=>x.kind==='passive').length,24);
    for(const id of ['medic','root','workshop'])assert(rows.find(x=>x.id===id).description.includes('%'));
    for(const x of rows.filter(x=>x.power))assert(SkillCatalog.facts(x).some(([,v])=>v.includes('%')));
    for(const u of UNITS)for(const id of [...u.activeSkills,...u.personalPassives])assert(rows.find(x=>x.id===id).holders.some(a=>a.id===u.id));
    return true;
  })`);
assert(test(assert));
console.log('PASS: 80 identities, all skills and holder links, stacked formation, scalable healing, caps and healing penalties');
