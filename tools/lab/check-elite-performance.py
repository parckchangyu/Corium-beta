"""Render all approved elite attacks and equipped skills in the built Three.js player.
Use disposable, isolated battle fixtures. Run after building the BETA player.
"""
import json
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

site, out = [Path(p).resolve() for p in sys.argv[1:3]]
out.mkdir(parents=True, exist_ok=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(site)))
Thread(target=server.serve_forever, daemon=True).start()
errors = []
results = []
routes = []
try:
    with sync_playwright() as pw:
        def open_field():
            browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),
                args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
            page = browser.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
            page.set_default_timeout(150000)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function("globalThis.CoriumThree?.state().loadState==='ready'")
            page.locator('#homeStart').tap()
            button = page.locator('[data-stage="1"]')
            if button.is_visible():
                button.tap()
            page.locator('#go').tap()
            if page.locator('#cinemaSkip').is_visible():
                page.locator('#cinemaSkip').tap()
            page.wait_for_function("CoriumThree.state().stage===1 && CoriumThree.state().frames>3")
            ids = page.evaluate("""()=>{
              state.pause=true;state.phase='action';state.events=[];state.troops=[];state.captains=[];
              state.obstacles=[];state.mines=[];state.fallen=[];state.boarders=[];state.site=[0,2];
              state.castQueue=[];state.ready=[false,false];state.skillCues=[];state.elapsed=30;
              window.paintFixture=()=>{TerritosWorld.render(c,W,H,state,1,cam,state.elapsed,false,DPR);
                return CoriumThree.actorInfo().filter(r=>r.external&&r.visible)};
              return UNITS.map(u=>u.id);
            }""")
            assert len(set(ids)) == 80
            return browser, page, ids

        browser, page, ids = open_field()
        # Check the actual animation graph, including the pose that survives
        # the Three.js solver. No future orders enter the spectator response.
        page.evaluate("""()=>{
          state.teams=['union','monarch'];state.phase='command';state.elapsed=35;
          state.captains=['U01','U03','U04'].map((id,i)=>{
            const u=makeCaptain(id,0,2+i,4);u.entryAt=0;u.isSquadCaptain=!i;return u;
          });
          state.formationDirty=true;paintFixture();
        }""")
        page.wait_for_function('paintFixture().length===3',timeout=120000)
        company=page.evaluate("""()=>{
          const read=t=>{
            state.elapsed=t;
            return paintFixture().map(row=>({id:row.id,temper:row.motionPolish.temperament,
              kind:row.motionPolish.company?.kind,peer:row.motionPolish.company?.peer,
              culture:row.motionPolish.culture?.kind,alert:row.motionPolish.alert?.kind,
              strain:row.motionPolish.fieldStrain?.kind,pose:row.motionPolish.signature}));
          };
          const dialogue=read(36.55);
          const caller=state.captains.find(u=>u.id===dialogue.find(r=>r.kind==='signal')?.id);
          if(!caller)throw Error('missing visible sender '+JSON.stringify(dialogue));
          const previous=caller.order;
          caller.order={kind:'attack',to:{x:4,y:3}};
          const busy=read(36.58);
          caller.order=previous;
          state.phase='action';
          const u=state.captains[0];
          u.impact={at:38,x:u.x,y:u.y,sx:4,sy:u.y,result:'predicted',take:0,loss:12};
          const contact=read(38.34),settled=read(38.98),later=read(40.25);
          const oldEnv=state.environment,oldRound=state.round;
          state.environment={...oldEnv,kind:'rockfall',cues:[{type:'fall',x:3,y:4,at:41}]};
          const fall=read(41.45);
          state.environment=null;state.round=15;
          const late=read(120);
          state.round=oldRound;state.environment=oldEnv;
          return {dialogue,busy,contact,settled,later,fall,late};
        }""")
        assert all(r['temper'] for r in company['dialogue'])
        assert sorted(r['kind'] for r in company['dialogue'] if r.get('kind') in ('answer','signal'))==['answer','signal'],company
        assert {r['culture'] for r in company['dialogue'] if r.get('culture')}=={'hand-signal','check-flank'},company
        assert all(r.get('kind') not in ('answer','signal') and not r.get('culture') for r in company['busy']),company
        assert any(r.get('alert')=='fall' for r in company['fall']),company
        assert all(r.get('strain')=='weathered' for r in company['late']),company
        assert [(r['id'],r['peer']) for r in company['contact'] if r.get('kind')=='witness']==[('U03','U01')],company
        assert next(r for r in company['settled'] if r['id']=='U01')['kind']=='shoulder',company
        assert all(not r.get('kind') for r in company['later']),company
        (out/'company.json').write_text(json.dumps(company))
        print('visible team reactions ok',flush=True)
        # Switch both seats in the disposable field. Capture the same game frames
        # used by the tactical overlay, without faking a GLB, pose or emitter.
        for faction, first, second, prop, when in (
                ('black_comet', 'B09', 'B02', 'pack', .27),
                ('union', 'U01', 'U09', 'stabilizer', .385),
                ('astra', 'A06', 'A01', 'sigil', .35),
                ('monarch', 'M01', 'M08', 'gilt', .32)):
            page.evaluate("""([house,a,b])=>{
              state.teams=[house,house];state.skillCues=[];state.castQueue=[];shots.length=0;
              state.elapsed+=2;window.launchTime=state.elapsed;
              state.captains=[makeCaptain(a,0,2,5),makeCaptain(b,1,5,2)];
              for(const u of state.captains)u.entryAt=launchTime;
              state.formationDirty=true;paintFixture();
              window.snapshotAt=age=>{
                state.elapsed=launchTime+age;
                const rows=paintFixture();
                return {rows,parts:CoriumThree.state().skillObjects};
              };
            }""", [faction, first, second])
            page.wait_for_function('paintFixture().length===2', timeout=120000)
            active = page.evaluate('age=>snapshotAt(age)', when)
            assert active['parts'].get(prop, 0) >= 2, (faction, active)
            if when < .70:
                assert all(r['motion'] == 'deploy' for r in active['rows']), active
            if faction == 'union':
                assert active['parts']['exhaust'] == 4, active
                landed = page.evaluate('snapshotAt(.72)')
                assert all(landed['parts'].get(k) for k in ('dust', 'vapor', 'rock')), landed
                assert all(r['motion'] == 'deploy' for r in landed['rows']), landed
                page.screenshot(path=out/'union-impact.png')
            if faction == 'monarch':
                assert all(r['motionPolish']['phase']=='folded' for r in active['rows'])
                page.screenshot(path=out/'monarch-descent.png')
                opened = page.evaluate('snapshotAt(.69)')
                assert all(r['motionPolish']['phase']=='extend' for r in opened['rows'])
                for frame in (active, opened):
                    assert len(frame['rows']) == 2 and not any(k.startswith('pod') for k in frame['parts'])
                assert [r['id'] for r in active['rows']] == [r['id'] for r in opened['rows']]
                assert all(a['motionPolish']['signature'] != b['motionPolish']['signature']
                           for a, b in zip(active['rows'], opened['rows']))
                page.screenshot(path=out/'monarch-open.png')
            if faction == 'black_comet':
                page.screenshot(path=out/'pack-flight.png')
                assert active['parts']['pack'] == 2
                # Both units have left their launch tile. The two detached
                # packs must complete their flights independently.
                back = page.evaluate("""()=>{
                  for(const u of state.captains){u.sx=u.x;u.sy=u.y;u.stepAt=launchTime+.62;u.x++}
                  return snapshotAt(.98);
                }""")
                assert back['parts'].get('pack') == 2, back
                page.screenshot(path=out/'pack-return.png')
            final = page.evaluate('snapshotAt(1.42)')
            if faction == 'monarch':
                # The same gold light pool now serves two surfaces per idle
                # unit (two instances each). No hinge flashes may linger.
                assert all(a['motion']=='idle' for a in final['rows']), final
                assert final['parts'].get('gilt')==4*len(final['rows']), final
                final = page.evaluate("""()=>{
                    for(const u of state.captains){u.commands=['guard'];u.actionIndex=0}
                    return snapshotAt(1.42);
                }""")
                assert all(a['motion']=='guard' for a in final['rows']), final
            assert not final['parts'].get(prop), (faction, final)
            print(faction, 'deployment ok', flush=True)

        for start in range(0, 80, 5):
            # A full-roster run can retain all 80 GLBs in the renderer.
            # Keep that stress test by default. Constrained software renderers
            # can instead load one faction per browser, with identical checks.
            if start % 20 == 0 and os.getenv('CORIUM_QA_PER_FACTION') == '1':
                browser.close()
                browser, page, roster = open_field()
                assert roster == ids
            group = ids[start:start+5]
            page.evaluate("""ids=>{
              shots.length=0;state.skillCues=[];state.teams[0]=UNITS.find(u=>u.id===ids[0]).faction;
              state.captains=ids.map((id,i)=>{
                const u=makeCaptain(id,0,i+1,5-i);
                u.entryAt=0;u.deployment=i+1;return u;
              });state.formationDirty=true;state.elapsed+=2;paintFixture()
            }""", group)
            page.wait_for_function('paintFixture().length===5', timeout=120000)
            idle = page.evaluate("""()=>{
              const sample=dt=>{
                state.elapsed+=dt;
                const actors=paintFixture();
                return {actors:actors.map(a=>[a.id,a.position,a.motion,a.motionPolish?.signature]),
                        lamps:CoriumThree.state().skillObjects};
              };
              return [sample(.28),sample(.71),sample(.86),sample(.88)];
            }""")
            for snapshots in zip(*(frame['actors'] for frame in idle)):
                assert all(v[:3]==snapshots[0][:3] and v[2]=='idle' for v in snapshots), snapshots
                assert len({tuple(v[3]) for v in snapshots}) > 1, snapshots
            if all(i.startswith('M') for i in group):
                assert any(frame['lamps'].get('gilt') for frame in idle), group

            # Place real guard orders. Verify that the pose remains live long
            # after the source clip ends and gives up the tile on cancellation.
            guard = page.evaluate("""()=>{
              state.phase='command';state.pause=false;state.ready=[false,false];
              const planned=state.captains.every(u=>planGuard(u));
              state.pause=true;
              const sample=dt=>{
                state.elapsed+=dt;
                return paintFixture().map(r=>[r.id,r.motion,r.motionPolish?.braced,
                  r.motionPolish?.signature,r.position,r.motionPolish?.groundCorrection]);
              };
              sample(.02);
              const held=sample(.34);
              state.phase='action';
              for(const u of state.captains){u.actionIndex=0;u.actionAt=0}
              const late=sample(2.91);
              state.phase='command';
              for(const u of state.captains)cancelCommand(u,'guard');
              const reset=sample(.45);
              state.phase='action';
              return {planned,held,late,reset};
            }""")
            assert guard['planned'] and len(guard['held']) == len(guard['late']) == 5, guard
            for old, new in zip(guard['held'], guard['late']):
                assert old[0] == new[0] and old[1:3] == new[1:3] == ['guard', True], (old, new)
                assert old[3] != new[3] and old[4] == new[4], (old, new)
                assert abs(old[5]) < .03 and abs(new[5]) < .03, (old, new)
            assert all(a[1] == 'idle' and not a[2] for a in guard['reset']), guard
            # Exercise both transitions on every real rig. The first attack
            # faces +Z, the step goes +X, and the next contact faces +Z again.
            crossing = page.evaluate("""()=>{
              const at=Math.ceil(state.elapsed)+1.2,d=.30;
              const sample=t=>{state.elapsed=t;return paintFixture()};
              const snap=(u,at)=>({at,duration:u.rng===1?.31:.26,beat:0,result:'hit',
                melee:u.rng===1,sx:u.x,sy:u.y,tx:u.x,ty:u.y+1});
              for(const u of state.captains){
                u.sx=u.x-1;u.sy=u.y;u.stepAt=at;u.stepDuration=d;
                u.locomotion={at,entry:false,exit:false,index:0};
                u.strike={...snap(u,at),sx:u.sx,tx:u.sx};
              }
              const read=t=>sample(t).map(a=>({id:a.id,name:a.motion,yaw:a.yaw,
                pivot:a.motionPolish?.balance?.pivot,pose:a.motionPolish?.signature}));
              const first=read(at),walk=read(at+d/2),repeat=read(at+d/2);
              read(at+d*.90);
              for(const u of state.captains)u.strike=snap(u,at+d);
              const last=read(at+d),settled=read(at+d+.18);
              // The engine retains order.to after the final command. It
              // must not turn an idle actor toward an earlier target.
              const leave=at+1;
              for(const u of state.captains){
                u.stepAt=leave;u.locomotion.at=leave;
                u.commands=['attack','move'];u.actionIndex=1;
                u.order={kind:'attack',to:{x:u.sx,y:u.y+1}};
                u.strike={...snap(u,leave),sx:u.sx,tx:u.sx};
              }
              read(leave);
              const approach=read(leave+d*.90);
              for(const u of state.captains)u.actionIndex=2;
              const stop=read(leave+d),rest=read(leave+d+.4);
              for(const u of state.captains){
                u.strike=null;u.stepAt=null;u.locomotion=null;u.sx=u.x;
                u.commands=[];u.order=null;u.actionIndex=0;
              }
              sample(leave+1);
              return first.map((a,i)=>{
                const b=walk[i],c=last[i];
                if(stop[i].name!=='idle'||rest[i].name!=='idle'||
                   [approach[i],stop[i],rest[i]].some(r=>Math.abs(r.yaw-Math.PI/2)>1e-5))
                  throw Error('Turn after arrival '+JSON.stringify([approach[i],stop[i],rest[i]]));
                if(a.name!=='attack'||b.name!=='walk'||c.name!=='attack'||
                   Math.abs(a.yaw)>1e-5||Math.abs(b.yaw-Math.PI/2)>1e-5||Math.abs(c.yaw)>1e-5||
                   !(c.pivot>.34)||settled[i].pivot!==0||!b.pose||
                   JSON.stringify(b.pose)!==JSON.stringify(repeat[i].pose))
                  throw Error('Step transition '+JSON.stringify([a,b,repeat[i],c,settled[i]]));
                return [a.id,a.yaw,b.yaw,c.yaw,c.pivot,stop[i].yaw,rest[i].yaw];
              });
            }""")
            assert [r[0] for r in crossing] == group, crossing
            routes.extend(crossing)
            for i in range(6):
                batch = page.evaluate("""take=>{
                  state.elapsed+=1;shots.length=0;
                  for(const u of state.captains){
                    // Alternate adjacent and max-range targets. A bow or a
                    // spell must never turn into a lunge against a neighbour.
                    const dx=take%2?u.rng:1, x=u.x+dx<8?u.x+dx:u.x-dx;
                    const target={x,y:u.y,sx:x,sy:u.y,side:1};
                    animateStrike(u,target,false,target,'hit');
                  }
                  const rows=paintFixture();
                  for(const u of state.captains){
                    const p=rows.find(r=>r.id===u.id)?.motionPolish;
                    const shot=shots.find(s=>s.eliteId===u.id);
                    const ranged=['spell','bow','shot','aim','lob'].includes(p?.delivery);
                    if(!p?.delivery || ranged!==(u.rng>1) || u.strike.melee===ranged ||
                       shot?.rng!==u.rng || shot?.kind!==(ranged?'원거리':'근접') ||
                       u.strike.take!==take || shot.take!==take || shot.deployment!==u.deployment ||
                       (ranged && p.balance.travel!==0) || (!ranged && p.balance.travel<=0))
                      throw Error('Attack mismatch '+JSON.stringify([u.id,u.rng,p?.delivery,u.strike,shot]));
                  }
                  return rows.map(a=>[a.id,a.motion,a.motionPolish?.variant,a.motionPolish?.signature]);
                }""", i)
                assert len(batch) == 5 and all(a[1] == 'attack' and a[2] and a[3] for a in batch), batch
                results.extend(batch)
            if start % 20 == 0:
                page.screenshot(path=out/f'{group[0]}-strike.png')
            page.evaluate("""()=>{
              shots.length=0;state.elapsed+=1;
              for(const u of state.captains)u.strike=null;
            }""")
            for slot in range(3):
                checks = page.evaluate("""slot=>{
                  state.elapsed+=1;
                  state.skillCues=state.captains.filter(u=>u.activeSkills[slot]).map(u=>{
                    const id=u.activeSkills[slot],s=SeasonActives.entries.get(id).rule;
                    const dst={x:u.x+(s.target==='self'?0:1),y:u.y};
                    const arrival=s.effect==='push'?{...dst,x:dst.x+1}:s.effect==='pull'?{...dst,x:dst.x-.5}:undefined;
                    return {id,effect:s.effect,side:0,phase:'release',caster:u.deployment,
                      src:{x:u.x,y:u.y},...dst,at:state.elapsed-.10,radius:s.radius,arrival};
                  });
                  const rows=paintFixture();
                  return state.skillCues.map(cue=>{
                    const unit=state.captains.find(u=>u.deployment===cue.caster);
                    const info=rows.find(a=>a.id===unit.id);
                    return [unit.id,cue.id,info?.motionPolish?.skillId,info?.motionPolish?.variant];
                  });
                }""", slot)
                assert all(a[1]==a[2] and a[3] for a in checks), checks
                results.extend(checks)
            print(group, len(results), flush=True)
        assert len(results) == 80*6+192
        assert len({(a[0],a[2]) for a in results if a[1]=='attack'}) == 480
        assert len({a[1] for a in results if a[1]!='attack'}) == 23
        assert len({(a[0], tuple(a[3])) for a in results if a[1]=='attack'}) == 480
        # Three lanes on one small vein plus the large one. A hit or a
        # return order must remove only that worker's extension.
        if os.getenv('CORIUM_QA_PER_FACTION') == '1':
            browser.close()
            browser, page, roster = open_field()
            assert roster == ids
        # Resolve real combat receipts on the built player before checking the four mining lanes.
        page.evaluate("""()=>{
          state.teams=['union','monarch'];state.skillCues=[];state.tacticalStats=null;
          state.captains=[makeCaptain('U09',0,2,3),makeCaptain('M01',1,3,3)];
          for(const u of state.captains)u.entryAt=0;
          state.formationDirty=true;state.mines=[[4,4],[2,5],[5,2]];paintFixture();
        }""")
        page.wait_for_function("paintFixture().length===2",polling=350,timeout=90000)
        cases={}
        for take,result in enumerate(['intercept','graze','hit','predicted']):
            report=page.evaluate("""result=>{
              const [a,b]=state.captains;state.elapsed+=1;shots.length=0;
              state.damageCues.clear();
              a.order={kind:"attack",to:{x:b.x,y:b.y}};const hs=[];orderedStrike(a,{result,target:b},{x:b.x,y:b.y},hs,12);
              const hp=b.curhp;settleHits(hs);state.elapsed+=.049;
              const target=paintFixture().find(row=>row.side===1);
              return {kind:b.impact?.result,loss:hp-b.curhp,motion:target.motion,pose:target.motionPolish,parts:CoriumThree.state().skillObjects};
            }""",result)
            print(result,report['kind'],report['loss'],report['motion'],report['parts'],flush=True)
            assert report['pose'].get('reaction')==result,report
            assert report['pose'].get('responseIndex')==take,report
            assert report['parts'].get('giltChip')==[1,2,4,7][take],report
            cases[result]=report
            page.screenshot(path=out/f'field-{result}.png')
        assert len(set(tuple(r['pose']['signature']) for r in cases.values()))==4
        (out/'impact.json').write_text(json.dumps(cases))
        page.evaluate('()=>{state.damageCues.clear();state.captains=[];shots.length=0}')
        for house,part in [('union','oreAuger'),('black_comet','oreJaw'),('astra','oreLeaf'),('monarch','oreCrown')]:
            page.evaluate("""house=>{
              state.teams=[house,'union'];state.captains=[];state.skillCues=[];state.castQueue=[];shots.length=0;
              state.elapsed+=3;state.mines=[[3,3],[2,5],[5,2]];
              state.troops=Array.from({length:4},(_,j)=>{
                const x=j===3?4:2,y=j===3?3:4;
                return {side:0,serial:j,x,y,ix:x,iy:y,lane:j,variant:j,hp:35,maxhp:35,
                  carry:0,progress:1.64-(j%3)*.12,mode:'mining',mine:j===3?0:1,move:0,hit:0,chippedAt:state.elapsed,workRate:1};
              });
              state.formationDirty=true;paintFixture()
            }""",house)
            page.wait_for_function("()=>{paintFixture();return CoriumThree.actorInfo().filter(r=>r.visible).length===4}",timeout=25000)
            parts=page.evaluate("()=>{paintFixture();return CoriumThree.state().skillObjects}")
            assert not errors, errors
            page.screenshot(path=out/f'{house}-mine.png')
            assert parts.get(part)==4 and parts.get('oreSlide')==4
            if house == 'monarch':
                workers=page.evaluate("()=>CoriumThree.actorInfo().filter(a=>a.visible)")
                assert all(r['signature']=='T-monarch-squire-01' and r['motion']=='mine' for r in workers)
                assert len({r['mineVariant'] for r in workers})==4
            fewer=page.evaluate("""()=>{
               const u=state.troops[0],at=state.elapsed-.05;
               u.impact={at,sx:3,sy:3,result:'graze',take:2};
               state.damageCues.clear();
               state.damageCues.set(u,{x:u.x,y:u.y,at,amount:5,contacts:{graze:u.impact}});
               state.troops[1].mode='back';state.troops[1].carry=20;
               paintFixture();return CoriumThree.state().skillObjects;
            }""")
            assert fewer.get(part)==2 and fewer.get('oreSlide')==2, (house,fewer)
            material={'union':'alloyChip','black_comet':'cinderChip','astra':'leafChip','monarch':'giltChip'}[house]
            assert fewer.get(material)==2, (house,fewer)
            actors=page.evaluate("()=>CoriumThree.actorInfo().filter(a=>a.visible)")
            assert [a.get('responseIndex') for a in actors if a.get('reaction')]==[2]
            assert sum(r.get('reaction')=='graze' for r in actors)==1
            assert sum(r.get('cargo') and r.get('motion')=='haul' for r in actors)==1
            print(house, 'mining ok', flush=True)
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
    (out/'performance.json').write_text(json.dumps(dict(errors=errors, results=results, routes=routes)))
