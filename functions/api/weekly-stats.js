// Only the private reporting script holds the random bearer key.
const verifier = '9fc61cc18a277d3a515d99e6f093bc89c946a6fcb3d3ccea83e39fd801c8130e';
export async function onRequestGet({request,env}) {
  const headers = {'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'};
  const deny = () => new Response(null,{status:403,headers});
  const key = /^Bearer ([a-f\d-]{72})$/i.exec(request.headers.get('Authorization') || '');
  if (!key || new URL(request.url).hostname !== 'oregonsboat.org') return deny();
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key[1]));
  if (Array.from(new Uint8Array(hash), x=>x.toString(16).padStart(2,'0')).join('') !== verifier) return deny();
  const {results} = await env.DB.prepare(`SELECT day,kind,label,n FROM dbp_daily
    WHERE day >= date('now','-70 days') AND kind IN
    ('weekly_visitor','viewer_new','viewer_returning','entry','arrival','film_start','film_half',
    'film_finish','chapter_start','trailer_start','trailer_finish','directions','story_sent','timeline_engaged')`).all();
  return Response.json(results,{headers});
}
