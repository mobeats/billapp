import type { SupabaseClient } from '@supabase/supabase-js'

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; code: string; message: string }

/**
 * Löschkonto über die serverseitige Edge Function.
 *
 * WICHTIG: Die Nutzer-ID wird NIE hier übergeben. Die Edge Function leitet sie
 * ausschließlich aus dem verifizierten Auth-Token ab. Dieses Modul sendet nur
 * das Passwort (erneute Bestätigung) und das Bestätigungswort.
 *
 * Erwartete Edge Function: `delete-account`
 *  - Authorization: Bearer <Session-Token> (supabase-js hängt das automatisch an)
 *  - Request: { password: string; confirmation: string }
 *  - Response 200: { ok: true }
 *  - Response 4xx/5xx: { code, message }
 */
const FUNCTION_NAME = 'delete-account'
// Supabase-JS lädt die Funktion automatisch unter /functions/v1/<name>.
const ALLOWED_CONFIRMATION = 'LÖSCHEN'

export async function requestDeleteAccount(
  supabase: SupabaseClient,
  password: string,
  confirmation: string,
): Promise<DeleteAccountResult> {
  if (!password) {
    return { ok: false, code: 'missing_password', message: 'Bitte gib dein aktuelles Passwort ein.' }
  }
  if (confirmation !== ALLOWED_CONFIRMATION) {
    return { ok: false, code: 'missing_confirmation', message: `Bitte schreibe ${ALLOWED_CONFIRMATION} zur Bestätigung.` }
  }

  try {
    const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, {
      body: { password, confirmation },
    })
    if (error) {
      // supabase-js wirft bei HTTP-Fehlern einen FunctionError (mit Context/Cause)
      const status = (error as { context?: { status?: number } }).context?.status
      if (status === 403) {
        // Falsches Passwort (siehe Edge Function): 403 nur für „Passwort falsch".
        return {
          ok: false,
          code: 'invalid_credentials',
          message: 'Das Passwort ist nicht korrekt.',
        }
      }
      if (status === 401) {
        return {
          ok: false,
          code: 'not_authenticated',
          message: 'Deine Sitzung ist abgelaufen. Bitte melde dich neu an.',
        }
      }
      if (status === 400 || status === 422) {
        const detail = (error as { context?: { body?: unknown } }).context?.body
        return {
          ok: false,
          code: 'invalid_request',
          message: messageFromDetail(detail, 'Die Löschung konnte nicht bestätigt werden.'),
        }
      }
      if (status === 429) {
        return {
          ok: false,
          code: 'rate_limited',
          message: 'Zu viele Versuche. Bitte warte einige Minuten und versuche es erneut.',
        }
      }
      // Teilfall: Daten gelöscht, Konto nicht entfernt. Nicht als „nichts passiert" melden.
      if (status === 500) {
        const detail =
          (error as { context?: { body?: unknown } }).context?.body ??
          (error as { body?: unknown }).body ??
          (error.cause as { body?: unknown } | undefined)?.body
        const body = detail as { code?: string; message?: string } | null
        if (body?.code === 'deletion_partial' && typeof body.message === 'string') {
          return {
            ok: false,
            code: 'deletion_partial',
            message: body.message,
          }
        }
      }
      return {
        ok: false,
        code: 'unknown_error',
        message: 'Die Löschung konnte nicht durchgeführt werden. Bitte versuche es später erneut.',
      }
    }

    const payload = (data ?? {}) as { ok?: boolean; message?: string; code?: string }
    if (payload.ok === false) {
      return {
        ok: false,
        code: payload.code ?? 'delete_failed',
        message: payload.message ?? 'Die Löschung konnte nicht durchgeführt werden.',
      }
    }
    return { ok: true }
  } catch {
    // Netzwerkfehler / Abgeschnitten
    return {
      ok: false,
      code: 'network_error',
      message: 'Verbindung fehlgeschlagen. Bitte prüfe dein Internet und versuche es erneut.',
    }
  }
}

function messageFromDetail(detail: unknown, fallback: string): string {
  if (typeof detail === 'string' && detail.trim()) return detail.slice(0, 300)
  if (detail && typeof detail === 'object') {
    const maybe = detail as { message?: unknown; error?: unknown }
    if (typeof maybe.message === 'string' && maybe.message.trim()) return maybe.message.slice(0, 300)
    if (typeof maybe.error === 'string' && maybe.error.trim()) return maybe.error.slice(0, 300)
  }
  return fallback
}