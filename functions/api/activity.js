export const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Los_Angeles'}).format(new Date());
export async function readBody(request) {
  if (request.method !== 'POST' || request.headers.get('Origin') !== new URL(request.url).origin ||
      request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return null;
  if (Number(request.headers.get('Content-Length')) > 4096) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0, raw = '';
  for (;;) {
    const {value,done} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 4096) { await reader.cancel(); return null; }
    raw += decoder.decode(value,{stream:true});
  }
  try { return JSON.parse(raw + decoder.decode()); } catch { return null; }
}
export function count(db, kind, label = '', day = today()) {
  return db.prepare('INSERT INTO dbp_daily(day,kind,label) VALUES(?,?,?) ON CONFLICT(day,kind,label) DO UPDATE SET n=n+1')
    .bind(day,kind,label);
}

const events = new Set(['film_start','film_half','film_finish','chapter_start','trailer_start',
  'trailer_finish','directions','story_sent','timeline_engaged']);
const pages = new Set(['/','/film','/boatshow','/timeline','/share','/curators']);
const referrals = new Set(['Google','YouTube','Facebook','Bing','Instagram','Other sites','Direct or unknown']);

export async function onRequestPost({request,env}) {
  if (!['oregonsboat.org','www.oregonsboat.org','localhost','127.0.0.1'].includes(new URL(request.url).hostname) || request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1') return new Response(null,{status:204});
  const data = await readBody(request);
  if (!data || typeof data !== 'object') return new Response(null,{status:400});
  const {kind,label = ''} = data;
  if (kind === 'weekly_visitor') {
    const {group,first} = data;
    if (!pages.has(label) || !['new','retained','returning'].includes(group) || typeof first !== 'boolean') {
      return new Response(null,{status:400});
    }
    // One site total per browser per week, plus a separate total for each page.
    // Keep the two increments together even on the Sunday/Monday boundary.
    const day = today();
    const counters = [count(env.DB, group === 'new' ? 'viewer_new' : 'viewer_returning', label, day)];
    if (first) counters.push(count(env.DB, kind, group, day));
    await env.DB.batch(counters);
    return new Response(null,{status:201});
  }
  let valid = events.has(kind) && label === '';
  if (kind === 'arrival') valid = referrals.has(label);
  if (kind === 'entry' && typeof label === 'string' && /^[a-z0-9-]{1,90}$/.test(label)) {
    // Only permit public timeline IDs, never arbitrary visitor text.
    const row = await env.DB.prepare("SELECT doc FROM versions WHERE kind = 'published' ORDER BY id DESC LIMIT 1").first();
    valid = !!row && JSON.parse(row.doc).events.some(e => e.id === label);
  }
  if (!valid) return new Response(null,{status:400});
  await count(env.DB,kind,label).run();
  return new Response(null,{status:204});
}
