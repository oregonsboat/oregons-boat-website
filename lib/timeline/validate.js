// Checks and cleans a timeline document before it is stored.
// Throws an Error with a plain-language message when something is wrong.

const MAX_EVENTS = 2000;

function str(v, max, field, required) {
  if (v == null) v = '';
  if (typeof v !== 'string') throw new Error(field + ' must be text.');
  v = v.replace(/\r\n?/g, '\n').trim();
  if (required && !v) throw new Error(field + ' is required.');
  if (v.length > max) throw new Error(field + ' is too long (limit ' + max + ' characters).');
  return v;
}

function int(v, min, max, field, required) {
  if (v === '' || v == null) {
    if (required) throw new Error(field + ' is required.');
    return null;
  }
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(field + ' must be a whole number from ' + min + ' to ' + max + '.');
  return n;
}

function point(p, label, required) {
  if (!p) {
    if (required) throw new Error(label + ' year is required.');
    return null;
  }
  const out = { year: int(p.year, 1000, 2200, label + ' year', required) };
  if (out.year == null) return null;
  const month = int(p.month, 1, 12, label + ' month', false);
  const day = int(p.day, 1, 31, label + ' day', false);
  if (day != null && month == null) throw new Error(label + ': a day needs a month.');
  if (month != null) out.month = month;
  if (day != null) out.day = day;
  return out;
}

function media(m, mediaBase, label) {
  if (!m || !m.url) return null;
  const url = str(m.url, 500, label + ' photo address', true);
  if (!url.startsWith(mediaBase + '/')) throw new Error(label + ': photos must be uploaded through the editor.');
  const out = {
    url,
    credit: str(m.credit, 200, label + ' credit', false),
    caption: str(m.caption, 600, label + ' caption', false),
  };
  const w = int(m.width, 1, 20000, label + ' photo width', false);
  const h = int(m.height, 1, 20000, label + ' photo height', false);
  if (w && h) { out.width = w; out.height = h; }
  if (m.original) {
    const o = str(m.original, 500, label + ' original photo', false);
    if (o && o.startsWith(mediaBase + '/')) out.original = o;
  }
  return out;
}

const yearOf = (p) => p.year + ((p.month || 1) - 1) / 12 + ((p.day || 1) - 1) / 365;

export function cleanDoc(doc, mediaBase) {
  if (!doc || typeof doc !== 'object') throw new Error('The timeline data is missing.');
  const t = doc.title || {};
  const title = {
    headline: str(t.headline, 300, 'Title card headline', true),
    text: str(t.text, 4000, 'Title card text', false),
    media: media(t.media, mediaBase, 'Title card'),
  };
  if (!Array.isArray(doc.events)) throw new Error('The list of events is missing.');
  if (doc.events.length > MAX_EVENTS) throw new Error('Too many events.');
  const seen = new Set();
  const events = doc.events.map((e, i) => {
    const label = 'Event ' + (i + 1);
    const id = str(e.id, 90, label + ' link name', true);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error(label + ': link name may only use a–z, 0–9 and dashes.');
    if (seen.has(id)) throw new Error('Two events share the link name "' + id + '".');
    seen.add(id);
    const start = point(e.start, label + ' start', true);
    const end = point(e.end, label + ' end', false);
    if (end && yearOf(end) < yearOf(start)) throw new Error(label + ': the end date is before the start date.');
    return {
      id,
      start,
      end,
      approx: !!e.approx,
      display_date: str(e.display_date, 80, label + ' date shown', false) || null,
      headline: str(e.headline, 400, label + ' headline', true),
      text: str(e.text, 12000, label + ' story', false),
      media: media(e.media, mediaBase, label),
    };
  });
  events.sort((a, b) => yearOf(a.start) - yearOf(b.start));
  return { title, events };
}
