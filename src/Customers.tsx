import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

type Customer = {
  id: string
  name: string
  address: string | null
  email: string | null
  phone: string | null
}

type Props = { userId: string; supabase: SupabaseClient }

type FormState = { name: string; address: string; email: string; phone: string }

const emptyForm: FormState = { name: '', address: '', email: '', phone: '' }

function Customers({ userId, supabase }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    async function load() {
      const { data, error: loadError } = await supabase
        .from('customers')
        .select('id, name, address, email, phone')
        .eq('user_id', userId)
        .order('name')
      if (!alive) return
      if (loadError) setError(loadError.message)
      else setCustomers((data ?? []) as Customer[])
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [supabase, userId])

  function change<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm(current => ({ ...current, [key]: value }))
    setError('')
    setSuccess('')
  }

  function startCreate() {
    setFormOpen(true)
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
  }

  function startEdit(customer: Customer) {
    setFormOpen(true)
    setEditingId(customer.id)
    setForm({
      name: customer.name,
      address: customer.address ?? '',
      email: customer.email ?? '',
      phone: customer.phone ?? '',
    })
    setError('')
    setSuccess('')
  }

  function cancel() {
    setFormOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.name.trim()) {
      setError('Bitte gib einen Kundennamen ein.')
      return
    }
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      name: form.name.trim(),
      address: form.address.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
    }

    let data: Customer
    let saveError: { message: string } | null = null

    if (editingId) {
      const result = await supabase
        .from('customers')
        .update(payload)
        .eq('id', editingId)
        .eq('user_id', userId)
        .select('id, name, address, email, phone')
        .single()
      data = (result.data ?? null) as Customer
      saveError = result.error
    } else {
      const result = await supabase
        .from('customers')
        .insert({ ...payload, user_id: userId })
        .select('id, name, address, email, phone')
        .single()
      data = (result.data ?? null) as Customer
      saveError = result.error
    }

    if (saveError || !data) {
      setError(saveError?.message ?? 'Kunde konnte nicht gespeichert werden.')
      setSaving(false)
      return
    }

    setCustomers(current => editingId
      ? current.map(item => (item.id === data.id ? (data as Customer) : item))
      : [(data as Customer), ...current])
    setSuccess(editingId ? 'Kunde wurde aktualisiert.' : 'Kunde wurde gespeichert.')
    setFormOpen(false)
    setEditingId(null)
    setForm(emptyForm)
    setSaving(false)
  }

  async function remove(customer: Customer) {
    const { data: deleted, error: deleteError } = await supabase
      .from('customers')
      .delete()
      .eq('id', customer.id)
      .eq('user_id', userId)
      .select('id')
    if (deleteError) {
      setError(deleteError.message)
      setDeletingId(null)
      return
    }
    if (!deleted || deleted.length === 0) {
      setError('Der Kunde wurde nicht gefunden oder konnte nicht gelöscht werden.')
      setDeletingId(null)
      return
    }
    setCustomers(current => current.filter(item => item.id !== customer.id))
    setDeletingId(null)
    setSuccess('Kunde wurde gelöscht.')
  }

  return (
    <section className="content-card customers-card">
      <div className="card-heading">
        <div>
          <h2 className="page-title">Kunden</h2>
          <p>Alle Kunden deines Kontos</p>
        </div>
        <button type="button" className="primary-button" onClick={startCreate}>
          <span>＋</span> Neuer Kunde
        </button>
      </div>

      {error && <p className="settings-message error" role="alert">{error}</p>}
      {success && <p className="settings-message success" role="status">{success}</p>}

      {!loading && !formOpen && customers.length === 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>NAME</th><th>ADRESSE</th><th>E-MAIL</th><th>TELEFON</th><th /></tr></thead>
            <tbody>
              <tr><td className="empty-state" colSpan={5}>Noch keine Kunden vorhanden. Lege den ersten Kunde über „Neuer Kunde" an.</td></tr>
            </tbody>
          </table>
        </div>
      )}

      {loading && <div className="table-wrap"><table><tbody><tr><td className="empty-state" colSpan={5}>Kunden werden geladen …</td></tr></tbody></table></div>}

      {!loading && formOpen && (
        <form className="customers-form content-card" onSubmit={save}>
          <div className="card-heading">
            <div><h2>{editingId ? 'Kunde bearbeiten' : 'Neuer Kunde'}</h2><p>Die Pflichtangaben sind der Name.</p></div>
            <button type="button" className="text-button" onClick={cancel}>Abbrechen</button>
          </div>
          <div className="settings-grid">
            <label>Name *<input required autoFocus value={form.name} onChange={e => change('name', e.target.value)} placeholder="Vor- und Nachname" /></label>
            <label className="wide">Adresse<input value={form.address} onChange={e => change('address', e.target.value)} placeholder="Straße, PLZ, Ort" /></label>
            <label>E-Mail<input type="email" value={form.email} onChange={e => change('email', e.target.value)} placeholder="name@beispiel.de" /></label>
            <label>Telefon<input value={form.phone} onChange={e => change('phone', e.target.value)} placeholder="+49 …" /></label>
          </div>
          <div className="settings-actions">
            <button type="button" className="secondary-button" onClick={cancel}>Abbrechen</button>
            <button type="submit" className="primary-button" disabled={saving}>{saving ? 'Speichert …' : editingId ? 'Änderungen speichern' : 'Kunde speichern'}</button>
          </div>
        </form>
      )}

      {!loading && !editingId && customers.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>NAME</th><th>ADRESSE</th><th>E-MAIL</th><th>TELEFON</th><th className="actions-column">AKTIONEN</th></tr></thead>
            <tbody>
              {customers.map(customer => (
                <tr key={customer.id}>
                  <td>{customer.name}</td>
                  <td className="muted-cell">{customer.address || '—'}</td>
                  <td className="muted-cell">{customer.email || '—'}</td>
                  <td className="muted-cell">{customer.phone || '—'}</td>
                  <td className="actions-column">
                    <button type="button" className="text-button" onClick={() => startEdit(customer)}>Bearbeiten</button>
                    <button type="button" className="text-button danger" onClick={() => setDeletingId(customer.id)}>Löschen</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !editingId && deletingId && (() => {
        const customer = customers.find(item => item.id === deletingId)
        return (
          <div className="customers-form content-card" role="alertdialog" aria-modal="false" aria-labelledby="delete-customer-title">
            <div className="card-heading">
              <div><h2 id="delete-customer-title">Kunde löschen?</h2><p>Dieser Vorgang kann nicht rückgängig gemacht werden.</p></div>
            </div>
            <p className="settings-message error">
              Wirklich „{customer?.name}" löschen? Die zugehörigen Rechnungen bleiben bestehen.
            </p>
            <div className="settings-actions">
              <button type="button" className="secondary-button" onClick={() => setDeletingId(null)}>Abbrechen</button>
              <button type="button" className="primary-button danger-button" onClick={() => customer && remove(customer)} disabled={saving}>
                {saving ? 'Wird gelöscht …' : 'Löschen bestätigen'}
              </button>
            </div>
          </div>
        )
      })()}
    </section>
  )
}

export default Customers