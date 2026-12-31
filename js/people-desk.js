(() => {
  const $ = id => document.getElementById(id);
  const drafts = [
    'A photograph from [place, year]\n\n[Share a photograph you have permission to use and the story behind it.]\n\nDo you recognize a boat or a face? Share your memories at https://oregonsboat.org/share',
    'Behind the scenes on [film]\n\n[What changed this quarter? Include one discovery, a production still and the next milestone.]',
    'Join us on the McKenzie\n\n[Festival date, hours and location]\n\nFind directions and details at https://oregonsboat.org/boatshow',
    'You’re invited to the premiere of [film]\n\n[Date, venue and access details]\n\nReserve your place here [link]',
    'Help tell the next river story\n\n[Describe the scene or archive work a gift will fund.]\n\nA one-time or monthly gift of any size helps. [Verified giving link]',
  ];
  function preview() {
    const i = $('occasion').selectedIndex;
    $('topic').value = ['history','films','events','films','support'][i];
    $('draft').textContent = drafts[i] + '\n\nRandy Dersham\nOregon’s Boat\n[Organization mailing address]\nUnsubscribe {{unsubscribe_url}}';
  }
  async function api(payload) {
    const response = await fetch('/api/editor/people',payload ? {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),
    } : {});
    if (response.redirected || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Sign in to Oregon’s Boat first.');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    return data;
  }
  async function refresh() {
    const data = await api();
    $('status').textContent = data.preview ? 'Private preview · Use test records only. No money moves or emails go out.' : 'Owner access · Keep subscriber files private.';
    $('totals').textContent = data.members + ' confirmed subscribers · ' + data.gifts.n + ' recorded gifts · $' + (data.gifts.cents/100).toFixed(2);
    $('activity').textContent = data.activity.map(r => [r.day,r.kind,r.label,r.n].join(' ')).join('\n') || 'No events yet.';
    $('desk').hidden = false;
  }
  $('occasion').onchange = preview;
  preview();
  $('topic').value = 'all';
  $('export').onclick = async () => {
    try {
      const {members} = await api({action:'list',topic:$('topic').value});
      if (!members.length) { $('export-status').textContent = 'No confirmed addresses for this selection.'; return; }
      const csv = [['name','email','interests','signup_page','confirmed_utc','unsubscribe_url']];
      for (const m of members) csv.push([m.name,m.email,m.interests,m.source,new Date(m.confirmed*1000).toISOString(),
        location.origin + '/drift-boat-people#unsubscribe=' + m.unsubscribe]);
      const quote = item => '"' + (/^[=+@-]/.test(item) ? "'" : '') + item.replaceAll('"','""') + '"';
      const file = new Blob([csv.map(row => row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = 'Drift-Boat-People-' + $('topic').value + '.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href),10000);
      $('export-status').textContent = 'Prepared ' + members.length + ' confirmed addresses.';
    } catch (e) { $('export-status').textContent = e.message; }
  };
  $('gift').onsubmit = async event => {
    event.preventDefault();
    const f = new FormData(event.target);
    try {
      await api({action:'gift',donor:f.get('donor'),receipt:f.get('receipt'),day:f.get('day'),
        monthly:f.has('monthly'),project:f.get('project'),cents:Math.round(Number(f.get('amount'))*100)});
      event.target.reset();
      $('gift-status').textContent = 'Gift recorded.';
      await refresh();
    } catch (e) { $('gift-status').textContent = e.message; }
  };
  refresh().catch(e => { $('status').textContent = e.message; });
})();
