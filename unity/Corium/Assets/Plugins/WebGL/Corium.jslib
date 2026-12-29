mergeInto(LibraryManager.library,{
  // Unity reports readiness only after the rules, roster and menu assets load.
  CoriumMenuReady: function(){
    window['coriumReady']='2.000';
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
