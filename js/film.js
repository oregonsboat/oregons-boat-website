// The Film page: opens the trailer or the full film in a full-screen "theater".
// Videos stream from Cloudflare R2 (media.oregonsboat.org) as HLS.
// Safari and iPhones play HLS natively; other browsers load hls.js on first use.
(function () {
  var MEDIA = 'https://media.oregonsboat.org/';
  var SOURCES = { trailer: MEDIA + 'trailer/master.m3u8', film: MEDIA + 'film/master.m3u8' };
  var HLS_JS = 'https://cdn.jsdelivr.net/npm/hls.js@1.7.5/dist/hls.min.js';

  var theater = document.getElementById('theater');
  if (!theater) return;
  var screen = theater.querySelector('.theater-screen');
  var closeBtn = theater.querySelector('.theater-close');
  var heroBg = document.querySelector('.film-hero-bg');
  var hls = null;
  var lastFocus = null;
  var hlsLoading = null;

  // Calm the background loop for people who ask for less motion
  if (heroBg && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    heroBg.removeAttribute('autoplay');
    heroBg.pause();
  }

  function loadHlsJs() {
    if (window.Hls) return Promise.resolve();
    if (!hlsLoading) {
      hlsLoading = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = HLS_JS;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    return hlsLoading;
  }

  function showError() {
    screen.insertAdjacentHTML('beforeend',
      '<p class="theater-msg">Sorry, the video didn’t load. Please check your connection and try again.</p>');
  }

  function open(which, start) {
    lastFocus = document.activeElement;
    screen.innerHTML = '';
    var v = document.createElement('video');
    v.controls = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'auto';
    v.poster = 'assets/film/hero-poster.jpg';
    screen.appendChild(v);
    // Count actual playback once per opening. Seeking ahead cannot fill played ranges.
    const kind = start ? 'chapter' : which;
    let started = false, halfway = false;
    v.addEventListener('playing', () => {
      if (!started) window.boatActivity?.(kind + '_start');
      started = true;
    });
    function coverage() {
      let seconds = 0;
      for (let i = 0; i < v.played.length; i++) seconds += v.played.end(i) - v.played.start(i);
      return seconds / v.duration;
    }
    function progress() {
      if (started && !halfway && kind === 'film' && coverage() >= .5) {
        halfway = true;
        window.boatActivity?.('film_half');
      }
    }
    v.addEventListener('timeupdate', progress);
    v.addEventListener('ended', () => {
      if (!started) return;
      progress();
      if (kind !== 'chapter' && coverage() >= .95) window.boatActivity?.(kind + '_finish');
      const invite = document.createElement('a');
      invite.className = 'dbp-end';
      invite.href = '/drift-boat-people?from=after-film';
      invite.textContent = 'Hear about our next film · Join Drift Boat People →';
      screen.appendChild(invite);
      v.addEventListener('playing', () => invite.remove(), {once:true});
    }, {once:true});

    theater.hidden = false;
    document.body.classList.add('theater-open');
    if (heroBg) heroBg.pause();
    closeBtn.focus();

    if (start) {
      v.addEventListener('loadedmetadata', function () { v.currentTime = start; }, { once: true });
    }
    var url = SOURCES[which];

    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = url;
      v.play().catch(function () {});
    } else {
      loadHlsJs().then(function () {
        if (theater.hidden || !v.isConnected) return;
        if (!window.Hls.isSupported()) { showError(); return; }
        hls = new window.Hls({ startPosition: start || -1, capLevelToPlayerSize: true });
        hls.on(window.Hls.Events.ERROR, function (e, data) { if (data && data.fatal) showError(); });
        hls.loadSource(url);
        hls.attachMedia(v);
        hls.on(window.Hls.Events.MANIFEST_PARSED, function () { v.play().catch(function () {}); });
      }, showError);
    }
  }

  function close() {
    if (theater.hidden) return;
    if (hls) { hls.destroy(); hls = null; }
    var v = screen.querySelector('video');
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    screen.innerHTML = '';
    theater.hidden = true;
    document.body.classList.remove('theater-open');
    if (heroBg && !heroBg.hasAttribute('data-paused-by-user')) heroBg.play().catch(function () {});
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-play]');
    if (!btn) return;
    e.preventDefault();
    open(btn.getAttribute('data-play'), parseFloat(btn.getAttribute('data-start')) || 0);
  });
  closeBtn.addEventListener('click', close);
  theater.addEventListener('click', function (e) { if (e.target === theater) close(); });
  document.addEventListener('keydown', function (e) {
    if (theater.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      // keep keyboard focus inside the player
      var f = theater.querySelectorAll('button, video, a');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();
