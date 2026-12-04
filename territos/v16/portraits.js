// Portrait identities deliberately follow stable catalog IDs, even if a captain is renamed.
const PortraitArt = (() => {
  const portraits = new Map();
  for (const faction of ['U', 'B', 'A']) {
    for (let entry = 1; entry <= 20; entry++) {
      const id = faction + String(entry).padStart(2, '0');
      portraits.set(id, './territos/v17/portraits/' + id + '.webp');
    }
  }
  function url(id) {
    return portraits.get(id) || '';
  }
  function style(id) {
    const image = url(id);
    return image ? `background-image:url('${image}');background-size:cover;background-position:center;background-repeat:no-repeat` : '';
  }
  return Object.freeze({url, style});
})();
