// Keep the badge above the metal and the portrait outside its reflection.
// Self-contained SVG backgrounds also work on a duplicate drag token.
function vaultEtch(coat){
  return '<i class="tokenInlay'+(coat>=4?' vaultEtch':'')+'" aria-hidden="true"></i>';
}
