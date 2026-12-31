// Transactional only. No campaign mail is sent by this site.
export const site = 'https://oregonsboat.org/drift-boat-people';
export const welcome = 'Welcome to the Drift Boat People newsletter. Thank you for helping us preserve the stories of the McKenzie River. If you have a photograph or a memory to share, I’d love to hear from you.\n\nRandy Dersham\nOregon’s Boat';
export function configured(env) {
  return !!(env.PEOPLE_MAIL_TOKEN && env.PEOPLE_ACCOUNT_ID && env.PEOPLE_FROM);
}
export async function deliver(env, to, subject, text) {
  const html = text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replace(/https:\/\/oregonsboat\.org\/[^\s]+/g, url => '<a href="' + url + '">' + url + '</a>')
    .replaceAll('\n','<br>');
  const res = await fetch('https://api.cloudflare.com/client/v4/accounts/' + env.PEOPLE_ACCOUNT_ID + '/email/sending/send', {
    method:'POST', headers:{'Content-Type':'application/json',Authorization:'Bearer ' + env.PEOPLE_MAIL_TOKEN},
    body:JSON.stringify({to,from:env.PEOPLE_FROM,subject,text,html,reply_to:'oregonsboat@gmail.com'}),
  });
  const data = await res.json();
  if (!res.ok || !data.success || ![...(data.result?.delivered || []), ...(data.result?.queued || [])].includes(to))
    throw new Error('Mail not accepted');
}
