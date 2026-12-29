// Shared account shell. Only the server's seat projection reaches the player.
// Credentials, recovery, invitations and series results stay in this window.
(()=>{
  'use strict';
  const query=new URLSearchParams(location.search);
  let wantsRoom=query.get('mode')==='friends'&&!location.hash;
  const launch='./unity-beta/?release=23120e9518b37f66f9';
  const gate='yes'==='yes';
  const home=document.getElementById('homeLink');
  let frame=null,latest=null,bootTimer=0,noticeTimer=0,disabled=false,active=false;
  let preload=false;
  const notice=document.createElement('div');
  notice.id='corium-sync';notice.setAttribute('role','status');
  notice.style.cssText='position:fixed;top:13%;left:50%;transform:translateX(-50%);padding:.5em 1.3em;background:#0b1b27ed;color:#d3edff;border-left:3px solid #ffcc75;font:700 14px system-ui;z-index:2147483646;pointer-events:none';
  notice.hidden=true;document.body.append(notice);
  function notify(text,ms=2400){
    clearTimeout(noticeTimer);
    notice.textContent=text;notice.hidden=!text;
    if(text&&ms)noticeTimer=setTimeout(()=>notify(''),ms);
  }
  function close(){
    clearTimeout(bootTimer);
    notify('');
    if(!frame)return;
    const old=frame;frame=null;latest=null;
    document.documentElement.removeAttribute('data-online-unity');
    if(active){
      globalThis.Howler?.mute(false);
      FieldMusic.update();
    }
    active=false;
    try{old.contentWindow.CoriumGame?.BindRemote(null);old.contentWindow.CoriumQuit?.()}catch{}
    old.remove();
  }
  function fallback(){
    disabled=true;close();notify('현재 전장으로 계속합니다');
  }
  function show(){
    if(!gate||disabled||frame)return;
    frame=document.createElement('iframe');
    frame.id='corium-match';frame.title='친선전';frame.allow='autoplay; fullscreen; gamepad';
    frame.style.cssText='border:0;position:fixed;inset:0;width:100%;height:100%;opacity:0;pointer-events:none;z-index:2147483600;background:#08111a';
    frame.src=launch+'&seat=1';
    document.body.append(frame);
    bootTimer=setTimeout(fallback,90000);
  }
  const send=op=>FriendLink.act(op);
  // Require both the exact same-origin frame identity and a real room.
  window.CoriumTakeSeat=child=>{
    if(!latest||!frame||child!==frame.contentWindow||!FriendField.active())return false;
    return child.CoriumGame.BindRemote(latest,send);
  };
  window.CoriumReadySeat=child=>{
    if(!frame||child!==frame.contentWindow||!FriendField.active()||!latest)return;
    clearTimeout(bootTimer);active=true;
    document.documentElement.dataset.onlineUnity='playing';
    globalThis.Howler?.mute(true);
    frame.style.opacity='1';frame.style.pointerEvents='auto';
    frame.contentWindow.focus();
  };
  window.CoriumForfeit=child=>{
    if(child!==frame?.contentWindow||!active||!FriendField.active())return false;
    FriendLink.surrender().catch(()=>notify('연결을 확인한 후 다시 시도하세요'));return true;
  };
  const f=window.FriendField;
  const receive=f.receive,result=f.result,reset=f.reset,connection=f.connection;
  f.receive=(view,silent)=>{
    receive(view,silent);
    if(!gate||disabled||!f.active()||view.winner!=null)return;
    latest=view;
    if(!frame){show();return}
    try{
      const w=frame.contentWindow;
      if(w.CoriumOnline&&!w.CoriumGame.BindRemote(view,send))fallback();
    }catch{fallback()}
  };
  f.connection=late=>{
    connection(late);
    if(active&&late)notify('친선전 재연결 중',1100);
  };
  f.result=msg=>{close();return result(msg)};
  f.reset=()=>{close();disabled=false;return reset()};
  function room(){
    if(!window.FriendLink)return;
    if(wantsRoom&&FriendLink.available()&&!document.querySelector('#coriumBoot,dialog[open]')&&!f.active()){
      wantsRoom=false;
      if(!FriendLink.room()&&!FriendLink.code()&&!document.querySelector('.friendLobby')){
        showMenu('stages');Expedition.friendsScreen();
      }
    }
    // Fetch the two large assets while choosing a team, never on an invitation preview.
    if(gate&&!preload&&FriendLink.room()?.seat!=null&&!navigator.connection?.saveData&&!f.active()){
      preload=true;
      for(const url of ["./unity-beta/r-914b2279bb722a6d56e9c2ad33e1fe867bf24c72-52491388071/Build/Build-Web.data","./unity-beta/r-914b2279bb722a6d56e9c2ad33e1fe867bf24c72-52491388071/Build/Build-Web.wasm"]){
        const link=document.createElement('link');link.rel='prefetch';link.as='fetch';link.href=url;
        link.crossOrigin='anonymous';document.head.append(link);
      }
    }
  }
  setInterval(room,400);
  addEventListener('pagehide',close);
  // Back to the Unity operation selector, without bypassing a ready room or battle.
  if(home){
    home.title='작전 선택으로 돌아가기';
    home.addEventListener('click',ev=>{
      if(f.active()||FriendLink.room()?.seat!=null||document.querySelector('dialog[open]'))return;
      ev.preventDefault();ev.stopImmediatePropagation();location.assign('./');
    },true);
  }
  new MutationObserver(()=>{
    const toast=document.getElementById('toast');
    if(active&&toast.classList.contains('show')&&toast.textContent)notify(toast.textContent);
  }).observe(document.getElementById('toast'),{childList:true,attributes:true,subtree:true});
})();
