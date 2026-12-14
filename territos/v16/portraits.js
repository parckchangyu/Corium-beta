function crest(id){
  // Tactical marker, never a substitute for a signed portrait or token.
  if(!/^M(0[1-9]|1\d|20)$/.test(id))return '';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 110"><rect width="96" height="110" fill="#142635"/><path fill="#253f52" stroke="#e3c489" stroke-width="2" d="M12 16L48 6L84 16V60L48 94L12 60Z"/><path fill="#eed49d" d="M26 29L39 38L48 20L57 38L70 29L65 49H31ZM32 52H64V56H32Z"/><text x="48" y="76" font-size="17" font-family="sans-serif" text-anchor="middle" fill="white">'+id+'</text></svg>';
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
// Portrait identities deliberately follow stable catalog IDs, even if a captain is renamed.
const PortraitArt = (() => {
  const portraits=new Map(UNITS.map(u=>[u.id,'./territos/v17/portraits/'+u.id+'.webp?v=1413']));
  function url(id) {
    return portraits.get(id) || '';
  }
  function style(id) {
    const image = url(id);
    return image ? `background-image:url('${image}');background-size:cover;background-position:center;background-repeat:no-repeat` : '';
  }
  return Object.freeze({url, style});
})();
