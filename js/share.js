// Share Your History: sends the form to Oregon's Boat through Web3Forms.
// If sending fails, the visitor can fall back to their own email app.
(function () {
  var ACCESS_KEY = 'f538f18f-03ed-4f3a-94d6-31f1bab711e2'; // public form key from web3forms.com (safe to publish)
  var TO = 'oregonsboat@gmail.com';
  var form = document.getElementById('shareForm');
  var done = document.getElementById('shDone');
  var fail = document.getElementById('shFail');
  var err = document.getElementById('shError');
  var btn = document.getElementById('shSubmit');
  if (!form) return;
  var message = { subject: '', body: '' };

  function val(n) { return (form.elements[n].value || '').trim(); }
  function show(el) { form.hidden = true; done.hidden = true; fail.hidden = true; el.hidden = false; window.scrollTo({ top: 0, behavior: 'smooth' }); }

  function build() {
    var what = Array.prototype.slice.call(form.querySelectorAll('input[name=what]:checked')).map(function (c) { return c.value; });
    var lines = ['Name: ' + val('name'), 'Email: ' + val('email')];
    if (val('phone')) lines.push('Phone: ' + val('phone'));
    if (what.length) lines.push('What I have: ' + what.join(', '));
    if (val('when')) lines.push('About when: ' + val('when'));
    if (val('who')) lines.push('People, boats or places: ' + val('who'));
    lines.push('', val('story'), '', '(Sent from the Share Your History page at oregonsboat.org)');
    message.subject = 'Share Your History' + (what.length ? ': ' + what.join(', ') : '') + ' from ' + val('name');
    message.body = lines.join('\n');
    return what;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [];
    ['name', 'story'].forEach(function (n) { if (!val(n)) bad.push(form.elements[n]); });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) bad.push(form.elements.email);
    Array.prototype.forEach.call(form.querySelectorAll('.is-invalid'), function (el) { el.classList.remove('is-invalid'); });
    if (bad.length) { bad.forEach(function (el) { el.classList.add('is-invalid'); }); err.hidden = false; bad[0].focus(); return; }
    err.hidden = true;
    var what = build();
    if (form.elements.botcheck.checked) { show(done); return; } // spam bot: pretend it worked

    btn.disabled = true; btn.textContent = 'Sending…';
    var payload = {
      access_key: ACCESS_KEY,
      subject: message.subject,
      from_name: "Oregon's Boat website",
      replyto: val('email'),
      name: val('name'),
      email: val('email'),
      phone: val('phone') || '—',
      'What they have': what.join(', ') || '—',
      'About when': val('when') || '—',
      'People, boats or places': val('who') || '—',
      message: val('story'),
      botcheck: false
    };
    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (res && res.success) { form.reset(); show(done); window.boatActivity?.('story_sent'); } else { show(fail); }
    }).catch(function () { show(fail); }).then(function () { btn.disabled = false; btn.textContent = 'Send'; });
  });

  document.getElementById('shBack').addEventListener('click', function () { show(form); });
  document.getElementById('shMail').addEventListener('click', function () {
    window.location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(message.subject) + '&body=' + encodeURIComponent(message.body);
  });
})();
