import { readBody, mode, count, today } from '../../lib/people/common.js';

const events = new Set(['film_start','film_half','film_finish','chapter_start','trailer_start',
  'trailer_finish','directions','story_sent','timeline_engaged']);
const pages = new Set(['/','/film','/boatshow','/timeline','/share','/curators','/drift-boat-people']);
const referrals = new Set(['Google','YouTube','Facebook','Bing','Instagram','Other sites','Direct or unknown']);

export async function onRequestPost({request,env}) {
  if (mode(request,env) === 'off') return new Response(null,{status:204});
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
