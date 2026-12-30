mergeInto(LibraryManager.library,{
  CoriumBeginRigSample:function(){
    window['coriumRigSample']=Object.create(null);
    window['coriumRigMeta']=Object.create(null);
  },
  CoriumReadRig:function(id,side,serial,time,x,y,yaw,ptr){
    var key=UTF8ToString(id),meta=window['coriumRigMeta'];
    // A mirrored duel can contain the same portrait twice. The local
    // player's instance always wins that lookup, independent of order.
    if(meta[key]&&meta[key]['side']===0&&side!==0)return;
    var start=ptr>>>2;
    window['coriumRigSample'][key]=Array.prototype.slice.call(HEAPF32.subarray(start,start+63));
    meta[key]={'time':time,'side':side,'serial':serial,'x':x,'y':y,'yaw':yaw};
  }
});
