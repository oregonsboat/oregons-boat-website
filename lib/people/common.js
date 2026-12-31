export const json = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
});
export const fail = (error, status = 400) => json({error}, status);
export const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Los_Angeles'}).format(new Date());
export const sources = ['home','film','boatshow','timeline','share','curators','after-film','youtube','direct'];
export const interests = ['films','history','events','support'];
export function mode(request, env) {
  const host = new URL(request.url).hostname;
  if (['localhost','127.0.0.1'].includes(host)) return 'preview';
  if (env.PEOPLE_MODE === 'preview' && host.endsWith('.oregons-boat.pages.dev')) return 'preview';
  if (env.PEOPLE_MODE === 'live' && ['oregonsboat.org','www.oregonsboat.org'].includes(host)) return 'live';
  return 'off';
}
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
