// Real DOM layers also survive a drag clone, including the gilded pin.
function vaultEtch(coat){
  return '<i class="tokenSlab" aria-hidden="true"></i><i class="tokenBust" aria-hidden="true"></i>'+
    '<i class="tokenInlay'+(coat>=4?' vaultEtch':'')+'" aria-hidden="true"></i>';
}
