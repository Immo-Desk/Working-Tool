// Admins können hier ein Konto endgültig löschen (Login und Profil).
const { Client } = require('pg');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Nur POST erlaubt.' });

  const env = process.env;
  const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
              env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const db = env.POSTGRES_URL_NON_POOLING || env.POSTGRES_URL;
  if (!url || !key || !db) return res.status(500).json({ error: 'Datenbank ist nicht verbunden.' });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const { userId } = body;
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.' });
  if (!userId) return res.status(400).json({ error: 'Kein Nutzer angegeben.' });

  const who = await fetch(url + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + token } });
  if (!who.ok) return res.status(401).json({ error: 'Bitte neu anmelden.' });
  const me = await who.json();
  if (me.id === userId) return res.status(400).json({ error: 'Du kannst dich nicht selbst löschen.' });

  const client = new Client({ connectionString: db.replace(/[?&]sslmode=[^&]*/, ''), ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const admin = await client.query(
      "select 1 from public.items where kind = 'u' and id = $1 and data->>'role' = 'admin' and coalesce(data->>'disabled','false') <> 'true'",
      [me.id]
    );
    if (!admin.rowCount) return res.status(403).json({ error: 'Nur Admins dürfen Nutzer löschen.' });
    await client.query('begin');
    await client.query("delete from public.items where kind = 'u' and id = $1", [userId]);
    if (/^[0-9a-f-]{36}$/i.test(userId)) await client.query('delete from auth.users where id = $1::uuid', [userId]);
    await client.query('commit');
    res.status(200).json({ ok: true });
  } catch (e) {
    await client.query('rollback').catch(() => {});
    console.error(e);
    res.status(500).json({ error: 'Nutzer konnte nicht gelöscht werden.' });
  } finally {
    await client.end().catch(() => {});
  }
};
