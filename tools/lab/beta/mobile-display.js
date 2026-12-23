// Local overrides belong to this display, never to a squad, cloud revision or save.
// Keep inheriting each untouched option from the user's existing account settings.
const MobileDisplay=(()=>{
  const key='corium:beta:display:v1';
  const valid=(k,v)=>k==='fps'?[30,60].includes(v):k==='quality'?['auto','low'].includes(v):
    ['particles','reduceMotion','vibration'].includes(k)&&typeof v==='boolean';
  function read(){
    try{
      const stored=JSON.parse(localStorage.getItem(key));
      if(stored&&typeof stored==='object'&&!Array.isArray(stored))
        return Object.fromEntries(Object.entries(stored).filter(([k,v])=>valid(k,v)));
    }catch{}
    return {};
  }
  function settings(account){
    const overrides=read();
    if(!('reduceMotion' in overrides)&&globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      overrides.reduceMotion=true;
    return {...account,...overrides};
  }
  function save(k,v){
    if(!valid(k,v))return false;
    try{localStorage.setItem(key,JSON.stringify({...read(),[k]:v}));return true}
    catch{return false}
  }
  return Object.freeze({settings,save});
})();
