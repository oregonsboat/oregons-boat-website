// Editor sign-in check. Cloudflare Access (email one-time code) stands in front of
// /timeline/editor and /api/editor; this verifies the signed token Access adds to
// each request, so the data service stays locked even if Access were misconfigured.

let certCache = { team: '', keys: null, at: 0 };

function b64urlToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const b64urlJSON = (s) => JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));

async function accessKeys(team) {
  const now = Date.now();
  if (certCache.team === team && certCache.keys && now - certCache.at < 3600e3) return certCache.keys;
  const res = await fetch(team + '/cdn-cgi/access/certs');
  if (!res.ok) throw new Error('Could not load sign-in keys');
  const body = await res.json();
  certCache = { team, keys: body.keys || [], at: now };
  return certCache.keys;
}

function readCookie(request, name) {
  const c = request.headers.get('Cookie') || '';
  const m = c.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? m[1] : '';
}

export class AuthError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

// Returns the signed-in editor's email address, or throws AuthError.
export async function requireEditor(request, env) {
  const host = new URL(request.url).hostname;
  if (env.DEV_EDITOR_EMAIL && (host === 'localhost' || host === '127.0.0.1')) return env.DEV_EDITOR_EMAIL;

  const team = (env.ACCESS_TEAM_DOMAIN || '').replace(/\/+$/, '');
  const auds = (env.ACCESS_AUD || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!team || !auds.length) throw new AuthError('The editor sign-in has not been set up yet.', 503);

  const token = request.headers.get('Cf-Access-Jwt-Assertion') || readCookie(request, 'CF_Authorization');
  if (!token) throw new AuthError('Please sign in.', 401);
  const parts = token.split('.');
  if (parts.length !== 3) throw new AuthError('Please sign in again.', 401);

  let header, payload;
  try { header = b64urlJSON(parts[0]); payload = b64urlJSON(parts[1]); }
  catch { throw new AuthError('Please sign in again.', 401); }
  if (header.alg !== 'RS256') throw new AuthError('Please sign in again.', 401);

  const jwk = (await accessKeys(team)).find((k) => k.kid === header.kid);
  if (!jwk) throw new AuthError('Please sign in again.', 401);
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new AuthError('Please sign in again.', 401);

  const now = Math.floor(Date.now() / 1000);
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (payload.iss !== team || !aud.some((a) => auds.includes(a)) || !(payload.exp > now) || !payload.email) {
    throw new AuthError('Please sign in again.', 401);
  }
  return String(payload.email).toLowerCase();
}
