// The Access gateway protects this route. A timeline curator is not necessarily the list owner.
import {requireEditor} from '../../../lib/timeline/auth.js';
import {json,fail,mode,readBody,today,interests} from '../../../lib/people/common.js';

export async function onRequest({request,env}) {
  const scope = mode(request,env);
  const url = new URL(request.url);
  if (scope === 'off') return fail('Unavailable',404);
  let email;
  try { email = await requireEditor(request,env); }
  catch { return fail('Sign in with the Oregon’s Boat account.',401); }
  const local = ['localhost','127.0.0.1'].includes(url.hostname);
  if (!local && email !== 'oregonsboat@gmail.com' && email !== env.PEOPLE_OWNER)
    return fail('Only the mailing list owner can open this page.',403);
  const db = env.DB;
  try {
    if (request.method === 'GET') {
      if (url.searchParams.get('desk') === '1') return Response.redirect(url.origin + '/people-desk', 303);
      const members = await db.prepare('SELECT COUNT(*) AS n FROM dbp_members WHERE confirmed IS NOT NULL AND removed IS NULL').first();
      const {results} = await db.prepare('SELECT day,kind,label,n FROM dbp_daily ORDER BY day DESC,kind LIMIT 100').all();
      const gifts = await db.prepare('SELECT COUNT(*) AS n, COALESCE(sum(cents),0) AS cents FROM dbp_gifts').first();
      return json({members:members.n,activity:results,gifts,preview:scope==='preview'});
    }
    const data = await readBody(request);
    if (data?.action === 'list' && (data.topic === 'all' || interests.includes(data.topic))) {
      const {results} = await db.prepare(`SELECT name,email,interests,source,confirmed,unsubscribe FROM dbp_members
        WHERE confirmed IS NOT NULL AND removed IS NULL AND (?='all' OR instr(','||interests||',', ','||?||',')>0)
        ORDER BY id`).bind(data.topic,data.topic).all();
      return json({members:results});
    }
    if (data?.action === 'gift') {
      const {donor,receipt,day,cents,monthly,project} = data;
      if (![donor,receipt].every(v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,48}$/.test(v)) ||
        !Number.isSafeInteger(cents) || cents<1 || cents>100000000 || typeof monthly !== 'boolean' ||
        !['film','preservation'].includes(project) || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0,10)!==day || day>today())
        return fail('Check the date, reference codes and amount.');
      const saved = await db.prepare('INSERT OR IGNORE INTO dbp_gifts(receipt,donor,day,cents,monthly,project) VALUES(?,?,?,?,?,?)')
        .bind(receipt,donor,day,cents,monthly?1:0,project).run();
      return saved.meta.changes ? json({saved:true}) : fail('That receipt has already been recorded.',409);
    }
    return fail('Invalid request.');
  } catch { return fail('Could not access the mailing list.',503); }
}
