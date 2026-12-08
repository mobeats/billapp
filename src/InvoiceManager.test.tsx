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
 *   5. Tabellenzeile: nur „Bearbeiten" und „Löschen"
 *   6. Fehler beim Laden einer Rechnung wird verständlich angezeigt
 *   7. Rechnung mit Positionen / ohne Positionen
 *
 * Hinweis: Ladeanzeige und Tabelle sind in der Übersicht absichtlich parallel
 * sichtbar (Zähler im Footer). Daher wird der Ladezustand über die eine
 * Stelle (<div> im Kopfbereich) geprüft, nicht über den Text „Rechnungen
 * werden geladen" inklusive Footer.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createElement } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

import InvoiceManager from './InvoiceManager'
import { InvoiceDbMock, defaultData, type MockInvoice, type MockItem } from './test/mockSupabase'

const USER_ID = 'user-1'

function renderManager(db: InvoiceDbMock) {
  const supabase = { from: (table: string) => db.from(table) } as unknown as SupabaseClient
  return render(createElement(InvoiceManager, { userId: USER_ID, supabase, onBack: vi.fn() }))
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
    expect(screen.getByText(/Rechnungsnummer: RE-2026-0001/)).toBeInTheDocument()
    expect(screen.queryByText(/Rechnung wird geladen/)).toBeNull()
    // Zurück in die Übersicht
    await user.click(screen.getByRole('button', { name: '← Zurück' }))
    expect(await screen.findByRole('heading', { name: 'Rechnungen' })).toBeInTheDocument()
  })

  it('2b. Rechnung mit Positionen: Summen und Steuer', async () => {
    const user = userEvent.setup()
    renderManager(db)
    await expectListLoaded()

    await user.click(screen.getByRole('link', { name: 'Rechnung RE-2026-0002 öffnen' }))

    await waitFor(() => expect(screen.getByText('RECHNUNG')).toBeInTheDocument())
    expect(screen.getByText('Kunde Zwei')).toBeInTheDocument()
    expect(screen.getByText('Beispielweg 5 / 54321 Beispielstadt')).toBeInTheDocument()
    expect(screen.getByText('Beratung')).toBeInTheDocument()
    expect(screen.getAllByText('50,00 €').length).toBeGreaterThan(0)
    expect(screen.getByText('Umsatzsteuer (19%)')).toBeInTheDocument()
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
