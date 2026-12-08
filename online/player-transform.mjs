// Only transforms a verified generated player, never the canonical source or PUBLIC.
export const PIN={pages:'3ec25533156ffb99cdf14f86379888929604088e',source:'91cbd7290211028d8ad340ec753d27b61939be2d',version:'1.314',balance:'3ee67c68b8cf0439489a1f31c22c8146e5d3bb2a7ca5719072dbbe178cc0a279'};
function once(src,from,to){if(src.split(from).length!==2)throw Error('online adapter anchor missing or duplicated: '+from.slice(0,100));return src.replace(from,to)}
export function patchPlayer(files){
 const f={...files};
 f['index.html']=once(f['index.html'],'<html lang="ko" data-beta-pages>','<html lang="ko" data-online-player="__CORIUM_ONLINE_ID__">');
 const old=f['index.html'];f['index.html']=old.replace(/<script src="\.\/territos\/v17\/beta-entry\.js[^"]*"><\/script>/g,'');
 if(old===f['index.html'])throw Error('old beta entry not removed');
 f['index.html']=once(f['index.html'],'<link rel="manifest" href="./assets/identity/beta/manifest.webmanifest">','<link rel="manifest" href="/online.webmanifest"><link rel="stylesheet" href="/online-menu.css">');
 f['index.html']=once(f['index.html'],'</body>','<script src="/online-menu.js"></script></body>');
 f['index.html']=f['index.html'].replace('content="CORIUM BETA"','content="CORIUM ONLINE BETA"').replace(/<span class="version">[^<]+<\/span>/,'<span class="version">v1.314 · ONLINE BETA</span>');
 f['index.html']=once(f['index.html'],'<div class="mastEnd">','<div class="mastEnd"><a class="online-account" id="onlineAccount" href="/account">온라인 계정</a><span id="onlineCreditLabel">연습 재화</span>');
 const ns="document.documentElement.dataset.onlinePlayer";
 for(const [path,keys] of [['territos/commander.js',['beta_corium_profiles_v15','beta_corium_session_v15']],['territos/legacy.js',['beta_corium_v14','beta_corium-profile-v1']],['territos/v17/sound.js',['beta_corium_music_v17']]]){
  for(const key of keys)f[path]=once(f[path],"'"+key+"'","'online_practice:'+"+ns+"+':"+key+"'");
 }
 // The old transfer importer is omitted. Neither local rewards nor old saves become cloud progress.
 f['territos/v17/skill-book.js']=once(f['territos/v17/skill-book.js'],"'corium-skill-revisions-'+new URL(document.baseURI).pathname","'online-practice-skill-'+document.documentElement.dataset.onlinePlayer+new URL(document.baseURI).pathname");
 f['territos/v17/skill-book.js']=once(f['territos/v17/skill-book.js'],'<script>globalThis.CORIUM_SKILL_PREVIEW=true<\\/script>','<script src="/online-skill-preview.js"><\\/script>');
 f['territos/v17/expedition.js']=once(f['territos/v17/expedition.js'],'싱글 플레이</button><button id="friends"','캠페인 (연습)</button><button id="onlineAi" type="button">AI 대전</button><button id="friends"');
 f['territos/v17/expedition.js']=once(f['territos/v17/expedition.js'],"    $('friends').onclick=()=>{if(!friends){friendsScreen();$('friends').focus({preventScroll:true});uiSound('open')}};","    $('friends').onclick=()=>location.assign('/friend');\n    $('onlineAi').onclick=()=>location.assign('/ai');");
 f['territos/v17/expedition.js']=once(f['territos/v17/expedition.js'],"<p class=\"storySmall\">초대 링크로 함께하는 1:1 대전은 준비 중입니다</p>","<p class=\"storySmall\">친구대전은 서버 검증 화면에서 진행됩니다.</p>");
 f['territos/v17/shell.js']=once(f['territos/v17/shell.js'],'<span>진행 데이터</span>','<span>연습 캠페인 데이터 (기기 저장)</span>');
 return f;
}
