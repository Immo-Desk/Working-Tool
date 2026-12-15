// Liefert dem Board die Supabase-Zugangsdaten aus den Vercel-Umgebungsvariablen
// und legt beim ersten Aufruf automatisch die Tabelle an.
const { Client } = require('pg');

let ready = false;

const SQL = `
create table if not exists public.items (
  id text primary key,
  kind text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.items enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'items' and policyname = 'Team darf alles') then
    create policy "Team darf alles" on public.items for all to anon using (true) with check (true);
  end if;
end $$;
grant select, insert, update, delete on table public.items to anon;
notify pgrst, 'reload schema';
`;

module.exports = async (req, res) => {
  const env = process.env;
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
              env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const db = env.POSTGRES_URL_NON_POOLING || env.POSTGRES_URL;

  res.setHeader('Cache-Control', 'no-store');
  if (!url || !key) {
    res.status(200).json({ error: 'Noch kein Supabase-Speicher mit diesem Vercel-Projekt verbunden.' });
    return;
  }
  if (!ready && db) {
    const client = new Client({ connectionString: db.replace(/[?&]sslmode=[^&]*/, ''), ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      await client.query(SQL);
      ready = true;
    } catch (e) {
      console.error('Tabelle konnte nicht angelegt werden:', e.message);
    } finally {
      await client.end().catch(() => {});
    }
  }
  res.status(200).json({ supabaseUrl: url, supabaseKey: key });
};
