import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

type Props = { userId: string; supabase: SupabaseClient; startNew?: boolean; onBack: () => void }
type Customer = { id: string; name: string; address: string | null; email: string | null }
type Profile = { company_name: string | null; name: string | null; seller_address: string | null; email: string | null; phone: string | null; tax_number: string | null; vat_id: string | null; iban: string | null; tax_rate: number; tax_mode: 'standard' | 'small_business' | 'tax_exempt'; currency: string; payment_terms: string | null }
type Line = { description: string; quantity: number; unit_price: number }
type SavedInvoice = { id: string; number: string; customer: string; date: string; due_date: string | null; gross: number; status: string; currency: string }

const today = () => new Date().toISOString().slice(0, 10)
const money = (value: number, currency = 'EUR') => new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(value)
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

function InvoiceManager({ userId, supabase, startNew = false, onBack }: Props) {
  const [mode, setMode] = useState<'list' | 'create'>(startNew ? 'create' : 'list')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [invoices, setInvoices] = useState<SavedInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(today())
  const [dueDate, setDueDate] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<Line[]>([{ description: '', quantity: 1, unit_price: 0 }])
  const [createdInvoice, setCreatedInvoice] = useState<SavedInvoice | null>(null)

  async function loadData() {
    setLoading(true); setError('')
    const [p, c, i] = await Promise.all([
      supabase.from('profiles').select('company_name,name,seller_address,email,phone,tax_number,vat_id,iban,tax_rate,tax_mode,currency,payment_terms').eq('id', userId).maybeSingle(),
      supabase.from('customers').select('id,name,address,email').eq('user_id', userId).order('name'),
      supabase.from('invoices').select('id,number,customer,date,due_date,gross,status,currency').eq('user_id', userId).order('date', { ascending: false }).limit(100),
    ])
    if (p.error || c.error || i.error) setError(p.error?.message ?? c.error?.message ?? i.error?.message ?? 'Daten konnten nicht geladen werden.')
    setProfile(p.data ? { ...p.data, tax_rate: Number(p.data.tax_rate ?? 19), tax_mode: p.data.tax_mode ?? 'standard', currency: p.data.currency ?? 'EUR' } as Profile : null)
    setCustomers((c.data ?? []) as Customer[])
    setInvoices((i.data ?? []).map(row => ({ ...row, gross: Number(row.gross ?? 0) })) as SavedInvoice[])
    setLoading(false)
  }

  useEffect(() => { void loadData() }, [userId, supabase])

  const taxRate = profile?.tax_mode === 'standard' ? Number(profile.tax_rate) : 0
  const subtotal = useMemo(() => round(lines.reduce((sum, line) => sum + Math.max(0, Number(line.quantity)) * Math.max(0, Number(line.unit_price)), 0)), [lines])
  const taxAmount = round(subtotal * taxRate / 100)
  const total = round(subtotal + taxAmount)
  const currency = profile?.currency || 'EUR'

  function chooseCustomer(id: string) {
    setCustomerId(id)
    const customer = customers.find(item => item.id === id)
    if (customer) { setCustomerName(customer.name); setCustomerAddress(customer.address ?? '') }
    else { setCustomerName(''); setCustomerAddress('') }
  }

  function updateLine(index: number, key: keyof Line, value: string) {
    setLines(current => current.map((line, i) => i === index ? { ...line, [key]: key === 'description' ? value : Number(value) } : line))
  }

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile) { setError('Bitte zuerst deine Firmendaten unter Einstellungen speichern.'); return }
    if (!customerName.trim()) { setError('Bitte gib einen Kundennamen ein.'); return }
    if (!lines.some(line => line.description.trim() && line.quantity > 0)) { setError('Bitte füge mindestens eine vollständige Rechnungsposition hinzu.'); return }
    setSaving(true); setError(''); setSuccess('')
    const { count, error: countError } = await supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('user_id', userId)
    if (countError) { setError(countError.message); setSaving(false); return }
    const invoiceNumber = `RE-${new Date(invoiceDate + 'T00:00:00').getFullYear()}-${String((count ?? 0) + 1).padStart(4, '0')}`
    const validLines = lines.filter(line => line.description.trim() && line.quantity > 0).map(line => ({
      description: line.description.trim(), quantity: Number(line.quantity), unit_price: round(Number(line.unit_price)), line_net: round(Number(line.quantity) * Number(line.unit_price)),
    }))
    const seller = profile.company_name || profile.name || ''
    const invoicePayload = {
      user_id: userId, number: invoiceNumber, invoice_number: invoiceNumber,
      date: invoiceDate, issue_date: invoiceDate, due_date: dueDate || null,
      seller, seller_address: profile.seller_address || '',
      customer_id: customerId || null, customer: customerName.trim(), customer_address: customerAddress,
      client_name: customerName.trim(), client_email: customers.find(c => c.id === customerId)?.email ?? null, client_address: customerAddress,
      notes, vat: taxRate, net: subtotal, vat_amount: taxAmount, gross: total, status: 'draft',
      line_items: validLines, subtotal, tax_rate: taxRate, tax_amount: taxAmount, total, currency,
    }
    const { data: inserted, error: insertError } = await supabase.from('invoices').insert(invoicePayload).select('id,number,customer,date,due_date,gross,status,currency').single()
    if (insertError || !inserted) { setError(insertError?.message ?? 'Rechnung konnte nicht gespeichert werden.'); setSaving(false); return }
    const { error: itemError } = await supabase.from('invoice_items').insert(validLines.map(line => ({ invoice_id: inserted.id, description: line.description, quantity: line.quantity, unit_price: line.unit_price, line_net: line.line_net })))
    if (itemError) {
      await supabase.from('invoices').delete().eq('id', inserted.id).eq('user_id', userId)
      setError('Rechnungspositionen konnten nicht gespeichert werden. Die Rechnung wurde zurückgerollt: ' + itemError.message)
      setSaving(false); return
    }
    const saved = { ...inserted, gross: Number(inserted.gross), currency: inserted.currency || currency } as SavedInvoice
    setCreatedInvoice(saved); setInvoices(current => [saved, ...current]); setSuccess('Rechnung wurde als Entwurf gespeichert.')
    setSaving(false)
  }

  if (loading) return <section className="content-card invoice-manager">Rechnungen werden geladen …</section>

  if (mode === 'create' && createdInvoice) return (
    <section className="invoice-manager">
      <div className="invoice-success"><strong>Rechnung {createdInvoice.number} wurde gespeichert.</strong><span>Sie liegt zunächst als Entwurf vor.</span></div>
      <div className="invoice-actions"><button className="secondary-button" onClick={() => { setCreatedInvoice(null); setMode('list'); void loadData() }}>Zur Rechnungsübersicht</button><button className="primary-button" onClick={() => window.print()}>Rechnung drucken / PDF</button></div>
      <InvoicePaper invoice={createdInvoice} profile={profile} customerName={customerName} customerAddress={customerAddress} lines={lines.filter(line => line.description.trim())} taxRate={taxRate} subtotal={subtotal} taxAmount={taxAmount} total={total} notes={notes} />
    </section>
  )

  if (mode === 'create') return (
    <form className="invoice-manager content-card" onSubmit={createInvoice}>
      <div className="card-heading"><div><h2>Neue Rechnung</h2><p>Erstelle eine Rechnung mit deinen gespeicherten Firmendaten.</p></div><button type="button" className="text-button" onClick={() => setMode('list')}>Zurück zur Liste</button></div>
      {error && <p className="settings-message error">{error}</p>}
      {!profile && <p className="settings-message error">Deine Firmendaten fehlen. Bitte zuerst Einstellungen ausfüllen und speichern.</p>}
      <section className="settings-section">
        <h3>Kunde & Rechnungsdatum</h3>
        <div className="settings-grid">
          <label>Kunde auswählen<select value={customerId} onChange={e => chooseCustomer(e.target.value)}><option value="">Kunde manuell eingeben</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Kundenname<input required value={customerName} onChange={e => setCustomerName(e.target.value)} /></label>
          <label className="wide">Kundenadresse<textarea rows={2} value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} /></label>
          <label>Rechnungsdatum<input type="date" required value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} /></label>
          <label>Fällig am<input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></label>
        </div>
      </section>
      <section className="settings-section">
        <div className="invoice-section-heading"><h3>Rechnungspositionen</h3><button type="button" className="secondary-button" onClick={() => setLines(current => [...current, { description: '', quantity: 1, unit_price: 0 }])}>＋ Position hinzufügen</button></div>
        {lines.map((line, index) => <div className="invoice-line" key={index}>
          <label>Beschreibung<input required value={line.description} onChange={e => updateLine(index, 'description', e.target.value)} placeholder="Leistung oder Produkt" /></label>
          <label>Menge<input required type="number" min="0.01" step="0.01" value={line.quantity} onChange={e => updateLine(index, 'quantity', e.target.value)} /></label>
          <label>Einzelpreis<input required type="number" min="0" step="0.01" value={line.unit_price} onChange={e => updateLine(index, 'unit_price', e.target.value)} /></label>
          <strong>{money(round(line.quantity * line.unit_price), currency)}</strong>
          <button type="button" className="remove-line" aria-label="Position entfernen" disabled={lines.length === 1} onClick={() => setLines(current => current.filter((_, i) => i !== index))}>×</button>
        </div>)}
      </section>
      <section className="settings-section">
        <h3>Steuern & Zahlungsinformationen</h3>
        <div className="invoice-totals">
          <div><span>Nettobetrag</span><strong>{money(subtotal, currency)}</strong></div>
          <div><span>Umsatzsteuer {taxRate}%</span><strong>{money(taxAmount, currency)}</strong></div>
          <div className="grand-total"><span>Gesamtbetrag</span><strong>{money(total, currency)}</strong></div>
        </div>
        {profile?.tax_mode === 'small_business' && <p className="settings-hint">Kleinunternehmer-Einstellung aktiv: Es wird keine Umsatzsteuer berechnet. Den erforderlichen Rechnungshinweis bitte im Feld „Zusätzliche Hinweise“ ergänzen.</p>}
        {profile?.tax_mode === 'tax_exempt' && <p className="settings-hint">Steuerbefreiung ausgewählt: Bitte den zutreffenden Befreiungshinweis ergänzen.</p>}
        <label className="invoice-notes">Zusätzliche Hinweise / Zahlungsbedingungen<textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} placeholder={profile?.payment_terms ? `Zahlbar innerhalb von ${profile.payment_terms}.` : 'Zahlungsbedingungen oder weitere Hinweise'} /></label>
      </section>
      <div className="settings-actions"><button type="button" className="secondary-button" onClick={() => setMode('list')}>Abbrechen</button><button className="primary-button" type="submit" disabled={saving || !profile}>{saving ? 'Speichert …' : 'Rechnung als Entwurf speichern'}</button></div>
    </form>
  )

  return (
    <section className="invoice-manager content-card">
      <div className="card-heading"><div><h2>Rechnungen</h2><p>Alle Rechnungen deines Kontos</p></div><button className="primary-button" onClick={() => { setCreatedInvoice(null); setCustomerId(''); setCustomerName(''); setCustomerAddress(''); setInvoiceDate(today()); setDueDate(''); setNotes(''); setLines([{ description: '', quantity: 1, unit_price: 0 }]); setMode('create') }}>＋ Neue Rechnung</button></div>
      {error && <p className="settings-message error">{error}</p>}
      {success && <p className="settings-message success">{success}</p>}
      <div className="table-wrap"><table><thead><tr><th>RECHNUNG</th><th>KUNDE</th><th>DATUM</th><th>FÄLLIG</th><th>BETRAG</th><th>STATUS</th></tr></thead><tbody>
        {invoices.map(invoice => <tr key={invoice.id}><td className="invoice-number">{invoice.number}</td><td>{invoice.customer}</td><td>{new Intl.DateTimeFormat('de-DE').format(new Date(invoice.date + 'T00:00:00'))}</td><td>{invoice.due_date ? new Intl.DateTimeFormat('de-DE').format(new Date(invoice.due_date + 'T00:00:00')) : '—'}</td><td className="amount-cell">{money(invoice.gross, invoice.currency)}</td><td><span className="status status-open">{invoice.status === 'draft' ? 'Entwurf' : invoice.status === 'paid' ? 'Bezahlt' : invoice.status === 'overdue' ? 'Überfällig' : 'Offen'}</span></td></tr>)}
        {invoices.length === 0 && <tr><td colSpan={6} className="empty-state">Noch keine Rechnungen vorhanden.</td></tr>}
      </tbody></table></div>
      <div className="table-footer">{invoices.length} Rechnungen</div>
      <div className="settings-actions"><button className="secondary-button" onClick={onBack}>Zur Übersicht</button></div>
    </section>
  )
}

function InvoicePaper({ invoice, profile, customerName, customerAddress, lines, taxRate, subtotal, taxAmount, total, notes }: { invoice: SavedInvoice; profile: Profile | null; customerName: string; customerAddress: string; lines: Line[]; taxRate: number; subtotal: number; taxAmount: number; total: number; notes: string }) {
  const currency = invoice.currency || 'EUR'
  return <article className="invoice-paper">
    <header><div><h1>{profile?.company_name || profile?.name || 'Absender'}</h1><p>{profile?.seller_address}</p><p>{profile?.email} {profile?.phone}</p></div><strong>RECHNUNG</strong></header>
    <div className="invoice-paper-address"><p>{customerName}<br />{customerAddress}</p><div><b>Rechnungsnummer:</b> {invoice.number}<br /><b>Rechnungsdatum:</b> {invoice.date}<br /><b>Fällig am:</b> {invoice.due_date || '—'}</div></div>
    <h2>Rechnung {invoice.number}</h2>
    <table><thead><tr><th>Beschreibung</th><th>Menge</th><th>Einzelpreis</th><th>Betrag</th></tr></thead><tbody>{lines.map((line, i) => <tr key={i}><td>{line.description}</td><td>{line.quantity}</td><td>{money(line.unit_price, currency)}</td><td>{money(line.quantity * line.unit_price, currency)}</td></tr>)}</tbody></table>
    <div className="invoice-paper-totals"><p>Netto: {money(subtotal, currency)}</p><p>Umsatzsteuer ({taxRate}%): {money(taxAmount, currency)}</p><h3>Gesamt: {money(total, currency)}</h3></div>
    {notes && <p className="invoice-paper-notes">{notes}</p>}
    <footer>{profile?.tax_number && <>Steuernummer: {profile.tax_number} · </>}{profile?.vat_id && <>USt-IdNr.: {profile.vat_id} · </>}{profile?.iban && <>IBAN: {profile.iban}</>}</footer>
  </article>
}

export default InvoiceManager
