/* Oregon's Boat timeline editor. Talks to /api/editor/* (signed-in editors only). */
(() => {
  const API = '/api/editor/';
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  const $ = (id) => document.getElementById(id);
  const form = $('ed-form');
  const F = form.elements;

  let version = null;      // newest saved version id
  let doc = null;          // working copy
  let unpublished = false;
  let selected = null;     // 'title', 'new', or an event id
  let pendingMedia = null; // photo in the form (may be unsaved)
  let dirty = false;
  let busy = false;

  /* ---------- helpers ---------- */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtPoint = (p) => {
    if (!p || !p.year) return '';
    if (!p.month) return String(p.year);
    return MONTHS[p.month - 1] + (p.day ? ' ' + p.day + ',' : '') + ' ' + p.year;
  };
  const autoDate = (e) => (e.approx ? 'About ' : '') + fmtPoint(e.start) + (e.end ? ' – ' + fmtPoint(e.end) : '');
  const fmtDate = (e) => e.display_date || autoDate(e);
  const yearOf = (p) => p.year + ((p.month || 1) - 1) / 12 + ((p.day || 1) - 1) / 365;
  const paras = (t) => (t || '').trim() ? esc(t.trim()).split(/\n\s*\n/)
    .map((x) => '<p>' + x.replace(/\n/g, '<br>') + '</p>').join('') : '';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const when = (iso) => {
    if (!iso) return '';
    const d = new Date(iso.replace(' ', 'T') + (/Z$/.test(iso) ? '' : 'Z'));
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  };
  const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  function notice(msg, kind) {
    const n = $('ed-notice');
    n.textContent = msg;
    n.className = 'ed-notice' + (kind ? ' is-' + kind : '');
    n.hidden = !msg;
    clearTimeout(notice.t);
    if (msg && kind !== 'error') notice.t = setTimeout(() => { n.hidden = true; }, 7000);
  }

  async function api(path, opts) {
    let res;
    try { res = await fetch(API + path, Object.assign({ credentials: 'same-origin', cache: 'no-store' }, opts || {})); }
    catch { throw new Error('Could not reach the server. Check your internet connection and try again.'); }
    let body = {};
    try { body = await res.json(); } catch { /* not JSON */ }
    if (res.status === 401) throw new Error('Your sign-in has expired. Reload this page to sign in again.');
    if (!res.ok) throw new Error(body.error || ('Something went wrong (' + res.status + ').'));
    return body;
  }

  /* ---------- status bar ---------- */
  function setState(s) {
    version = s.version;
    doc = s.doc;
    unpublished = !!s.unpublished;
    if (s.editor) $('ed-email').textContent = s.editor;
    if (s.saved_at) setState.savedAt = s.saved_at;
    renderStatus();
    renderList();
  }
  function renderStatus() {
    const st = $('ed-status');
    if (unpublished) {
      st.innerHTML = '<span class="ed-dot is-draft"></span>Unpublished changes · saved ' + esc(when(setState.savedAt)) +
        '. Visitors still see the last published version.';
    } else {
      st.innerHTML = '<span class="ed-dot is-live"></span>Everything is published. Visitors see what you see here.';
    }
    $('ed-publish').disabled = !unpublished || busy;
  }

  /* ---------- event list ---------- */
  function renderList() {
    const q = $('ed-search').value.trim().toLowerCase();
    let html = '<li><button type="button" data-id="title" class="ed-item ed-item-title' +
      (selected === 'title' ? ' is-sel' : '') + '"><span class="ed-item-date">Opening card</span>' +
      '<span class="ed-item-head">' + esc(doc.title.headline) + '</span></button></li>';
    doc.events.forEach((e) => {
      const hay = (fmtDate(e) + ' ' + e.headline + ' ' + e.text).toLowerCase();
      if (q && !hay.includes(q)) return;
      html += '<li><button type="button" data-id="' + esc(e.id) + '" class="ed-item' + (selected === e.id ? ' is-sel' : '') + '">' +
        '<span class="ed-item-date">' + esc(fmtDate(e)) + (e.media ? ' <span class="ed-cam" title="Has a photo">◼</span>' : '') +
        '</span><span class="ed-item-head">' + esc(e.headline) + '</span></button></li>';
    });
    if (selected === 'new') html = '<li><button type="button" class="ed-item is-sel" data-id="new"><span class="ed-item-date">New event</span><span class="ed-item-head">Not saved yet</span></button></li>' + html;
    $('ed-list').innerHTML = html;
    const sel = $('ed-list').querySelector('.is-sel');
    if (sel && renderList.scroll) { sel.scrollIntoView({ block: 'nearest' }); renderList.scroll = false; }
  }

  $('ed-list').addEventListener('click', (ev) => {
    const b = ev.target.closest('.ed-item');
    if (!b || b.dataset.id === selected) return;
    confirmLeave().then((ok) => { if (ok) select(b.dataset.id); });
  });
  $('ed-search').addEventListener('input', renderList);
  $('ed-add').addEventListener('click', () => { confirmLeave().then((ok) => { if (ok) select('new'); }); });

  // The editor's own yes/no box (browser pop-ups are blocked in some browsers).
  function ask(message, okLabel, danger) {
    return new Promise((resolve) => {
      const dlg = $('ed-ask');
      $('ed-askmsg').textContent = message;
      const ok = $('ed-askok');
      ok.textContent = okLabel || 'OK';
      ok.className = 'ed-btn ' + (danger ? 'ed-btn-dangerfill' : 'ed-btn-dark');
      const done = (v) => {
        ok.onclick = $('ed-askcancel').onclick = dlg.oncancel = null;
        if (dlg.open) dlg.close();
        resolve(v);
      };
      ok.onclick = () => done(true);
      $('ed-askcancel').onclick = () => done(false);
      dlg.oncancel = (ev) => { ev.preventDefault(); done(false); };
      dlg.showModal();
      ok.focus();
    });
  }
  function confirmLeave() {
    return dirty ? ask('You have changes that are not saved. Throw them away?', 'Throw them away', true) : Promise.resolve(true);
  }
  window.addEventListener('beforeunload', (ev) => { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } });

  /* ---------- form ---------- */
  function monthOptions(sel) {
    sel.innerHTML = '<option value="">—</option>' + MONTHS.map((m, i) => '<option value="' + (i + 1) + '">' + m + '</option>').join('');
  }
  monthOptions(F.month);
  monthOptions(F.endMonth);

  function current() {
    if (selected === 'title') return doc.title;
    if (selected === 'new') return null;
    return doc.events.find((e) => e.id === selected) || null;
  }

  function select(id) {
    selected = id;
    dirty = false;
    const isTitle = id === 'title';
    const e = current();
    form.hidden = false;
    $('ed-empty').hidden = true;
    $('ed-previewwrap').hidden = false;
    $('ed-datefields').hidden = isTitle;
    $('ed-delete').hidden = isTitle || id === 'new';
    $('ed-formtitle').textContent = isTitle ? 'Opening card' : id === 'new' ? 'New event' : 'Edit event';

    const s = (e && e.start) || {};
    const en = (e && e.end) || null;
    F.year.value = s.year || '';
    F.month.value = s.month || '';
    F.day.value = s.day || '';
    F.approx.checked = !!(e && e.approx);
    F.hasEnd.checked = !!en;
    F.endYear.value = en ? en.year : '';
    F.endMonth.value = en && en.month ? en.month : '';
    F.endDay.value = en && en.day ? en.day : '';
    F.display_date.value = (e && e.display_date) || '';
    F.headline.value = (e && e.headline) || '';
    F.text.value = (e && e.text) || '';
    pendingMedia = e && e.media ? clone(e.media) : null;
    F.credit.value = pendingMedia ? pendingMedia.credit || '' : '';
    F.caption.value = pendingMedia ? pendingMedia.caption || '' : '';
    $('ed-photomsg').textContent = 'JPEG, PNG or WebP. Large photos are made web-size automatically; the original is kept too.';
    const link = $('ed-link');
    if (e && !isTitle) {
      link.hidden = false;
      link.innerHTML = 'Link to this event: <a href="/timeline#' + esc(e.id) + '" target="_blank" rel="noopener">oregonsboat.org/timeline#' + esc(e.id) + '</a>';
    } else link.hidden = true;
    syncForm();
    renderList.scroll = true;
    renderList();
    if (id === 'new') F.year.focus();
  }

  // Builds the event (or title card) from what is in the form.
  function fromForm() {
    const media = pendingMedia ? Object.assign({}, pendingMedia, {
      credit: F.credit.value.trim(), caption: F.caption.value.trim() }) : null;
    if (selected === 'title') {
      return { headline: F.headline.value.trim(), text: F.text.value.trim(), media };
    }
    const num = (v) => (v === '' || v == null ? null : Number(v));
    const point = (y, m, d) => {
      const p = { year: num(y) };
      if (num(m)) p.month = num(m);
      if (num(d) && num(m)) p.day = num(d);
      return p;
    };
    const ev = {
      id: selected === 'new' ? null : selected,
      start: point(F.year.value, F.month.value, F.day.value),
      end: F.hasEnd.checked && F.endYear.value ? point(F.endYear.value, F.endMonth.value, F.endDay.value) : null,
      approx: F.approx.checked,
      display_date: F.display_date.value.trim() || null,
      headline: F.headline.value.trim(),
      text: F.text.value.trim(),
      media,
    };
    return ev;
  }

  function syncForm() {
    $('ed-endrow').hidden = !F.hasEnd.checked;
    const ev = fromForm();
    if (selected !== 'title') $('ed-display').placeholder = ev.start.year ? autoDate(ev) : 'e.g. Summer 1939';
    // Photo controls
    const thumb = $('ed-thumb');
    thumb.innerHTML = pendingMedia ? '<img src="' + esc(pendingMedia.url) + '" alt="">' : '<span>No photo</span>';
    $('ed-removephoto').hidden = !pendingMedia;
    $('ed-uploadlabel').textContent = pendingMedia ? 'Replace photo…' : 'Upload photo…';
    renderPreview(ev);
  }

  form.addEventListener('input', () => { dirty = true; syncForm(); });
  form.addEventListener('change', () => { dirty = true; syncForm(); });

  /* ---------- preview (same look as the public page) ---------- */
  function mediaHTML(m, alt) {
    if (!m || !m.url) return '';
    const cap = (m.caption ? '<span class="tl-caption">' + esc(m.caption) + '</span>' : '') +
      (m.credit ? '<span class="tl-credit">' + esc(m.credit) + '</span>' : '');
    return '<figure class="tl-media"><img src="' + esc(m.url) + '" alt="' + esc(m.caption || alt) + '">' +
      (cap ? '<figcaption>' + cap + '</figcaption>' : '') + '</figure>';
  }
  function renderPreview(ev) {
    const stage = $('ed-preview').querySelector('.tl-stage');
    let html;
    if (selected === 'title') {
      const bg = ev.media ? ' style="--bg:url(\'' + esc(ev.media.url) + '\')"' : '';
      html = '<div class="tl-slide tl-slide--title is-in"' + bg + '><div class="tl-title-inner"><p class="tl-kicker">' +
        esc(rangeText()) + '</p><h2>' + esc(ev.headline || 'Headline') + '</h2>' + paras(ev.text) + '</div></div>';
    } else {
      const media = mediaHTML(ev.media, ev.headline);
      html = '<article class="tl-slide is-in' + (media ? '' : ' tl-slide--text') + '">' + media +
        '<div class="tl-text"><p class="tl-date">' + esc(ev.start.year ? fmtDate(ev) : 'Year') + '</p>' +
        '<h2 class="tl-headline">' + esc(ev.headline || 'Headline') + '</h2><div class="tl-body">' + paras(ev.text) + '</div></div></article>';
    }
    stage.innerHTML = html;
  }
  function rangeText() {
    if (!doc.events.length) return '';
    const last = doc.events.reduce((m, e) => Math.max(m, e.end ? e.end.year : e.start.year), 0);
    return doc.events[0].start.year + ' – ' + last;
  }

  /* ---------- photo upload ---------- */
  async function webCopy(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { throw new Error('This browser cannot read that photo. Please save it as a JPEG and try again.'); }
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
    if (!blob) throw new Error('The photo could not be prepared.');
    return { blob, width: w, height: h };
  }

  $('ed-file').addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    const msg = $('ed-photomsg');
    msg.textContent = 'Preparing photo…';
    try {
      const web = await webCopy(file);
      msg.textContent = 'Uploading… (large photos can take a minute)';
      const fd = new FormData();
      fd.append('web', web.blob, 'web.jpg');
      fd.append('original', file, file.name);
      fd.append('width', web.width);
      fd.append('height', web.height);
      const res = await api('photo', { method: 'POST', body: fd });
      pendingMedia = { url: res.url, original: res.original, width: res.width, height: res.height,
        credit: F.credit.value.trim(), caption: F.caption.value.trim() };
      dirty = true;
      syncForm();
      msg.textContent = 'Photo uploaded. Press “Save changes” to keep it.';
    } catch (e) {
      msg.textContent = e.message;
    }
  });

  $('ed-removephoto').addEventListener('click', () => {
    pendingMedia = null;
    F.credit.value = '';
    F.caption.value = '';
    dirty = true;
    syncForm();
  });

  /* ---------- save / discard / delete ---------- */
  function check(ev) {
    if (!ev.headline) return 'Please write a headline.';
    if (selected === 'title') return '';
    if (!ev.start.year) return 'Please enter a year.';
    if (ev.start.year < 1000 || ev.start.year > 2200) return 'The year doesn’t look right.';
    if (F.day.value && !F.month.value) return 'Pick a month to go with the day.';
    if (F.hasEnd.checked && !F.endYear.value) return 'Enter the year it ended, or untick “This lasted for a period of time”.';
    if (ev.end && yearOf(ev.end) < yearOf(ev.start)) return 'The end date is before the start date.';
    return '';
  }

  async function saveDoc(next, note, selectAfter) {
    busy = true;
    $('ed-save').disabled = true;
    renderStatus();
    try {
      const res = await api('draft', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base: version, doc: next, note }),
      });
      dirty = false;
      setState.savedAt = res.saved_at;
      setState({ version: res.version, doc: res.doc, unpublished: true, saved_at: res.saved_at });
      if (selectAfter) select(selectAfter);
      notice('Saved. Visitors won’t see it until you press Publish.', 'ok');
      return true;
    } catch (e) {
      notice(e.message, 'error');
      return false;
    } finally {
      busy = false;
      $('ed-save').disabled = false;
      renderStatus();
    }
  }

  form.addEventListener('submit', async (evt) => {
    evt.preventDefault();
    if (busy) return;
    const ev = fromForm();
    const problem = check(ev);
    if (problem) { notice(problem, 'error'); return; }
    const next = clone(doc);
    let note, keep;
    if (selected === 'title') {
      next.title = ev;
      note = 'Edited the opening card';
      keep = 'title';
    } else if (selected === 'new') {
      let base = slugify(ev.start.year + ' ' + ev.headline.split(/\s+/).slice(0, 6).join(' ')).slice(0, 80).replace(/-+$/, '');
      let id = base, n = 2;
      while (next.events.some((x) => x.id === id)) id = base + '-' + n++;
      ev.id = id;
      next.events.push(ev);
      note = 'Added: ' + ev.headline.slice(0, 120);
      keep = id;
    } else {
      const i = next.events.findIndex((x) => x.id === selected);
      next.events[i] = ev;
      note = 'Edited: ' + ev.headline.slice(0, 120);
      keep = selected;
    }
    next.events.sort((a, b) => yearOf(a.start) - yearOf(b.start));
    await saveDoc(next, note, keep);
  });

  $('ed-discard').addEventListener('click', () => {
    if (selected === 'new') { dirty = false; showEmpty(); return; }
    dirty = false;
    select(selected);
  });

  $('ed-delete').addEventListener('click', async () => {
    const e = current();
    if (!e || busy) return;
    if (!(await ask('Delete “' + e.headline + '”?\n\nYou can bring it back later from History.', 'Delete event', true))) return;
    const next = clone(doc);
    next.events = next.events.filter((x) => x.id !== e.id);
    dirty = false;
    if (await saveDoc(next, 'Deleted: ' + e.headline.slice(0, 120))) showEmpty();
  });

  function showEmpty() {
    selected = null;
    form.hidden = true;
    $('ed-previewwrap').hidden = true;
    $('ed-empty').hidden = false;
    renderList();
  }

  /* ---------- publish ---------- */
  $('ed-publish').addEventListener('click', async () => {
    if (busy || !unpublished) return;
    if (dirty && !(await ask('The event you are editing has unsaved changes, and they will not be published. Publish the saved changes anyway?', 'Publish saved changes'))) return;
    if (!dirty && !(await ask('Publish the timeline now? Visitors will see your saved changes within about a minute.', 'Publish'))) return;
    busy = true;
    renderStatus();
    try {
      await api('publish', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: version }) });
      const s = await api('state');
      busy = false;
      setState(s);
      notice('Published. The public timeline will show your changes within about a minute.', 'ok');
    } catch (e) {
      busy = false;
      renderStatus();
      notice(e.message, 'error');
    }
  });

  /* ---------- history ---------- */
  const dlg = $('ed-historydlg');
  $('ed-history').addEventListener('click', async () => {
    $('ed-hist').innerHTML = '<li>Loading…</li>';
    dlg.showModal();
    try {
      const { versions } = await api('history');
      $('ed-hist').innerHTML = versions.map((v, i) => {
        const what = v.kind === 'published' ? 'Published' : (v.note || 'Saved');
        return '<li class="' + (v.kind === 'published' ? 'is-pub' : '') + '"><div><strong>' + esc(what) + '</strong>' +
          '<span>' + esc(when(v.created_at)) + ' · ' + esc(v.author) + ' · ' + v.events + ' events' +
          (i === 0 ? ' · <em>current</em>' : '') + '</span></div>' +
          (i === 0 ? '' : '<button type="button" class="ed-btn ed-btn-line" data-restore="' + v.id + '">Restore</button>') + '</li>';
      }).join('');
    } catch (e) {
      $('ed-hist').innerHTML = '<li>' + esc(e.message) + '</li>';
    }
  });
  $('ed-historyclose').addEventListener('click', () => dlg.close());
  $('ed-hist').addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-restore]');
    if (!b || busy) return;
    if (!(await ask((dirty ? 'Your unsaved changes in the form will be thrown away.\n\n' : '') +
      'Make this older version your working copy?\n\nVisitors won’t see it until you publish, and you can undo this from History too.', 'Restore this version'))) return;
    busy = true;
    try {
      const res = await api('restore', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base: version, id: Number(b.dataset.restore) }) });
      dirty = false;
      setState.savedAt = res.saved_at;
      busy = false;
      setState({ version: res.version, doc: res.doc, unpublished: true, saved_at: res.saved_at });
      dlg.close();
      showEmpty();
      notice('Older version restored as your working copy. Publish when you’re ready.', 'ok');
    } catch (e) {
      busy = false;
      notice(e.message, 'error');
    }
  });

  /* ---------- start ---------- */
  api('state').then((s) => { setState(s); })
    .catch((e) => {
      $('ed-status').textContent = e.message;
      notice(e.message, 'error');
    });
})();
