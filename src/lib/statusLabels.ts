export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue'

// UI-Labels für Listen und Formulare. Das PDF nutzt bewusst eine eigene
// Zuordnung in invoicePdf.ts, damit das Dokument weiterhin „Gesendet“ zeigt.
const UI_STATUS_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Entwurf',
  sent: 'Offen',
  paid: 'Bezahlt',
  overdue: 'Überfällig',
}

// Die UI-Badinsen nutzen dieselben CSS-Klassen wie die Dashboard-Übersicht,
// damit „Offen“ dort identisch bleibt. Das PDF behält seine eigene Zuordnung.
const UI_STATUS_CLASS: Record<InvoiceStatus, string> = {
  draft: 'status-open',
  sent: 'status-open',
  paid: 'status-paid',
  overdue: 'status-late',
}

export const uiStatusLabel = (status: string) => UI_STATUS_LABEL[status as InvoiceStatus] ?? 'Offen'
export const uiStatusClass = (status: string) => UI_STATUS_CLASS[status as InvoiceStatus] ?? 'status-open'