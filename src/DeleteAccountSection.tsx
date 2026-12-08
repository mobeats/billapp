import { useCallback, useEffect, useRef, useState } from 'react'
import { requestDeleteAccount, type DeleteAccountResult } from './lib/deleteAccountApi'
import type { SupabaseClient } from '@supabase/supabase-js'

type Props = {
  supabase: SupabaseClient
  onDeleted: () => void | Promise<void>
}

/** Zeigt den bestätigten Abschnitt und führt die serverseitige Löschung aus. */
export default function DeleteAccountSection({ supabase, onDeleted }: Props) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const passwordRef = useRef<HTMLInputElement>(null)

  // Fokus/ESC-Verhalten für den Dialog
  const closeDialog = useCallback(() => {
    if (busy) return
    setDialogOpen(false)
    setPassword('')
    setConfirmation('')
    setError('')
  }, [busy])

  useEffect(() => {
    if (!dialogOpen) return
    const prevFocus = document.activeElement as HTMLElement | null
    const timer = window.setTimeout(() => passwordRef.current?.focus(), 30)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.preventDefault()
        closeDialog()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', onKey)
      prevFocus?.focus?.()
    }
  }, [dialogOpen, busy, closeDialog])

  async function handleConfirm() {
    setError('')
    setBusy(true)
    try {
      const result: DeleteAccountResult = await requestDeleteAccount(supabase, password, confirmation)
      if (!result.ok) {
        setError(result.message)
        setBusy(false)
        if (result.code === 'missing_password') passwordRef.current?.focus()
        return
      }
      // Erfolg: abmelden und zur Startseite
      await supabase.auth.signOut()
      await onDeleted()
    } catch {
      setError('Etwas ist schiefgelaufen. Bitte versuche es später erneut.')
      setBusy(false)
    }
  }

  const confirmationMatches = confirmation === 'LÖSCHEN'

  return (
    <section className="settings-section delete-account-section" aria-labelledby="delete-account-title">
      <div className="delete-account-head">
        <div>
          <h3 id="delete-account-title">Mein Konto löschen</h3>
          <p>
            Dein Konto und deine persönlichen Daten dauerhaft löschen. Diese Aktion kann nicht rückgängig gemacht werden.
          </p>
        </div>
        <button type="button" className="danger-button delete-account-open" onClick={() => setDialogOpen(true)}>
          Mein Konto löschen
        </button>
      </div>

      {dialogOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
          <div className="modal">
            <h3 id="delete-dialog-title">Konto unwiderruflich löschen?</h3>
            <p className="modal-warning">
              Hiermit werden dauerhaft und endgültig gelöscht: deine Rechnungen, Rechnungspositionen, Kunden, dein
              Firmenprofil, Firmeneinstellungen, zugehörige Dateien (z. B. Firmenlogo) und dein Benutzerkonto. Diese
              Aktion kann nicht rückgängig gemacht werden.
            </p>
            <p className="modal-hint">
              Rechnungsbelege können je nach anwendbarem Recht aufbewahrungspflichtig sein. Sollte das gelten, wende
              dich bitte vor der Löschung an deine Steuerberatung bzw. an den Betreiber von Billapp.
            </p>

            <label className="delete-password-field">
              <span>Aktuelles Passwort</span>
              <input
                ref={passwordRef}
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={busy}
                placeholder="Passwort"
              />
            </label>

            <label className="delete-confirm-field">
              <span>Zur Bestätigung bitte <strong>LÖSCHEN</strong> eingeben</span>
              <input
                type="text"
                value={confirmation}
                onChange={e => setConfirmation(e.target.value)}
                disabled={busy}
                placeholder="LÖSCHEN"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={confirmation.length > 0 && !confirmationMatches}
              />
            </label>

            {error && <p className="settings-message error" role="alert">{error}</p>}

            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={closeDialog} disabled={busy}>
                Abbrechen
              </button>
              <button
                type="button"
                className="primary-button danger"
                onClick={handleConfirm}
                disabled={busy || !confirmationMatches || !password}
              >
                {busy ? 'Wird gelöscht …' : 'Konto endgültig löschen'}
              </button>
            </div>
            <p className="modal-hint">
              Der Button bleibt deaktiviert, bis Passwort und <code>LÖSCHEN</code> vorhanden sind.
            </p>
          </div>
        </div>
      )}
    </section>
  )
}