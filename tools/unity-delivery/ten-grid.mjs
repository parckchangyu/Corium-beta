// The account client and the study worker both contain the season rules.
// Apply before enablePhaseOrders hashes the worker and Unity reads it.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export function tenGrid(root){
  // Don't touch any files if an upstream lesson has changed unexpectedly.
  const pending=[];
  function patch(file,edits){
    const path=join(root,file),before=readFileSync(path,'utf8');
    let body=before;
    for(const [from,to] of edits){
      const choices=[].concat(from);
      const installed=body.split(to).length-1,rest=body.replace(to,'');
      const remaining=choices.reduce((sum,anchor)=>sum+rest.split(anchor).length-1,0);
      assert.equal(installed+remaining,1,'Unexpected field anchor in '+file+' / '+choices[0].slice(0,55));
      if(!installed)body=body.replace(choices.find(anchor=>body.includes(anchor)),()=>to);
    }
    if(body!==before)pending.push([path,body]);
  }

  // The first scripted field needs a clear column at x=4 for the marksman,
  // room for the V strike and a rock at (6,4) for the cover challenge.
  // Regional trials and every ordinary match use the actual campaign plan.
  const layout=['if(training)return {...lessonLayout(n),boardSize:8};',
    'if(training&&n===1)return {boardSize:10,mines:[[3,3],[7,2],[2,7]],obstacles:[[1,3],[6,4]]};'];
  const span=[["return scene?.boardSize??(globalThis.CORIUM_SKILL_PREVIEW||scene?.matchMode==='tutorial'?8:10);",
    'return scene?.boardSize??(globalThis.CORIUM_SKILL_PREVIEW?8:10);'],
    'return scene?.boardSize??10;'];
  patch('campaign-study.js',[layout,span]);
  patch('territos/v17/season.js',[layout]);
  patch('territos/battle-v15.js',[span]);
  skillField(patch);
  patch('beta-portal.js',[
    // Keep all lesson IDs, step numbers and restoration points. Move the
    // deployment target and both lanes of the opening march together.
    ['const home={x:4,y:7},front={x:4,y:5},flank=',
     'const home={x:4,y:9},front={x:4,y:5},flank='],
    ['setup(home,{x:4,y:0});planMove(b,target);lock();',
     'setup(home,{x:4,y:2});planMove(b,front);lock();'],
    ["move({x:4,y:6},'한 칸 앞으로'", "move({x:4,y:8},'한 칸 앞으로'"],
    ["tiles:()=>[{x:4,y:6,label:'잔상'", "tiles:()=>[{x:4,y:8,label:'잔상'"],
    ["move(front,'두 칸 앞으로'", "move({x:4,y:7},'두 칸 앞으로'"],
    ["state.phase==='action'&&a.y===front.y&&b.y===target.y",
     "state.phase==='action'&&a.y===home.y-2&&b.y===front.y"],
    ['const home={x:4,y:7},front={x:4,y:5},firingLane=',
     'const home={x:4,y:9},front={x:4,y:5},firingLane='],
    // The three choices in the guest trial are tuned to a single remaining
    // delivery step. Preserve that distance, including the boarding pose.
    ['const lane={x:4,y:5};','const lane={x:4,y:7};'],
    ['Object.assign(worker,{x:4,y:6,ix:4,iy:6,face:null,mode:',
     'Object.assign(worker,{x:4,y:8,ix:4,iy:8,face:null,mode:'],
    ["hero=h.spawn('U01',3,5);foe=h.spawn('B01',4,4,1);",
     "hero=h.spawn('U01',3,7);foe=h.spawn('B01',4,6,1);"],
    ["{x:3,y:5,label:'수호병 선택'", "{x:3,y:7,label:'수호병 선택'"],
    // The attacker stands on the south docking row. A pulse warning may
    // touch either of the new outer rows or columns.
    ["hero=h.spawn('U01',4,6);\n    front=h.spawn('B06',4,7,1);",
     "hero=h.spawn('U01',4,8);\n    front=h.spawn('B06',4,9,1);"],
    ["{x:4,y:7,label:'침투'", "{x:4,y:9,label:'침투'"],
    // No elite is present in the three-mine race. Give the haulers their
    // action clock so the exercise lasts the full three seconds.
    ['drill.troops=workers;', 'drill.troops=workers;drill.energyCombat=true;'],
    ['Array.from({length:64},(_,i)=>({x:i%8,y:i>>3})).filter(inside)',
     'Array.from({length:drill.boardSize**2},(_,i)=>({x:i%drill.boardSize,y:Math.floor(i/drill.boardSize)})).filter(inside)']
  ]);
  for(const [path,body] of pending)writeFileSync(path,body);
}

// The book runs the production skill logic in a private frame. Its old 25-cell
// stage was bounded by invisible obstacles that could also redirect movement.
function skillField(patch){
  patch('territos/v17/skill-book.js',[
    ['5×5 스킬 시연 전장','10×10 스킬 시연 전장']
  ]);
  patch('territos/v17/skill-demo.js',[
    ['Coordinates 1..5 × 3..7 are a closed window of the stock board.','The camera follows the demonstration on a full field.'],
    ['SkillDemo runs in its own 5x5 scene.', 'SkillDemo runs in its own 10×10 scene.'],
    ['The 5×5 miniature uses','The 10×10 preview uses'],
    // Pursuit kills a target. Perish must also have private card pools to
    // remove it from, just as in regular combat.
    ['state={captains:[],troops:[],teams:', 'state={boardSize:10,hand:[],enemyHand:[],library:[],enemyLibrary:[],captains:[],troops:[],teams:'],
    ['for(let y=0;y<8;y++)for(let x=0;x<8;x++)if(x<1||x>5||y<3)state.obstacles.push([x,y]);\n    customTrigger=null;shots=[];',
     'customTrigger=null;\n    shots=[];'],
    ['const e={preview:true,stage:0,point:project,','const e={preview:true,stage:0,boardSize:state.boardSize,point:project,'],
    ['for(let y=3;y<=7;y++)for(let x=1;x<=5;x++){',
     'for(let y=0;y<state.boardSize;y++)for(let x=0;x<state.boardSize;x++){'],
    [`const tall=['SU01','FA02','FB02','SB02'].includes(spec.id);
    const scale=Math.min(width/448,height/(tall?355:296));
    return {scale,project:(x,y)=>({x:width/2+((x-3)-(y-5))*42*scale,y:height/2+(tall?42:19)*scale+((x-3)+(y-5))*23*scale})};`,
     `const mid=(state.boardSize-1)/2;
    const fit=Math.min(width/(84*state.boardSize+28),height/(46*state.boardSize+48));
    // Keep casters and impacts legible on phones. Include the far docking
    // row when showing a forced return or evacuation.
    const dock=type()==='evac'||spec.kind==='ultimate'&&actor.faction==='astra';
    const tall=['SU01','FA02','FB02','SB02'].includes(spec.id);
    const full=fit>=.55,scale=full?fit:Math.min(.72,width/(dock?564:462),height/(dock?382:tall?355:296));
    const cx=full?mid:dock?3.5:3,cy=full?mid:dock?6.2:5;
    const rise=full?12:tall?42:19;
    return {scale,project:(x,y)=>({x:width/2+((x-cx)-(y-cy))*42*scale,y:height/2+(rise+((x-cx)+(y-cy))*23)*scale})};`]
  ]);
  // assemble.mjs builds the revisioned stage renderer from this source.
  patch('territos/v17/three-renderer.js',[
    ['const fieldSpan=e=>e?.preview?8:e?.boardSize??e?.state?.boardSize??10;',
     'const fieldSpan=e=>e?.boardSize??e?.state?.boardSize??10;'],
    ['function theatreTile(quad,x,y){\n    const X=x-3.5,Z=y-3.5,seed=',
     'function theatreTile(quad,x,y,mid){\n    const X=x-mid,Z=y-mid,seed='],
    ['const focus=1.12-.052*((x-3)**2+(y-5)**2);','const focus=Math.max(.54,1.12-.024*(X*X+Z*Z));'],
    ['const border=Math.abs(x-3+d[0])>2||Math.abs(y-5+d[1])>2;',
     'const border=Math.abs(X+d[0])>mid||Math.abs(Z+d[1])>mid;'],
    ['const start=e.preview?{x:1,y:3,n:5}:{x:0,y:0,n:fieldSpan(e)};',
     'const start={x:0,y:0,n:fieldSpan(e)};'],
    ['const start=e.preview?{x:1,y:3,n:5}:{x:0,y:0,n:fieldSpan(e)},p=[];',
     'const start={x:0,y:0,n:fieldSpan(e)},p=[];'],
    ['theatreTile(quad,x,y);','theatreTile(quad,x,y,fieldMid(e));'],
    ["for(const [x,y] of obstacles||[])if(!e.preview||(x>=1&&x<=5&&y>=3&&y<=7))list.push({kind:'rock',x,y});",
     "for(const [x,y] of obstacles||[])list.push({kind:'rock',x,y});"],
    ['const cells=attackCells({x:cell.x,y:cell.y},r);\n      return e.preview?cells.filter(p=>p.x>=1&&p.x<=5&&p.y>=3&&p.y<=7):cells;',
     'return attackCells({x:cell.x,y:cell.y},r);']
  ]);
}
