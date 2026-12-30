mergeInto(LibraryManager.library,{
  CoriumPublishBed:function(stage,samples,ptr){
    // The managed input is only pinned during this call. Keep a small
    // independent copy even if the native heap later grows or is recycled.
    var offset=ptr>>>2;
    window['coriumTerrainBed']={
      'stage':stage,'samples':samples,
      'heights':HEAPF32.slice(offset,offset+samples*samples)
    };
  }
});
