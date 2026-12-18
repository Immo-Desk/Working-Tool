# DAHLER Invest Teamboard

Hochladen: index.html, package.json, README.md und den Ordner api ins GitHub-Repo. Vercel aktualisiert die Seite danach automatisch.

Einmalige Einstellungen in Supabase (Vercel → Storage → Supabase → Open in Supabase):
1. Authentication → URL Configuration → Site URL: https://workingtool.vercel.app
2. Authentication → Sign In / Providers → Email → „Confirm email“ ausschalten
   (oder eigenen E-Mail-Versand unter Authentication → Emails → SMTP einrichten).

Die erste Person, die sich registriert, wird Admin.
Erlaubte E-Mail-Domain ändern: in Vercel die Umgebungsvariable ALLOWED_EMAIL_DOMAIN setzen (Standard: dahler.com).
