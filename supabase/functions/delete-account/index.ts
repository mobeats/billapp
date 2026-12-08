import { createClient } from 'npm:@supabase/supabase-js@2'

/**
 * Edge Function: delete-account
 *
 * Löscht das angemeldete Konto inklusive aller zugehörigen Daten.
 *
 * Sicherheitsmodell
 * ----------------
 * - Die Nutzer-ID wird AUSSCHLIESSLICH aus dem verifizierten Auth-Token
 *   (Authorization: Bearer <token>) abgeleitet. Sie wird niemals aus dem Body gelesen.
 * - Das Passwort wird serverseitig über die Auth-API erneut verifiziert.
 * - Der Service-Role-Key wird nur hier (serverseitig) verwendet und nie
 *   an den Client gesendet oder protokolliert.
 * - Rechnungspositionen (invoice_items) und das Profil (profiles) werden per
 *   bestehender FK-CASCADE entfernt. Gelöscht wird explizit:
 *       1) invoices        (CASCADE -> invoice_items)
 *       2) customers
 *       3) auth-Konto (CASCADE -> profiles)
 * - Wird die Datenlöschung nicht vollständig erreicht, wird das Auth-Konto
 *   NICHT gelöscht, damit keine unvollständige Löschung entsteht.
 *
 * Schutzmaßnahmen (siehe DELETE_ACCOUNT_NOTES.md):
 * - CORS: nur https://billapp.de und https://www.billapp.de (Preflight + Beantwortung).
 * - Rate-Limit: begrenzte fehlgeschlagene Passwortprüfungen pro Client-IP,
 *   Schlüssel über den vertrauenswürdigen Header cf-connecting-ip (nicht über
 *   X-Forwarded-For, das ein Client erfinden kann).
 * - Keine Passwörter, Tokens oder sonstigen Secrets werden protokolliert.
 */

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

const ALLOWED_CONFIRMATION = 'LÖSCHEN'

// --- CORS: ausschließlich die Billapp-Domains -------------------------------
const ALLOWED_ORIGINS = new Set(['https://billapp.de', 'https://www.billapp.de'])

// --- Rate-Limit: begrenzte fehlgeschlagene Passwortprüfungen -----------------
// Bewusst kein DB-Tabellen-/RLS-Eingriff (siehe Vorgabe) und kein kostenpflichtiger
// Dienst. Das ist ein In-Memory-Limiter pro Edge-Instanz: er schützt vor
// Bruteforce aus einer IP, ist aber nicht global über alle Instanzen vereinheitlicht.
// Für eine globale, persistierte Begrenzung wäre eine persistierte Zählung nötig
// (dann als eigene Migration – bewusst nicht Teil dieser Aufgabe).
const RATE_LIMIT_MAX_FAILURES = 5          // max. 5 fehlgeschlagene Prüfungen ...
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // ... pro 15 Minuten pro IP
const RATE_LIMIT_MAX_TRACKED = 5000        // Schutz vor unbegrenztem Speicher (IPs)

type Failure = { ok: false; code: string; message: string }

// --- CORS-Helfer -------------------------------------------------------------

function originOf(req: Request): string | null {
  const origin = req.headers.get('Origin')
  if (!origin) return null
  // Nur exakte, in der Whitelist enthaltene Origins akzeptieren.
  return ALLOWED_ORIGINS.has(origin) ? origin : null
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Max-Age': '600',
    'Vary': 'Origin',
  }
}

// --- Client-IP (vertrauenswürdig) ---------------------------------------------

function getClientIp(req: Request): string {
  // cf-connecting-ip wird von Cloudflare gesetzt und überschrieben (nicht vom
  // Client beeinflussbar) – beim Supabase-Hosting der vertrauenswürdige Wert.
  // Fallback: x-real-ip (vom Gateway gesetzt). NICHT den ersten Eintrag von
  // X-Forwarded-For verwenden – den kann ein Client erfinden.
  const cf = req.headers.get('cf-connecting-ip')
  if (cf && cf.trim()) return cf.trim()
  const realIp = req.headers.get('x-real-ip')
  if (realIp && realIp.trim()) return realIp.trim()
  return 'unknown'
}

// --- Rate-Limit-Zustand -------------------------------------------------------

type WindowState = { start: number; count: number }
const failuresByIp = new Map<string, WindowState>()

/** Prüft (liefert true) ob die IP bereits das Limit erreicht hat. */
function isRateLimited(ip: string): boolean {
  const now = Date.now()
  const existing = failuresByIp.get(ip)
  if (!existing || now - existing.start > RATE_LIMIT_WINDOW_MS) return false
  return existing.count >= RATE_LIMIT_MAX_FAILURES
}

/** Zählt eine fehlgeschlagene Passwortprüfung für die IP. */
function recordFailure(ip: string): void {
  const now = Date.now()
  const existing = failuresByIp.get(ip)
  if (!existing || now - existing.start > RATE_LIMIT_WINDOW_MS) {
    // Bei vielen gleichzeitig unterschiedlichen IPs den ältesten Eintrag verwerfen.
    if (!existing && failuresByIp.size >= RATE_LIMIT_MAX_TRACKED) {
      const oldest = failuresByIp.keys().next().value
      if (oldest) failuresByIp.delete(oldest)
    }
    failuresByIp.set(ip, { start: now, count: 1 })
    return
  }
  existing.count += 1
}

/** Setzt den Zähler zurück (erfolgreiche Prüfung). */
function resetFailures(ip: string): void {
  failuresByIp.delete(ip)
}

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  })
}

// Generische, nicht zu präzise Fehlermeldungen (keine internen Details nach außen).
const GENERIC_ERROR = 'Die Löschung konnte nicht durchgeführt werden. Bitte versuche es später erneut.'

function fail(code: string, message: string): Failure {
  return { ok: false, code, message }
}

Deno.serve(async (req) => {
  // --- CORS: Preflight + Erlaubnisprüfung (vor der JWT/Auth-Prüfung) ---
  const origin = originOf(req)
  const cors = origin ? corsHeaders(origin) : {}

  if (req.method === 'OPTIONS') {
    if (!origin) {
      return new Response(null, { status: 403, headers: cors })
    }
    return new Response(null, { status: 204, headers: cors })
  }

  if (req.method !== 'POST') {
    return json(
      { ok: false, code: 'method_not_allowed', message: 'Nur POST wird unterstützt.' },
      405,
      cors,
    )
  }

  // Wenn kein Origin-Header oder eine nicht erlaubte Domain: ablehnen.
  if (!origin) {
    return json(
      { ok: false, code: 'forbidden_origin', message: 'Nicht erlaubte Anfragequelle.' },
      403,
      cors,
    )
  }

  try {
    // 1. Aufruf-Token lesen. Erhält die Funktion den Nutzer-Token des Clients.
    const authHeader = req.headers.get('Authorization') ?? ''
    const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
    if (!accessToken) {
      return json(fail('not_authenticated', 'Deine Sitzung ist abgelaufen. Bitte melde dich neu an.'), 401, cors)
    }

    if (!SUPABASE_URL || !SERVICE_ROLE_KEY || !SUPABASE_ANON_KEY) {
      // Konfigurationsproblem: bewusst ohne Details antworten.
      console.error('delete-account: server misconfigured')
      return json(fail('server_misconfigured', GENERIC_ERROR), 500, cors)
    }

    // 2. Request-Body lesen (nur Passwort + Bestätigung; KEINE Nutzer-ID).
    let body: { password?: unknown; confirmation?: unknown }
    try {
      body = await req.json()
    } catch {
      return json(fail('invalid_request', 'Ungültige Anfrage.'), 400, cors)
    }

    const password = typeof body.password === 'string' ? body.password : ''
    const confirmation = typeof body.confirmation === 'string' ? body.confirmation : ''

    if (!password) {
      return json(fail('missing_password', 'Bitte gib dein aktuelles Passwort ein.'), 422, cors)
    }
    if (confirmation !== ALLOWED_CONFIRMATION) {
      return json(fail('missing_confirmation', `Bitte schreibe ${ALLOWED_CONFIRMATION} zur Bestätigung.`), 422, cors)
    }

    const clientIp = getClientIp(req)

    // 3. Nutzer-ID ausschließlich aus dem verifizierten Token.
    //    Ein abgelaufener/ungültiger Token ist 401 (Sitzung).
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userError } = await userClient.auth.getUser()
    if (userError || !userData?.user) {
      return json(fail('not_authenticated', 'Deine Sitzung ist abgelaufen. Bitte melde dich neu an.'), 401, cors)
    }
    const userId = userData.user.id

    // 4. Rate-Limit vor der Passwortprüfung prüfen.
    if (isRateLimited(clientIp)) {
      return json(
        fail('rate_limited', 'Zu viele Versuche. Bitte warte einige Minuten und versuche es erneut.'),
        429,
        cors,
      )
    }

    // 4b. Passwort serverseitig erneut verifizieren.
    //    signInWithPassword mit der eigenen E-Mail; ein Erfolg bestätigt Passwort + Konto.
    const email = userData.user.email
    if (!email) {
      return json(fail('not_authenticated', 'E-Mail-Adresse des Kontos nicht verfügbar.'), 400, cors)
    }
    const verificationClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { error: passwordError } = await verificationClient.auth.signInWithPassword({ email, password })
    if (passwordError) {
      // Fehlgeschlagene Prüfung zählen – erst jetzt, weil hier wirklich das
      // Passwort die Ursache war (nicht z. B. eine fehlgeleitete Anfrage).
      recordFailure(clientIp)
      // Bewusst 403 (nicht 401): 401 bedeutet „Sitzung ungültig", 403 „Passwort falsch".
      return json(fail('invalid_credentials', 'Das Passwort ist nicht korrekt.'), 403, cors)
    }
    // Erfolgreiche Prüfung: Zähler für diese IP zurücksetzen.
    resetFailures(clientIp)

    // 5. Service-Role-Client für die Löschung (serverseitig).
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    // 6. Daten löschen: Rechnungen -> Kunden.
    //    invoice_items entfallen per ON DELETE CASCADE auf invoices.
    //    profiles entfallen per ON DELETE CASCADE auf das Auth-Konto (siehe Schritt 8).
    const { error: invoicesError } = await admin.from('invoices').delete().eq('user_id', userId)
    if (invoicesError) {
      // Kein Auth-Löschung -> Konto bleibt vollständig intakt.
      console.error('delete-account: invoices deletion failed')
      return json(fail('deletion_failed', GENERIC_ERROR), 500, cors)
    }

    const { error: customersError } = await admin.from('customers').delete().eq('user_id', userId)
    if (customersError) {
      console.error('delete-account: customers deletion failed')
      return json(fail('deletion_failed', GENERIC_ERROR), 500, cors)
    }

    // 7. Auth-Konto löschen (CASCADE entfernt profiles).
    const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId)
    if (deleteUserError) {
      console.error('delete-account: auth user deletion failed')
      // Die Daten sind in diesem Fall bereits gelöscht, das Konto existiert noch.
      // Das ist bewusst so: Es wird niemals das Auth-Konto gelöscht, wenn die
      // Datenlöschung noch nicht vollständig war. Der Nutzer kann es erneut
      // versuchen (Daten sind bereits weg; der zweite Lauf findet keine
      // Rechnungen/Kunden mehr und löscht dann das Konto).
      return json(
        fail('deletion_partial', 'Die Daten wurden gelöscht, das Konto konnte aber nicht entfernt werden. Bitte versuche es erneut.'),
        500,
        cors,
      )
    }

    return json({ ok: true }, 200, cors)
  } catch {
    // Nie Fehlerdetails mit Passwörtern/Tokens ausgeben.
    console.error('delete-account: unexpected error')
    return json(fail('internal_error', GENERIC_ERROR), 500, cors)
  }
})
