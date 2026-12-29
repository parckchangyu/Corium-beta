(()=>{
  // The first standalone Unity player used separate local victories. Keep its
  // old URL as a redirect, never enter a second campaign or import that save.
  let ok=false;
  try{
    ok=parent!==window&&parent.location.origin===location.origin&&
      new URLSearchParams(location.search).get('stage')==='__BUILD__'&&
      parent.CoriumAttachStage?.(window)===true;
  }catch{}
  if(!ok){
    if(parent===window)location.replace('../'+location.search+location.hash);
    window.coriumStageFailed=1;
    return;
  }
  window.CoriumStage=true;window.CoriumOnline=true;
  const c=document.querySelector('canvas');
  c.addEventListener('webglcontextlost',()=>{window.coriumStageFailed=1});
  window.addEventListener('error',()=>{window.coriumStageFailed=1});
})();
