import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

type TaxMode = 'standard' | 'small_business' | 'tax_exempt'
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
  tax_mode: TaxMode
  currency: string
  payment_terms: string
}

const emptyProfile = (id: string, email: string): Profile => ({
  id, company_name: '', name: '', seller_address: '', email, phone: '',
  tax_number: '', vat_id: '', iban: '', tax_rate: 19, tax_mode: 'standard',
  currency: 'EUR', payment_terms: '14 Tage',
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
        .select('id, company_name, name, seller_address, email, phone, tax_number, vat_id, iban, tax_rate, tax_mode, currency, payment_terms')
        .eq('id', userId)
        .maybeSingle()
      if (!alive) return
      if (loadError) setError(loadError.message)
      if (data) setProfile({ ...emptyProfile(userId, userEmail), ...data, tax_rate: Number(data.tax_rate ?? 19) })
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
    const taxRate = profile.tax_mode === 'standard' ? Number(profile.tax_rate) : 0
    const payload = {
      ...profile,
      tax_rate: taxRate,
      email: userEmail,
      updated_at: new Date().toISOString(),
    }
    const { error: saveError } = await supabase.from('profiles').upsert(payload, { onConflict: 'id' })
    if (saveError) setError(saveError.message)
    else setSuccess('Deine Firmendaten und Steuereinstellungen wurden gespeichert.')
    setSaving(false)
  }

  if (loading) return <section className="content-card settings-card">Einstellungen werden geladen …</section>

  return (
    <form className="settings-card content-card" onSubmit={save}>
      <div className="card-heading">
        <div><h2>Firmendaten & Steuern</h2><p>Diese Angaben werden später automatisch auf neuen Rechnungen verwendet.</p></div>
      </div>
      {error && <p className="settings-message error">{error}</p>}
      {success && <p className="settings-message success">{success}</p>}
      <section className="settings-section">
        <h3>Deine Firmendaten</h3>
        <div className="settings-grid">
          <label>Firmenname<input value={profile.company_name} onChange={e => change('company_name', e.target.value)} placeholder="Musterfirma" /></label>
          <label>Ansprechpartner<input value={profile.name} onChange={e => change('name', e.target.value)} placeholder="Vor- und Nachname" /></label>
          <label className="wide">Geschäftsadresse<textarea value={profile.seller_address} onChange={e => change('seller_address', e.target.value)} placeholder="Straße, PLZ, Ort" rows={3} /></label>
          <label>E-Mail-Adresse<input value={userEmail} disabled /></label>
          <label>Telefon<input value={profile.phone} onChange={e => change('phone', e.target.value)} /></label>
          <label>Steuernummer<input value={profile.tax_number} onChange={e => change('tax_number', e.target.value)} /></label>
          <label>USt-IdNr. (VAT ID)<input value={profile.vat_id} onChange={e => change('vat_id', e.target.value)} /></label>
          <label className="wide">IBAN<input value={profile.iban} onChange={e => change('iban', e.target.value)} placeholder="DE…" /></label>
        </div>
      </section>
      <section className="settings-section">
        <h3>Steuerliche Situation</h3>
        <p className="settings-hint">Bitte wähle selbst aus, welche Besteuerungsart für dein Unternehmen gilt.</p>
        <div className="tax-options">
          <label className={profile.tax_mode === 'standard' ? 'tax-option selected' : 'tax-option'}>
            <input type="radio" name="tax_mode" checked={profile.tax_mode === 'standard'} onChange={() => change('tax_mode', 'standard')} />
            <span><strong>Regelbesteuerung</strong><small>Umsatzsteuer ausweisen, z. B. 19 % oder 7 %</small></span>
          </label>
          <label className={profile.tax_mode === 'small_business' ? 'tax-option selected' : 'tax-option'}>
            <input type="radio" name="tax_mode" checked={profile.tax_mode === 'small_business'} onChange={() => change('tax_mode', 'small_business')} />
            <span><strong>Kleinunternehmer (§ 19 UStG)</strong><small>Keine Umsatzsteuer auf Rechnungen ausweisen</small></span>
          </label>
          <label className={profile.tax_mode === 'tax_exempt' ? 'tax-option selected' : 'tax-option'}>
            <input type="radio" name="tax_mode" checked={profile.tax_mode === 'tax_exempt'} onChange={() => change('tax_mode', 'tax_exempt')} />
            <span><strong>Steuerbefreite Umsätze</strong><small>Mit passendem Hinweis auf die Steuerbefreiung</small></span>
          </label>
        </div>
        {profile.tax_mode === 'standard' && (
          <label className="tax-rate-field">Standard-Steuersatz
            <select value={profile.tax_rate} onChange={e => change('tax_rate', Number(e.target.value))}>
              <option value={19}>19 %</option><option value={7}>7 %</option><option value={0}>0 % (Sonderfall)</option>
            </select>
          </label>
        )}
      </section>
      <section className="settings-section">
        <h3>Rechnungsvorgaben</h3>
        <div className="settings-grid">
          <label>Währung<select value={profile.currency} onChange={e => change('currency', e.target.value)}><option value="EUR">Euro (EUR)</option></select></label>
          <label>Standard-Zahlungsziel<input value={profile.payment_terms ?? ''} onChange={e => change('payment_terms', e.target.value)} placeholder="14 Tage" /></label>
        </div>
      </section>
      <div className="settings-actions"><button className="primary-button" type="submit" disabled={saving}>{saving ? 'Speichert …' : 'Einstellungen speichern'}</button></div>
    </form>
  )
}

export default Settings
