mergeInto(LibraryManager.library,{
  // Unity reports readiness only after the rules, roster and menu assets load.
  CoriumMenuReady: function(){
    window['coriumOnlineCapable']=1;
    window['coriumReady']='2.000';
  },
  CoriumIsStage: function(){return window['CoriumStage']===true?1:0;},
  CoriumStageFailed: function(){window['coriumStageFailed']=1;},
  CoriumIsOnline: function(){return window['CoriumOnline']===true?1:0;},
  CoriumOpenPortal: function(friends){
    var route=friends?'friends':'hq';
    if(typeof window['CoriumOpen']==='function')window['CoriumOpen'](route);
    else window.location.assign('../?mode='+route);
  },
  CoriumRequestSurrender: function(){
    if(window['CoriumOnline']!==true||typeof window['CoriumSurrender']!=='function')return 0;
    try{
      var request=window['CoriumSurrender']();
      if(request&&typeof request.catch==='function')request.catch(function(){});
      return request===false?0:1;
    }catch(e){return 0;}
  },
  CoriumRendered: function(battle,loaded,expected){
    window['coriumView']=battle?'battle':'menu';
    window['coriumLoaded']=loaded;
    window['coriumExpected']=expected;
  },
  CoriumRead: function(op,ptr){
    var api=window['CoriumGame'];
    var s=op===0?api['Lobby']():op===1?api['Start'](UTF8ToString(ptr)):op===3?api['Preview'](UTF8ToString(ptr)):api['Snapshot']();
    var n=lengthBytesUTF8(s)+1,buf=_malloc(n);
    stringToUTF8(s,buf,n);return buf;
  },
  CoriumOrder:function(ptr){return window['CoriumGame']['Order'](UTF8ToString(ptr))?1:0;},
  CoriumTick:function(dt){window['CoriumGame']['Tick'](dt);}
});
