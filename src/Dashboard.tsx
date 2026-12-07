import { useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import Settings from './Settings'
import InvoiceManager from './InvoiceManager'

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

const navigation = [
  { label: 'Übersicht', icon: '▦' },
  { label: 'Rechnungen', icon: '▤' },
  { label: 'Kunden', icon: '♙' },
  { label: 'Produkte', icon: '◇' },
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

function Dashboard({ userEmail, userId, supabase, onSignOut }: DashboardProps) {
  const [active, setActive] = useState('Übersicht')
  const [query, setQuery] = useState('')
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [customerCount, setCustomerCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

  const invoiceVolume = invoices.reduce((sum, invoice) => sum + invoice.gross, 0)
  const paidAmount = invoices.filter((invoice) => invoice.status === 'paid').reduce((sum, invoice) => sum + invoice.gross, 0)
  const openAmount = invoices.filter((invoice) => invoice.status !== 'paid').reduce((sum, invoice) => sum + invoice.gross, 0)
  const currency = invoices[0]?.currency ?? 'EUR'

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
              onClick={() => setActive(item.label)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button className={`nav-item ${active === 'Einstellungen' ? 'active' : ''}`} onClick={() => setActive('Einstellungen')}>
            <span className="nav-icon">⚙</span>
            Einstellungen
          </button>
          <div className="profile">
            <div className="avatar">{userEmail.slice(0, 1).toUpperCase()}</div>
            <div className="profile-details"><strong>Mein Konto</strong><span>{userEmail}</span></div>
            <button className="signout-button" onClick={onSignOut}>Abmelden</button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">Arbeitsbereich <span>/</span> {active}</div>
          <div className="topbar-actions">
            <span className="demo-pill"><i /> ECHTE DATEN</span>
            <div className="avatar small">{userEmail.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>

        <div className="page-content">
          {active === 'Einstellungen' ? <Settings userId={userId} userEmail={userEmail} supabase={supabase} /> : active === 'Rechnungen' || active === 'Neue Rechnung' ? <InvoiceManager userId={userId} supabase={supabase} startNew={active === 'Neue Rechnung'} onBack={() => setActive('Übersicht')} /> : <>
          <section className="welcome-row">
            <div>
              <p className="eyebrow">BILLAPP 2.0 · DEIN ARBEITSBEREICH</p>
              <h1>{active === 'Übersicht' ? 'Willkommen 👋' : active}</h1>
              <p className="subheading">
                {active === 'Übersicht'
                  ? 'Hier siehst du deine Rechnungen und Kunden aus deinem Billapp-Konto.'
                  : `Der Bereich ${active.toLowerCase()} wird als Nächstes eingerichtet.`}
              </p>
            </div>
            <button className="primary-button" onClick={() => setActive('Neue Rechnung')}>
              <span>＋</span> Neue Rechnung
            </button>
          </section>

          {error && <div className="auth-alert error" role="alert">Datenbankfehler: {error}</div>}

          <section className="stats-grid" aria-label="Kennzahlen">
            <article className="stat-card">
              <div className="stat-top"><span>Rechnungsvolumen</span><span className="stat-icon purple">↗</span></div>
              <strong>{loading ? '…' : currencyFormat(invoiceVolume, currency)}</strong>
              <div className="stat-foot">Summe der letzten 10 Rechnungen</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Offen</span><span className="stat-icon amber">◷</span></div>
              <strong>{loading ? '…' : currencyFormat(openAmount, currency)}</strong>
              <div className="stat-foot">Noch nicht als bezahlt markiert</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Bezahlt</span><span className="stat-icon green">✓</span></div>
              <strong>{loading ? '…' : currencyFormat(paidAmount, currency)}</strong>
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
              <button className="text-button" onClick={() => setActive('Rechnungen')}>Alle Rechnungen <span>→</span></button>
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
                      <td className="invoice-number">{invoice.number}</td>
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
