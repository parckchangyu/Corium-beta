import {readFileSync} from 'node:fs';

function one(source,anchor,replacement){
  const i=source.indexOf(anchor);
  if(i<0||source.lastIndexOf(anchor)!==i)throw Error('Entry patch anchor changed '+anchor.slice(0,72));
  return source.slice(0,i)+replacement+source.slice(i+anchor.length);
}

// Guest and enrolled visits share the disposable field. Only an explicit
// call to action may open registration or start a real lesson.
export function installEntryFlow(s){
  const edit=(a,b)=>{s=one(s,a,b)};
  edit(`const back=()=>{showMenu('home');signIn('',false,name)};
        if(!Training.preview(back))back();`,
    `const back=action=>{showMenu('home');signIn('',action==='signup',name)};
        if(!Training.preview(back,true))back();`);
  edit(`function preview(previousExit=()=>showMenu('training')){
    return start('00',false,true,previousExit);
  }`,
    `function preview(previousExit=()=>showMenu('training'),guest=false){
    const follow=guest?'계정 만들기':profile().completed.length<ids.length?'다음 훈련':'훈련 목록';
    const finish=action=>{
      if(action!=='continue')return previousExit();
      if(guest)return previousExit('signup');
      previousExit();
      if(profile().completed.length<ids.length)start(upcoming());
    };
    return start('00',false,true,finish,0,{follow,guest});
  }`);
  edit('function start(id,timed=false,restart=false,previousExit=null,entry=0){',
       'function start(id,timed=false,restart=false,previousExit=null,entry=0,trialOptions=null){');
  edit('const h={start:field,ship,spawn,goto:go,note,timed,exit:leave};',
       'const h={start:field,ship,spawn,goto:go,note,timed,exit:leave,follow:trialOptions?.follow};');
  edit('document.body.append(root);app.dataset.training=id;',
       `if(trialOptions?.guest)root.dataset.guest='true';
    document.body.append(root);app.dataset.training=id;`);
  edit('function leave(){\n    if(!session)return;', 'function leave(action){\n    if(!session)return;');
  edit("if(previousExit)previousExit();else showMenu('training');",
       "if(previousExit)previousExit(action);else showMenu('training');");
  edit("['체험 종료',()=>{h.exit();return false}]]}",
       `['체험 종료',()=>{h.exit();return false}],
        ...(h.follow&&h.follow!=='훈련 목록'?[[h.follow,()=>{h.exit('continue');return false}]]:[])]}`);

  // The two groups are display-only. Do not migrate rewards, unlocks, the
  // 19 existing ledger IDs or the saved cursor, including out-of-order work.
  edit('const profile=()=>TrainingProfile.get();',
    `const profile=()=>TrainingProfile.get();
  const groups=[topics.slice(0,5),topics.slice(5)];
  const names=['기본','심화'];
  const groupFor=key=>groups[0].some(t=>t.key===key)?0:1;
  function groupTabs(chapter,completed){
    return '<div class="trainingGroups" role="group" aria-label="훈련 과정">'+groups.map((group,i)=>{
      const items=group.flatMap(t=>t.items);
      const done=items.filter(row=>completed.includes(row.id)).length;
      return '<button type="button" data-path="'+i+'" aria-pressed="'+(groupFor(chapter)===i)+'">'+
        names[i]+' <span>'+done+'/'+items.length+'</span></button>';
    }).join('')+'</div>';
  }`);
  edit("const enrolled=profileData.rewardBook?.commission;",
       `const enrolled=profileData.rewardBook?.commission;
    const guided=enrolled==='pending'&&!complete;
    const chapters=guided?groups[groupFor(topic.key)]:topics;`);
  edit('class="trainBody"><div class="trainTopics" role="group" aria-label="훈련 과목">',
       `class="trainBody">\${guided?'<div class="trainingRail">'+groupTabs(topic.key,completed):''}<div class="trainTopics" role="group" aria-label="훈련 과목">`);
  edit('${topics.map(t=>{','${chapters.map(t=>{');
  edit('<article data-chapter="${topic.key}"><small>${icon(topic.emblem)}훈련　/　${topic.key}',
       `\${guided?'</div>':''}<article data-chapter="\${topic.key}"><small>\${icon(topic.emblem)}\${guided?names[groupFor(topic.key)]:'훈련'}　/　\${topic.key}`);
  edit('빌린 대원으로 연습해요 · 수료하면 내 세력을 골라요','기본 5 · 심화 14 수료 후 세력 선택');
  edit("if(enrolled==='pending'){\n      box.querySelector('article p')",
       "if(guided&&topic.key==='01'){\n      box.querySelector('article p')");
  edit('if(b.dataset.resumeLesson===next){',
    `if(b.hasAttribute('data-path')&&guided){
        const group=groups[Number(b.dataset.path)];
        if(!group||group.includes(topic))return;
        const target=group.find(t=>next.startsWith(t.key))||
          group.find(t=>t.items.some(i=>!completed.includes(i.id)))||group[0];
        selected=target.key;hub();
        pane.querySelector('[data-path][aria-pressed=true]')?.focus({preventScroll:true});
        return;
      }
      if(b.dataset.resumeLesson===next){`);
  edit('const current=list.querySelector(\'[aria-pressed=true]\');',
    `if(guided&&topic.key==='01'){
      const visit=box.querySelector('[data-convoy]');
      box.querySelector('.trainLessons').append(visit);
    }
    const current=list.querySelector('[aria-pressed=true]');`);
  edit("item={wide:true,title:complete?'전 과목 수료':'훈련 완료',",
       `const crossing=inAcademy()&&!complete&&s.id==='05'&&
        groups[0].every(t=>profile().completed.includes(t.key));
      item={wide:true,title:complete?'전 과목 수료':crossing?'기본 훈련 완료':'훈련 완료',`);
  edit("'\\n다음　'+next+' · '+all.find(i=>i.id===next).title",
       `'\\n다음　'+(inAcademy()?names[groupFor(next.slice(0,2))]+' ':'')+next+' · '+all.find(i=>i.id===next).title`);
  return s;
}

export function installRecoveryFlow(s){
  const edit=(a,b)=>{s=one(s,a,b)};
  // A server match continues when the canvas is lost. Never clear it or
  // advertise a local pause. Reloading uses the normal seat handshake.
  edit("const tutorial=['tutorial','training-mock'].includes(state.matchMode);",
    `const tutorial=['tutorial','training-mock'].includes(state.matchMode);
      const guest=document.querySelector('#training[data-guest="true"]');
      const trial=state.convoyTrial||document.querySelector('#app[data-training="00"]');
      const graphics=status==='failed'&&engine?.graphicsFailure?.();
      const title=graphics?'3D 화면을 열 수 없어요':'전장을 불러오지 못했어요';
      const tip=(local?'전투 시간은 멈춰 있어요':'대전은 계속 진행돼요')+
        (graphics?'\\n다른 앱을 닫고 다시 시도해 주세요\\n이 기기에는 WebGL 2가 필요해요':'\\n연결을 확인한 뒤 다시 시도해 주세요');
      const exitLabel=guest?'로그인으로':trial?'체험 종료':tutorial?'훈련 목록':'작전 선택';
      const back=()=>{shield=null;waiting=null;goBack()};`);
  edit(`shield=failed?prompt('전장을 불러오지 못했어요','전투 시간은 멈춰 있어요\\n연결을 확인한 뒤 다시 시도해 주세요',[
        ['다시 시도',retry],[tutorial?'훈련 목록':'작전 선택',()=>{shield=null;waiting=null;goBack()}]
      ]):prompt('전장 준비 중','화면이 준비되면 전투가 시작돼요',[]);`,
    `shield=failed?prompt(title,tip,[
        ['다시 시도',retry],local?[exitLabel,back]:['새로고침',()=>location.reload()]
      ]):prompt('전장 준비 중',local?'화면이 준비되면 전투가 시작돼요':'대전은 계속 진행돼요',[]);
      if(!failed&&trial){
        const cancel=document.createElement('button');
        cancel.type='button';cancel.textContent=exitLabel;
        cancel.onclick=()=>{closeShield();back()};
        shield.querySelector('footer').append(cancel);
      }`);
  return s;
}

export function installGraphicsFlow(s){
  // Insert the WebGL canvas only after the renderer is created. A failed
  // constructor must not leak one full-screen canvas on each retry.
  const add='input.parentNode.insertBefore(canvas,input);';
  const init="const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});";
  s=one(s,add,'');
  s=one(s,init,`let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})}
    catch(error){throw new Error('WebGL 2 initialization failed',{cause:error})}
    ${add}
    `);
  s=one(s,"canvas.addEventListener('webglcontextrestored',()=>{i.lost=false;problem='';});",
    `canvas.addEventListener('webglcontextrestored',()=>{
      if(i.disposed||instances.get(input)!==i)return;
      i.lost=false;i.frames=0;problem='';
    });`);
  return one(s,'fieldAvailability,retryField,begin,state,',
    'fieldAvailability,retryField,graphicsFailure:()=>/webgl|context lost/i.test(problem),begin,state,');
}

export function installEntry210(read,write){
  const portal='beta-portal.js',css='beta-portal.css',engine='territos/v17/three-renderer.js';
  const styles=readFileSync(new URL('entry.css',import.meta.url),'utf8');
  const scripts=installRecoveryFlow(installEntryFlow(read(portal)));
  const renderer=installGraphicsFlow(read(engine));
  const theme=read(css)+'\n'+styles;
  write(portal,scripts);
  write(engine,renderer);
  write(css,theme);
}
