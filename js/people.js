(async () => {
  const el = id => document.getElementById('dbp-' + id);
  const form = el('form'), button = el('action'), next = el('next');
  const fragment = new URLSearchParams(location.hash.slice(1));
  const action = ['confirm','unsubscribe'].find(key => fragment.has(key));
  if (action) history.replaceState(null,'',location.pathname);
  function focusNewsletter() {
    el('description').hidden = true;
    el('title').focus({preventScroll:true});
    document.getElementById('newsletter').scrollIntoView({block:'start',behavior:'instant'});
  }
  const params = new URLSearchParams(location.search);
  const source = params.get('from') || (params.get('utm_source') === 'youtube' ? 'youtube' : 'direct');
  function showAction(action, key, consent) {
    next.hidden = form.hidden = true;
    el('error').textContent = '';
    button.textContent = action === 'confirm' ? 'Confirm my signup' : 'Unsubscribe';
    el('title').textContent = action === 'confirm' ? 'Confirm your email' : 'Stop email updates';
    el('message').textContent = action === 'confirm' ? consent : 'Stop all Drift Boat People emails for this address.';
    button.hidden = false;
    button.onclick = () => submit({action,key},button);
    focusNewsletter();
  }
  async function submit(data, trigger) {
    trigger.disabled = true;
    el('error').textContent = '';
    try {
      const res = await fetch('/api/people',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(data),referrerPolicy:'no-referrer'});
      const result = await res.json();
      if (!res.ok) { el('error').textContent = result.error; return; }
      form.reset();
      button.hidden = form.hidden = true;
      el('title').textContent = data.action === 'join' ? 'One more step' :
        data.action === 'confirm' ? 'You’re on the list' : 'Email updates stopped';
      el('message').textContent = result.message;
      if (result.link) {
        next.href = location.pathname + result.link;
        next.textContent = data.action === 'join' ? 'Open test confirmation →' : 'Unsubscribe from these emails';
        next.hidden = false;
        next.onclick = event => {
          event.preventDefault();
          const [type, key] = result.link.slice(1).split('=');
          showAction(type, key, el('permission').textContent);
          button.focus();
        };
      }
      focusNewsletter();
    } catch { el('error').textContent = 'Could not reach Oregon’s Boat. Please try again.'; }
    finally { trigger.disabled = false; }
  }
  try {
    const settings = await (await fetch('/api/people')).json();
    el('test').hidden = !settings.preview;
    if (action) {
      showAction(action,fragment.get(action),settings.consent);
    } else if (settings.available) {
      el('message').textContent = '';
      el('permission').textContent = settings.consent;
      const interest = form.querySelector('input[value="support"]');
      interest.onchange = () => {
        el('giving').hidden = !interest.checked;
        el('giving').open = interest.checked;
      };
      form.hidden = false;
      if (location.hash === '#newsletter') document.getElementById('newsletter').scrollIntoView({behavior:'instant'});
      form.onsubmit = event => {
        event.preventDefault();
        const f = new FormData(form);
        submit({action:'join',source,name:f.get('name'),email:f.get('email'),website:f.get('website'),
          consent:f.has('consent'),interests:f.getAll('interest')}, form.querySelector('button'));
      };
    } else el('message').textContent = 'Email signup isn’t available yet. Please check back soon.';
  } catch { el('message').textContent = 'Signup is temporarily unavailable. Please try again later.'; }
})();
