/* Oregon's Boat timeline.
   Desktop: a story card with prev/next arrows and a draggable, zoomable year ruler.
   Phones (under 820px): a simple vertical list.
   Data: the published timeline from /api/timeline (Cloudflare), with
   data/timeline.json as a backup if the service can't be reached. */
(() => {
  const DATA_URL = '/api/timeline';
  const BACKUP_URL = '/data/timeline.json?v=2';
  const DESKTOP = window.matchMedia('(min-width: 820px)');
  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

  const root = document.getElementById('tl');
  const list = document.getElementById('tl-list');
  if (!root || !list) return;

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtPoint = (p) => {
    if (!p || !p.year) return '';
    if (!p.month) return String(p.year);
    return MONTHS[p.month - 1] + (p.day ? ' ' + p.day + ',' : '') + ' ' + p.year;
  };
  const fmtDate = (e) => e.display_date ||
    ((e.approx ? 'About ' : '') + fmtPoint(e.start) + (e.end ? ' – ' + fmtPoint(e.end) : ''));
  const yearOf = (p) => p.year + ((p.month || 1) - 1) / 12 + ((p.day || 1) - 1) / 365;
  const paras = (t) => (t || '').trim() ? esc(t.trim()).split(/\n\s*\n/)
    .map((x) => '<p>' + x.replace(/\n/g, '<br>') + '</p>').join('') : '';
  const mediaHTML = (m, alt, lazy) => {
    if (!m || !m.url) return '';
    const cap = (m.caption ? '<span class="tl-caption">' + esc(m.caption) + '</span>' : '') +
      (m.credit ? '<span class="tl-credit">' + esc(m.credit) + '</span>' : '');
    const size = m.width && m.height ? ' width="' + Number(m.width) + '" height="' + Number(m.height) + '"' : '';
    return '<figure class="tl-media"><img src="' + esc(m.url) + '" alt="' + esc(m.caption || alt) + '"' + size +
      (lazy ? ' loading="lazy"' : '') + ' decoding="async">' +
      (cap ? '<figcaption>' + cap + '</figcaption>' : '') + '</figure>';
  };

  let title = null;
  let events = [];
  let span = '';

  const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  getJSON(DATA_URL)
    .catch(() => getJSON(BACKUP_URL))
    .then((data) => {
      title = data.title || { headline: 'Timeline' };
      events = (data.events || []).slice().sort((a, b) => yearOf(a.start) - yearOf(b.start));
      events.forEach((e) => { e._y = yearOf(e.start); e._ye = e.end ? yearOf(e.end) : null; });
      if (events.length) {
        const last = events.reduce((m, e) => Math.max(m, e.end ? e.end.year : e.start.year), 0);
        span = events[0].start.year + ' – ' + last;
      }
      const kicker = document.getElementById('tl-range');
      if (kicker && span) kicker.textContent = 'Timeline · ' + span;
      buildList();
      buildDesktop();
    })
    .catch(() => {
      root.innerHTML = list.innerHTML = '';
      const msg = document.getElementById('tl-error');
      if (msg) msg.hidden = false;
    });

  // Count a story after two seconds in view, once per page load.
  const viewed = new Set();
  const timers = new Map();
  function watch(id, visible) {
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (!visible || viewed.has(id)) return;
    timers.set(id, setTimeout(() => {
      if (document.hidden || viewed.has(id)) return;
      if (!viewed.size) window.boatActivity?.('timeline_engaged');
      viewed.add(id);
      window.boatActivity?.('entry', id);
    }, 2000));
  }
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const e of entries) watch(e.target.dataset.story || e.target.id, e.isIntersecting);
  }, {rootMargin:'-25% 0px -25% 0px'});

  /* ---------- Phone list ---------- */
  function buildList() {
    let html = '<li class="tl-li tl-li--title">' + mediaHTML(title.media, title.headline, false) +
      '<div class="tl-li-titletext"><p class="tl-kicker">' + esc(span) + '</p><h2>' + esc(title.headline) +
      '</h2>' + paras(title.text) + '</div></li>';
    events.forEach((e) => {
      html += '<li class="tl-li" id="' + esc(e.id) + '"><p class="tl-date">' + esc(fmtDate(e)) + '</p>' +
        '<h2 class="tl-headline">' + esc(e.headline) + '</h2>' + mediaHTML(e.media, e.headline, true) +
        '<div class="tl-body">' + paras(e.text) + '</div></li>';
    });
    list.innerHTML = html;
    if (observer) list.querySelectorAll('li[id]').forEach(el => observer.observe(el));
  }

  /* ---------- Desktop story card + year ruler ---------- */
  const FLAG_W = 150, FLAG_H = 30, ROW_H = 36, RULER_H = 34, TOP_PAD = 12;
  const ZOOMS = [8, 12, 18, 27, 40, 60, 90, 135, 200];
  let idx = 0, zoom = 0, ppy = 0, y0 = 0, y1 = 0, trackW = 0, offset = 0, rows = 5;
  let stage, wrap, prevBtn, nextBtn, nav, track, markersEl, rulerEl, built = false;

  function buildDesktop() {
    root.innerHTML =
      '<div class="tl-stagewrap">' +
        '<div class="tl-stage" aria-live="polite"></div>' +
        arrowHTML('prev', 'Previous') + arrowHTML('next', 'Next') +
      '</div>' +
      '<div class="tl-nav" aria-label="Year ruler">' +
        '<div class="tl-track"><div class="tl-markers"></div><div class="tl-ruler"></div></div>' +
        '<div class="tl-zoom"><button type="button" data-z="1" aria-label="Zoom in">+</button>' +
        '<button type="button" data-z="-1" aria-label="Zoom out">−</button></div>' +
      '</div>';
    wrap = root.querySelector('.tl-stagewrap');
    stage = root.querySelector('.tl-stage');
    prevBtn = root.querySelector('.tl-prev');
    nextBtn = root.querySelector('.tl-next');
    nav = root.querySelector('.tl-nav');
    track = root.querySelector('.tl-track');
    markersEl = root.querySelector('.tl-markers');
    rulerEl = root.querySelector('.tl-ruler');
    built = true;

    prevBtn.addEventListener('click', () => go(idx - 1));
    nextBtn.addEventListener('click', () => go(idx + 1));
    root.querySelector('.tl-zoom').addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (b) setZoom(zoom + Number(b.dataset.z));
    });
    stage.addEventListener('click', (ev) => { if (ev.target.closest('.tl-begin')) go(1); });
    bindDrag();
    bindSwipe();

    const first = events.length ? events[0]._y : 1900;
    const last = events.reduce((m, e) => Math.max(m, e._ye || e._y), first);
    y0 = Math.floor((first - 3) / 5) * 5;
    y1 = Math.ceil((last + 3) / 5) * 5;
    zoom = fitZoom();
    layout();

    const start = indexFromHash();
    go(start, { instant: true, keepHash: true });
    if (!DESKTOP.matches && start > 0) scrollListTo(events[start - 1].id);
  }

  function arrowHTML(dir, label) {
    const path = dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7';
    return '<button type="button" class="tl-arrow tl-' + dir + '" aria-label="' + label + '">' +
      '<span class="tl-chev" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + path +
      '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
      '<span class="tl-arrow-date"></span><span class="tl-arrow-head"></span></button>';
  }

  // Lay markers into rows so flags don't overlap; returns rows needed.
  function placeRows(scale) {
    const ends = [];
    let need = 0;
    events.forEach((e) => {
      const x = (e._y - y0) * scale;
      const right = Math.max(x + FLAG_W + 6, e._ye ? (e._ye - y0) * scale : 0);
      let r = ends.findIndex((end) => end <= x);
      if (r === -1) { r = ends.length; ends.push(0); }
      ends[r] = right;
      e._x = x; e._row = r;
      need = Math.max(need, r + 1);
    });
    return need;
  }

  function fitZoom() {
    rows = Math.max(1, Math.floor((nav.clientHeight - RULER_H - TOP_PAD) / ROW_H));
    for (let z = 0; z < ZOOMS.length; z++) if (placeRows(ZOOMS[z]) <= rows) return z;
    return ZOOMS.length - 1;
  }

  function layout() {
    ppy = ZOOMS[zoom];
    rows = Math.max(1, Math.floor((nav.clientHeight - RULER_H - TOP_PAD) / ROW_H));
    placeRows(ppy);
    trackW = (y1 - y0) * ppy;
    track.style.width = trackW + 'px';
    const rulerTop = nav.clientHeight - RULER_H;

    // Ruler ticks
    const step = [1, 2, 5, 10, 20, 25, 50].find((s) => s * ppy >= 64) || 50;
    let ticks = '';
    for (let y = y0; y <= y1; y++) {
      const major = y % step === 0;
      if (!major && ppy < 7) continue;
      ticks += '<span class="tl-tick' + (major ? ' tl-tick--major' : '') + '" style="left:' +
        ((y - y0) * ppy) + 'px">' + (major ? '<b>' + y + '</b>' : '') + '</span>';
    }
    rulerEl.innerHTML = ticks;

    // Markers (rows beyond the space available stack on the last row)
    markersEl.innerHTML = events.map((e, i) => {
      const row = Math.min(e._row, rows - 1);
      const top = TOP_PAD + row * ROW_H;
      const spanW = e._ye ? Math.max(0, (e._ye - e._y) * ppy) : 0;
      return '<div class="tl-marker' + (i + 1 === idx ? ' is-active' : '') + '" data-i="' + (i + 1) +
        '" style="left:' + e._x + 'px;top:' + top + 'px">' +
        (spanW ? '<span class="tl-span" style="width:' + spanW + 'px"></span>' : '') +
        '<span class="tl-mline" style="height:' + (rulerTop - top - FLAG_H) + 'px"></span>' +
        '<button type="button" class="tl-flag" title="' + esc(fmtDate(e) + ': ' + e.headline) + '">' +
        esc(e.headline) + '</button></div>';
    }).join('');
    markersEl.querySelectorAll('.tl-flag').forEach((b) => {
      b.addEventListener('click', (ev) => {
        if (dragMoved) { ev.preventDefault(); return; }
        go(Number(b.parentNode.dataset.i));
      });
    });
    root.querySelector('[data-z="1"]').disabled = zoom >= ZOOMS.length - 1;
    root.querySelector('[data-z="-1"]').disabled = zoom <= 0;
  }

  function setZoom(z) {
    z = Math.max(0, Math.min(ZOOMS.length - 1, z));
    if (z === zoom) return;
    const centerYear = y0 + (offset + nav.clientWidth / 2) / ppy;
    zoom = z;
    layout();
    setOffset((centerYear - y0) * ppy - nav.clientWidth / 2, true);
  }

  function clampOffset(o) {
    const w = nav.clientWidth, pad = 40;
    if (trackW + pad * 2 <= w) return -(w - trackW) / 2;
    return Math.max(-pad, Math.min(trackW - w + pad + FLAG_W, o));
  }
  function setOffset(o, animate) {
    offset = clampOffset(o);
    track.classList.toggle('is-anim', !!animate && !REDUCED.matches);
    track.style.transform = 'translateX(' + (-offset) + 'px)';
  }

  function centerOn(i, animate) {
    if (i < 1) { setOffset(-40, animate); return; }
    const e = events[i - 1];
    setOffset(e._x + FLAG_W / 2 - nav.clientWidth / 2, animate);
  }

  function slideHTML(i) {
    if (i === 0) {
      const bg = title.media && title.media.url ? ' style="--bg:url(\'' + esc(title.media.url) + '\')"' : '';
      return '<div class="tl-slide tl-slide--title"' + bg + '><div class="tl-title-inner">' +
        '<p class="tl-kicker">' + esc(span) + '</p><h2>' + esc(title.headline) + '</h2>' + paras(title.text) +
        '<button type="button" class="tl-begin">Start the timeline <span aria-hidden="true">→</span></button>' +
        '</div></div>';
    }
    const e = events[i - 1];
    const media = mediaHTML(e.media, e.headline, false);
    return '<article class="tl-slide' + (media ? '' : ' tl-slide--text') + '">' + media +
      '<div class="tl-text"><p class="tl-date">' + esc(fmtDate(e)) + '</p>' +
      '<h2 class="tl-headline">' + esc(e.headline) + '</h2><div class="tl-body">' + paras(e.text) + '</div>' +
      '<p class="tl-count">' + i + ' of ' + events.length + '</p></div></article>';
  }

  function setArrow(btn, j) {
    const ok = j >= 0 && j <= events.length;
    btn.hidden = !ok;
    if (!ok) return;
    const e = j === 0 ? null : events[j - 1];
    btn.querySelector('.tl-arrow-date').textContent = e ? fmtDate(e) : 'Introduction';
    btn.querySelector('.tl-arrow-head').textContent = e ? e.headline : title.headline;
  }

  function go(i, opts) {
    opts = opts || {};
    if (!built || i < 0 || i > events.length) return;
    idx = i;
    const old = stage.querySelector('.tl-slide');
    if (old) {
      if (observer) observer.unobserve(old);
      watch(old.dataset.story, false);
      old.remove();
    }
    stage.insertAdjacentHTML('beforeend', slideHTML(i));
    const slide = stage.lastElementChild;
    if (i && observer) {
      slide.dataset.story = events[i-1].id;
      observer.observe(slide);
    }
    if (opts.instant || REDUCED.matches) slide.classList.add('is-in');
    else requestAnimationFrame(() => requestAnimationFrame(() => slide.classList.add('is-in')));
    wrap.classList.toggle('is-title', i === 0);
    setArrow(prevBtn, i - 1);
    setArrow(nextBtn, i + 1);
    markersEl.querySelectorAll('.tl-marker').forEach((m) =>
      m.classList.toggle('is-active', Number(m.dataset.i) === i));
    centerOn(i, !opts.instant);
    // Preload neighbours' photos
    [i - 1, i + 1].forEach((j) => {
      const e = events[j - 1];
      if (e && e.media && e.media.url) { const im = new Image(); im.src = e.media.url; }
    });
    if (!opts.keepHash) {
      const url = location.pathname + location.search + (i > 0 ? '#' + events[i - 1].id : '');
      history.replaceState(null, '', url);
    }
  }

  function indexFromHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return 0;
    const k = events.findIndex((e) => e.id === id);
    return k === -1 ? 0 : k + 1;
  }

  function scrollListTo(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  /* Dragging and horizontal scrolling on the ruler */
  let dragMoved = false;
  function bindDrag() {
    let startX = 0, startOff = 0, down = false, pid = null;
    nav.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || ev.target.closest('.tl-zoom')) return;
      down = true; dragMoved = false; startX = ev.clientX; startOff = offset; pid = ev.pointerId;
    });
    nav.addEventListener('pointermove', (ev) => {
      if (!down || ev.pointerId !== pid) return;
      const dx = ev.clientX - startX;
      if (!dragMoved && Math.abs(dx) > 5) {
        dragMoved = true;
        nav.setPointerCapture(pid);
        nav.classList.add('is-dragging');
      }
      if (dragMoved) setOffset(startOff - dx, false);
    });
    const end = () => {
      if (!down) return;
      down = false;
      nav.classList.remove('is-dragging');
      setTimeout(() => { dragMoved = false; }, 0);
    };
    nav.addEventListener('pointerup', end);
    nav.addEventListener('pointercancel', end);
    nav.addEventListener('wheel', (ev) => {
      const dx = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : (ev.shiftKey ? ev.deltaY : 0);
      if (!dx) return;
      ev.preventDefault();
      setOffset(offset + dx, false);
    }, { passive: false });
  }

  /* Swipe the story card on touch screens (tablets) */
  function bindSwipe() {
    let sx = 0, sy = 0, on = false;
    stage.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType !== 'touch') return;
      on = true; sx = ev.clientX; sy = ev.clientY;
    });
    stage.addEventListener('pointerup', (ev) => {
      if (!on) return;
      on = false;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 50) go(idx + (dx < 0 ? 1 : -1));
    });
  }

  document.addEventListener('keydown', (ev) => {
    if (!built || !DESKTOP.matches || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (ev.target.closest && ev.target.closest('input, textarea, select, [contenteditable]')) return;
    if (ev.key === 'ArrowRight') { ev.preventDefault(); go(idx + 1); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(idx - 1); }
  });

  window.addEventListener('hashchange', () => {
    if (!built) return;
    const i = indexFromHash();
    if (DESKTOP.matches) go(i, { keepHash: true });
    else if (i > 0) scrollListTo(events[i - 1].id);
  });

  let rt = null;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (!built || !DESKTOP.matches) return;
      layout();
      centerOn(idx, false);
    }, 150);
  });
  DESKTOP.addEventListener('change', () => {
    if (!built || !DESKTOP.matches) return;
    zoom = fitZoom();
    layout();
    centerOn(idx, false);
  });
})();
