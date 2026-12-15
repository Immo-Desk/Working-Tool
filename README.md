# DAHLER Invest Teamboard – Kurzanleitung

## 1. Code auf GitHub
1. github.com/new öffnen, Name z. B. `teamboard`, Sichtbarkeit **Private** reicht, **Create repository**.
2. Auf **uploading an existing file** klicken.
3. Den Inhalt des entpackten Ordners hineinziehen (index.html, package.json, README.md und den Ordner api), **Commit changes**.

## 2. Auf Vercel veröffentlichen
1. vercel.com → **Add New… → Project**.
2. Das Repository `teamboard` auswählen → **Import** → **Deploy** (nichts ändern).

## 3. Speicher verbinden (damit alle dasselbe sehen)
1. Im Vercel-Projekt oben auf **Storage**.
2. Schon vorhandenen Speicher erkennen: Steht dort ein Eintrag mit **Supabase**-Logo (grüner Blitz)? Dann **Connect** und dieses Projekt wählen.
   Steht dort nur Neon, Upstash, Redis oder Blob oder gar nichts: **Create Database → Supabase → Continue**, Region **Frankfurt**, Namen vergeben, **Create**, danach mit dem Projekt verbinden.
3. Unter **Deployments** beim obersten Eintrag **⋯ → Redeploy**.

Fertig. Die Tabelle legt das Board beim ersten Öffnen selbst an.

## 4. Mit dem Team teilen
Den Link aus Vercel (z. B. `teamboard.vercel.app`) verschicken. Jede Person trägt beim ersten Öffnen ihren Namen ein.

## Gut zu wissen
- Testversion ohne Passwort: Wer den Link hat, kann mitarbeiten.
- Ohne Schritt 3 läuft das Board im Demo-Modus, dann sieht jede Person nur ihre eigenen Daten.
- Code ändern: Datei auf GitHub bearbeiten und speichern, Vercel aktualisiert die Website automatisch.
