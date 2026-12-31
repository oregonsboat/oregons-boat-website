import { readBody, mode, count } from '../../lib/people/common.js';

const events = new Set(['film_start','film_half','film_finish','chapter_start','trailer_start',
  'trailer_finish','directions','story_sent','timeline_engaged']);
const referrals = new Set(['Google','YouTube','Facebook','Bing','Instagram','Other sites','Direct or unknown']);

export async function onRequestPost({request,env}) {
  if (mode(request,env) === 'off') return new Response(null,{status:204});
  const data = await readBody(request);
  if (!data || typeof data !== 'object') return new Response(null,{status:400});
  const {kind,label = ''} = data;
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
