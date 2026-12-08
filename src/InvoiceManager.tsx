import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { jsPDF, type jsPDF as JsPDF } from 'jspdf'
import { money as formatMoney } from './lib/currencies'

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue'

type Props = { userId: string; supabase: SupabaseClient; startNew?: boolean; onBack: () => void }
type Customer = { id: string; name: string; address: string | null; email: string | null; phone: string | null }
type Profile = {
  company_name: string | null; name: string | null; seller_address: string | null; email: string | null; phone: string | null
  tax_number: string | null; vat_id: string | null; iban: string | null; tax_rate: number
  tax_mode: 'standard' | 'small_business' | 'tax_exempt'; currency: string; payment_terms: string | null
}
type Line = { id?: string; description: string; quantity: number; unit_price: number; line_net: number }
type Invoice = {
  id: string; number: string; customer: string; customer_id?: string | null; customer_address: string | null
  client_email?: string | null; date: string; due_date: string | null; gross: number; status: InvoiceStatus
  currency: string; notes?: string | null; net?: number | null; vat_amount?: number | null; subtotal?: number | null
  tax_rate?: number | null; total?: number | null
}
type PaperData = {
  invoice: Invoice; profile: Profile | null; customerName: string; customerAddress: string; customerEmail: string
  lines: Line[]; taxRate: number; subtotal: number; taxAmount: number; total: number; notes: string
}

const today = () => new Date().toISOString().slice(0, 10)
const money = (value: number, currency = 'EUR') => formatMoney(value, currency)
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

// Ein eingebetteter TrueType-Font (DejaVu Sans) ist Pflicht, damit Nicht-Latin-1
// Zeichen wie 'zł', 'Kč' und '€' im PDF korrekt erscheinen (Standard-Helvetica
// setzt sie auf Code-Fehler oder lässt '€' weg).
const FONT_FILE = 'DejaVuSans.ttf'
let fontData: Promise<string> | null = null

function fontBase64(): Promise<string> {
  if (!fontData) {
    fontData = (async () => {
      const response = await fetch(`/fonts/${FONT_FILE}`)
      if (!response.ok) throw new Error(`Font konnte nicht geladen werden (HTTP ${response.status})`)
      const bytes = new Uint8Array(await response.arrayBuffer())
      return Buffer.from(bytes).toString('base64')
    })()
  }
  return fontData
}

/**
 * Registriert den TTF-Font in einem jsPDF-Dokument. addFont ist dokument-spezifisch,
 * daher pro Dokument aufrufen; die (umgewandelten) Bytes werden nur einmal gecacht.
 */
async function registerPdfFont(doc: JsPDF) {
  const base64 = await fontBase64()
  doc.addFileToVFS(FONT_FILE, base64)
  doc.addFont(FONT_FILE, 'DejaVu', 'normal')
  doc.setFont('DejaVu', 'normal')
}
const fmtDate = (value?: string | null) => {
  if (!value) return '—'
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('de-DE').format(parsed)
}

const STATUS_LABEL: Record<InvoiceStatus, string> = { draft: 'Entwurf', sent: 'Gesendet', paid: 'Bezahlt', overdue: 'Überfällig' }
const STATUS_CLASS: Record<InvoiceStatus, string> = { draft: 'status-draft', sent: 'status-sent', paid: 'status-paid', overdue: 'status-overdue' }
const statusLabel = (status: string) => STATUS_LABEL[(status as InvoiceStatus)] ?? 'Offen'
const statusClass = (status: string) => STATUS_CLASS[(status as InvoiceStatus)] ?? 'status-open'

// Rechnungsnummer in der Übersicht ist der Öffnen-Auslöser: Sie öffnet die vollständige
// Rechnungsansicht (mit Positionen). Das eigentliche Öffnen geschieht in openView().

// Erzeugt ein PDF der fertigen Rechnung. Blöcke werden seitenweise fortgesetzt,
// sodass viele Positionen nie abgeschnitten werden.
async function buildPdf(data: PaperData) {
  const { invoice, profile, customerName, customerAddress, customerEmail, lines, subtotal, taxAmount, total, notes } = data
  const currency = data.invoice.currency || 'EUR'
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 40
  const right = doc.internal.pageSize.getWidth() - margin
  let y = 46
  await registerPdfFont(doc)

  const setFont = (size: number, bold = false) => { doc.setFont('DejaVu', bold ? 'bold' : 'normal'); doc.setFontSize(size) }
  const print = (text: string, x: number, yy: number, size = 10, bold = false, color: [number, number, number] = [40, 45, 60]) => {
    setFont(size, bold); doc.setTextColor(color[0], color[1], color[2]); doc.text(text, x, yy)
  }
  const needSpace = (height: number) => { if (y + height > pageHeight - 40) { doc.addPage(); y = 46 } }

  // Kopfzeile
  print(profile?.company_name || profile?.name || 'Absender', margin, y, 18, true, [30, 34, 48])
  setFont(9); doc.setTextColor(90, 96, 112)
  ;[
    profile?.seller_address,
    [profile?.email, profile?.phone].filter(Boolean).join(' · '),
    profile?.tax_number ? `Steuernummer: ${profile.tax_number}` : '',
    profile?.vat_id ? `USt-IdNr.: ${profile.vat_id}` : '',
  ].filter(Boolean).forEach((line, index) => doc.text(line as string, margin, y + 20 + index * 13))

  print('RECHNUNG', right, y, 20, true, [81, 75, 192])
  setFont(10); doc.setTextColor(60, 66, 84)
  doc.text(`Rechnungsnummer: ${invoice.number}`, right, y + 20, { align: 'right' })
  doc.text(`Rechnungsdatum: ${fmtDate(invoice.date)}`, right, y + 34, { align: 'right' })
  doc.text(`Fällig am: ${fmtDate(invoice.due_date)}`, right, y + 48, { align: 'right' })

  y = 168
  setFont(9, true); doc.setTextColor(110, 116, 134)
  doc.text('RECHNUNGSEEMPFÄNGER', margin, y)
  setFont(11); doc.setTextColor(40, 45, 60)
  doc.text(customerName, margin, y + 16)
  doc.setFont('helvetica', 'normal')
  const addressLines = (customerAddress || '').split('\n').filter(Boolean)
  addressLines.forEach((line, index) => doc.text(line, margin, y + 30 + index * 13))
  if (customerEmail) {
    const emailY = y + 30 + Math.max(addressLines.length, 1) * 13 + 4
    doc.setFontSize(9); doc.text(customerEmail, margin, emailY)
  }

  y = Math.max(y + 115, 250)
  // Tabelle
  const colDesc = margin
  const colQty = margin + 220
  const colPrice = right - 165
  const colAmount = right - 70
  setFont(9, true); doc.setTextColor(110, 116, 134)
  doc.text('BESCHREIBUNG', colDesc, y)
  doc.text('MENGE', colQty, y, { align: 'right' })
  doc.text('EINZELPREIS', colPrice, y, { align: 'right' })
  doc.text('BETRAG', colAmount, y, { align: 'right' })
  doc.setDrawColor(210, 214, 225); doc.setLineWidth(0.8)
  doc.line(margin, y + 6, right, y + 6)
  y += 24

  setFont(10); doc.setTextColor(40, 45, 60)
  lines.forEach(line => {
    const amount = line.line_net ?? round(line.quantity * line.unit_price)
    const descriptionLines = doc.splitTextToSize(line.description || '—', colQty - colDesc - 10) as string[]
    const rowHeight = Math.max(20, descriptionLines.length * 14 + 12)
    needSpace(rowHeight + 16)
    descriptionLines.forEach((part, index) => doc.text(part, colDesc, y + 14 + index * 14))
    doc.text(String(line.quantity), colQty, y + 14, { align: 'right' })
    doc.text(money(line.unit_price, currency), colPrice, y + 14, { align: 'right' })
    doc.text(money(amount, currency), colAmount, y + 14, { align: 'right' })
    doc.setDrawColor(235, 238, 244)
    doc.line(margin, y + rowHeight, right, y + rowHeight)
    y += rowHeight + 8
  })

  // Zusammenfassung
  y += 10
  const summaryWidth = 240
  const summaryX = right - summaryWidth
  setFont(10); doc.setTextColor(40, 45, 60)
  doc.text('Netto', summaryX, y)
  doc.text(money(subtotal, currency), right, y, { align: 'right' })
  y += 16
  doc.text(`Umsatzsteuer (${data.taxRate}%)`, summaryX, y)
  doc.text(money(taxAmount, currency), right, y, { align: 'right' })
  y += 22
  doc.setDrawColor(40, 45, 60); doc.setLineWidth(1)
  doc.line(summaryX, y, right, y)
  y += 18
  setFont(12, true)
  doc.text('Gesamt', summaryX, y)
  doc.text(money(total, currency), right, y, { align: 'right' })

  y = Math.max(y + 45, pageHeight - 175)
  if (notes) {
    setFont(9); doc.setTextColor(90, 96, 112)
    const noteLines = doc.splitTextToSize(notes, doc.internal.pageSize.getWidth() - margin * 2) as string[]
    noteLines.forEach((line, index) => { if (y + index * 13 > pageHeight - 60) return; doc.text(line, margin, y + index * 13) })
    y += noteLines.length * 13 + 20
  }

  const footerY = pageHeight - 46
  setFont(8); doc.setTextColor(110, 116, 134)
  const footerText = [profile?.iban ? `IBAN: ${profile.iban}` : '', profile?.tax_number ? `Steuernummer: ${profile.tax_number}` : '', profile?.vat_id ? `USt-IdNr.: ${profile.vat_id}` : '']
    .filter(Boolean).join('   ·   ')
  if (footerText) doc.text(footerText, margin, footerY)

  return doc
}

function InvoiceManager({ userId, supabase, startNew = false, onBack }: Props) {
  const [mode, setMode] = useState<'list' | 'form' | 'view'>(startNew ? 'form' : 'list')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('draft')
  const [invoiceDate, setInvoiceDate] = useState(today())
  const [dueDate, setDueDate] = useState('')
  const [taxRate, setTaxRate] = useState(19)
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<Line[]>([{ description: '', quantity: 1, unit_price: 0, line_net: 0 }])
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null)
  const [viewInvoice, setViewInvoice] = useState<PaperData | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)

  const listQuery = () => supabase.from('invoices')
    .select('id,number,customer,date,due_date,gross,status,currency')
    .eq('user_id', userId).order('date', { ascending: false }).limit(100)

  async function loadData() {
    setLoading(true); setError('')
    const [p, c, i] = await Promise.all([
      supabase.from('profiles').select('company_name,name,seller_address,email,phone,tax_number,vat_id,iban,tax_rate,tax_mode,currency,payment_terms').eq('id', userId).maybeSingle(),
      supabase.from('customers').select('id,name,address,email,phone').eq('user_id', userId).order('name'),
      listQuery(),
    ])
    if (p.error || c.error || i.error) setError(p.error?.message ?? c.error?.message ?? i.error?.message ?? 'Daten konnten nicht geladen werden.')
    if (p.data) {
      const data = p.data as Profile
      setProfile({ ...data, tax_rate: Number(data.tax_rate ?? 19), tax_mode: data.tax_mode ?? 'standard', currency: data.currency ?? 'EUR' })
      setTaxRate(Number(data.tax_rate ?? 19))
    }
    // Kunden und Rechnungen nur bei erfolgreicher Abfrage übernehmen: ohne
    // vollständige Liste dürfen keine Zeilen als klickbare Rechnungen erscheinen.
    setCustomers(c.error ? [] : (c.data ?? []) as Customer[])
    if (i.error) { setInvoices([]); setError('Rechnungen konnten nicht geladen werden: ' + i.error.message) }
    else setInvoices((i.data ?? []).map(row => ({ ...row, gross: Number(row.gross ?? 0) })) as Invoice[])
    setLoading(false)
  }

  useEffect(() => {
    void loadData()
    // loadData nutzt keine abhängigen State-Werte; nur userId/supabase ändern das Datenpaket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, supabase])

  const currency = profile?.currency || 'EUR'
  const subtotal = useMemo(() => round(lines.reduce((sum, line) => sum + Math.max(0, Number(line.quantity)) * Math.max(0, Number(line.unit_price)), 0)), [lines])
  const taxAmount = round(subtotal * taxRate / 100)
  const total = round(subtotal + taxAmount)

  function chooseCustomer(id: string) {
    setCustomerId(id)
    const customer = customers.find(item => item.id === id)
    if (customer) {
      setCustomerName(customer.name)
      setCustomerEmail(customer.email ?? '')
      setCustomerAddress(customer.address ?? '')
    } else {
      setCustomerName(''); setCustomerEmail(''); setCustomerAddress('')
    }
  }

  function updateLine(index: number, key: keyof Line, value: string) {
    setLines(current => current.map((line, i) => {
      if (i !== index) return line
      const next: Line = { ...line, [key]: key === 'description' ? value : Number(value) }
      next.line_net = round(Math.max(0, Number(next.quantity)) * Math.max(0, Number(next.unit_price)))
      return next
    }))
  }

  const addLine = () => setLines(current => [...current, { description: '', quantity: 1, unit_price: 0, line_net: 0 }])
  const removeLine = (index: number) => setLines(current => current.length === 1 ? current : current.filter((_, i) => i !== index))

  function resetDraft() {
    setCustomerId(''); setCustomerName(''); setCustomerEmail(''); setCustomerAddress('')
    setInvoiceStatus('draft'); setInvoiceDate(today()); setDueDate(''); setNotes('')
    setLines([{ description: '', quantity: 1, unit_price: 0, line_net: 0 }])
    setEditingInvoice(null); setViewInvoice(null); setDeleteTarget(null)
    setError(''); setSuccess('')
  }

  function openCreate() {
    resetDraft()
    setMode('form')
  }

  const validRows = () => lines
    .filter(line => line.description.trim() && Number(line.quantity) > 0)
    .map(line => ({
      id: line.id, description: line.description.trim(), quantity: Number(line.quantity),
      unit_price: round(Number(line.unit_price)), line_net: round(Number(line.quantity) * Number(line.unit_price)),
    }))

  const itemPayload = (invoiceId: string) => validRows().map(line => ({
    invoice_id: invoiceId, description: line.description, quantity: line.quantity, unit_price: line.unit_price, line_net: line.line_net,
  }))

  const invoiceSelect = 'id,number,customer,customer_id,customer_address,client_email,date,due_date,gross,status,currency,notes,net,vat,subtotal,tax_rate,tax_amount,total'

  async function openEdit(invoice: Invoice) {
    // Liste bleibt sichtbar, bis die Rechnung vollständig geladen ist (kein Mischzustand).
    setMode('list'); setError(''); setSuccess(''); setBusy(true)
    setEditingInvoice(invoice); setInvoiceStatus(invoice.status)
    const { data, error: loadError } = await supabase.from('invoices').select(invoiceSelect)
      .eq('id', invoice.id).eq('user_id', userId).maybeSingle()
    if (loadError || !data) {
      setError('Rechnung konnte nicht geladen werden: ' + (loadError?.message ?? 'nicht gefunden'))
      setViewInvoice(null); setMode('list'); setBusy(false); return
    }
    const items = await supabase.from('invoice_items')
      .select('id,description,quantity,unit_price,line_net').eq('invoice_id', invoice.id).order('id')
    if (items.error) {
      setError('Rechnung konnte nicht geladen werden: ' + (items.error.message ?? 'nicht gefunden'))
      setViewInvoice(null); setMode('list'); setBusy(false); return
    }
    // Keine Leerzeile als „Vorhandensein" von Positionen wiederverwenden:
    // die Liste bleibt leer, solange keine gespeicherten Positionen existieren.
    setLines((items.data ?? []).map(row => ({
      id: row.id, description: row.description, quantity: Number(row.quantity), unit_price: Number(row.unit_price), line_net: Number(row.line_net ?? 0),
    })))
    setCustomerId((data.customer_id as string) ?? '')
    setCustomerName(data.customer ?? '')
    setCustomerEmail(data.client_email ?? '')
    setCustomerAddress(data.customer_address ?? '')
    setInvoiceDate(data.date ?? today())
    setDueDate(data.due_date ?? '')
    setNotes(data.notes ?? '')
    setTaxRate(Number(data.tax_rate ?? profile?.tax_rate ?? 19))
    setInvoiceStatus((data.status as InvoiceStatus) ?? 'draft')
    setBusy(false)
    // Nach vollständigem Laden öffnet sich das Bearbeiten-Formular
    setMode('form')
  }

  async function openView(invoice: Invoice) {
    setError(''); setSuccess(''); setBusy(true)
    const { data, error: loadError } = await supabase.from('invoices').select(invoiceSelect)
      .eq('id', invoice.id).eq('user_id', userId).maybeSingle()
    const items = loadError ? { data: [] as Line[], error: loadError } : await supabase.from('invoice_items')
      .select('id,description,quantity,unit_price,line_net').eq('invoice_id', invoice.id).order('id')
    if (loadError || items.error) {
      setError('Rechnung konnte nicht geladen werden: ' + (loadError?.message ?? items.error?.message ?? 'unbekannter Fehler') + '. Bitte versuche es erneut oder lade die Übersicht neu.')
      setViewInvoice(null); setMode('list'); setBusy(false); return
    }
    if (!data) {
      setError('Rechnung nicht gefunden oder ohne Berechtigung. Die Übersicht zeigt die aktuellen Daten.')
      setViewInvoice(null); setMode('list'); setBusy(false); return
    }
    const itemLines: Line[] = (items.data ?? []).map(row => ({
      id: row.id, description: row.description, quantity: Number(row.quantity), unit_price: Number(row.unit_price), line_net: Number(row.line_net ?? 0),
    }))
    setViewInvoice({
      invoice: { ...data, gross: Number(data.gross ?? 0), currency: data.currency || currency } as Invoice,
      profile, customerName: data.customer ?? '', customerAddress: data.customer_address ?? '', customerEmail: data.client_email ?? '',
      lines: itemLines, taxRate: Number(data.tax_rate ?? taxRate),
      subtotal: Number(data.subtotal ?? data.net ?? 0), taxAmount: Number(data.tax_amount ?? data.vat ?? 0),
      total: Number(data.total ?? data.gross ?? 0), notes: data.notes ?? '',
    })
    setMode('view'); setBusy(false)
  }

  async function createInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile) { setError('Bitte zuerst deine Firmendaten unter Einstellungen speichern.'); return }
    if (!customerName.trim()) { setError('Bitte gib einen Kundennamen ein.'); return }
    if (validRows().length === 0) { setError('Bitte füge mindestens eine vollständige Rechnungsposition hinzu.'); return }
    setSaving(true); setError(''); setSuccess('')
    const { count, error: countError } = await supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('user_id', userId)
    if (countError) { setError(countError.message); setSaving(false); return }
    const generated = `RE-${new Date(invoiceDate + 'T00:00:00').getFullYear()}-${String((count ?? 0) + 1).padStart(4, '0')}`
    const seller = profile.company_name || profile.name || ''
    const { data: inserted, error: insertError } = await supabase.from('invoices').insert({
      user_id: userId, number: generated, invoice_number: generated,
      date: invoiceDate, issue_date: invoiceDate, due_date: dueDate || null,
      seller, seller_address: profile.seller_address || '',
      customer_id: customerId || null, customer: customerName.trim(), customer_address: customerAddress,
      client_name: customerName.trim(), client_email: customerEmail || null, client_address: customerAddress,
      notes, vat: taxRate, net: subtotal, vat_amount: taxAmount, gross: total, status: invoiceStatus,
      subtotal, tax_rate: taxRate, tax_amount: taxAmount, total, currency,
    }).select('id,number,customer,date,due_date,gross,status,currency').single()
    if (insertError || !inserted) { setError(insertError?.message ?? 'Rechnung konnte nicht gespeichert werden.'); setSaving(false); return }
    const { error: itemError } = await supabase.from('invoice_items').insert(itemPayload(inserted.id))
    if (itemError) {
      await supabase.from('invoices').delete().eq('id', inserted.id).eq('user_id', userId)
      setError('Rechnungspositionen konnten nicht gespeichert werden. Die Rechnung wurde zurückgerollt: ' + itemError.message)
      setSaving(false); return
    }
    const saved = { ...inserted, gross: Number(inserted.gross), currency: inserted.currency || currency } as Invoice
    setInvoices(current => [saved, ...current])
    setSaving(false)
    await openView(saved)
  }

  async function updateInvoice(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingInvoice) return
    if (!profile) { setError('Bitte zuerst deine Firmendaten unter Einstellungen speichern.'); return }
    if (!customerName.trim()) { setError('Bitte gib einen Kundennamen ein.'); return }
    if (validRows().length === 0) { setError('Bitte füge mindestens eine vollständige Rechnungsposition hinzu.'); return }
    setSaving(true); setError(''); setSuccess('')
    const seller = profile.company_name || profile.name || ''
    const payload = {
      customer_id: customerId || null, customer: customerName.trim(), customer_address: customerAddress,
      client_name: customerName.trim(), client_email: customerEmail || null, client_address: customerAddress,
      date: invoiceDate, issue_date: invoiceDate, due_date: dueDate || null,
      seller, seller_address: profile.seller_address || '',
      notes, vat: taxRate, net: subtotal, vat_amount: taxAmount, gross: total,
      subtotal, tax_rate: taxRate, tax_amount: taxAmount, total, currency, status: invoiceStatus,
    }
    const { data: updated, error: updateError } = await supabase.from('invoices')
      .update(payload).eq('id', editingInvoice.id).eq('user_id', userId)
      .select('id,number,customer,date,due_date,gross,status,currency').maybeSingle()
    if (updateError || !updated) { setError('Rechnung konnte nicht aktualisiert werden: ' + (updateError?.message ?? 'nicht gefunden')); setSaving(false); return }
    const { error: itemDeleteError } = await supabase.from('invoice_items').delete().eq('invoice_id', editingInvoice.id)
    if (itemDeleteError) { setError('Rechnungspositionen konnten nicht ersetzt werden: ' + itemDeleteError.message); setSaving(false); return }
    const { error: insertItemError } = await supabase.from('invoice_items').insert(itemPayload(editingInvoice.id))
    if (insertItemError) { setError('Rechnungspositionen konnten nicht gespeichert werden: ' + insertItemError.message); setSaving(false); return }
    const saved = { ...updated, gross: Number(updated.gross), currency: updated.currency || currency } as Invoice
    setInvoices(current => current.map(row => row.id === saved.id ? saved : row))
    setEditingInvoice(saved)
    setSaving(false)
    await openView(saved)
  }

  async function deleteInvoice(invoice: Invoice) {
    if (!invoice) return
    setDeletingId(invoice.id); setError(''); setSuccess('')
    const { data, error } = await supabase.from('invoices').delete().eq('id', invoice.id).eq('user_id', userId).select('id')
    if (error) { setError('Rechnung konnte nicht gelöscht werden: ' + error.message); setDeletingId(null); return }
    if (!data || data.length === 0) {
      setError('Rechnung konnte nicht gelöscht werden (nicht gefunden oder ohne Berechtigung).')
      setDeletingId(null); setDeleteTarget(null); return
    }
    setInvoices(current => current.filter(row => row.id !== invoice.id))
    setDeleteTarget(null); setDeletingId(null)
    if (mode === 'view') { setViewInvoice(null); setMode('list') }
    setSuccess(`Rechnung ${invoice.number} wurde gelöscht.`)
  }

  async function setStatus(invoice: Invoice, status: InvoiceStatus) {
    setUpdatingStatusId(invoice.id); setError(''); setSuccess('')
    const { data, error: updateError } = await supabase.from('invoices')
      .update({ status }).eq('id', invoice.id).eq('user_id', userId).select('id,status')
    if (updateError || !data || data.length === 0) {
      setError('Status konnte nicht geändert werden: ' + (updateError?.message ?? 'nicht gefunden'))
      setUpdatingStatusId(null); return
    }
    const nextStatus = (data[0]?.status as InvoiceStatus) ?? status
    setInvoices(current => current.map(row => row.id === invoice.id ? { ...row, status: nextStatus } : row))
    if (viewInvoice?.invoice.id === invoice.id) setViewInvoice({ ...viewInvoice, invoice: { ...viewInvoice.invoice, status: nextStatus } })
    setUpdatingStatusId(null)
    setSuccess(`Rechnung ${invoice.number} wurde auf ${statusLabel(nextStatus)} geändert.`)
  }

  async function downloadPdf() {
    if (!viewInvoice) return
    setBusy(true); setError('')
    try {
      const doc = await buildPdf(viewInvoice)
      doc.save(`${viewInvoice.invoice.number}.pdf`)
    }
    catch (err) { setError('PDF konnte nicht erstellt werden: ' + (err instanceof Error ? err.message : 'unbekannter Fehler')) }
    finally { setBusy(false) }
  }

  if (mode === 'view' && !viewInvoice) return <section className="content-card invoice-manager">Rechnung wird geladen …</section>

  if (mode === 'view' && viewInvoice) {
    const v = viewInvoice
    return (
      <section className="invoice-manager content-card">
        <div className="view-toolbar">
          <button className="secondary-button" onClick={() => { setMode('list'); setViewInvoice(null) }}>← Zurück</button>
          <div className="view-actions">
            <button type="button" className="action-button" onClick={() => { setMode('form'); setEditingInvoice(v.invoice) }}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
              Bearbeiten
            </button>
            <button type="button" className="action-button danger" onClick={() => setDeleteTarget(v.invoice)}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" /></svg>
              Löschen
            </button>
            <button className="primary-button" onClick={() => void downloadPdf()} disabled={busy}>{busy ? 'PDF wird erstellt …' : 'PDF herunterladen'}</button>
          </div>
        </div>
        {error && <p className="settings-message error">{error}</p>}
        {success && <p className="settings-message success">{success}</p>}
        {v.invoice.status !== 'paid' && (
          <div className="status-actions">
            <span>Zahlungsstatus ändern:</span>
            <button className="secondary-button" disabled={updatingStatusId === v.invoice.id} onClick={() => void setStatus(v.invoice, 'sent')}>Als gesendet markieren</button>
            <button className="primary-button" disabled={updatingStatusId === v.invoice.id} onClick={() => void setStatus(v.invoice, 'paid')}>Als bezahlt markieren</button>
            <button className="secondary-button" disabled={updatingStatusId === v.invoice.id} onClick={() => void setStatus(v.invoice, 'overdue')}>Als überfällig markieren</button>
            <button className="secondary-button" disabled={updatingStatusId === v.invoice.id} onClick={() => void setStatus(v.invoice, 'draft')}>Auf Entwurf zurücksetzen</button>
          </div>
        )}
        {v.lines.length === 0 && <p className="empty-state">Diese Rechnung enthält noch keine Positionen.</p>}
        <InvoicePaper data={v} />
        {deleteTarget && <DeleteDialog target={deleteTarget} busy={deletingId === deleteTarget.id} onCancel={() => setDeleteTarget(null)} onConfirm={() => void deleteInvoice(deleteTarget)} />}
      </section>
    )
  }

  if (mode === 'form') {
    const isEdit = Boolean(editingInvoice)
    return (
      <form className="invoice-manager content-card invoice-form" onSubmit={isEdit ? updateInvoice : createInvoice}>
        <div className="card-heading">
          <div>
            <h2>{isEdit ? `Rechnung bearbeiten · ${editingInvoice?.number}` : 'Neue Rechnung'}</h2>
            <p>{isEdit ? `Status: ${statusLabel(invoiceStatus)} · Rechnungsnummer bleibt unverändert` : 'Erstelle eine Rechnung mit deinen gespeicherten Firmendaten.'}</p>
          </div>
          {viewInvoice && (
            <button type="button" className="text-button" onClick={() => {
              if (isEdit) { setMode('view'); setViewInvoice({ ...viewInvoice, invoice: { ...viewInvoice.invoice, status: invoiceStatus } }) }
              else resetDraft()
            }}>
              {isEdit ? 'Abbrechen' : 'Zurück zur Liste'}
            </button>
          )}
        </div>
        {error && <p className="settings-message error">{error}</p>}
        {!profile && <p className="settings-message error">Deine Firmendaten fehlen. Bitte zuerst Einstellungen ausfüllen und speichern.</p>}

        <div className="invoice-layout">
          <div className="invoice-col">
            <section className="settings-section">
              <h3>Kunde</h3>
              <div className="settings-grid">
                <label>Aus gespeicherten Kunden wählen
                  <select value={customerId} onChange={e => chooseCustomer(e.target.value)}>
                    <option value="">Aus gespeicherten Kunden wählen</option>
                    {customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label>Kundenname *
                  <input required value={customerName} onChange={e => setCustomerName(e.target.value)} />
                </label>
                <label>Kunden-E-Mail
                  <input type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} />
                </label>
                <label className="wide">Kundenadresse
                  <textarea rows={2} value={customerAddress} onChange={e => setCustomerAddress(e.target.value)} />
                </label>
              </div>
            </section>

            <section className="settings-section">
              <div className="invoice-section-heading">
                <h3>Rechnungspositionen</h3>
                <button type="button" className="secondary-button" onClick={addLine}>＋ Position hinzufügen</button>
              </div>
              {lines.map((line, index) => (
                <div className="invoice-line" key={index}>
                  <label>Beschreibung<input required value={line.description} onChange={e => updateLine(index, 'description', e.target.value)} placeholder="Leistung oder Produkt" /></label>
                  <label>Menge<input required type="number" min="0.01" step="0.01" value={line.quantity} onChange={e => updateLine(index, 'quantity', e.target.value)} /></label>
                  <label>Einzelpreis<input required type="number" min="0" step="0.01" value={line.unit_price} onChange={e => updateLine(index, 'unit_price', e.target.value)} /></label>
                  <strong>{money(round(line.quantity * line.unit_price), currency)}</strong>
                  <button type="button" className="remove-line" aria-label="Position entfernen" disabled={lines.length === 1} onClick={() => removeLine(index)}>×</button>
                </div>
              ))}
            </section>
          </div>

          <div className="invoice-col invoice-col-side">
            <section className="settings-section">
              <h3>Rechnungsdetails</h3>
              <div className="settings-grid">
                <label>Rechnungsnummer
                  <input value={editingInvoice?.number ?? 'wird beim Speichern vergeben'} disabled={!isEdit} />
                </label>
                <label>Status
                  <select value={invoiceStatus} onChange={e => setInvoiceStatus(e.target.value as InvoiceStatus)}>
                    <option value="draft">Entwurf</option>
                    <option value="sent">Offen</option>
                    <option value="paid">Bezahlt</option>
                    <option value="overdue">Überfällig</option>
                  </select>
                </label>
                <label>Rechnungsdatum<input type="date" required value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} /></label>
                <label>Fällig am<input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></label>
                <label>Steuersatz (%)<input type="number" min="0" max="100" step="0.1" value={taxRate} onChange={e => setTaxRate(Number(e.target.value))} /></label>
              </div>
            </section>

            <section className="settings-section">
              <h3>Zusammenfassung</h3>
              <div className="invoice-totals">
                <div><span>Nettobetrag</span><strong>{money(subtotal, currency)}</strong></div>
                <div><span>Umsatzsteuer {taxRate}%</span><strong>{money(taxAmount, currency)}</strong></div>
                <div className="grand-total"><span>Gesamtbetrag</span><strong>{money(total, currency)}</strong></div>
              </div>
              <label className="invoice-notes">Hinweise / Zahlungsbedingungen
                <textarea rows={4} value={notes} onChange={e => setNotes(e.target.value)} placeholder={profile?.payment_terms ? `Zahlbar innerhalb von ${profile.payment_terms}.` : 'Zahlungsbedingungen oder weitere Hinweise'} />
              </label>
            </section>
          </div>
        </div>

        <div className="settings-actions">
          <button type="button" className="secondary-button" onClick={() => { setEditingInvoice(null); setMode('list') }}>Abbrechen</button>
          <button className="primary-button" type="submit" disabled={saving || busy || !profile}>
            {saving ? 'Speichert …' : isEdit ? 'Änderungen speichern' : 'Rechnung speichern'}
          </button>
        </div>
        {deleteTarget && <DeleteDialog target={deleteTarget} busy={deletingId === deleteTarget.id} onCancel={() => setDeleteTarget(null)} onConfirm={() => void deleteInvoice(deleteTarget)} />}
      </form>
    )
  }

  return (
    <section className="invoice-manager content-card">
      <div className="card-heading">
        <div><h2 className="page-title">Rechnungen</h2><p>Alle Rechnungen deines Kontos</p></div>
        <button className="primary-button" onClick={openCreate}>＋ Neue Rechnung</button>
      </div>
      {error && <p className="settings-message error" role="alert">{error}</p>}
      {success && <p className="settings-message success" role="status">{success}</p>}
      {loading && <p className="settings-message">Rechnungen werden geladen …</p>}
      <div className="table-wrap"><table>
        <thead><tr><th>RECHNUNG</th><th>KUNDE</th><th>DATUM</th><th>FÄLLIG</th><th>BETRAG</th><th>STATUS</th><th>AKTIONEN</th></tr></thead>
        <tbody>
          {invoices.map(invoice => (
            <tr key={invoice.id}>
              <td className="invoice-number"><a className="invoice-open-button" href={`/rechnung/${invoice.id}`} onClick={e => { e.preventDefault(); void openView(invoice) }} aria-label={`Rechnung ${invoice.number} öffnen`} title="Rechnung öffnen">{invoice.number}</a></td>
              <td>{invoice.customer}</td>
              <td>{fmtDate(invoice.date)}</td>
              <td>{fmtDate(invoice.due_date)}</td>
              <td className="amount-cell">{money(invoice.gross, invoice.currency)}</td>
              <td><span className={`status ${statusClass(invoice.status)}`}>{statusLabel(invoice.status)}</span></td>
              <td className="invoice-actions-cell">
                <button type="button" className="action-button" onClick={() => void openEdit(invoice)}>
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
                Bearbeiten
              </button>
              <button type="button" className="action-button danger" onClick={() => setDeleteTarget(invoice)}>
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4h6v2" /></svg>
                Löschen
              </button>
              </td>
            </tr>
          ))}
          {!loading && invoices.length === 0 && <tr><td colSpan={7} className="empty-state">Noch keine Rechnungen vorhanden.</td></tr>}
        </tbody>
      </table></div>
      <div className="table-footer">{loading ? 'Rechnungen werden geladen …' : `${invoices.length} Rechnungen`}</div>
      <div className="settings-actions"><button className="secondary-button" onClick={onBack}>Zur Übersicht</button></div>
      {deleteTarget && <DeleteDialog target={deleteTarget} busy={deletingId === deleteTarget.id} onCancel={() => setDeleteTarget(null)} onConfirm={() => void deleteInvoice(deleteTarget)} />}
    </section>
  )
}

function DeleteDialog({ target, busy, onCancel, onConfirm }: { target: Invoice; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title">
      <div className="modal">
        <h3 id="delete-dialog-title">Rechnung löschen?</h3>
        <p>Möchtest du Rechnung <strong>{target.number}</strong> für <strong>{target.customer}</strong> wirklich löschen?</p>
        <p className="modal-warning">Die Rechnung und alle zugehörigen Rechnungspositionen werden dauerhaft gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.</p>
        <div className="modal-actions">
          <button className="secondary-button" onClick={onCancel} disabled={busy}>Abbrechen</button>
          <button className="primary-button danger" onClick={onConfirm} disabled={busy}>{busy ? 'Löschen …' : 'Löschen bestätigen'}</button>
        </div>
      </div>
    </div>
  )
}

function InvoicePaper({ data }: { data: PaperData }) {
  const { invoice, profile, customerName, customerAddress, customerEmail, lines, subtotal, taxAmount, total, notes } = data
  const currency = invoice.currency || 'EUR'
  return (
    <article className="invoice-paper">
      <header className="invoice-paper-header">
        <div className="invoice-paper-seller">
          <h1>{profile?.company_name || profile?.name || 'Absender'}</h1>
          <p>{profile?.seller_address}</p>
          <p>{profile?.email}{profile?.phone ? ` · ${profile.phone}` : ''}</p>
          {profile?.tax_number && <p>Steuernummer: {profile.tax_number}</p>}
          {profile?.vat_id && <p>USt-IdNr.: {profile.vat_id}</p>}
        </div>
        <div className="invoice-paper-title">
          <strong>RECHNUNG</strong>
          <span>Rechnungsnummer: {invoice.number}</span>
          <span>Rechnungsdatum: {fmtDate(invoice.date)}</span>
          <span>Fällig am: {fmtDate(invoice.due_date)}</span>
          <span className={`status ${statusClass(invoice.status)}`}>{statusLabel(invoice.status)}</span>
        </div>
      </header>
      <div className="invoice-paper-recipient">
        <h2>Rechnungsempfänger</h2>
        <p>{customerName}</p>
        <p>{customerAddress}</p>
        {customerEmail && <p>{customerEmail}</p>}
      </div>
      <h2>Leistungsdetails</h2>
      <table className="invoice-paper-table">
        <thead><tr><th>Beschreibung</th><th className="num">Menge</th><th className="num">Einzelpreis</th><th className="num">Betrag</th></tr></thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={line.id ?? index}>
              <td>{line.description}</td>
              <td className="num">{line.quantity}</td>
              <td className="num">{money(line.unit_price, currency)}</td>
              <td className="num">{money(line.line_net ?? round(line.quantity * line.unit_price), currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="invoice-paper-totals">
        <div><span>Netto</span><span>{money(subtotal, currency)}</span></div>
        <div><span>Umsatzsteuer ({data.taxRate}%)</span><span>{money(taxAmount, currency)}</span></div>
        <div className="grand"><span>Gesamt</span><span>{money(total, currency)}</span></div>
      </div>
      {notes && <div className="invoice-paper-notes"><b>Hinweise / Zahlungsbedingungen:</b> {notes}</div>}
      <footer>
        <p>{[profile?.iban ? `IBAN: ${profile.iban}` : '', profile?.tax_number ? `Steuernummer: ${profile.tax_number}` : '', profile?.vat_id ? `USt-IdNr.: ${profile.vat_id}` : ''].filter(Boolean).join('   ·   ')}</p>
      </footer>
    </article>
  )
}

export default InvoiceManager