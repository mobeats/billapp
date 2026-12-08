/**
 * Komponententests für „Mein Konto löschen" (src/DeleteAccountSection.tsx).
 *
 * Prüfte Szenarien:
 *   1. Dialog öffnet, Warnung und beide Eingabefelder sichtbar
 *   2. Button bleibt deaktiviert, solange Passwort fehlt oder LÖSCHEN nicht eingegeben ist
 *   3. Fehlende Bestätigung blockiert den Aufruf (kein Invoke)
 *   3b. Falsche Bestätigung (z. B. „loeschen") blockiert den Aufruf
 *   4. Erfolgreicher Ablauf: Invoke mit Passwort + LÖSCHEN, dann SignOut + onDeleted
 *   5. Falsches Passwort (401/403) zeigt Fehlermeldung, bleibt angemeldet, kein SignOut
 *   6. Netzwerkfehler (kein Invoke-Erfolg) zeigt Fehlermeldung
 *   7. Teilfall „Daten gelöscht, Konto nicht" (500/deletion_partial) wird deutlich angezeigt
 *   8. Abbrechen schließt den Dialog, leert die Felder, ruft nichts auf
 *   9. Es wird niemals eine Nutzer-ID als Berechtigungsgrundlage übergeben
 *
 * Hinweis: Es findet KEINE echte Kontolöschung statt. Supabase wird durch einen
 * deterministischen Mock ersetzt; es gibt kein Netzwerk und keine echten Daten.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import DeleteAccountSection from './DeleteAccountSection'

type InvokeArgs = { body?: unknown }

function makeSupabase(opts: {
  ok?: boolean
  status?: number
  payload?: unknown
  /** Wer beim Invoke aufgerufen wird (z. B. zum Prüfen der Argumente). */
  onInvoke?: (args: InvokeArgs) => void
}) {
  const { ok = true, status = 200, payload = { ok: true }, onInvoke } = opts
  const invoke = vi.fn(async (_name: string, options?: { body?: unknown }) => {
    onInvoke?.({ body: options?.body })
    if (!ok) {
      // supabase-js: error mit context.status bei HTTP-Fehlern
      const error = new Error('function error') as Error & { context?: { status?: number; body?: unknown } }
      error.context = { status, body: payload }
      return { data: null, error }
    }
    return { data: payload, error: null }
  })
  const signOut = vi.fn(async () => ({ data: {}, error: null }))
  const supabase = { functions: { invoke }, auth: { signOut } } as unknown as SupabaseClient
  return { supabase, invoke, signOut }
}

const PW = 'SicherheitsPasswort123'

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Mein Konto löschen' }))
  await screen.findByRole('dialog')
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  opts: { password?: string; confirmation?: string },
) {
  if (opts.password) await user.type(screen.getByLabelText(/aktuelles Passwort/i), opts.password)
  if (opts.confirmation !== undefined) {
    await user.type(screen.getByLabelText(/zur Bestätigung/i), opts.confirmation)
  }
  await user.click(screen.getByRole('button', { name: /konto endgültig löschen/i }))
}

describe('Mein Konto löschen', () => {
  let onDeleted: ReturnType<typeof vi.fn>

  beforeEach(() => {
    onDeleted = vi.fn()
  })

  it('zeigt Warnung und beide Felder beim Öffnen', async () => {
    const { supabase } = makeSupabase({})
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/dauerhaft und endgültig/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/aktuelles Passwort/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/zur Bestätigung/i)).toBeInTheDocument()
  })

  it('hält den Absende-Button deaktiviert, bis Passwort und LÖSCHEN vorliegen', async () => {
    const { supabase } = makeSupabase({})
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    const submit = screen.getByRole('button', { name: /konto endgültig löschen/i }) as HTMLButtonElement

    // Nur Passwort ohne Bestätigung
    await user.type(screen.getByLabelText(/aktuelles Passwort/i), PW)
    expect(submit).toBeDisabled()

    // Nur Bestätigung ohne Passwort
    await user.clear(screen.getByLabelText(/aktuelles Passwort/i))
    await user.type(screen.getByLabelText(/zur Bestätigung/i), 'LÖSCHEN')
    expect(submit).toBeDisabled()

    // Beides vorhanden
    await user.type(screen.getByLabelText(/aktuelles Passwort/i), PW)
    expect(submit).toBeEnabled()
  })

  it('ruft nichts auf, wenn die Bestätigung nicht exakt LÖSCHEN lautet', async () => {
    const { supabase, invoke } = makeSupabase({})
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    // Kleinschreibung / anderer Text: nicht ausreichend
    await fillAndSubmit(user, { password: PW, confirmation: 'loeschen' })

    await waitFor(() => expect(invoke).not.toHaveBeenCalled())
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('löscht erfolgreich: Invoke ohne Nutzer-ID, dann Abmelden und Weiterleitung', async () => {
    let received: InvokeArgs | undefined
    const { supabase, invoke, signOut } = makeSupabase({
      onInvoke: (args) => {
        received = args
      },
    })

    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    await fillAndSubmit(user, { password: PW, confirmation: 'LÖSCHEN' })

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1))
    expect(received?.body).toEqual({ password: PW, confirmation: 'LÖSCHEN' })
    // Kernsicherheit: KEINE Nutzer-ID im Request-Body
    expect(Object.keys(received?.body as object)).toEqual(['password', 'confirmation'])

    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1))
    expect(onDeleted).toHaveBeenCalled()
  })

  it('zeigt Passwort-Fehler und meldet sich nicht ab, bei falschem Passwort (403)', async () => {
    const { supabase, signOut } = makeSupabase({ ok: false, status: 403 })
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    await fillAndSubmit(user, { password: 'falsch', confirmation: 'LÖSCHEN' })

    expect(await screen.findByRole('alert')).toHaveTextContent(/passwort ist nicht korrekt/i)
    expect(signOut).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  it('meldte sich nicht ab, bei abgelaufener Sitzung (401)', async () => {
    const { supabase, signOut } = makeSupabase({ ok: false, status: 401 })
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    await fillAndSubmit(user, { password: PW, confirmation: 'LÖSCHEN' })

    expect(await screen.findByRole('alert')).toHaveTextContent(/sitzung ist abgelaufen/i)
    expect(signOut).not.toHaveBeenCalled()
  })

  it('zeigt allgemeine Meldung bei Serverfehler (500)', async () => {
    const { supabase, signOut } = makeSupabase({ ok: false, status: 500 })
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    await fillAndSubmit(user, { password: PW, confirmation: 'LÖSCHEN' })

    expect(await screen.findByRole('alert')).toHaveTextContent(/konnte nicht durchgeführt werden/i)
    expect(signOut).not.toHaveBeenCalled()
  })

  it('meldet den Teilfall „Daten gelöscht, Konto nicht" klar (500/deletion_partial)', async () => {
    const { supabase } = makeSupabase({
      ok: false,
      status: 500,
      payload: { code: 'deletion_partial', message: 'Die Daten wurden gelöscht, das Konto konnte aber nicht entfernt werden.' },
    })
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    await fillAndSubmit(user, { password: PW, confirmation: 'LÖSCHEN' })

    expect(await screen.findByRole('alert')).toHaveTextContent(/Daten wurden gelöscht|Konto konnte aber nicht entfernt/i)
  })

  it('bricht bei Abbrechen ab, leert die Felder und ruft nichts auf', async () => {
    const { supabase, invoke } = makeSupabase({})
    const user = userEvent.setup()
    render(createElement(DeleteAccountSection, { supabase, onDeleted }))

    await openDialog(user)
    await user.type(screen.getByLabelText(/aktuelles Passwort/i), PW)
    await user.type(screen.getByLabelText(/zur Bestätigung/i), 'LÖSCHEN')
    await user.click(screen.getByRole('button', { name: /abbrechen/i }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(invoke).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
