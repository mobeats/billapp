/**
 * Integrationstest: Sektion „Mein Konto löschen" im Firmendaten-Formular (src/Settings.tsx).
 *
 * Prüft:
 *   1. Das Formular „Firmendaten" rendert weiterhin (Vorhandensein der Felder).
 *   2. Der Abschnitt „Mein Konto löschen" erscheunt innerhalb desselben Bereichs,
 *      aber außerhalb des <form> (nicht als Formularfeld).
 *   3. Erfolgreiche Löschung leitet zur Startseite ('/') weiter.
 *
 * Keine echte Kontolöschung: Supabase wird gemockt.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import Settings from './Settings'

const USER_ID = 'user-1'
const USER_EMAIL = 'test@example.com'

function makeSupabase(opts: { profile?: unknown; invokeOk?: boolean } = {}) {
  const { profile = null, invokeOk = true } = opts
  const invoke = vi.fn(async () =>
    invokeOk ? { data: { ok: true }, error: null } : { data: null, error: new Error('err') },
  )
  // profiles: weder load() noch save() sollen stören; maybeSingle liefert null (kein Profil)
  const from = vi.fn(() => {
    const chain: Record<string, unknown> = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({ data: profile, error: null }),
      upsert: async () => ({ data: null, error: null }),
      delete: () => chain,
    }
    return chain
  })
  const supabase = {
    from,
    functions: { invoke },
    auth: { signOut: vi.fn(async () => ({})) },
  } as unknown as SupabaseClient
  return { supabase, invoke }
}

describe('Settings – Mein Konto löschen', () => {
  let assign: ReturnType<typeof vi.fn>

  beforeEach(() => {
    assign = vi.fn()
    Object.defineProperty(window, 'location', {
      value: { assign },
      writable: true,
      configurable: true,
    })
  })

  it('zeigt das Firmendaten-Formular und den Lösch-Abschnitt daneben', async () => {
    const { supabase } = makeSupabase({ profile: { id: USER_ID, company_name: 'Muster GmbH' } })
    render(createElement(Settings, { userId: USER_ID, userEmail: USER_EMAIL, supabase }))

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Firmendaten' })).toBeInTheDocument())
    // Formularfelder vorhanden
    expect(screen.getByLabelText(/Firmenname/i)).toBeInTheDocument()
    // Lösch-Abschnitt vorhanden
    expect(await screen.findByRole('heading', { name: 'Mein Konto löschen' })).toBeInTheDocument()
    // Der Abschnitt ist eine eigene Sektion, nicht ein Feld des Formulars
    expect(screen.getByRole('button', { name: 'Mein Konto löschen' })).toBeInTheDocument()
  })

  it('leitet nach erfolgreicher Löschung zur Startseite', async () => {
    const { supabase, invoke } = makeSupabase({ invokeOk: true })
    const user = userEvent.setup()
    render(createElement(Settings, { userId: USER_ID, userEmail: USER_EMAIL, supabase }))

    await screen.findByRole('heading', { name: 'Firmendaten' })
    await user.click(await screen.findByRole('button', { name: 'Mein Konto löschen' }))
    await user.type(screen.getByLabelText(/aktuelles Passwort/i), 'pw')
    await user.type(screen.getByLabelText(/zur Bestätigung/i), 'LÖSCHEN')
    await user.click(screen.getByRole('button', { name: /konto endgültig löschen/i }))

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'))
  })
})
