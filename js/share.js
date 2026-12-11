// Share Your History: builds an email to Oregon's Boat from the form
(function () {
  var TO = 'oregonsboat@gmail.com';
  var form = document.getElementById('shareForm');
  var done = document.getElementById('shDone');
  var err = document.getElementById('shError');
  if (!form) return;
  var message = { subject: '', body: '' };

  function val(n) { return (form.elements[n].value || '').trim(); }

  function build() {
    var what = Array.prototype.slice.call(form.querySelectorAll('input[name=what]:checked')).map(function (c) { return c.value; });
    var lines = [
      'Name: ' + val('name'),
      'Email: ' + val('email')
    ];
    if (val('phone')) lines.push('Phone: ' + val('phone'));
    if (what.length) lines.push('What I have: ' + what.join(', '));
    if (val('when')) lines.push('About when: ' + val('when'));
    if (val('who')) lines.push('People, boats or places: ' + val('who'));
    lines.push('', val('story'), '', '(Sent from the Share Your History page at oregonsboat.org)');
    message.subject = 'Share Your History' + (what.length ? ': ' + what.join(', ') : '') + ' from ' + val('name');
    message.body = lines.join('\n');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [];
    ['name', 'story'].forEach(function (n) { if (!val(n)) bad.push(form.elements[n]); });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) bad.push(form.elements.email);
    Array.prototype.forEach.call(form.querySelectorAll('.is-invalid'), function (el) { el.classList.remove('is-invalid'); });
    if (bad.length) {
      bad.forEach(function (el) { el.classList.add('is-invalid'); });
      err.hidden = false; bad[0].focus(); return;
    }
    err.hidden = true;
    build();
    window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(message.subject) + '&body=' + encodeURIComponent(message.body);
    form.hidden = true; done.hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  document.getElementById('shBack').addEventListener('click', function () { done.hidden = true; form.hidden = false; });

  document.getElementById('shCopy').addEventListener('click', function () {
    var btn = this, text = 'To: ' + TO + '\nSubject: ' + message.subject + '\n\n' + message.body;
    function ok() { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy message'; }, 2000); }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(ok, fallback); } else { fallback(); }
    function fallback() { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (x) {} t.remove(); }
  });
})();
