// Keep just the last counted week, its audience group and pages counted that week
// in this browser. No visitor ID, page history across weeks or subscriber details.
(() => {
  const marker = 'oregonBoat.countedWeek';
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') {
    try { localStorage.removeItem(marker); } catch {}
    return;
  }
  function post(data) {
    return fetch('/api/activity', {
      method:'POST', keepalive:true, referrerPolicy:'no-referrer',
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(data),
    }).catch(() => null);
  }
  function track(kind, label = '') {
    return post({kind,label});
  }
  function publicPage() {
    const path = location.pathname.replace(/\.html$/, '').replace(/^\/index$/, '/');
    return ['/','/film','/boatshow','/timeline','/share','/curators','/drift-boat-people'].includes(path) ? path : null;
  }
  async function countBrowser() {
    const page = publicPage();
    if (!page) return;
    // Use Pacific calendar dates even across daylight saving and year boundaries.
    const date = new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Los_Angeles'}).format(new Date());
    const monday = new Date(date + 'T00:00:00Z');
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    const week = monday.toISOString().slice(0, 10);
    monday.setUTCDate(monday.getUTCDate() - 7);
    const prior = monday.toISOString().slice(0, 10);
    const saved = localStorage.getItem(marker);
    let last;
    try { last = JSON.parse(saved); } catch {}
    const first = last?.week !== week;
    const group = !first ? last.group : last?.week === prior ? 'retained' : last?.week ? 'returning' : 'new';
    const pages = first ? [] : last.pages;
    if (pages.includes(page)) return;
    // Reserve before navigating. The exclusive lock also protects concurrent tabs.
    const next = JSON.stringify({week,group,pages:[...pages,page]});
    localStorage.setItem(marker, next);
    const response = await post({kind:'weekly_visitor',label:page,group,first});
    if (response?.status !== 201 && localStorage.getItem(marker) === next) {
      if (saved) localStorage.setItem(marker, saved);
      else localStorage.removeItem(marker);
    }
  }
  function countOnce() {
    // Serialize first loads in multiple tabs. Skip this metric if storage is blocked.
    const result = navigator.locks ? navigator.locks.request(marker, countBrowser) : countBrowser();
    result.catch(() => {});
  }
  window.boatActivity = track;
  document.addEventListener('click', event => {
    if (event.target.closest('a[href^="https://maps.google.com/"]')) track('directions');
  });
  if (location.hash.startsWith('#confirm=') || location.hash.startsWith('#unsubscribe=')) return;
  if (document.prerendering) document.addEventListener('prerenderingchange', countOnce, {once:true});
  else countOnce();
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
