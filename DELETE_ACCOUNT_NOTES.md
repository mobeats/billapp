# „Mein Konto löschen" – technische Notiz

Branch: `feature/delete-account` (nicht gemergt, nicht deployed)
Stand: 08.12.2026

## Umgesetzt
- `supabase/functions/delete-account/index.ts` – serverseitige Löschung:
  - Nutzer-ID nur aus verifiziertem Auth-Token (`getUser()`), nie aus dem Request-Body.
  - Passwort serverseitig erneut verifiziert (`signInWithPassword`), 403 bei Falsch-Passwort
    (distinguierbar von 401 = Sitzung abgelaufen).
  - Löschreihenfolge: `invoices` → `customers` → `auth.users`.
    Rechnungspositionen (`invoice_items`) und Profil (`profiles`) per bestätigte
    `ON DELETE CASCADE`.
  - Service-Role-Key ausschließlich serverseitig (Env), nie protokolliert.
  - Auth-Konto wird erst gelöscht, wenn Datenlöschung vollständig war.
  - Fehler werden abgefangen; keine Secrets/Passwörter im Log.
- `src/DeleteAccountSection.tsx` – UI: Warnung, Passwort, `LÖSCHEN`-Bestätigung,
  Button erst aktive wenn beide Felder gefüllt, Fehlerbehandlung, Fokus/ESC.
- `src/lib/deleteAccountApi.ts` – Client-Aufruf; unterscheidet 401/403/500/`deletion_partial`.
- `src/Settings.tsx` – JSX-Strukturfehler behoben (Fragment), Sektion unterhalb des Formulars.
- `src/styles.css` – Styles für Dialog/Sektion (Design-Tokens).

## Tests (21, alle grün)
- `DeleteAccountSection.test.tsx` (9): Warnung, Button-Sperre, exakte Bestätigung,
  Erfolg ohne Nutzer-ID, 403 (falsches Passwort), 401 (Sitzung), 500, Abbrechen.
- `Settings.deleteAccount.test.tsx` (2): Sektion erscheint unterhalb des Formulars,
  Weiterleitung nach `/` bei Erfolg.
- `InvoiceManager.test.tsx` (10): unverändert grün (Regression).

## Maßnahmen (Sicherheits-Revisions, 08.12.2026)
1. **Rate-Limit** (kein kostenpflichtiger Dienst, keine DB-/RLS-Änderung):
   In-Memory-Fixed-Window pro Client-IP: 5 fehlgeschlagene Passwortprüfungen
   pro 15 Minuten → 429. Schlüssel über `cf-connecting-ip` (vertrauenswürdig,
   von Cloudflare gesetzt), Fallback `x-real-ip`; **nicht** `X-Forwarded-For`
   (kann vom Client erfunden werden). Erfolgreiche Prüfung setzt den Zähler zurück.
   Grenze: pro Edge-Instanz (nicht global über alle Instanzen) – dokumentiert.
2. **CORS**: Whitelist ausschließlich `https://billapp.de` und
   `https://www.billapp.de`. OPTIONS-Preflight → 204 mit korrekten Headern;
   fremde/fehlende Origins → 403. Alle Antworten tragen die passenden CORS-Header.
3. **JWT / Deploy**: `supabase/config.toml` mit `verify_jwt = true` für
   `delete-account` (ausdrücklich, nicht nur als Default). Beim Deploy:
   `supabase functions deploy delete-account` (ohne `--no-verify-jwt`).

## Offene Punkte / nicht zu entscheiden durch die Implementierung
1. **Aufbewahrung von Rechnungen (rechtlich):** Ob und wie lange Rechnungen/
   Rechnungspositionen aufbewahrt werden müssen, ist eine fachlich-rechtliche
   Frage. Die aktuelle Lösung löscht sie endgültig. Diese Entscheidung wurde
   bewusst nicht getroffen; vor Produktivgang abzustimmen (ggf. Aufbewahrungs-/Tombstone-Logik).
2. **Deployment der Edge Function:** Die Funktion existiert im Repo, ist aber nicht
   deployed (`functions/v1/delete-account` antwortete 404). Vor Nutzung muss sie
   deployt werden (`supabase functions deploy delete-account`) und die
   Secrets `SUPABASE_SERVICE_ROLE_KEY` (server-side) müssen gesetzt sein.
3. **RLS-Bestätigung:** Die DELETE-Policies wurden vorher vom Nutzer bestätigt;
   technisch hier nicht nachgerechnet (kein DB-Zugriff). Die Edge Function nutzt
   bewusst den Service-Role-Key, damit die Löschung nicht an RLS-Rechten des
   Clients hängt (deshalb ist der `eq('user_id', …)`-Filter die entscheidende Schranke).
4. **Partieller Fehler:** Gelöscht Daten, aber fehlt das Auth-Konto, antwortet die
   Funktion mit `deletion_partial` (500). Ein erneuter Versuch schließt das Konto ab
   (Daten sind bereits weg). Kein Datenverlust, aber der Nutzer sieht einen Hinweis.

## Bewusst nicht geändert
- Routing, Navigationspunkte, andere Funktionen.
- `main` (nichts gemergt), kein Deployment.
- Das vorhandene `src/App.tsx` hat einen vorab bestehenden Lint-Fehler
  (`react-hooks/set-state-in-effect`) – nicht von dieser Aufgabe betroffen und nicht angefasst.
