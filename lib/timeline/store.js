// Reading and writing timeline versions in the D1 database.

export async function latest(db) {
  return db.prepare('SELECT id, kind, doc, author, note, created_at FROM versions ORDER BY id DESC LIMIT 1').first();
}

export async function latestPublished(db) {
  return db.prepare("SELECT id, doc, created_at FROM versions WHERE kind = 'published' ORDER BY id DESC LIMIT 1").first();
}

export async function insert(db, kind, doc, author, note) {
  const res = await db.prepare('INSERT INTO versions (kind, doc, author, note) VALUES (?, ?, ?, ?) RETURNING id, created_at')
    .bind(kind, JSON.stringify(doc), author, note || null).first();
  return res;
}

// Inserts only if the newest version is still `base`, so two editors never
// silently overwrite each other. Returns the new row, or null on conflict.
export async function insertIfLatest(db, base, kind, doc, author, note) {
  const res = await db.prepare(
    'INSERT INTO versions (kind, doc, author, note) ' +
    'SELECT ?, ?, ?, ? WHERE (SELECT MAX(id) FROM versions) = ? ' +
    'RETURNING id, created_at')
    .bind(kind, JSON.stringify(doc), author, note || null, base).first();
  return res || null;
}

export async function history(db, limit) {
  const { results } = await db.prepare(
    'SELECT id, kind, author, note, created_at, json_array_length(doc, \'$.events\') AS events ' +
    'FROM versions ORDER BY id DESC LIMIT ?').bind(limit).all();
  return results;
}

export async function getVersion(db, id) {
  return db.prepare('SELECT id, kind, doc, author, note, created_at FROM versions WHERE id = ?').bind(id).first();
}
