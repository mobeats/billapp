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
export const statusLabel = (status: string) => STATUS_LABEL[(status as InvoiceStatus)] ?? 'Offen'
export const statusClass = (status: string) => STATUS_CLASS[(status as InvoiceStatus)] ?? 'status-open'

// Ein eingebetteter TrueType-Font (DejaVu Sans) ist Pflicht, damit Nicht-Latin-1
// Zeichen wie 'zł', 'Kč' und '€' im PDF korrekt erscheinen (Standard-Helvetica
// setzt sie auf Code-Fehler oder lässt '€' weg).
const FONT_FILE = 'DejaVuSans.ttf'
let fontData: Promise<string> | null = null

function fontBase64(): Promise<string> {
  if (!fontData) {
    fontData = (async () => {
      // Font liegt im Bundle; kein Netzwerk-/Pfadzugriff beim PDF-Download.
      const { INVOICE_FONT_B64 } = await import('./invoiceFont')
      return INVOICE_FONT_B64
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

// Erzeugt ein PDF der fertigen Rechnung. Blöcke werden seitenweise fortgesetzt,
// sodass viele Positionen nie abgeschnitten werden.
export async function buildPdf(data: PaperData) {
  const { invoice, profile, customerName, customerAddress, customerEmail, lines, subtotal, taxAmount, total, notes } = data
  const currency = data.invoice.currency || 'EUR'
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 42
  const right = pageWidth - margin
  const contentWidth = right - margin
  const statusText = `Status: ${statusLabel(invoice.status)}`
  const paymentTerms = profile?.payment_terms || 'Zahlbar innerhalb der vereinbarten Frist.'
  const taxLine = [
    profile?.tax_number ? `Steuernummer: ${profile.tax_number}` : '',
    profile?.vat_id ? `USt-IdNr.: ${profile.vat_id}` : '',
  ].filter(Boolean).join(' · ')
  let y = 52

  await registerPdfFont(doc)

  const setFont = (size: number, bold = false) => { doc.setFont('DejaVu', bold ? 'bold' : 'normal'); doc.setFontSize(size) }
  const text = (
    value: string,
    x: number,
    yy: number,
    size = 9,
    bold = false,
    color: [number, number, number] = [40, 45, 60],
    align: 'left' | 'center' | 'right' = 'left',
  ) => {
    setFont(size, bold)
    doc.setTextColor(color[0], color[1], color[2])
    doc.text(value, x, yy, { align })
  }
  const drawRunningHeader = () => {
    text(profile?.company_name || profile?.name || 'Absender', margin, 44, 9, true, [60, 66, 84])
    text(`Rechnung ${invoice.number}`, right, 44, 8, false, [120, 126, 142], 'right')
    doc.setDrawColor(214, 219, 230)
    doc.setLineWidth(0.8)
    doc.line(margin, 54, right, 54)
    y = 74
  }
  const drawTableHeader = (startY: number) => {
    const headerHeight = 24
    doc.setFillColor(246, 247, 251)
    doc.rect(margin, startY, contentWidth, headerHeight, 'F')
    doc.setDrawColor(214, 219, 230)
    doc.line(margin, startY + headerHeight, right, startY + headerHeight)
    text('BESCHREIBUNG', margin + 10, startY + 16, 8, true, [110, 116, 134])
    text('MENGE', margin + 230, startY + 16, 8, true, [110, 116, 134], 'right')
    text('EINZELPREIS', right - 190, startY + 16, 8, true, [110, 116, 134], 'right')
    text('BETRAG', right - 10, startY + 16, 8, true, [110, 116, 134], 'right')
    return startY + headerHeight
  }

  // Kopfzeile: Firmenangaben und Rechnungsdokument.
  const brandX = margin
  text(profile?.company_name || profile?.name || 'Absender', brandX, y + 10, 17, true, [32, 36, 52])
  const logicalAddressLines = addressLines(profile?.seller_address)
  let infoY = y + 26
  logicalAddressLines.forEach(line => {
    const wrapped = doc.splitTextToSize(line, 310) as string[]
    wrapped.forEach((part, index) => text(part, brandX, infoY + index * 12, 8.5, false, [95, 101, 118]))
    infoY += Math.max(wrapped.length, 1) * 12
  })
  const contact = [profile?.email, profile?.phone].filter(Boolean).join(' · ')
  if (contact) text(contact, brandX, infoY, 8.5, false, [95, 101, 118])
  if (taxLine) text(taxLine, brandX, infoY + 12, 8.5, false, [120, 126, 142])

  text('RECHNUNG', right, y + 4, 9, true, [81, 75, 192], 'right')
  text(invoice.number, right, y + 30, 22, true, [32, 36, 52], 'right')
  setFont(8.5, true)
  const statusWidth = doc.getTextWidth(statusText) + 20
  doc.setFillColor(244, 242, 255)
  doc.roundedRect(right - statusWidth, y + 42, statusWidth, 20, 10, 10, 'F')
  text(statusText, right - statusWidth / 2, y + 56, 8.5, true, [81, 75, 192], 'center')

  doc.setDrawColor(214, 219, 230)
  doc.line(margin, y + 80, right, y + 80)
  y += 104

  // Empfänger links, Rechnungsdetails rechts.
  text('RECHNUNGSEEMPFÄNGER', margin, y, 8, true, [120, 126, 142])
  let recipientY = y + 18
  text(customerName, margin, recipientY, 11, true, [35, 40, 55])
  recipientY += 18
  const customerLines = doc.splitTextToSize(customerAddress || '—', 260) as string[]
  customerLines.forEach((line, index) => text(line, margin, recipientY + index * 12, 9, false, [90, 96, 112]))
  recipientY += Math.max(customerLines.length, 1) * 12 + 6
  if (customerEmail) text(customerEmail, margin, recipientY, 9, false, [90, 96, 112])

  const detailX = right - 230
  text('RECHNUNGSDETAILS', detailX, y, 8, true, [120, 126, 142])
  const details = [
    ['Rechnungsdatum', fmtDate(invoice.date)],
    ['Fällig am', fmtDate(invoice.due_date)],
    ['Positionen', String(lines.length)],
  ]
  details.forEach(([label, value], index) => {
    text(label, detailX, y + 18 + index * 20, 8.5, false, [120, 126, 142])
    text(value, right, y + 18 + index * 20, 9.5, true, [40, 45, 60], 'right')
  })

  const tableTop = Math.max(recipientY + 46, 250)
  y = drawTableHeader(tableTop)

  const colQty = margin + 230
  const colPrice = right - 190
  const colAmount = right

  lines.forEach((line, index) => {
    const amount = line.line_net ?? round(line.quantity * line.unit_price)
    const descriptionLines = doc.splitTextToSize(line.description || '—', colQty - margin - 24) as string[]
    const rowHeight = Math.max(24, descriptionLines.length * 13 + 16)
    if (y + rowHeight + 16 > pageHeight - 140) {
      doc.addPage()
      y = 74
      drawRunningHeader()
      y = drawTableHeader(y + 12)
    }
    if (index % 2 === 0) {
      doc.setFillColor(252, 252, 254)
      doc.rect(margin, y, contentWidth, rowHeight, 'F')
    }
    descriptionLines.forEach((part, partIndex) => text(part, margin + 10, y + 16 + partIndex * 13, 9.5, false, [45, 50, 65]))
    text(String(line.quantity), colQty, y + 16, 9.5, false, [45, 50, 65], 'right')
    text(money(line.unit_price, currency), colPrice, y + 16, 9.5, false, [45, 50, 65], 'right')
    text(money(amount, currency), colAmount - 10, y + 16, 9.5, true, [35, 40, 55], 'right')
    doc.setDrawColor(228, 231, 239)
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
  if (notes) {
    text('HINWEISE', margin, startY, 8, true, [120, 126, 142])
    const noteY = startY + 18
    noteLines.forEach((line, index) => {
      if (noteY + index * 12 > pageHeight - 120) return
      text(line, margin, noteY + index * 12, 9, false, [90, 96, 112])
    })
  }

  doc.setFillColor(255, 255, 255)
  doc.rect(totalsX, startY, totalsWidth, 112, 'F')
  doc.setDrawColor(220, 224, 232)
  doc.rect(totalsX, startY, totalsWidth, 112, 'S')
  let totalsY = startY + 20
  text('Netto', totalsX + 16, totalsY, 9.5, false, [95, 101, 118])
  text(money(subtotal, currency), right - 16, totalsY, 9.5, false, [45, 50, 65], 'right')
  totalsY += 18
  text(`Umsatzsteuer (${data.taxRate}%)`, totalsX + 16, totalsY, 9.5, false, [95, 101, 118])
  text(money(taxAmount, currency), right - 16, totalsY, 9.5, false, [45, 50, 65], 'right')
  doc.setFillColor(255, 255, 255)
  doc.rect(totalsX, startY + 70, totalsWidth, 42, 'F')
  doc.setDrawColor(214, 219, 230)
  doc.setLineWidth(0.8)
  doc.line(totalsX, startY + 70, totalsX + totalsWidth, startY + 70)
  text('Gesamt', totalsX + 16, startY + 96, 13, true, [32, 36, 52])
  text(money(total, currency), right - 16, startY + 96, 13, true, [32, 36, 52], 'right')

  // Fußbereich: Zahlungsbedingungen, Bankverbindung und Quellenangabe.
  // 180 pt unter dem niedrigsten Inhalt, aber nie näher als 52 pt am Seitenrand.
  const totalsBottom = startY + 112
  const footerY = Math.min(pageHeight - 52, Math.max(totalsBottom, noteBottom) + 180)
  doc.setDrawColor(214, 219, 230)
  doc.line(margin, footerY - 20, right, footerY - 20)
  text('Zahlungsbedingungen', margin, footerY, 8, true, [120, 126, 142])
  const termLines = doc.splitTextToSize(paymentTerms, contentWidth * 0.55) as string[]
  termLines.forEach((line, index) => text(line, margin, footerY + 15 + index * 12, 9, false, [90, 96, 112]))
  const bankX = right - 240
  if (profile?.iban) {
    text('Bankverbindung', bankX, footerY, 8, true, [120, 126, 142])
    text(`IBAN: ${profile.iban}`, bankX, footerY + 15, 9, false, [90, 96, 112])
  }

  return doc
}

// Nur zum Berechnen der Zeilensummen nötig; im PDF wird line_net bevorzugt.
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100