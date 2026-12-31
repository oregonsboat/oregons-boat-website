import {json, fail, mode, readBody, sources, interests, today} from '../../lib/people/common.js';
import {deliver, configured, site, welcome} from '../../lib/people/mail.js';

const consent = 'Send me the Drift Boat People newsletter from Oregon’s Boat. I can unsubscribe at any time.';
const pending = 'Check your inbox for a confirmation link. If you’re already subscribed, you’re all set.';
const token = () => crypto.randomUUID() + crypto.randomUUID();
async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2,'0')).join('');
}

async function join(env, data, preview) {
  const db = env.DB;
  if (data.website) return json({message:pending});
  const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) || email.length > 254 ||
      !name || name.length > 80 || /[\x00-\x1f]/.test(name + email)) return fail('Please check your name and email address.');
  if (data.consent !== true || !Array.isArray(data.interests) || !data.interests.every(i => interests.includes(i)))
    return fail('Please confirm that you want email updates.');
  if (preview && !email.endsWith('@example.org')) return fail('Use a made-up address ending in @example.org for the preview.');
  if (!preview && !configured(env)) return fail('Signup is temporarily unavailable. Please try again later.', 503);
  const source = sources.includes(data.source) ? data.source : 'direct';
  const now = Math.floor(Date.now()/1000);
  const hour = Math.floor(now/3600);
  const [{results}] = await db.batch([
    db.prepare('INSERT INTO dbp_limits VALUES(?,1) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n').bind(hour),
    db.prepare('DELETE FROM dbp_limits WHERE bucket<?').bind(hour-1),
    db.prepare('DELETE FROM dbp_members WHERE confirmed IS NULL AND requested<?').bind(now-86400),
  ]);
  if (results[0].n > 100) return fail('Please try again in an hour.',429);
  const key = token();
  const hashed = await digest(key);
  // Active records are never changed by another signup. A new opt-in must be confirmed.
  const row = await db.prepare(`INSERT INTO dbp_members(email,name,interests,source,consent,requested,confirmation)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET
    name=excluded.name,interests=excluded.interests,source=excluded.source,consent=excluded.consent,
    requested=excluded.requested,confirmation=excluded.confirmation,removed=NULL,confirmed=NULL,unsubscribe=NULL
    WHERE removed IS NOT NULL OR (confirmed IS NULL AND requested <= ?) RETURNING id`)
    .bind(email,name,[...new Set(data.interests)].join(','),source,consent,now,hashed,now-(preview ? 0 : 600)).first();
  if (!row) return json({message:preview ? 'That test address is already subscribed. Try another address.' : pending});
  const link = '#confirm=' + key;
  if (preview) return json({message:'Preview only. No email was sent. Open the test link to finish joining.',link});
  try {
    await deliver(env,email,'Confirm your Drift Boat People newsletter subscription',
      'Please confirm your request for email updates from Oregon’s Boat within 24 hours.\n\n' +
      site + link + '\n\nIf you didn’t ask to join, you can ignore this message.');
  } catch {
    await db.prepare('DELETE FROM dbp_members WHERE confirmation=?').bind(hashed).run();
    return fail('We could not send the confirmation. Please try again later.',503);
  }
  return json({message:pending});
}

async function change(env, data, preview) {
  if (typeof data.key !== 'string' || !/^[a-f0-9-]{72}$/.test(data.key)) return fail('That link is invalid.');
  const confirm = data.action === 'confirm';
  const now = Math.floor(Date.now()/1000);
  const where = confirm ? 'confirmation=? AND confirmed IS NULL AND requested>=?' : 'unsubscribe=? AND removed IS NULL';
  const params = confirm ? [await digest(data.key),now-86400] : [data.key];
  const key = token();
  const update = confirm
    ? 'confirmed=?, confirmation=NULL, unsubscribe=?'
    : "removed=?, unsubscribe=NULL, name='', interests=''";
  const [,result] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO dbp_daily(day,kind,label) SELECT ?,?,source FROM dbp_members WHERE ${where}
      ON CONFLICT(day,kind,label) DO UPDATE SET n=n+1`).bind(today(),confirm?'joined':'left',...params),
    env.DB.prepare(`UPDATE dbp_members SET ${update} WHERE ${where} RETURNING email`)
      .bind(now,...(confirm?[key]:[]),...params),
  ]);
  if (!confirm) {
    if (!result.results.length) return fail('This unsubscribe link is no longer active. Use the latest email or contact oregonsboat@gmail.com.');
    return json({message:'You’re unsubscribed. You won’t receive further Drift Boat People emails.'});
  }
  if (!result.results.length) return fail('This link was already used or has expired. If needed, sign up again.');
  const leave = '#unsubscribe=' + key;
  if (!preview) {
    try {
      await deliver(env,result.results[0].email,'Welcome to the Drift Boat People newsletter',
        welcome + '\n\nShare your history\nhttps://oregonsboat.org/share\n\nUnsubscribe\n' + site + leave);
    } catch {
      return json({message:welcome+'\n\nYour subscription is active. We couldn’t send your welcome email. Keep the unsubscribe link below.',link:leave});
    }
  }
  return json({message:welcome,link:leave});
}

export async function onRequest({request,env}) {
  const scope = mode(request,env);
  const preview = scope === 'preview';
  if (request.method === 'GET') return json({preview,available:preview || (scope==='live' && configured(env)),consent});
  if (scope === 'off') return fail('Signup is unavailable.',503);
  try {
    const data = await readBody(request);
    if (data?.action === 'join') return await join(env,data,preview);
    if (['confirm','unsubscribe'].includes(data?.action)) return await change(env,data,preview);
    return fail('Invalid request.');
  } catch { return fail('Please try again later.',503); }
}
