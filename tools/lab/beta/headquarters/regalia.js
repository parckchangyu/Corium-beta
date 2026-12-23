// Classic menu scripts must be usable before Three loads. The packager
// supplies the same insignia(id) lookup that the miniature shader uses.
const RankInsignia=(()=>{
  /* equipment enamel */
  function pin(id,promoted){
    if(promoted!==true)return '';
    const enamel=insignia(id);
    if(enamel==null)return '';
    const color='#'+enamel.toString(16).padStart(6,'0');
    return '<i class="rankClasp" role="img" aria-label="승급" style="--enamel:'+color+'"></i>';
  }
  function promoted(id){
    return profileData.growth?.[id]?.promoted===true;
  }
  function portrait(id,image){
    if(!promoted(id))return image;
    return '<i class="rankPortrait">'+image+pin(id,true)+'</i>';
  }
  // Only menu previews use the account. Field tokens get their own side's
  // immutable deployment snapshot, even if both sides picked the same ID.
  function token(u){
    return tokenFront({...u,promoted:promoted(u.id)});
  }
  return {pin,portrait,token};
})();
