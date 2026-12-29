// The original image stays in place as a fallback and preserves hit geometry.
function vaultEtch(coat){
  return '<i class="tokenInlay'+(coat>=4?' vaultEtch':'')+'" aria-hidden="true"></i>';
}
// Resolve the actual image before inserting the DOM. A promoted face has no
// intermediate common request, even after a cold load or a quick flip.
function vaultFace785(u,coat,back=false){
  const base=tokenUrl(u,back);
  if(!coat)return base;
  const name=back?u.id[0]+coat+'-back':u.id+'-'+coat;
  return base.slice(0,base.lastIndexOf('/')+1)+'regalia/'+name+'.webp?v=1785-prism';
}
