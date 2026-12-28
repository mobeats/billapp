import { useCallback, useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import Settings from './Settings'
import InvoiceManager from './InvoiceManager'
import Customers from './Customers'

type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue'
type Invoice = {
  id: string
  number: string
  customer: string
  date: string
  gross: number
  status: InvoiceStatus
  currency: string
}

type NavigationIconName = 'overview' | 'receipt' | 'users' | 'package' | 'building'

function NavigationIcon({ name }: { name: NavigationIconName }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" style={{ transform: "translateY(2px)" }} {...common}>
      {name === 'overview' && <><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="7" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /><rect x="13.5" y="13.5" width="7" height="7" rx="1" /></>}
      {name === 'receipt' && <><path d="M6 3.5h12v17l-2.5-1.7-3.5 1.7-3.5-1.7L6 20.5z" /><path d="M9 8h6M9 12h6M9 16h3" /></>}
      {name === 'users' && <><path d="M16 20v-1.5a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4V20" /><circle cx="10" cy="7.5" r="3.5" /><path d="M16 4.3a3.5 3.5 0 0 1 0 6.7M20 20v-1.5a4 4 0 0 0-2.8-3.8" /></>}
      {name === 'package' && <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12.1V21M8 5.2l8 4.5" /></>}
      {name === 'building' && <><path d="M3.5 20.5h17M5 20.5V6.5l7-3 7 3v14" /><path d="M9 9h1M14 9h1M9 13h1M14 13h1M10 20.5v-4h4v4" /></>}
    </svg>
  )
}

const navigation: { label: string; icon: NavigationIconName }[] = [
  { label: 'Übersicht', icon: 'overview' },
  { label: 'Rechnungen', icon: 'receipt' },
  { label: 'Kunden', icon: 'users' },
  { label: 'Produkte', icon: 'package' },
  { label: 'Firmendaten', icon: 'building' },
]

type DashboardProps = {
  userEmail: string
  userId: string
  supabase: SupabaseClient
  onSignOut: () => void
}

const currencyFormat = (amount: number, currency = 'EUR') =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(amount)

const dateFormat = (value: string) => {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('de-DE').format(date)
}

const statusLabel: Record<InvoiceStatus, string> = {
  draft: 'Entwurf',
  sent: 'Offen',
  paid: 'Bezahlt',
  overdue: 'Überfällig',
}

function ProdukteComingSoon() {
  return (
    <div className="coming-soon" role="status">
      <div className="coming-soon-icon" aria-hidden="true">◇</div>
      <p className="eyebrow">BILLAPP 2.0 · KÜNFTIGE FUNKTION</p>
      <h2>Bald verfügbar</h2>
      <p>Wir arbeiten daran, diesen Bereich für dich bereitzustellen. Schau bald wieder vorbei!</p>
    </div>
  )
}

function Dashboard({ userEmail, userId, supabase, onSignOut }: DashboardProps) {
  const [active, setActive] = useState('Übersicht')
  const [query, setQuery] = useState('')
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customerCount, setCustomerCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [openingInvoiceId, setOpeningInvoiceId] = useState<string | null>(null)
  // Ändert sich dieser Wert, wird die Rechnungen-Komponente neu aufgebaut und
  // zeigt die Liste (nicht eine eventuell offene Detailansicht).
  const [invoiceNavKey, setInvoiceNavKey] = useState(0)

  // Rechnungsnummer auf der Übersicht öffnet die vorhandene Rechnungsansicht
  // (InvoiceManager) über initialInvoiceId – nicht eine eigene Duplikat-Ansicht.
  const openInvoiceFromOverview = useCallback((invoiceId: string) => {
    setOpeningInvoiceId(invoiceId)
    setActive('Rechnungen')
  }, [])

  const showAllInvoices = useCallback(() => {
    setOpeningInvoiceId(null)
    setInvoiceNavKey(current => current + 1)
    setActive('Rechnungen')
  }, [])

  const showNewInvoice = useCallback(() => {
    setOpeningInvoiceId(null)
    setActive('Neue Rechnung')
  }, [])

  const clearOpeningInvoice = useCallback(() => setOpeningInvoiceId(null), [])

  useEffect(() => {
    let activeRequest = true

    async function loadDashboard() {
      setLoading(true)
      setError('')

      const [invoiceResult, customerResult] = await Promise.all([
        supabase
          .from('invoices')
          .select('id, number, customer, date, gross, status, currency')
          .eq('user_id', userId)
          .order('date', { ascending: false })
          .limit(10),
        supabase
          .from('customers')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', userId),
      ])

      if (!activeRequest) return

      if (invoiceResult.error || customerResult.error) {
        setError(invoiceResult.error?.message ?? customerResult.error?.message ?? 'Die Daten konnten nicht geladen werden.')
      } else {
        setInvoices((invoiceResult.data ?? []).map((invoice) => ({
          ...invoice,
          gross: Number(invoice.gross ?? 0),
          currency: invoice.currency || 'EUR',
        })) as Invoice[])
        setCustomerCount(customerResult.count ?? 0)
      }

      setLoading(false)
    }

    void loadDashboard()
    return () => { activeRequest = false }
  }, [supabase, userId])

  const filteredInvoices = useMemo(() => invoices.filter((invoice) =>
    [invoice.number, invoice.customer, statusLabel[invoice.status]].join(' ').toLowerCase().includes(query.toLowerCase()),
  ), [invoices, query])

  // Summen werden pro Währung getrennt gebildet – ohne Umrechnung (Auftrag).
  const totals = (list: typeof invoices) => {
    const byCurrency = new Map<string, number>()
    for (const invoice of list) {
      const code = invoice.currency || 'EUR'
      byCurrency.set(code, (byCurrency.get(code) ?? 0) + invoice.gross)
    }
    return byCurrency
  }
  const volumeByCurrency = totals(invoices)
  const paidByCurrency = totals(invoices.filter((invoice) => invoice.status === 'paid'))
  const openByCurrency = totals(invoices.filter((invoice) => invoice.status !== 'paid'))
  const sumString = (byCurrency: Map<string, number>) =>
    Array.from(byCurrency.entries())
      .map(([code, amount]) => currencyFormat(amount, code))
      .join(' + ')

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setActive('Übersicht') }}>
          <span className="brand-mark">b</span>
          <span>billapp<span className="brand-version">2.0</span></span>
        </a>
        <div className="workspace-label">ARBEITSBEREICH</div>
        <nav className="nav-list" aria-label="Hauptnavigation">
          {navigation.map((item) => (
            <button
              className={`nav-item ${active === item.label ? 'active' : ''}`}
              key={item.label}
              onClick={() => {
                if (item.label === 'Rechnungen') showAllInvoices()
                else setActive(item.label)
              }}
            >
              <span className="nav-icon"><NavigationIcon name={item.icon} /></span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button type="button" className="signout-button" onClick={onSignOut} aria-label="Abmelden">
            <span className="nav-icon" aria-hidden="true">⎋</span>
            Abmelden
          </button>
        </div>
      </aside>

      <main className="main-content">
        <div className="page-content">
          {active === 'Firmendaten' ? <Settings userId={userId} userEmail={userEmail} supabase={supabase} /> : active === 'Kunden' ? <Customers userId={userId} supabase={supabase} /> : active === 'Produkte' ? <ProdukteComingSoon /> : active === 'Rechnungen' || active === 'Neue Rechnung' ? <InvoiceManager key={invoiceNavKey} userId={userId} supabase={supabase} startNew={active === 'Neue Rechnung'} initialInvoiceId={openingInvoiceId ?? undefined} onBack={() => { setOpeningInvoiceId(null); setActive('Übersicht') }} onInitialInvoiceHandled={clearOpeningInvoice} /> : <>
          <section className="welcome-row">
            <div>
              <h1>{active === 'Übersicht' ? 'Willkommen' : active}</h1>
              <p className="subheading">
                {active === 'Übersicht'
                  ? 'Hier siehst du deine Rechnungen und Kunden aus deinem Billapp-Konto.'
                  : `Der Bereich ${active.toLowerCase()} wird als Nächstes eingerichtet.`}
              </p>
            </div>
            <button className="primary-button" onClick={showNewInvoice}>
              <span>＋</span> Neue Rechnung
            </button>
          </section>

          {error && <div className="auth-alert error" role="alert">Datenbankfehler: {error}</div>}

          <section className="stats-grid" aria-label="Kennzahlen">
            <article className="stat-card">
              <div className="stat-top"><span>Rechnungsvolumen</span><span className="stat-icon purple">↗</span></div>
              <strong>{loading ? '…' : sumString(volumeByCurrency)}</strong>
              <div className="stat-foot">Summe der letzten 10 Rechnungen</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Offen</span><span className="stat-icon amber">◷</span></div>
              <strong>{loading ? '…' : sumString(openByCurrency)}</strong>
              <div className="stat-foot">Noch nicht als bezahlt markiert</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Bezahlt</span><span className="stat-icon green">✓</span></div>
              <strong>{loading ? '…' : sumString(paidByCurrency)}</strong>
              <div className="stat-foot">Als bezahlt markierte Rechnungen</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Kunden</span><span className="stat-icon blue">♙</span></div>
              <strong>{loading ? '…' : customerCount}</strong>
              <div className="stat-foot">Gespeicherte Kunden</div>
            </article>
          </section>

          <section className="content-card">
            <div className="card-heading">
              <div><h2>Letzte Rechnungen</h2><p>Deine Rechnungen aus der Billapp-Datenbank</p></div>
              <button className="text-button" onClick={showAllInvoices}>Alle Rechnungen <span>→</span></button>
            </div>
            <div className="table-toolbar">
              <label className="search-box">
                <span>⌕</span>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechnungen suchen..." />
              </label>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>RECHNUNG</th><th>KUNDE</th><th>DATUM</th><th>BETRAG</th><th>STATUS</th></tr></thead>
                <tbody>
                  {loading && <tr><td className="empty-state" colSpan={5}>Rechnungen werden geladen …</td></tr>}
                  {!loading && !error && filteredInvoices.map((invoice) => (
                    <tr key={invoice.id}>
                      <td className="invoice-number">
                        <a
                          className="invoice-open-button"
                          href={`/rechnung/${invoice.id}`}
                          onClick={(event) => { event.preventDefault(); openInvoiceFromOverview(invoice.id) }}
                          aria-label={`Rechnung ${invoice.number} öffnen`}
                          title="Rechnung öffnen"
                        >
                          {invoice.number}
                        </a>
                      </td>
                      <td>{invoice.customer}</td>
                      <td className="muted-cell">{dateFormat(invoice.date)}</td>
                      <td className="amount-cell">{currencyFormat(invoice.gross, invoice.currency)}</td>
                      <td><span className={`status status-${invoice.status === 'paid' ? 'paid' : invoice.status === 'overdue' ? 'late' : 'open'}`}><i />{statusLabel[invoice.status]}</span></td>
                    </tr>
                  ))}
                  {!loading && !error && filteredInvoices.length === 0 && (
                    <tr><td className="empty-state" colSpan={5}>{query ? 'Keine passenden Rechnungen gefunden.' : 'Noch keine Rechnungen vorhanden. Deine erste Rechnung erscheint hier.'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>{loading ? 'Lade Daten …' : `${filteredInvoices.length} von ${invoices.length} zuletzt geladenen Rechnungen`}</span></div>
          </section>
          <footer className="page-footer"><span>Billapp 2.0</span><span>Einfach. Übersichtlich. Abgerechnet.</span></footer>
          </>}
        </div>
      </main>
    </div>
  )
}

export default Dashboard
