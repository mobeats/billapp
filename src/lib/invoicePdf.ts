import { jsPDF, type jsPDF as JsPDF } from 'jspdf'
import { money as formatMoney } from './currencies'
import { addressLines } from './address'

export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue'

export type Profile = {
  company_name: string | null; name: string | null; seller_address: string | null; email: string | null; phone: string | null
  tax_number: string | null; vat_id: string | null; iban: string | null; tax_rate: number
  tax_mode: 'standard' | 'small_business' | 'tax_exempt'; currency: string; payment_terms: string | null
}
export type Line = { id?: string; description: string; quantity: number; unit_price: number; line_net: number }
export type Invoice = {
  id: string; number: string; customer: string; customer_id?: string | null; customer_address: string | null
  client_email?: string | null; date: string; due_date: string | null; gross: number; status: InvoiceStatus
  currency: string; notes?: string | null; net?: number | null; vat_amount?: number | null; subtotal?: number | null
  tax_rate?: number | null; total?: number | null
}
export type PaperData = {
  invoice: Invoice; profile: Profile | null; customerName: string; customerAddress: string; customerEmail: string
  lines: Line[]; taxRate: number; subtotal: number; taxAmount: number; total: number; notes: string
}

const money = (value: number, currency = 'EUR') => formatMoney(value, currency)
export const fmtDate = (value?: string | null) => {
  if (!value) return '—'
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(parsed.getTime()) ? value : new Intl.DateTimeFormat('de-DE').format(parsed)
}

const STATUS_LABEL: Record<InvoiceStatus, string> = { draft: 'Entwurf', sent: 'Gesendet', paid: 'Bezahlt', overdue: 'Überfällig' }
const STATUS_CLASS: Record<InvoiceStatus, string> = { draft: 'status-draft', sent: 'status-sent', paid: 'status-paid', overdue: 'status-overdue' }

// Nur fuer die Bildschirm-Vorschau in InvoiceManager (badge) - nicht fuer das PDF.
// Das PDF enthaelst bewusst keinen Zahlungsstatus.
export const statusLabel = (status: string) => STATUS_LABEL[(status as InvoiceStatus)] ?? 'Offen'
export const statusClass = (status: string) => STATUS_CLASS[(status as InvoiceStatus)] ?? 'status-open'

// Ein eingebetteter TrueType-Font (Inter Variable, Regular 400 und Bold 700)
// ist Pflicht, damit Nicht-Latin-1 Zeichen wie 'zł', 'Kč' und '€' im PDF
// korrekt erscheinen (jsPDF-Standard-Helvetica setzt sie auf Code-Fehler oder
// lässt '€' fehlen). Die Schrift liegt gebündelt im Modul – keine externe
// Abhängigkeit beim Download.
const FONT_FILE = 'Inter-VF.ttf'
const BOLD_FILE = 'Inter-Bold.ttf'
let fontData: Promise<{ regular: string; bold: string }> | null = null

function fontBase64(): Promise<{ regular: string; bold: string }> {
  if (!fontData) {
    fontData = (async () => {
      const { INVOICE_FONT_B64, INVOICE_FONT_BOLD_B64 } = await import('./invoiceFont')
      // Regular = Variable (400), Bold = separate statische TTF (700).
      // jsPDF kann Variable Fonts nicht instanziieren; ohne separate Bold-TTF
      // waere "bold" optisch identisch zu "normal".
      return { regular: INVOICE_FONT_B64, bold: INVOICE_FONT_BOLD_B64 }
    })()
  }
  return fontData
}

/**
 * Registriert die TTF-Fonts in einem jsPDF-Dokument. addFont ist dokument-
 * spezifisch, daher pro Dokument aufrufen; die (umgewandelten) Bytes werden
 * nur einmal gecacht.
 */
async function registerPdfFonts(doc: JsPDF) {
  const { regular, bold } = await fontBase64()
  // Regular = Variable (400), Bold = separate statische TTF (700). Beide
  // werden als eigene Ressourcen eingebettet, damit "bold" echte Fett-Glyphs
  // verwendet.
  doc.addFileToVFS(FONT_FILE, regular)
  doc.addFileToVFS(BOLD_FILE, bold)
  doc.addFont(FONT_FILE, 'Inter', 'normal')
  doc.addFont(BOLD_FILE, 'Inter', 'bold')
  doc.setFont('Inter', 'normal')
}

/**
 * Erzeugt ein PDF der fertigen Rechnung. Blöcke werden seitenweise fortgesetzt,
 * sodass viele Positionen nie abgeschnitten werden.
 */
export async function buildPdf(data: PaperData) {
  const { invoice, profile, customerName, customerAddress, customerEmail, lines, subtotal, taxAmount, total, notes } = data
  const currency = data.invoice.currency || 'EUR'
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 42
  const right = pageWidth - margin
  const contentWidth = right - margin
  const paymentTerms = profile?.payment_terms || 'Zahlbar innerhalb der vereinbarten Frist.'
  const taxLine = [
    profile?.tax_number ? `Steuernummer: ${profile.tax_number}` : '',
    profile?.vat_id ? `USt-IdNr.: ${profile.vat_id}` : '',
  ].filter(Boolean).join(' · ')
  let y = 52

  await registerPdfFonts(doc)

  const setFont = (size: number, bold = false) => { doc.setFont('Inter', bold ? 'bold' : 'normal'); doc.setFontSize(size) }
  // Alle Texte sind ausschliesslich schwarz. Eine zentrale Konstante stellt das
  // sicher, damit keine lila/blaue/restliche Farbakzente entstehen koennen.
  const BLACK: [number, number, number] = [0, 0, 0]
  const text = (
    value: string,
    x: number,
    yy: number,
    size = 9,
    bold = false,
    align: 'left' | 'center' | 'right' = 'left',
  ) => {
    setFont(size, bold)
    doc.setTextColor(BLACK[0], BLACK[1], BLACK[2])
    doc.text(value, x, yy, { align })
  }
  const drawRunningHeader = () => {
    text(profile?.company_name || profile?.name || 'Absender', margin, 44, 9, true)
    text(`Rechnung ${invoice.number}`, right, 44, 8, false, 'right')
    doc.setDrawColor(0, 0, 0)
    doc.setLineWidth(0.8)
    doc.line(margin, 54, right, 54)
    y = 74
  }
  const drawTableHeader = (startY: number) => {
    const headerHeight = 24
    // Keine Hintergrundflaeche: Kopfzeile ist weiss.
    doc.setDrawColor(0, 0, 0)
    doc.setLineWidth(0.8)
    doc.line(margin, startY, right, startY)
    doc.line(margin, startY + headerHeight, right, startY + headerHeight)
    text('BESCHREIBUNG', margin + 10, startY + 16, 8, true)
    text('MENGE', margin + 230, startY + 16, 8, true, 'right')
    text('EINZELPREIS', right - 190, startY + 16, 8, true, 'right')
    text('BETRAG', right - 10, startY + 16, 8, true, 'right')
    return startY + headerHeight
  }

  // Kopfzeile: Firmenangaben und Rechnungsdokument.
  const brandX = margin
  const brandName = (profile?.company_name || profile?.name || '').trim()
  const contactPerson = profile?.name?.trim() ?? ''
  const showContactPerson = Boolean(contactPerson) && contactPerson.toLowerCase() !== brandName.toLowerCase()
  text(profile?.company_name || profile?.name || 'Absender', brandX, y + 10, 17, true)
  // Ansprechpartner direkt unter dem Firmennamen (nur wenn gesetzt und abweichend).
  // Keine Bezeichnung „(Ansprechpartner)" anzeigen.
  if (showContactPerson) text(contactPerson, brandX, y + 26, 8.5)
  let infoY = showContactPerson ? y + 40 : y + 26
  const logicalAddressLines = addressLines(profile?.seller_address)
  logicalAddressLines.forEach(line => {
    const wrapped = doc.splitTextToSize(line, 310) as string[]
    wrapped.forEach((part, index) => text(part, brandX, infoY + index * 12, 8.5))
    infoY += Math.max(wrapped.length, 1) * 12
  })
  const contact = [profile?.email, profile?.phone].filter(Boolean).join(' · ')
  if (contact) text(contact, brandX, infoY, 8.5)
  if (taxLine) text(taxLine, brandX, infoY + 12, 8.5)

  // Rechnungsnummer: 20 pt, schwarz, rechtsbuendig am Rand, ohne Akzentlinie.
  text('RECHNUNG', right, y + 2, 9, true, 'right')
  text(invoice.number, right, y + 38, 20, true, 'right')

  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.8)
  doc.line(margin, y + 86, right, y + 86)
  y += 108

  // Empfänger links, Rechnungsdetails rechts.
  text('RECHNUNGSEEMPFÄNGER', margin, y, 9, true)
  let recipientY = y + 18
  text(customerName, margin, recipientY, 9)
  recipientY += 18
  const customerLines = doc.splitTextToSize(customerAddress || '—', 260) as string[]
  customerLines.forEach((line, index) => text(line, margin, recipientY + index * 12, 9))
  recipientY += Math.max(customerLines.length, 1) * 12 + 6
  if (customerEmail) text(customerEmail, margin, recipientY, 9)

  const detailX = right - 230
  text('RECHNUNGSDETAILS', detailX, y, 9, true)
  const details = [
    ['Rechnungsdatum', fmtDate(invoice.date)],
    ['Fällig am', fmtDate(invoice.due_date)],
    ['Positionen', String(lines.length)],
  ]
  details.forEach(([label, value], index) => {
    text(label, detailX, y + 18 + index * 20, 8.5)
    text(value, right, y + 18 + index * 20, 9.5, true, 'right')
  })

  const tableTop = Math.max(recipientY + 46, 250)
  y = drawTableHeader(tableTop)

  const colQty = margin + 230
  const colPrice = right - 190
  const colAmount = right

  lines.forEach((line) => {
    const amount = line.line_net ?? round(line.quantity * line.unit_price)
    const descriptionLines = doc.splitTextToSize(line.description || '—', colQty - margin - 24) as string[]
    const rowHeight = Math.max(24, descriptionLines.length * 13 + 16)
    if (y + rowHeight + 16 > pageHeight - 140) {
      doc.addPage()
      y = 74
      drawRunningHeader()
      y = drawTableHeader(y + 12)
    }
    // Keine Farb-/Grauflaeche mehr: Zeilenfolie ist weiss.
    descriptionLines.forEach((part, partIndex) => text(part, margin + 10, y + 16 + partIndex * 13, 9.5))
    text(String(line.quantity), colQty, y + 16, 9.5, false, 'right')
    text(money(line.unit_price, currency), colPrice, y + 16, 9.5, false, 'right')
    text(money(amount, currency), colAmount - 10, y + 16, 9.5, true, 'right')
    doc.setDrawColor(0, 0, 0)
    doc.setLineWidth(0.8)
    doc.line(margin, y + rowHeight, right, y + rowHeight)
    y += rowHeight + 8
  })

  // Zusammenfassung rechts, Hinweise links.
  const totalsWidth = 280
  const totalsX = right - totalsWidth
  const notesWidth = contentWidth - totalsWidth - 32
  const bottomY = y + 18
  if (bottomY + 220 > pageHeight - 150) {
    doc.addPage()
    y = 74
    drawRunningHeader()
  }
  const startY = y + 18
  const noteLines = notes ? doc.splitTextToSize(notes, notesWidth) as string[] : []
  const noteBottom = startY + 18 + Math.max(noteLines.length, 0) * 12
  // Hinweise: schwarz, ohne Hintergrundflaeche.
  if (notes) {
    text('HINWEISE', margin, startY, 8, true)
    const noteY = startY + 18
    noteLines.forEach((line, index) => {
      if (noteY + index * 12 > pageHeight - 120) return
      text(line, margin, noteY + index * 12, 9)
    })
  }

  // Summenbereich: keine Hintergrundflaeche, kein farbiger Rahmen.
  // Netto/Umsatzsteuer normal (10 pt), Gesamt fett 13 pt – alles schwarz.
  // Gesamt steht direkt unter Umsatzsteuer, getrennt durch eine dünne
  // schwarze Trennlinie.
  let totalsY = startY + 22
  text('Netto', totalsX + 18, totalsY, 10)
  text(money(subtotal, currency), right - 18, totalsY, 10, false, 'right')
  totalsY += 22
  text(`Umsatzsteuer (${data.taxRate}%)`, totalsX + 18, totalsY, 10)
  text(money(taxAmount, currency), right - 18, totalsY, 10, false, 'right')
  // Dünne schwarze Trennlinie zwischen Umsatzsteuer und Gesamt.
  const totalRuleY = startY + 64
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.4)
  doc.line(totalsX, totalRuleY, totalsX + totalsWidth, totalRuleY)
  // Gesamtsumme: 13 pt, fett, schwarz, direkt unter der Trennlinie.
  text('Gesamt', totalsX + 18, startY + 88, 13, true)
  text(money(total, currency), right - 18, startY + 88, 13, true, 'right')

  // Footer: schwarz, Trennlinie schwarz.
  // 180 pt unter dem niedrigsten Inhalt, aber nie naeher als 52 pt am Seitenrand.
  const totalsBottom = startY + 112
  const footerY = Math.min(pageHeight - 52, Math.max(totalsBottom, noteBottom) + 180)
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.8)
  doc.line(margin, footerY - 20, right, footerY - 20)
  text('Zahlungsbedingungen', margin, footerY, 8, true)
  const termLines = doc.splitTextToSize(paymentTerms, contentWidth * 0.55) as string[]
  termLines.forEach((line, index) => text(line, margin, footerY + 15 + index * 12, 9))
  const bankX = right - 240
  if (profile?.iban) {
    text('Bankverbindung', bankX, footerY, 8, true)
    text(`IBAN: ${profile.iban}`, bankX, footerY + 15, 9)
  }

  return doc
}

// Nur zum Berechnen der Zeilensummen nötig; im PDF wird line_net bevorzugt.
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100