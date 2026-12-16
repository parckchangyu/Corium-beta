// Both the roster and command dock use the same ID. Remember failed routes
// across HUD rebuilds, even if two <img> elements fail in the same frame.
function installPortraitRecovery(portraits, previews) {
  if (typeof document === 'undefined') return;
  const primary = new Map(portraits), routes = new Map(), offline = new Map();
  for (const [id, url] of primary) {
    const mirror = url.replace('/v17/portraits/', '/v16/portraits/');
    routes.set(url, {id, next:mirror});
    routes.set(mirror, {id, next:previews[id]});
  }
  document.addEventListener('error', event=>{
    const image = event.target;
    if (image.tagName !== 'IMG' || !image.isConnected || image.naturalWidth) return;
    const src = image.getAttribute('src'), route = routes.get(src);
    if (!route || image.currentSrc && image.currentSrc !== image.src) return;
    const {id, next} = route;
    if (portraits.get(id) === src) {
      portraits.set(id, next);
      if (next === previews[id]) offline.set(next, id);
    }
    image.src = portraits.get(id);
  }, true);

  // Reconnect only the units using local previews. Never replace a slot
  // already reassigned to a different unit, or retry every HUD update.
  function reconnect() {
    if (!offline.size || navigator.onLine === false) return;
    for (const id of offline.values()) portraits.set(id, primary.get(id));
    for (const image of document.images) {
      const id = offline.get(image.getAttribute('src'));
      if (id) image.src = primary.get(id);
    }
    offline.clear();
  }
  window.addEventListener('online', reconnect);
  window.addEventListener('pageshow', event=>{ if (event.persisted) reconnect() });
  document.addEventListener('visibilitychange', ()=>{ if (!document.hidden) reconnect() });
}
