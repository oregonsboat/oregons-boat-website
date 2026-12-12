// /api/editor/*: the timeline editor's data service. Signed-in editors only.
//   GET  state            working copy + whether it has unpublished changes
//   PUT  draft            save the working copy        { base, doc, note }
//   POST publish          publish the working copy     { base }
//   GET  history          list of saved versions
//   GET  version/<id>     one saved version
//   POST restore          make an old version the working copy { base, id }
//   POST photo            upload a photo (form fields: web, original)
import { requireEditor, AuthError } from '../../../lib/timeline/auth.js';
import { cleanDoc } from '../../../lib/timeline/validate.js';
import * as store from '../../../lib/timeline/store.js';

const json = (body, status) => new Response(JSON.stringify(body), {
  status: status || 200,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});
const fail = (message, status) => json({ error: message }, status || 400);

const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
  'image/heic': 'heic', 'image/heif': 'heif', 'image/tiff': 'tif' };

async function state(env) {
  const top = await store.latest(env.DB);
  if (!top) return { version: null, doc: { title: { headline: 'Timeline', text: '', media: null }, events: [] }, unpublished: false };
  const pub = await store.latestPublished(env.DB);
  return {
    version: top.id,
    saved_at: top.created_at,
    saved_by: top.author,
    unpublished: top.kind === 'draft',
    published_version: pub ? pub.id : null,
    published_at: pub ? pub.created_at : null,
    doc: JSON.parse(top.doc),
  };
}

async function readJSON(request) {
  try { return await request.json(); } catch { throw new Error('The request could not be read.'); }
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const path = (params.path || []).join('/');
  const method = request.method;

  let email;
  try { email = await requireEditor(request, env); }
  catch (e) {
    if (e instanceof AuthError) return fail(e.message, e.status);
    return fail('Sign-in check failed. Please try again.', 500);
  }

  // Basic protection against other websites posting on a signed-in editor's behalf.
  if (method !== 'GET') {
    const origin = request.headers.get('Origin');
    if (origin && origin !== new URL(request.url).origin) return fail('Not allowed.', 403);
  }

  try {
    if (method === 'GET' && path === 'state') {
      return json({ ...(await state(env)), editor: email });
    }

    if (method === 'PUT' && path === 'draft') {
      const body = await readJSON(request);
      const doc = cleanDoc(body.doc, env.MEDIA_BASE);
      const note = typeof body.note === 'string' ? body.note.slice(0, 200) : '';
      const top = await store.latest(env.DB);
      const row = top
        ? await store.insertIfLatest(env.DB, Number(body.base), 'draft', doc, email, note)
        : await store.insert(env.DB, 'draft', doc, email, note);
      if (!row) return fail('Someone else changed the timeline while you were editing. Reload the editor to see the latest version.', 409);
      return json({ version: row.id, saved_at: row.created_at, doc });
    }

    if (method === 'POST' && path === 'publish') {
      const body = await readJSON(request);
      const top = await store.latest(env.DB);
      if (!top) return fail('There is nothing to publish yet.');
      if (top.id !== Number(body.base)) return fail('The timeline changed since you loaded it. Reload the editor, check it, then publish.', 409);
      if (top.kind === 'published') return json({ version: top.id, published_at: top.created_at, unchanged: true });
      const doc = cleanDoc(JSON.parse(top.doc), env.MEDIA_BASE);
      const row = await store.insertIfLatest(env.DB, top.id, 'published', doc, email, 'Published');
      if (!row) return fail('The timeline changed while publishing. Reload the editor and try again.', 409);
      return json({ version: row.id, published_at: row.created_at });
    }

    if (method === 'GET' && path === 'history') {
      return json({ versions: await store.history(env.DB, 200) });
    }

    const m = path.match(/^version\/(\d+)$/);
    if (method === 'GET' && m) {
      const row = await store.getVersion(env.DB, Number(m[1]));
      if (!row) return fail('That version was not found.', 404);
      return json({ ...row, doc: JSON.parse(row.doc) });
    }

    if (method === 'POST' && path === 'restore') {
      const body = await readJSON(request);
      const old = await store.getVersion(env.DB, Number(body.id));
      if (!old) return fail('That version was not found.', 404);
      const doc = cleanDoc(JSON.parse(old.doc), env.MEDIA_BASE);
      const row = await store.insertIfLatest(env.DB, Number(body.base), 'draft', doc, email, 'Restored version ' + old.id);
      if (!row) return fail('Someone else changed the timeline. Reload the editor and try again.', 409);
      return json({ version: row.id, saved_at: row.created_at, doc });
    }

    if (method === 'POST' && path === 'photo') {
      const form = await request.formData();
      const web = form.get('web');
      const original = form.get('original');
      if (!web || typeof web === 'string') return fail('No photo was received.');
      if (web.type !== 'image/jpeg' || web.size > 8 * 1024 * 1024) return fail('The web copy of the photo is not valid.');
      const stamp = new Date().toISOString().slice(0, 10);
      const name = stamp + '-' + crypto.randomUUID().replace(/-/g, '').slice(0, 10);
      const base = env.MEDIA_BASE;
      const opts = (type) => ({ httpMetadata: { contentType: type, cacheControl: 'public, max-age=31536000, immutable' },
        customMetadata: { uploadedBy: email } });
      await env.MEDIA.put('timeline/photos/' + name + '.jpg', web.stream(), opts('image/jpeg'));
      let originalUrl = null;
      if (original && typeof original !== 'string') {
        const ext = PHOTO_TYPES[original.type];
        if (!ext) return fail('That file type is not a supported photo.');
        if (original.size > 60 * 1024 * 1024) return fail('The original photo is larger than 60 MB.');
        await env.MEDIA.put('timeline/originals/' + name + '.' + ext, original.stream(), opts(original.type));
        originalUrl = base + '/timeline/originals/' + name + '.' + ext;
      }
      const width = Number(form.get('width')) || null;
      const height = Number(form.get('height')) || null;
      return json({ url: base + '/timeline/photos/' + name + '.jpg', original: originalUrl, width, height });
    }

    return fail('Not found.', 404);
  } catch (e) {
    return fail(e && e.message ? e.message : 'Something went wrong.', 400);
  }
}
