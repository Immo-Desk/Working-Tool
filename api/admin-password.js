// Admins können hier für eine Person ein neues Passwort setzen
// (falls „Passwort vergessen“-Mails nicht ankommen).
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
  const { userId, password } = body;
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Nicht angemeldet.' });
  if (!userId || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Das Passwort braucht mindestens 8 Zeichen.' });
  }

  // Wer fragt an? (Token bei Supabase prüfen)
  const who = await fetch(url + '/auth/v1/user', { headers: { apikey: key, Authorization: 'Bearer ' + token } });
  if (!who.ok) return res.status(401).json({ error: 'Bitte neu anmelden.' });
  const me = await who.json();

  const client = new Client({ connectionString: db.replace(/[?&]sslmode=[^&]*/, ''), ssl: { rejectUnauthorized: false } });
  try {
    await client.connect();
    const admin = await client.query(
      "select 1 from public.items where kind = 'u' and id = $1 and data->>'role' = 'admin' and coalesce(data->>'disabled','false') <> 'true'",
      [me.id]
    );
    if (!admin.rowCount) return res.status(403).json({ error: 'Nur Admins dürfen Passwörter setzen.' });
    const upd = await client.query(
      "update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')), updated_at = now() where id = $1::uuid",
      [userId, password]
    );
    if (!upd.rowCount) return res.status(404).json({ error: 'Konto nicht gefunden.' });
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Passwort konnte nicht gesetzt werden.' });
  } finally {
    await client.end().catch(() => {});
  }
};
