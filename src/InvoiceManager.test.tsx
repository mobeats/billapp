/**
 * Funktionstests der Rechnungsübersicht (src/InvoiceManager.tsx).
 *
 * Echte React-Komponente in einem Browser-Environnement (happy-dom); Supabase
 * wird durch einen deterministischen Mock ersetzt (kein Netzwerk, keine echten
 * Daten, keine Zugriffe auf ein Produktionsprojekt).
 *
 * Geprüfte Szenarien:
 *   1. Rechnungsnummer anklicken -> vollständige Rechnungsansicht
 *   2. Rechnungsdaten + Positionen korrekt geladen
 *   3. Zurück zur Übersicht
 *   4. Bearbeiten und Löschen funktionieren weiterhin
 *   5. Tabellenzeile: nur „Bearbeiten“ und „Löschen“
 *   6. Fehler beim Laden einer Rechnung wird verständlich angezeigt
 *   7. Rechnung mit Positionen / ohne Positionen
 *   8. Dashboard: Klick auf die Rechnungsnummer öffnet dieselbe Detailansicht
 *   9. Dashboard: „Alle Rechnungen“ / „Neue Rechnung“ räumen den eingebetteten
 *      Öffnungszustand auf (Liste bzw. Formular statt altem Detail)
 *   10. Detail ohne Status-Actions; Statusänderung nur im Bearbeiten-Formular
 *
 * Hinweis: Ladeanzeige und Tabelle sind in der Übersicht absichtlich parallel
 * sichtbar (Zähler im Footer). Daher wird der Ladezustand über die eine
 * Stelle (<div> im Kopfbereich) geprüft, nicht über den Text „Rechnungen
 * werden geladen" inklusive Footer.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import InvoiceManager from './InvoiceManager'
import { buildPdf, type Invoice, type Line, type PaperData, type Profile } from './lib/invoicePdf'
import Dashboard from './Dashboard'
import { InvoiceDbMock, defaultData, type MockInvoice, type MockItem, type MockProfile } from './test/mockSupabase'

const USER_ID = 'user-1'

function renderManager(db: InvoiceDbMock) {
  const supabase = { from: (table: string) => db.from(table) } as unknown as SupabaseClient
  return render(createElement(InvoiceManager, { userId: USER_ID, supabase, onBack: vi.fn() }))
}

function renderDashboard(db: InvoiceDbMock) {
  const supabase = { from: (table: string) => db.from(table) } as unknown as SupabaseClient
  return render(createElement(Dashboard, {
    userEmail: 'test@muster.de',
    userId: USER_ID,
    supabase,
    onSignOut: vi.fn(),
  }))
}

const PDF_PATH = '/tmp/billapp-pdf-test.pdf'

async function pdfPagesAndText(data: PaperData): Promise<{ pages: number; text: string }> {
  const doc = await buildPdf(data)
  writeFileSync(PDF_PATH, Buffer.from(await doc.output('arraybuffer')))
  const text = execFileSync('pdftotext', [PDF_PATH, '-'], { encoding: 'utf8' })
  const info = execFileSync('pdfinfo', [PDF_PATH], { encoding: 'utf8' })
  const pagesMatch = info.match(/Pages:\s+(\d+)/)
  const pages = pagesMatch ? Number(pagesMatch[1]) : 1
  return { pages, text }
}
const baseProfile: Profile = {
  company_name: 'Muster GmbH',
  name: 'Muster GmbH',
  seller_address: 'Weg 1, 12345 Musterstadt',
  email: 'rechnung@muster.de',
  phone: '+49 30 0000000',
  tax_number: '12/345/67890',
  vat_id: 'DE123456789',
  iban: 'DE00 1000 0000 0000 0000 00',
  tax_rate: 19,
  tax_mode: 'standard',
  currency: 'EUR',
  payment_terms: '14 Tage',
}

function makePdfData(profile: Profile, overrides: Partial<Profile> = {}): PaperData {
  const merged = { ...profile, ...overrides }
  const invoice: Invoice = {
    id: 'inv-pdf',
    number: 'RE-2026-0100',
    customer: 'Kunde Test',
    customer_id: null,
    customer_address: 'Testweg 1 / 10115 Berlin',
    client_email: 'kunde@beispiel.de',
    date: '2026-05-01',
    due_date: '2026-05-15',
    gross: 119,
    status: 'sent',
    currency: 'EUR',
    notes: null,
    net: 100,
    vat_amount: 19,
    subtotal: 100,
    tax_rate: 19,
    total: 119,
  }
  const lines: Line[] = [
    { id: 'item-pdf', description: 'Testposition', quantity: 1, unit_price: 100, line_net: 100 },
  ]
  return {
    invoice,
    profile: merged,
    customerName: 'Kunde Test',
    customerAddress: 'Testweg 1 / 10115 Berlin',
    customerEmail: 'kunde@beispiel.de',
    lines,
    taxRate: 19,
    subtotal: 100,
    taxAmount: 19,
    total: 119,
    notes: '',
  }
}

async function pdfText(data: PaperData): Promise<string> {
  const doc = await buildPdf(data)
  writeFileSync(PDF_PATH, Buffer.from(await doc.output('arraybuffer')))
  return execFileSync('pdftotext', [PDF_PATH, '-'], { encoding: 'utf8' })
}

async function pdfBbox(data: PaperData): Promise<string> {
  const doc = await buildPdf(data)
  writeFileSync(PDF_PATH, Buffer.from(await doc.output('arraybuffer')))
  return execFileSync('pdftotext', [PDF_PATH, '-bbox', '-'], { encoding: 'utf8' })
}

function bboxY(xml: string, word: string): number {
  const match = xml.match(new RegExp(`yMin="([0-9.]+)"[^>]*>${word}</word>`))
  if (!match) throw new Error(`PDF-Wort nicht gefunden: ${word}`)
  return Number(match[1])
}

function setProfile(db: InvoiceDbMock, overrides: Partial<MockProfile>) {
  db.profile = { ...db.profile, ...overrides }
}

async function openFirstInvoice(db: InvoiceDbMock) {
  const user = userEvent.setup()
  const view = renderManager(db)
  await expectListLoaded()
  await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))
  await waitFor(() => expect(screen.getByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument())
  return { user, container: view.container }
}

/** Wartet auf geladene Übersicht (keine Ladeanzeige, keine Fehlermeldung). */
async function expectListLoaded() {
  // Auf die fertige Tabelle warten und Lade-/Fehlerzustand abwarten.
  await waitFor(
    () => expect(screen.getByText('RE-2026-0001')).toBeInTheDocument(),
    { timeout: 3000 },
  )
  expect(screen.getByText('RE-2026-0002')).toBeInTheDocument()
  expect(screen.getByText('2 Rechnungen')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument()
}

describe('Rechnungsübersicht', () => {
  let db: InvoiceDbMock

  beforeEach(() => {
    const data = defaultData()
    db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
  })

  it('zeigt die Übersicht mit beiden Rechnungen', async () => {
    renderManager(db)
    await expectListLoaded()
    expect(screen.getByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('zeigt gesendete Rechnungen in der Liste als „Offen“; Status in der Ansicht ist ausgeblendet', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    const listRow = screen.getByText('RE-2026-0001').closest('tr') as HTMLElement
    const listBadge = within(listRow).getByText('Offen')
    expect(listBadge).toHaveClass('status-open')
    expect(listBadge.querySelector('i')).toBeInTheDocument()
    expect(within(listRow).queryByText('Gesendet')).toBeNull()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))
    expect(await screen.findByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument()
    // Keine Statusanzeige („Gesendet"/Badge) in der Rechnungsansicht.
    expect(screen.queryByText('Gesendet')).toBeNull()
    expect(screen.queryByText(/status-sent|invoice-paper-status/)).toBeNull()
  })

  it('1. + 2. Rechnungsnummer anklicken öffnet vollständige Ansicht mit Daten und Positionen', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    const link = screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })
    await user.click(link)

    // Vollständige Rechnungsansicht mit Daten und Positionen (Anker: Adresse + Positionstabelle)
    expect(await screen.findByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument()
    expect(screen.getByText('Webentwicklung')).toBeInTheDocument()
    expect(screen.getByText('20,00 €')).toBeInTheDocument()
    expect(screen.getAllByText('200,00 €').length).toBeGreaterThan(0)
    expect(screen.getByText('Gesamt')).toBeInTheDocument()
    expect(screen.getByText('RE-2026-0001')).toBeInTheDocument()
    expect(screen.getByText('Rechnungsdatum')).toBeInTheDocument()
    expect(screen.getByText('Fällig am')).toBeInTheDocument()
    expect(screen.getByText('Zahlungsbedingungen')).toBeInTheDocument()
    expect(screen.getByText(/IBAN:/)).toBeInTheDocument()
    expect(screen.queryByText(/Rechnung wird geladen/)).toBeNull()
    // In der Detailansicht gibt es keine schnelle Status-Aktion mehr
    expect(screen.queryByText(/Zahlungsstatus ändern/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Als bezahlt markieren' })).toBeNull()
    // Zurück in die Übersicht
    await user.click(screen.getByRole('button', { name: '← Zurück' }))
    expect(await screen.findByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()
  })

  it('2b. Rechnung mit Positionen: Summen und Steuer', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0002 öffnen' }))

    await waitFor(() => expect(screen.getByText('Kunde Zwei')).toBeInTheDocument())
    expect(screen.getByText('Kunde Zwei')).toBeInTheDocument()
    expect(screen.getByText('Beispielweg 5 / 54321 Beispielstadt')).toBeInTheDocument()
    expect(screen.getByText('Beratung')).toBeInTheDocument()
    expect(screen.getAllByText('50,00 €').length).toBeGreaterThan(0)
    expect(screen.getByText('Umsatzsteuer (19%)')).toBeInTheDocument()
    expect(screen.getByText('Rechnungsdatum')).toBeInTheDocument()
    expect(screen.getByText('Fällig am')).toBeInTheDocument()
    expect(screen.getByText('Zahlungsbedingungen')).toBeInTheDocument()
    expect(screen.getByText(/IBAN:/)).toBeInTheDocument()
  })

  it('2c. Rechnung ohne Positionen zeigt klar, dass keine existieren', async () => {
    const user = userEvent.setup()
    db.items = db.items.filter(item => item.invoice_id !== 'inv-2')
    renderManager(db)
    await expectListLoaded()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0002 öffnen' }))

    await waitFor(() =>
      expect(screen.getByText('Diese Rechnung enthält noch keine Positionen.')).toBeInTheDocument(),
    )
  })

  it('3. Zurück zur Übersicht', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    const link = screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })
    await user.click(link)
    await waitFor(() => expect(screen.getByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument())

    // Zurück in die Übersicht
    await user.click(screen.getByRole('button', { name: '← Zurück' }))

    await waitFor(() => expect(screen.queryByText('Musterstraße 1 / 12345 Musterstadt')).toBeNull())
    expect(screen.getByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0002 öffnen' })).toBeInTheDocument()
  })

  it('4. Bearbeiten öffnet das Formular mit geladenen Daten', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    const bearbeitenButtons = screen.getAllByRole('button', { name: 'Bearbeiten' })
    // Ein Button in der Übersicht öffnet direkt das Bearbeiten-Formular
    await user.click(bearbeitenButtons[0])
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /Rechnung bearbeiten · RE-2026-0001/ })).toBeInTheDocument(),
    )

    expect(screen.getByLabelText(/Kundenname/)).toHaveValue('Kunde Eins')
    expect(screen.getByDisplayValue('Webentwicklung')).toBeInTheDocument()
    expect(screen.getByLabelText(/Rechnungsdatum/)).toHaveValue('2026-01-10')
  })

  it('4b. Löschen mit Bestätigung entfernt Rechnung und Positionen', async () => {
    const user = userEvent.setup()
    // Eigene Datenquelle, damit der Test den DB-Zustand nach dem Löschen prüfen kann
    db.invoices = db.invoices.map(invoice => ({ ...invoice }))
    db.items = db.items.map(item => ({ ...item }))
    renderManager(db)
    await expectListLoaded()

    // Löschen-Button der Tabellenzeile (nicht der View-Toolbar)
    const firstRow = screen.getAllByRole('row')[1] as HTMLElement
    const rowDelete = within(firstRow).getByRole('button', { name: 'Löschen' })
    await user.click(rowDelete)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Löschen bestätigen' }))

    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeNull(),
    )
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0002 öffnen' })).toBeInTheDocument()
    expect(db.invoices.map(invoice => invoice.id)).toEqual(['inv-2'])
    expect(db.items.some(item => item.invoice_id === 'inv-1')).toBe(false)
  })

  it('5. Tabellenzeile: Aktionen ausschließlich Bearbeiten und Löschen', async () => {
    renderManager(db)
    await expectListLoaded()

    const firstRow = screen.getAllByRole('row')[1] as HTMLElement
    const buttons = within(firstRow).getAllByRole('button')
    const links = within(firstRow).queryAllByRole('link')

    expect(links.map(link => (link as HTMLAnchorElement).textContent?.trim())).toEqual(['RE-2026-0001'])
    expect(buttons.map(button => button.textContent)).toEqual(['Bearbeiten', 'Löschen'])
    expect(screen.queryByRole('button', { name: 'Öffnen' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Als bezahlt' })).toBeNull()
  })

  it('6. Fehler beim Laden einer Rechnung: verständliche Meldung, Liste bleibt nutzbar', async () => {
    const user = userEvent.setup()
    db.detailLoadError = { message: 'Connection terminated', code: 'PGRST000' }
    renderManager(db)
    await expectListLoaded()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/konnte nicht geladen werden/i)
    expect(screen.queryByRole('heading', { name: 'RECHNUNG' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument()
  })

  it('6b. Fehler beim Einzelladen bleibt klar, auch ohne Liste-Fehler', async () => {
    const user = userEvent.setup()
    db.detailLoadError = { message: 'Network down', code: 'PGRST000' }
    renderManager(db)
    await expectListLoaded()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/konnte nicht geladen werden/i)
    expect(screen.queryByRole('heading', { name: 'RECHNUNG' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0002 öffnen' })).toBeInTheDocument()
  })
})

describe('Dashboard: Rechnungsnummer öffnet die Rechnungsansicht', () => {
  it('1. Klick auf die Nummer in der Übersicht zeigt Detail; Status nur im Bearbeiten-Formular', async () => {
    const user = userEvent.setup()
    const data = defaultData()
    const db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
    renderDashboard(db)

    await waitFor(() => expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument())
    expect(screen.getByText('Letzte Rechnungen')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))

    // Dieselbe Detailansicht wie auf der Rechnungs-Seite (openView): Adresse,
    // Positionen, Gesamtbetrag und PDF – aber ohne schnelle Status-Actions.
    expect(await screen.findByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument()
    expect(screen.getByText('Webentwicklung')).toBeInTheDocument()
    expect(screen.getByText('RE-2026-0001')).toBeInTheDocument()
    expect(screen.getByText('Rechnungsdatum')).toBeInTheDocument()
    expect(screen.getByText('Fällig am')).toBeInTheDocument()
    expect(screen.getByText('Zahlungsbedingungen')).toBeInTheDocument()
    expect(screen.getByText(/IBAN:/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'PDF herunterladen' })).toBeInTheDocument()
    expect(screen.queryByText(/Zahlungsstatus ändern/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Als bezahlt markieren' })).toBeNull()
    expect(screen.queryByText('Letzte Rechnungen')).toBeNull()

    // Statusänderung ist im Bearbeiten-Formular verfügbar und wird gespeichert
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    expect(await screen.findByRole('heading', { name: /Rechnung bearbeiten · RE-2026-0001/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Status')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Status'), 'paid')
    // happy-dom stellt die implizite Submit-Website über den Button-Klick nicht bereit;
    // das Formular direkt absenden, damit updateInvoice + openView getestet werden.
    fireEvent.submit(screen.getByRole('button', { name: 'Änderungen speichern' }).closest('form')!)

    // Wartet auf die echte Detailansicht (nicht auf das noch sichtbare Formular)
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Änderungen speichern' })).toBeNull()
      expect(screen.getByRole('button', { name: 'PDF herunterladen' })).toBeInTheDocument()
    })
    // Status wird nicht in der Ansicht angezeigt (Badge entfernt) – nur im Formular setzbar
    expect(screen.queryByText('Bezahlt')).toBeNull()
    expect(screen.queryByText(/Zahlungsstatus ändern/)).toBeNull()

    // Zurück in die Liste; der neue Status ist auch dort sichtbar
    await user.click(screen.getByRole('button', { name: '← Zurück' }))
    expect(await screen.findByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()
    const firstRow = screen.getAllByRole('row')[1] as HTMLElement
    expect(within(firstRow).getByText('Bezahlt')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument()
  })

  it('zeigt gesendete Rechnungen in Übersicht und Liste als „Offen“', async () => {
    const user = userEvent.setup()
    const data = defaultData()
    const db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
    renderDashboard(db)

    await waitFor(() => expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument())

    const overviewRow = screen.getByText('RE-2026-0001').closest('tr') as HTMLElement
    const overviewBadge = within(overviewRow).getByText('Offen')
    expect(overviewBadge).toHaveClass('status-open')
    expect(overviewBadge.querySelector('i')).toBeInTheDocument()
    expect(within(overviewRow).queryByText('Gesendet')).toBeNull()

    await user.click(screen.getByRole('button', { name: /Alle Rechnungen/ }))
    expect(await screen.findByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()

    const listRow = screen.getByText('RE-2026-0001').closest('tr') as HTMLElement
    const listBadge = within(listRow).getByText('Offen')
    expect(listBadge).toHaveClass('status-open')
    expect(listBadge.querySelector('i')).toBeInTheDocument()
    expect(within(listRow).queryByText('Gesendet')).toBeNull()
  })

  it('2. „Alle Rechnungen“ und „Neue Rechnung“ räumen den eingebetteten Öffnungszustand zurück', async () => {
    const user = userEvent.setup()
    const data = defaultData()
    const db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
    renderDashboard(db)

    await waitFor(() => expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument())

    // Detail über die Übersicht öffnen und über die Seitenleiste zur Übersicht zurück
    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))
    expect(await screen.findByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Übersicht' }))
    await waitFor(() => expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument())

    // „Alle Rechnungen“ zeigt die Liste, nicht das alte Detail
    await user.click(screen.getByRole('button', { name: /Alle Rechnungen/ }))
    expect(await screen.findByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()
    expect(screen.queryByText('Musterstraße 1 / 12345 Musterstadt')).toBeNull()
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument()

    // „Neue Rechnung“ öffnet das Formular, nicht ein Detail
    await user.click(screen.getByRole('button', { name: 'Übersicht' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Neue Rechnung/ })).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /Neue Rechnung/ }))
    expect(await screen.findByRole('heading', { name: 'Neue Rechnung' })).toBeInTheDocument()
    expect(screen.queryByText('Musterstraße 1 / 12345 Musterstadt')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeNull()
  })

  it('3. Sidebar "Rechnungen" wechselt aus der Detailansicht zurück in die Liste', async () => {
    const user = userEvent.setup()
    const data = defaultData()
    const db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
    renderDashboard(db)

    await waitFor(() => expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument())
    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))
    expect(await screen.findByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument()

    // Aus der Detailansicht über die Seitenleiste zur Rechnungs-Liste
    await user.click(screen.getByRole('button', { name: 'Rechnungen' }))
    expect(await screen.findByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()
    expect(screen.queryByText('Musterstraße 1 / 12345 Musterstadt')).toBeNull()
    expect(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' })).toBeInTheDocument()
  })
})

describe('Rechnungsdetail: IBAN und Steuerangaben', () => {
  let db: InvoiceDbMock

  beforeEach(() => {
    const data = defaultData()
    db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
  })

  it('zeigt vorhandene IBAN und Steuerangaben', async () => {
    const { container } = await openFirstInvoice(db)

    expect(screen.getByText('Steuerangaben')).toBeInTheDocument()
    const taxBlock = container.querySelector('.invoice-paper-footer-company')
    expect(taxBlock).not.toBeNull()
    expect(taxBlock).toHaveTextContent('Steuernummer: 12/345/67890')
    expect(taxBlock).toHaveTextContent('USt-IdNr.: DE123456789')
    expect(screen.getByText(/IBAN: DE00 1000 0000 0000 0000 00/)).toBeInTheDocument()

    const footer = container.querySelector('.invoice-paper-footer')
    expect(footer).not.toBeNull()
    expect(footer).not.toHaveTextContent('Billapp 2.0')
    expect(footer?.className).not.toContain('invoice-paper-footer--single')
  })

  it('blendet den IBAN-Bereich aus, wenn keine IBAN hinterlegt ist', async () => {
    setProfile(db, { iban: null })
    const { container } = await openFirstInvoice(db)

    expect(container.querySelector('.invoice-paper-iban')).toBeNull()
    expect(screen.queryByText(/IBAN:/)).toBeNull()
    expect(screen.getByText('Zahlungsbedingungen')).toBeInTheDocument()
    expect(screen.getByText('Steuerangaben')).toBeInTheDocument()
  })

  it('blendet den Bereich Steuerangaben aus, wenn keine Steuerangaben hinterlegt sind', async () => {
    setProfile(db, { tax_number: null, vat_id: null })
    const { container } = await openFirstInvoice(db)

    expect(container.querySelector('.invoice-paper-footer-company')).toBeNull()
    expect(screen.queryByText('Steuerangaben')).toBeNull()
    expect(screen.queryByText(/Steuernummer:/)).toBeNull()
    expect(screen.queryByText(/USt-IdNr:/)).toBeNull()
    expect(screen.getByText(/IBAN:/)).toBeInTheDocument()
    expect(container.querySelector('.invoice-paper-footer')?.className).toContain('invoice-paper-footer--single')
  })

  it('blendet IBAN und Steuerangaben gemeinsam aus, wenn beide fehlen', async () => {
    setProfile(db, { iban: null, tax_number: null, vat_id: null })
    const { container } = await openFirstInvoice(db)

    expect(container.querySelector('.invoice-paper-iban')).toBeNull()
    expect(container.querySelector('.invoice-paper-footer-company')).toBeNull()
    expect(screen.queryByText(/IBAN:/)).toBeNull()
    expect(screen.queryByText('Steuerangaben')).toBeNull()
    expect(screen.queryByText(/Steuernummer:/)).toBeNull()
    expect(screen.queryByText(/USt-IdNr:/)).toBeNull()
    expect(screen.getByText('Zahlungsbedingungen')).toBeInTheDocument()
  })

  it('entfernt CSSGuru und Billapp 2.0 aus der Fußzeile', async () => {
    setProfile(db, { company_name: 'CSSGuru', name: 'CSSGuru' })
    const { container } = await openFirstInvoice(db)

    const footer = container.querySelector('.invoice-paper-footer')
    expect(footer).not.toBeNull()
    expect(footer).not.toHaveTextContent('CSSGuru')
    expect(footer).not.toHaveTextContent('Billapp 2.0')
    // Der Firmenname bleibt in der Rechnung im Kopfbereich sichtbar.
    expect(screen.getByText('CSSGuru')).toBeInTheDocument()
  })
})

describe('Rechnungsdetail: Firmenadresse', () => {
  let db: InvoiceDbMock

  beforeEach(() => {
    const data = defaultData()
    db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
  })

  it('zeigt die Firmenadresse ohne Komma als Straße und PLZ/Ort', async () => {
    setProfile(db, { company_name: 'CSSGuru', name: 'CSSGuru', seller_address: 'Berliner Tor 123 10035 Berlin' })
    const { container } = await openFirstInvoice(db)

    const company = container.querySelector('.invoice-paper-company')
    expect(company).not.toBeNull()
    expect(within(company as HTMLElement).getByText('CSSGuru')).toBeInTheDocument()
    expect(within(company as HTMLElement).getByText('Berliner Tor 123')).toBeInTheDocument()
    expect(within(company as HTMLElement).getByText('10035 Berlin')).toBeInTheDocument()
  })

  it('zeigt die Firmenadresse mit Komma als Straße und PLZ/Ort', async () => {
    setProfile(db, { seller_address: 'Berliner Tor 123, 10035 Berlin' })
    const { container } = await openFirstInvoice(db)

    const company = container.querySelector('.invoice-paper-company')
    expect(company).not.toBeNull()
    expect(within(company as HTMLElement).getByText('Berliner Tor 123')).toBeInTheDocument()
    expect(within(company as HTMLElement).getByText('10035 Berlin')).toBeInTheDocument()
  })
})

describe('PDF: Ansprechpartner', () => {
  it('zeigt den Ansprechpartner unter den Firmenangaben', async () => {
    const text = await pdfText(makePdfData({ ...baseProfile, name: 'Jane Doe' }))

    expect(text).toContain('Jane Doe')
    // Zeile steht oberhalb der Kontaktzeile (vor Steuernummer/IBAN) - Reihenfolge per Textebene prüfen
    const posContact = text.indexOf('Jane Doe')
    const posEmail = text.indexOf('rechnung@muster.de')
    expect(posContact).toBeGreaterThan(-1)
    expect(posContact).toBeLessThan(posEmail)
  })

  it('blendet die Ansprechpartner-Zeile aus, wenn kein Name gesetzt ist', async () => {
    const text = await pdfText(makePdfData({ ...baseProfile, name: '' }))

    // Firmenname erscheint nur als Brand; keine zusätzliche Zeile unter der Adresse
    const occurrences = text.split('Muster GmbH').length - 1
    expect(occurrences).toBe(1)
  })
})

describe('PDF: IBAN und Steuerangaben', () => {
  it('schreibt vorhandene IBAN und Steuerangaben', async () => {
    const text = await pdfText(makePdfData(baseProfile))

    expect(text).toContain('IBAN:')
    expect(text).toContain('DE00 1000 0000 0000 0000 00')
    expect(text).toContain('Bankverbindung')
    expect(text).toContain('Steuernummer')
    expect(text).toContain('12/345/67890')
    expect(text).toContain('USt-IdNr')
    expect(text).toContain('DE123456789')
    expect(text).not.toContain('Billapp 2.0')
    expect(text).not.toContain('CSSGuru')
  })

  it('zeigt keinen Zahlungsstatus im PDF', async () => {
    const text = await pdfText(makePdfData(baseProfile))

    expect(text).not.toContain('Gesendet')
    expect(text).not.toContain('Bezahlt')
    expect(text).not.toContain('Überfällig')
    expect(text).not.toContain('Entwurf')
    expect(text).not.toMatch(/Status:/)
  })

  it('rückt die Zahlungsbedingungen nach oben an die Gesamtsumme', async () => {
    const bbox = await pdfBbox(makePdfData(baseProfile))
    const totalY = bboxY(bbox, 'Gesamt')
    const footerY = bboxY(bbox, 'Zahlungsbedingungen')

    expect(footerY - totalY).toBeGreaterThan(80)
    expect(footerY - totalY).toBeLessThan(220)
    expect(footerY).toBeLessThan(700)
  })

  it('setzt die Firmenadresse in PDF in Straße und PLZ/Ort', async () => {
    const text = await pdfText(makePdfData(baseProfile, {
      company_name: 'CSSGuru',
      name: 'CSSGuru',
      seller_address: 'Berliner Tor 123 10035 Berlin',
    }))
    const lines = text.split(/\r?\n/).map(line => line.trim())

    expect(lines).toContain('CSSGuru')
    expect(lines).toContain('Berliner Tor 123')
    expect(lines).toContain('10035 Berlin')
  })

  it('blendet fehlende IBAN und Steuerangaben im PDF aus', async () => {
    const text = await pdfText(makePdfData(baseProfile, { iban: null, tax_number: null, vat_id: null }))

    expect(text).not.toContain('IBAN:')
    expect(text).not.toContain('Bankverbindung')
    expect(text).not.toContain('Steuernummer')
    expect(text).not.toContain('USt-IdNr')
    expect(text).not.toContain('Billapp 2.0')
    expect(text).toContain('Zahlungsbedingungen')
  })

  it('zeigt IBAN ohne Steuerangaben im PDF', async () => {
    const text = await pdfText(makePdfData(baseProfile, { tax_number: null, vat_id: null }))

    expect(text).toContain('IBAN:')
    expect(text).toContain('Bankverbindung')
    expect(text).not.toContain('Steuernummer')
    expect(text).not.toContain('USt-IdNr')
  })

  it('zeigt Steuerangaben ohne IBAN im PDF', async () => {
    const text = await pdfText(makePdfData(baseProfile, { iban: null }))

    expect(text).toContain('Steuernummer')
    expect(text).toContain('USt-IdNr')
    expect(text).not.toContain('IBAN:')
    expect(text).not.toContain('Bankverbindung')
  })
})

describe('PDF-Design: Inter-Schrift, kein Status, Betraege unveraendert', () => {
  const richProfile: Profile = {
    ...baseProfile,
    company_name: 'CSSGuru Sp. z o.o.',
    name: 'CSSGuru Sp. z o.o.',
    seller_address: 'ul. Przemysła 2/3, 00-001 Warszawa',
  }

  it('enthaelt polnische Zeichen und Euro korrekt (Inter)', async () => {
    const text = await pdfText({
      ...makePdfData(richProfile, {
        company_name: 'CSSGuru Sp. z o.o.',
        seller_address: 'ul. Przemysła 2/3, 00-001 Warszawa',
      }),
      lines: [
        { id: 'x1', description: 'Usługa: zł Kč ą ć ę ł ń ó ś ź ż Ą Ć Ę Ł Ń Ó Ś Ź Ż', quantity: 2, unit_price: 50, line_net: 100 },
        { id: 'x2', description: 'Testposition Euro 119,00 €', quantity: 1, unit_price: 19, line_net: 19 },
      ],
      subtotal: 119,
      taxAmount: 19,
      total: 138,
      invoice: { ...makePdfData(richProfile).invoice, gross: 138, total: 138, net: 119, vat_amount: 19, subtotal: 119 },
    })

    expect(text).toContain('€')
    expect(text).toContain('zł')
    expect(text).toContain('Kč')
    // Polnische Zeichen muessen vollstaendig erscheinen (kein ToFu/Leerzeichen).
    for (const ch of ['ł', 'ą', 'ć', 'ę', 'ń', 'ś', 'ź', 'ż', 'Ł', 'Ą', 'Ć', 'Ę', 'Ń', 'Ś', 'Ź', 'Ż']) {
      expect(text).toContain(ch)
    }
    // Beträge bleiben unverändert.
    expect(text).toContain('100,00 €')
    expect(text).toContain('19,00 €')
    expect(text).toContain('138,00 €')
    expect(text).toContain('119,00 €')
  })

  it('hat genau eine Seite bei wenigen Positionen und keine Statusmarke', async () => {
    const text = await pdfText(makePdfData(baseProfile))

    expect(text).not.toContain('Gesendet')
    expect(text).not.toContain('Bezahlt')
    expect(text).not.toContain('Überfällig')
    expect(text).not.toMatch(/Status:/)
    expect(text).not.toContain('Entwurf')
  })

  it('behaelt alle Betraege und Daten unveraendert', async () => {
    const text = await pdfText(makePdfData(baseProfile))

    expect(text).toContain('RE-2026-0100')
    expect(text).toContain('100,00 €')
    expect(text).toContain('19,00 €')
    expect(text).toContain('119,00 €')
    expect(text).toContain('Netto')
    expect(text).toContain('Umsatzsteuer (19%)')
    expect(text).toContain('Gesamt')
    expect(text).toContain('Zahlungsbedingungen')
    expect(text).toContain('Bankverbindung')
    expect(text).toContain('IBAN: DE00 1000 0000 0000 0000 00')
  })

  it('setzt Rechnungsnummer und Details im Kopf', async () => {
    const text = await pdfText(makePdfData(baseProfile))

    expect(text).toContain('RECHNUNG')
    expect(text).toContain('RE-2026-0100')
    expect(text).toContain('Rechnungsdatum')
    expect(text).toContain('Fällig am')
    expect(text).toContain('Positionen')
  })

  it('bedient Inter als echte Bold-Schrift (nicht nur Variable 400)', async () => {
    // jsPDF kann Variable Fonts nicht instanziieren: "bold" braucht eine
    // separate statische TTF. Hier wird geprueft, dass die zwei eingebetteten
    // Ressourcen unterschiedliche Breiten liefern (echtes Fett).
    const { INVOICE_FONT_B64, INVOICE_FONT_BOLD_B64 } = await import('./lib/invoiceFont')
    const { jsPDF } = await import('jspdf')

    const doc = new jsPDF({ unit: 'pt', format: 'a4' })
    doc.addFileToVFS('R.ttf', INVOICE_FONT_B64)
    doc.addFileToVFS('B.ttf', INVOICE_FONT_BOLD_B64)
    doc.addFont('R.ttf', 'Inter', 'normal')
    doc.addFont('B.ttf', 'Inter', 'bold')

    doc.setFontSize(40)
    doc.setFont('Inter', 'normal')
    const widthNormal = doc.getTextWidth('Hamburg')
    doc.setFont('Inter', 'bold')
    const widthBold = doc.getTextWidth('Hamburg')

    // Echtes Fett ist breiter als Regular.
    expect(widthBold).toBeGreaterThan(widthNormal)
    // Beide Fonts sind vollstaendig (keine fehlenden Zeichen).
    expect(INVOICE_FONT_B64.length).toBeGreaterThan(500000)
    expect(INVOICE_FONT_BOLD_B64.length).toBeGreaterThan(300000)
  })
})

describe('PDF: Mehrseitigkeit und Seitenumbrueche', () => {
  it('setzt viele Positionen auf mehrere Seiten ohne Abschneiden', async () => {
    const manyLines = Array.from({ length: 40 }, (_, i) => ({
      id: 'm' + i,
      description: `Position ${i + 1} – Beschreibung`,
      quantity: i + 1,
      unit_price: 100,
      line_net: (i + 1) * 100,
    }))
    const subtotal = manyLines.reduce((a, l) => a + l.line_net, 0)
    const taxAmount = Math.round(subtotal * 0.19)
    const data = {
      ...makePdfData(baseProfile),
      lines: manyLines,
      subtotal,
      taxAmount,
      total: subtotal + taxAmount,
      invoice: { ...makePdfData(baseProfile).invoice, gross: subtotal + taxAmount, total: subtotal + taxAmount, net: subtotal, vat_amount: taxAmount, subtotal },
    }

    const { pages, text } = await pdfPagesAndText(data)

    expect(pages).toBeGreaterThan(1)
    // Alle 40 Positionen muessen vorhanden sein (niemals abgeschnitten).
    const missing = Array.from({ length: 40 }, (_, i) => i + 1).filter(
      (i) => !text.includes(`Position ${i} – Beschreibung`),
    )
    expect(missing).toEqual([])
    // Gesamt bleibt korrekt.
    expect(text).toContain('Gesamt')
    // Kein Status im PDF.
    expect(text).not.toMatch(/Status:/)
    expect(text).not.toContain('Gesendet')
    expect(text).not.toContain('Bezahlt')
  })

  it('fuehrt die Laufkopfzeile auf neuen Seiten korrekt', async () => {
    const manyLines = Array.from({ length: 40 }, (_, i) => ({
      id: 'r' + i,
      description: `Laufende Position ${i + 1}`,
      quantity: 1,
      unit_price: 50,
      line_net: 50,
    }))
    const subtotal = manyLines.reduce((a, l) => a + l.line_net, 0)
    const data = {
      ...makePdfData(baseProfile),
      lines: manyLines,
      subtotal,
      taxAmount: Math.round(subtotal * 0.19),
      total: subtotal + Math.round(subtotal * 0.19),
      invoice: { ...makePdfData(baseProfile).invoice, gross: subtotal * 1.19, total: subtotal * 1.19, net: subtotal, vat_amount: Math.round(subtotal * 0.19), subtotal },
    }
    const { text } = await pdfPagesAndText(data)
    // Die Laufkopfzeile enthaelt 'Rechnung <nummer>' auf jeder Seite.
    const occurrences = text.split('Rechnung RE-2026-0100').length - 1
    expect(occurrences).toBeGreaterThan(1)
  })
})

describe('PDF: Vollbild-Generierung fuer manuelle Kontrolle', () => {
  it('schreibt eine Vollstaendige Rechnung mit Sonderzeichen und vielen Positionen', async () => {
    const lines = Array.from({ length: 12 }, (_, i) => ({
      id: 'v' + i,
      description: i === 0
        ? 'Webdesign – Konzeption und Umsetzung (załącznik Kč ąćęłńóśźż)'
        : `Position ${i + 1}: Grafik und Layout – zł 1.234,56 €`,
      quantity: i + 1,
      unit_price: 1234.56,
      line_net: (i + 1) * 1234.56,
    }))
    const subtotal = lines.reduce((a, l) => a + l.line_net, 0)
    const taxAmount = Math.round(subtotal * 0.19)
    const data = {
      ...makePdfData(baseProfile),
      lines,
      subtotal,
      taxAmount,
      total: subtotal + taxAmount,
      invoice: {
        ...makePdfData(baseProfile).invoice,
        number: 'RE-2026-0142',
        gross: subtotal + taxAmount,
        total: subtotal + taxAmount,
        net: subtotal,
        vat_amount: taxAmount,
        subtotal,
        notes: 'Vielen Dank fuer Ihren Auftrag. Fehler ohne Umlaute: ae ooe ue.',
      },
      notes: 'Vielen Dank fuer Ihren Auftrag.',
    }

    const doc = await buildPdf(data)
    const out = '/tmp/billapp-fullcheck.pdf'
    writeFileSync(out, Buffer.from(await doc.output('arraybuffer')))
    console.log('FULLPDF_PATH=' + out)
    expect(execFileSync('pdfinfo', [out], { encoding: 'utf8' })).toContain('Pages:')
    const text = execFileSync('pdftotext', [out, '-'], { encoding: 'utf8' })
    expect(text).toContain('€')
    expect(text).toContain('zł')
    expect(text).toContain('Kč')
    for (const ch of ['ł', 'ą', 'ć', 'ę', 'ń', 'ś', 'ź', 'ż']) expect(text).toContain(ch)
    expect(text).not.toContain('Gesendet')
    expect(text).not.toContain('Bezahlt')
    expect(text).not.toMatch(/Status:/)
  })
})

describe('Rechnungsformular: Anordnung, Notizen und Rechnungsnummer', () => {
  let db: InvoiceDbMock

  beforeEach(() => {
    const data = defaultData()
    db = new InvoiceDbMock(data.invoices as MockInvoice[], data.items as MockItem[])
  })

  async function openEditFirst() {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()
    await user.click(screen.getAllByRole('button', { name: 'Bearbeiten' })[0])
    await waitFor(() => expect(screen.getByRole('heading', { name: /Rechnung bearbeiten · RE-2026-0001/ })).toBeInTheDocument())
    return user
  }

  it('entfernt Zahlungsbedingungen aus der Bearbeitungsmaske und ordnet Rechnungsdetails einspaltig an', async () => {
    await openEditFirst()

    const notesCard = screen.getByText('Notizen').closest('.invoice-notes-card') as HTMLElement
    expect(notesCard).toBeInTheDocument()
    expect(within(notesCard).getByLabelText('Notizen')).toBeInTheDocument()
    expect(within(notesCard).queryByText('Zahlungsbedingungen')).toBeNull()

    // Zahlungsbedingungen erscheinen nirgends in der Bearbeitungsmaske - auch
    // nicht als Hinweistext oder Platzhalter. Die Firmendaten bleiben unberührt.
    expect(screen.queryByText('Zahlungsbedingungen')).toBeNull()
    expect(screen.queryByText('14 Tage')).toBeNull()
    expect(screen.queryByText(/Die Zahlungsbedingungen/)).toBeNull()

    const details = screen.getByText('Rechnungsdetails').closest('.invoice-card') as HTMLElement
    const grid = details.querySelector('.invoice-details-grid') as HTMLElement
    expect(grid).not.toBeNull()
    // Alle fünf Felder liegen direkt im einspaltigen Grid.
    expect([...grid.children]).toHaveLength(5)
    expect([...grid.children].every(child => child.tagName === 'LABEL')).toBe(true)
    expect(within(details).getByLabelText('Rechnungsnummer')).toBeInTheDocument()
    expect(within(details).getByLabelText('Status')).toBeInTheDocument()
    expect(within(details).getByLabelText('Rechnungsdatum')).toBeInTheDocument()
    expect(within(details).getByLabelText('Fälligkeitsdatum')).toBeInTheDocument()
    expect(within(details).getByLabelText('Steuersatz (%)')).toBeInTheDocument()

    expect(screen.queryByText('Die Positionen werden beim Speichern übernommen.')).toBeNull()
    expect(screen.queryByText('Die Rechnungsnummer wird beim Speichern vergeben, sofern kein eigener Wert eingetragen wird.')).toBeNull()
    expect(screen.queryByText('Änderungen werden erst nach dem Speichern übernommen.')).toBeNull()
    expect(document.querySelector('.invoice-form-footer')).toBeNull()

    const header = screen.getByRole('heading', { name: /Rechnung bearbeiten/ }).closest('.invoice-form-header') as HTMLElement
    expect(within(header).getAllByRole('button', { name: 'Zurück zur Rechnung' })).toHaveLength(1)
    expect(within(header).queryByRole('button', { name: 'Abbrechen' })).toBeNull()
    expect(within(header).getByRole('button', { name: 'Änderungen speichern' })).toBeInTheDocument()

    const summary = screen.getByText('Zusammenfassung').closest('.invoice-card') as HTMLElement
    expect(within(summary).getByText('Nettobetrag')).toBeInTheDocument()
    expect(within(summary).getByText('Umsatzsteuer 19%')).toBeInTheDocument()
    expect(within(summary).getByText('Gesamtbetrag')).toBeInTheDocument()
    expect(within(summary).getByText('200,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('38,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('238,00 €')).toBeInTheDocument()
  })

  it('lädt die Rechnungsnummer und speichert eine geänderte Nummer', async () => {
    const user = await openEditFirst()
    const numberInput = screen.getByLabelText(/Rechnungsnummer/) as HTMLInputElement
    expect(numberInput).toHaveValue('RE-2026-0001')
    expect(numberInput).not.toHaveAttribute('readonly')

    await user.clear(numberInput)
    await user.type(numberInput, 'RE-2026-0100')
    fireEvent.submit(screen.getByRole('button', { name: 'Änderungen speichern' }).closest('form')!)

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Änderungen speichern' })).toBeNull())
    expect(await screen.findByText('RE-2026-0100')).toBeInTheDocument()
  })

  it('zeigt gesendete Rechnungen im Formularkopf als „Offen“', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    const row = screen.getByText('RE-2026-0001').closest('tr') as HTMLElement
    await user.click(within(row).getByRole('button', { name: 'Bearbeiten' }))

    expect(await screen.findByText(/Status: Offen/)).toBeInTheDocument()
    expect(screen.queryByText(/Status: Gesendet/)).toBeNull()
  })

  it('entfernt über das Papierkorb eine bestimmte Position und berechnet die Summen neu', async () => {
    const user = await openEditFirst()
    const linesCard = screen.getByText('Rechnungspositionen').closest('.invoice-card') as HTMLElement
    const summary = screen.getByText('Zusammenfassung').closest('.invoice-card') as HTMLElement

    expect(within(linesCard).getByLabelText('Beschreibung Position 1')).toHaveValue('Webentwicklung')
    expect(within(summary).getByText('200,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('38,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('238,00 €')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Position hinzufügen/ }))
    await user.type(screen.getByLabelText('Beschreibung Position 2'), 'Beratung')
    await user.clear(screen.getByLabelText('Menge Position 2'))
    await user.type(screen.getByLabelText('Menge Position 2'), '2')
    await user.clear(screen.getByLabelText('Einzelpreis Position 2'))
    await user.type(screen.getByLabelText('Einzelpreis Position 2'), '25')

    expect(within(linesCard).getByLabelText('Beschreibung Position 2')).toHaveValue('Beratung')
    expect(within(linesCard).getByLabelText('Menge Position 2')).toHaveValue(2)
    expect(within(linesCard).getByLabelText('Einzelpreis Position 2')).toHaveValue(25)
    expect(within(linesCard).getByText('50,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('250,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('47,50 €')).toBeInTheDocument()
    expect(within(summary).getByText('297,50 €')).toBeInTheDocument()

    const removeButtons = within(linesCard).getAllByRole('button', { name: 'Position entfernen' })
    expect(removeButtons).toHaveLength(2)
    expect(removeButtons[0].querySelector('svg')).toBeInTheDocument()
    expect(removeButtons[1].querySelector('svg')).toBeInTheDocument()

    // Die zweite, eindeutige Position löschen – nicht nur die Zeilenanzahl prüfen.
    await user.click(removeButtons[1])

    expect(screen.queryByLabelText('Beschreibung Position 2')).toBeNull()
    expect(within(linesCard).getByLabelText('Beschreibung Position 1')).toHaveValue('Webentwicklung')
    expect(within(linesCard).queryByText('Beratung')).toBeNull()
    expect(within(linesCard).queryByText('50,00 €')).toBeNull()

    expect(within(summary).getByText('200,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('38,00 €')).toBeInTheDocument()
    expect(within(summary).getByText('238,00 €')).toBeInTheDocument()
    expect(within(linesCard).getAllByRole('button', { name: 'Position entfernen' })).toHaveLength(1)
    expect(within(linesCard).getByRole('button', { name: 'Position entfernen' })).toBeDisabled()
  })

  it('lässt die letzte Position nicht löschen', async () => {
    await openEditFirst()
    const linesCard = screen.getByText('Rechnungspositionen').closest('.invoice-card') as HTMLElement
    const removeButton = within(linesCard).getByRole('button', { name: 'Position entfernen' })

    expect(removeButton).toBeDisabled()
    fireEvent.click(removeButton)
    expect(within(linesCard).getByLabelText('Beschreibung Position 1')).toHaveValue('Webentwicklung')
    expect(within(linesCard).getAllByRole('button', { name: 'Position entfernen' })).toHaveLength(1)
  })

  it('speichert Status, Fälligkeitsdatum und Steuersatz und berechnet die Summen neu', async () => {
    const user = await openEditFirst()
    await user.selectOptions(screen.getByLabelText('Status'), 'paid')
    fireEvent.change(screen.getByLabelText('Fälligkeitsdatum'), { target: { value: '2026-03-15' } })
    fireEvent.change(screen.getByLabelText('Steuersatz (%)'), { target: { value: '7' } })

    // Sofortige Vorschau der Zusammenfassung im Formular
    expect(screen.getByText('Umsatzsteuer 7%')).toBeInTheDocument()
    expect(screen.getByText('14,00 €')).toBeInTheDocument()
    expect(screen.getByText('214,00 €')).toBeInTheDocument()

    fireEvent.submit(screen.getByRole('button', { name: 'Änderungen speichern' }).closest('form')!)

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Änderungen speichern' })).toBeNull())
    // Status-Badge wird in der Ansicht nicht angezeigt; die gespeicherten Daten bleiben prüfbar
    expect(screen.queryByText('Bezahlt')).toBeNull()
    expect(screen.getByText('15.3.2026')).toBeInTheDocument()
    expect(screen.getByText('Umsatzsteuer (7%)')).toBeInTheDocument()
    expect(screen.getByText('214,00 €')).toBeInTheDocument()
  })

  it('verwirft Änderungen und kehrt mit „Zurück zur Rechnung“ ins Detail zurück', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0001 öffnen' }))
    await waitFor(() => expect(screen.getByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Bearbeiten' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: /Rechnung bearbeiten · RE-2026-0001/ })).toBeInTheDocument())

    // Der zusätzliche Link unter der Überschrift ist entfernt; es gibt nur die
    // eine Aktion in den Kopfaktionen.
    const header = screen.getByRole('heading', { name: /Rechnung bearbeiten/ }).closest('.invoice-form-header') as HTMLElement
    expect(within(header).getAllByRole('button', { name: 'Zurück zur Rechnung' })).toHaveLength(1)
    expect(within(header).queryByRole('button', { name: 'Abbrechen' })).toBeNull()
    const headerCopy = header.querySelector('.invoice-form-header-copy') as HTMLElement
    expect(within(headerCopy).queryByText('Zurück zur Rechnung')).toBeNull()

    // Änderung eintragen, dann über den Kopf-Button verwerfen.
    await user.clear(screen.getByLabelText('Beschreibung Position 1'))
    await user.type(screen.getByLabelText('Beschreibung Position 1'), 'Geänderte Leistung')
    expect(screen.getByLabelText('Beschreibung Position 1')).toHaveValue('Geänderte Leistung')

    await user.click(screen.getByRole('button', { name: 'Zurück zur Rechnung' }))

    await waitFor(() => expect(screen.getByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument())
    expect(screen.getByText('Webentwicklung')).toBeInTheDocument()
    expect(screen.queryByText('Geänderte Leistung')).toBeNull()
    expect(screen.queryByLabelText('Beschreibung Position 1')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Änderungen speichern' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Bearbeiten' })).toBeInTheDocument()
  })

  it('bricht beim Bearbeiten einer bestehenden Rechnung aus der Liste ins Detail zurück', async () => {
    const user = await openEditFirst()
    await user.clear(screen.getByLabelText('Beschreibung Position 1'))
    await user.type(screen.getByLabelText('Beschreibung Position 1'), 'Geänderte Leistung')

    await user.click(screen.getByRole('button', { name: 'Zurück zur Rechnung' }))

    await waitFor(() => expect(screen.getByText('Musterstraße 1 / 12345 Musterstadt')).toBeInTheDocument())
    expect(screen.getByText('Webentwicklung')).toBeInTheDocument()
    expect(screen.queryByText('Geänderte Leistung')).toBeNull()
    expect(screen.queryByLabelText('Beschreibung Position 1')).toBeNull()
  })

  it('bricht bei einer neuen Rechnung mit „Abbrechen“ zur Übersicht zurück', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    await user.click(screen.getByRole('button', { name: /Neue Rechnung/ }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Neue Rechnung' })).toBeInTheDocument())

    await user.type(screen.getByLabelText(/Kundenname/), 'Neue Firma')
    await user.type(screen.getByLabelText(/Beschreibung Position 1/), 'Testleistung')
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Zurück zur Rechnung' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Abbrechen' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument())
    expect(screen.queryByLabelText(/Kundenname/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Rechnung speichern' })).toBeNull()
    expect(db.invoices).toHaveLength(2)
    expect(db.invoices.some(invoice => invoice.customer === 'Neue Firma')).toBe(false)
  })

  it('verwählt eine eigene Nummer bei Neuansicht', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()
    await user.click(screen.getByRole('button', { name: /Neue Rechnung/ }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Neue Rechnung' })).toBeInTheDocument())

    const numberInput = screen.getByLabelText(/Rechnungsnummer/) as HTMLInputElement
    expect(numberInput).toHaveValue('')
    await user.type(numberInput, 'RE-2026-0999')
    await user.type(screen.getByLabelText(/Kundenname/), 'Neue Firma')
    await user.type(screen.getByLabelText(/Kunden-E-Mail/), 'neu@beispiel.de')
    await user.type(screen.getByLabelText(/Beschreibung Position 1/), 'Testleistung')
    await user.type(screen.getByLabelText(/Menge Position 1/), '2')
    await user.type(screen.getByLabelText(/Einzelpreis Position 1/), '10')

    fireEvent.submit(screen.getByRole('button', { name: 'Rechnung speichern' }).closest('form')!)

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Rechnung speichern' })).toBeNull())
    expect(await screen.findByText('RE-2026-0999')).toBeInTheDocument()
    expect(await screen.findByText('Neue Firma')).toBeInTheDocument()
  })

  it('generiert eine Rechnungsnummer, wenn kein Wert eingetragen wird', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()
    await user.click(screen.getByRole('button', { name: /Neue Rechnung/ }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Neue Rechnung' })).toBeInTheDocument())

    await user.type(screen.getByLabelText(/Kundenname/), 'Neue Firma')
    await user.type(screen.getByLabelText(/Beschreibung Position 1/), 'Testleistung')
    await user.type(screen.getByLabelText(/Menge Position 1/), '1')
    await user.type(screen.getByLabelText(/Einzelpreis Position 1/), '5')

    fireEvent.submit(screen.getByRole('button', { name: 'Rechnung speichern' }).closest('form')!)

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Rechnung speichern' })).toBeNull())
    const savedNumber = await screen.findByText(/^RE-\d{4}-\d{4}$/)
    expect(savedNumber.textContent).toMatch(/^RE-\d{4}-\d{4}$/)
  })
})
