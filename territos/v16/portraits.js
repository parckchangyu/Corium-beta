// Portrait identities deliberately follow stable catalog IDs, even if a captain is renamed.
const PortraitArt = (() => {
  const portraits=new Map(UNITS.map(u=>[u.id,'./territos/v17/portraits/'+u.id+'.webp?v=1321']));
  function url(id) {
    return portraits.get(id) || '';
  }
  function style(id) {
    const image = url(id);
    return image ? `background-image:url('${image}');background-size:cover;background-position:center;background-repeat:no-repeat` : '';
  }
  return Object.freeze({url, style});
})();
