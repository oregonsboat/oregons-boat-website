// GET /api/timeline: the published timeline, for the public Timeline page.
import { latestPublished } from '../../lib/timeline/store.js';

export async function onRequestGet({ env }) {
  const row = await latestPublished(env.DB);
  if (!row) {
    return new Response(JSON.stringify({ error: 'No published timeline yet.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  return new Response(row.doc, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
      'X-Timeline-Version': String(row.id),
    },
  });
}
