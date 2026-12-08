import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CURRENCIES, DEFAULT_CURRENCY, isCurrency } from './lib/currencies'
import DeleteAccountSection from './DeleteAccountSection'

type Profile = {
  id: string
  company_name: string
  name: string
  seller_address: string
  email: string
  phone: string
  tax_number: string
  vat_id: string
  iban: string
  tax_rate: number
  currency: string
  payment_terms: string
}

const emptyProfile = (id: string, email: string): Profile => ({
  id, company_name: '', name: '', seller_address: '', email, phone: '',
  tax_number: '', vat_id: '', iban: '', tax_rate: 19,
  currency: DEFAULT_CURRENCY, payment_terms: '14 Tage',
})

type Props = { userId: string; userEmail: string; supabase: SupabaseClient }

function Settings({ userId, userEmail, supabase }: Props) {
  const [profile, setProfile] = useState<Profile>(() => emptyProfile(userId, userEmail))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let alive = true
    async function load() {
      const { data, error: loadError } = await supabase
        .from('profiles')
        .select('id, company_name, name, seller_address, email, phone, tax_number, vat_id, iban, tax_rate, currency, payment_terms')
        .eq('id', userId)
        .maybeSingle()
      if (!alive) return
      if (loadError) setError(loadError.message)
      if (data) {
        // Alte/ungültige Werte auf den gültigen Wert (EUR) zurückfallen lassen.
        const stored = isCurrency(data.currency) ? data.currency : DEFAULT_CURRENCY
        setProfile({ ...emptyProfile(userId, userEmail), ...data, currency: stored, tax_rate: Number(data.tax_rate ?? 19) })
      }
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [supabase, userId, userEmail])

  function change<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile(current => ({ ...current, [key]: value }))
    setSuccess('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setSuccess('')
    const payload = {
      ...profile,
      tax_rate: Number(profile.tax_rate),
      tax_mode: 'standard',
      currency: isCurrency(profile.currency) ? profile.currency : DEFAULT_CURRENCY,
      email: userEmail,
      updated_at: new Date().toISOString(),
    }
    const { error: saveError } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' })
    if (saveError) setError(saveError.message)
    else setSuccess('Deine Firmendaten und Einstellungen wurden gespeichert.')
    setSaving(false)
  }

  if (loading) return <section className="content-card settings-card">Einstellungen werden geladen …</section>

  return (
    <>
      <form className="settings-card content-card" onSubmit={save}>
      <div className="card-heading">
        <div><h2 className="page-title">Firmendaten</h2><p>Diese Angaben werden später automatisch auf neuen Rechnungen verwendet.</p></div>
      </div>
      {error && <p className="settings-message error">{error}</p>}
      {success && <p className="settings-message success">{success}</p>}
      <section className="settings-section">
        <div className="settings-grid">
          <label>Firmenname<input value={profile.company_name} onChange={e => change('company_name', e.target.value)} placeholder="Musterfirma" /></label>
          <label>Ansprechpartner<input value={profile.name} onChange={e => change('name', e.target.value)} placeholder="Vor- und Nachname" /></label>
          <label className="wide">Geschäftsadresse<textarea value={profile.seller_address} onChange={e => change('seller_address', e.target.value)} placeholder="Straße, PLZ, Ort" rows={3} /></label>
          <label>E-Mail-Adresse<input value={userEmail} disabled /></label>
          <label>Telefon<input value={profile.phone} onChange={e => change('phone', e.target.value)} /></label>
          <label>Steuernummer<input value={profile.tax_number} onChange={e => change('tax_number', e.target.value)} /></label>
          <label>USt-IdNr. (VAT ID)<input value={profile.vat_id} onChange={e => change('vat_id', e.target.value)} /></label>
          <label>IBAN<input value={profile.iban} onChange={e => change('iban', e.target.value)} placeholder="DE…" /></label>
        </div>
      </section>
      <section className="settings-section">
        <div className="settings-grid settings-grid-top">
          <label>Währung
            <select value={isCurrency(profile.currency) ? profile.currency : DEFAULT_CURRENCY} onChange={e => change('currency', e.target.value)}>
              {CURRENCIES.map(c => (
                <option key={c.code} value={c.code}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="tax-rate-field">Standard-Steuersatz
            <select value={profile.tax_rate} onChange={e => change('tax_rate', Number(e.target.value))}>
              <option value={19}>19 %</option><option value={7}>7 %</option><option value={0}>0 %</option>
            </select>
          </label>
        </div>
      </section>
      <section className="settings-section">
        <div className="settings-grid settings-grid-targets">
          <label className="terms-goal">Standard-Zahlungsziel<input value={profile.payment_terms ?? ''} onChange={e => change('payment_terms', e.target.value)} placeholder="14 Tage" /></label>
        </div>
      </section>
      <div className="settings-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Speichert …' : 'Einstellungen speichern'}</button></div>
    </form>

    {/*
      Abschnitt "Mein Konto löschen" liegt bewusst AUSSERHALB des Formulars
      (nicht mitgespeichert, kein Eingabefeld mit umschließendem form).
    */}
    <DeleteAccountSection
      supabase={supabase}
      onDeleted={async () => {
        // Nach erfolgreicher Löschung zur Startseite wechseln.
        window.location.assign('/')
      }}
    />
    </>
  )
}

export default Settings