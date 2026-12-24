import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {installFriendField} from './field.mjs';

function socketURL(value){
  if(!value)return '';
  const url=new URL(value);
  if(url.username||url.password||url.search||url.hash||
     url.protocol!=='wss:'&&!(url.protocol==='ws:'&&['localhost','127.0.0.1'].includes(url.hostname)))
    throw Error('Expected a secure friendly match endpoint or a loopback test endpoint');
  if(url.pathname==='/')url.pathname='/play';
  if(url.pathname!=='/play')throw Error('Friendly match endpoint must use /play');
  return url.href;
}

export async function installFriends(output){
  const url=socketURL(process.env.FRIEND_URL??'wss://corium-friends.onrender.com/play');
  const load=name=>readFile(new URL(name,import.meta.url),'utf8');
  const edits=new Map();
  const patch=async(name,apply)=>{
    const key=join(output,name);
    edits.set(key,apply(edits.get(key)??await readFile(key,'utf8')));
  };
  const one=(s,anchor,value)=>{
    if(s.indexOf(anchor)<0||s.indexOf(anchor)!==s.lastIndexOf(anchor))throw Error('Missing or repeated friendly match integration site '+JSON.stringify(anchor));
    return s.replace(anchor,()=>value);
  };
  await installFriendField(patch,one);
  await patch('territos/v17/expedition.js',s=>{
    const snippet="    pane.innerHTML=playModes(true)+'<h2>친구대전</h2><p class=\"storySmall\">초대 링크로 함께하는 1:1 대전은 준비 중입니다</p>';";
    s=one(s,snippet,`    if(!globalThis.FriendLink?.available())return;
    pane.innerHTML=playModes(true);
    CoriumLobby.mount(pane);`);
    s=one(s,'playModes,bindModes,growthAdapter};','playModes,bindModes,friendsScreen,growthAdapter};');
    s=one(s,'>친구대전</button>', '>친선전</button>');
    s=one(s,"    $('friends').onclick=()=>{if(!friends){",`    $('friends').hidden=!globalThis.FriendLink?.available();
    $('friends').onclick=()=>{if(!friends&&globalThis.FriendLink?.available()){`);
    return s;
  });
  const css=await load('lobby.css');
  await patch('beta-portal.css',s=>s+'\n'+css+'\n#main[data-screen=stages] #friends[hidden]{display:none}\n');
  const scripts=await Promise.all(['codec.js','lobby.js','effects.js','field.js','client.js'].map(load));
  const bundled=one(scripts.join('\n;\n'),'__FRIEND_ENDPOINT__',JSON.stringify(url));
  await patch('beta-portal.js',s=>{
    const anchor='  function currentAccount(owner,session){';
    s=one(s,anchor,`  globalThis.CoriumFriendReady=()=>!!(cloudReady&&user&&auth&&!closing&&!conflict&&
    currentAccount(user,auth.session)&&!inAcademy());
  globalThis.CoriumFriendAccess=async()=>{
    const owner=user,session=auth?.session;
    if(!globalThis.CoriumFriendReady())throw Error('로그인 필요');
    await sync();await refresh();
    if(globalThis.CoriumFriendReady()&&currentAccount(owner,session))return auth.access;
    throw Error('계정 연결 확인');
  };
`+anchor);
    return s+'\n;\n'+bundled+'\n';
  });
  for(const [file,body] of edits)await writeFile(file,body);
}
