// Liefert dem Board die Supabase-Zugangsdaten aus den Vercel-Umgebungsvariablen
// und richtet beim ersten Aufruf die Datenbank ein (Tabelle, Rechte, Dateiablage).
const { Client } = require('pg');

let ready = false;

function domainOf(env) {
  const d = String(env.ALLOWED_EMAIL_DOMAIN || 'dahler.com').trim().toLowerCase().replace(/^@/, '');
  return /^[a-z0-9.-]+$/.test(d) ? d : 'dahler.com';
}

function setupSql(domain) {
  return [
    // Tabelle für Nutzerprofile, Aufgaben und Routinen
    `create table if not exists public.items (
       id text primary key,
       kind text not null,
       data jsonb not null,
       updated_at timestamptz not null default now()
     )`,
    `alter table public.items enable row level security`,
    // alte Testregel (ohne Login) entfernen
    `drop policy if exists "Team darf alles" on public.items`,
    `revoke all on table public.items from anon`,
    `grant select, insert, update, delete on table public.items to authenticated`,
    // Hilfsfunktionen
    `create or replace function public.tb_is_admin() returns boolean language sql stable security definer set search_path = public as $$
       select exists(select 1 from public.items where kind = 'u' and id = auth.uid()::text
         and data->>'role' = 'admin' and coalesce(data->>'disabled', 'false') <> 'true') $$`,
    `create or replace function public.tb_is_active() returns boolean language sql stable security definer set search_path = public as $$
       select exists(select 1 from public.items where kind = 'u' and id = auth.uid()::text
         and coalesce(data->>'disabled', 'false') <> 'true') $$`,
    `create or replace function public.tb_has_accounts() returns boolean language sql stable security definer set search_path = public as $$
       select exists(select 1 from public.items where kind = 'u' and data ? 'email') $$`,
    // Regeln: nur angemeldete, aktive Personen; Nutzerprofile nur selbst oder als Admin
    `drop policy if exists tb_select on public.items`,
    `create policy tb_select on public.items for select to authenticated
       using (kind = 'u' or public.tb_is_active())`,
    `drop policy if exists tb_insert on public.items`,
    `create policy tb_insert on public.items for insert to authenticated with check (
       case when kind = 'u' then public.tb_is_admin() or (
              id = auth.uid()::text and coalesce(data->>'disabled', 'false') <> 'true'
              and (coalesce(data->>'role', 'member') <> 'admin' or not public.tb_has_accounts()))
            else public.tb_is_active() end)`,
    `drop policy if exists tb_update on public.items`,
    `create policy tb_update on public.items for update to authenticated
       using (case when kind = 'u' then id = auth.uid()::text or public.tb_is_admin() else public.tb_is_active() end)
       with check (case when kind = 'u' then public.tb_is_admin() or (
              id = auth.uid()::text and coalesce(data->>'role', 'member') <> 'admin'
              and coalesce(data->>'disabled', 'false') <> 'true')
            else public.tb_is_active() end)`,
    `drop policy if exists tb_delete on public.items`,
    `create policy tb_delete on public.items for delete to authenticated
       using (case when kind = 'u' then public.tb_is_admin() else public.tb_is_active() end)`,
    // Nur Firmen-E-Mails dürfen sich registrieren
    `create or replace function public.tb_check_domain() returns trigger language plpgsql security definer set search_path = public as $$
     begin
       if lower(coalesce(new.email, '')) not like '%@${domain}' then
         raise exception 'Nur E-Mail-Adressen mit @${domain} sind erlaubt.';
       end if;
       return new;
     end $$`,
    `drop trigger if exists tb_check_domain on auth.users`,
    `create trigger tb_check_domain before insert on auth.users for each row execute function public.tb_check_domain()`,
    // Dateiablage für Anhänge
    `insert into storage.buckets (id, name, public) values ('anhaenge', 'anhaenge', false) on conflict (id) do nothing`,
    `drop policy if exists tb_files_select on storage.objects`,
    `create policy tb_files_select on storage.objects for select to authenticated using (bucket_id = 'anhaenge' and public.tb_is_active())`,
    `drop policy if exists tb_files_insert on storage.objects`,
    `create policy tb_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'anhaenge' and public.tb_is_active())`,
    `drop policy if exists tb_files_delete on storage.objects`,
    `create policy tb_files_delete on storage.objects for delete to authenticated using (bucket_id = 'anhaenge' and public.tb_is_active())`,
    `notify pgrst, 'reload schema'`
  ];
}

module.exports = async (req, res) => {
  const env = process.env;
  const url = env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
              env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const db = env.POSTGRES_URL_NON_POOLING || env.POSTGRES_URL;
  const domain = domainOf(env);

  res.setHeader('Cache-Control', 'no-store');
  if (!url || !key) {
    res.status(200).json({ error: 'Noch kein Supabase-Speicher mit diesem Vercel-Projekt verbunden.', domain });
    return;
  }
  if (!ready && db) {
    const client = new Client({ connectionString: db.replace(/[?&]sslmode=[^&]*/, ''), ssl: { rejectUnauthorized: false } });
    try {
      await client.connect();
      let failed = 0;
      for (const q of setupSql(domain)) {
        try { await client.query(q); } catch (e) { failed++; console.error('Einrichtung:', e.message, '\n', q.slice(0, 120)); }
      }
      ready = failed === 0;
    } catch (e) {
      console.error('Keine Verbindung zur Datenbank:', e.message);
    } finally {
      await client.end().catch(() => {});
    }
  }
  res.status(200).json({ supabaseUrl: url, supabaseKey: key, domain });
};
