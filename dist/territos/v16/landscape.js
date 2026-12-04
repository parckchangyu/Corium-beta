const LandscapeGate = (() => {
  const portrait = matchMedia('(orientation: portrait)');
  function blocked() {
    return portrait.matches;
  }
  function sync() {
    const stop = blocked();
    document.documentElement.classList.toggle('portrait-locked',stop);
    const notice = document.getElementById('orientationGate');
    if(notice)notice.hidden=!stop;
    if(stop && document.activeElement instanceof HTMLElement)document.activeElement.blur();
  }
  sync();
  window.addEventListener('resize',sync);
  if (portrait.addEventListener) portrait.addEventListener('change',sync);
  else portrait.addListener?.(sync);
  window.addEventListener('pageshow',sync);
  document.addEventListener('DOMContentLoaded',sync);
  return Object.freeze({blocked});
})();
