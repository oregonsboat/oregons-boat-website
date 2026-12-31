// Count actions, never identities. No visitor IDs, storage, raw referrers or query strings.
(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  function track(kind, label = '') {
    fetch('/api/activity', {
      method:'POST', keepalive:true, referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'}, body:JSON.stringify({kind,label}),
    }).catch(() => {});
  }
  window.boatActivity = track;
  document.addEventListener('click', event => {
    if (event.target.closest('a[href^="https://maps.google.com/"]')) track('directions');
  });
  if (location.hash.startsWith('#confirm=') || location.hash.startsWith('#unsubscribe=')) return;
  const host = document.referrer ? new URL(document.referrer).hostname : '';
  if (host && (host === location.hostname || /^(www\.)?oregonsboat\.org$/.test(host))) return;
  const sources = {
    Google:['google.com','google.ca','google.co.uk'], YouTube:['youtube.com','youtu.be'],
    Facebook:['facebook.com','fb.com'], Instagram:['instagram.com'], Bing:['bing.com'],
  };
  const source = Object.keys(sources).find(key => sources[key].some(d => d===host || host.endsWith('.'+d)));
  const tag = new URLSearchParams(location.search).get('utm_source')?.toLowerCase();
  const tagged = Object.keys(sources).find(key => key.toLowerCase() === tag);
  track('arrival',tagged || source || (host?'Other sites':'Direct or unknown'));
})();
