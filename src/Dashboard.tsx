import { useState } from 'react'

type InvoiceStatus = 'Bezahlt' | 'Offen' | 'Überfällig'
type Invoice = {
  number: string
  customer: string
  date: string
  amount: string
  status: InvoiceStatus
}

const invoices: Invoice[] = [
  { number: 'RE-2026-014', customer: 'Nordlicht Studio', date: '06.12.2026', amount: '2.450,00 €', status: 'Offen' },
  { number: 'RE-2026-013', customer: 'Muster & Partner', date: '03.12.2026', amount: '890,00 €', status: 'Bezahlt' },
  { number: 'RE-2026-012', customer: 'Kreativwerk GmbH', date: '28.11.2026', amount: '1.280,00 €', status: 'Überfällig' },
  { number: 'RE-2026-011', customer: 'Atelier West', date: '21.11.2026', amount: '640,00 €', status: 'Bezahlt' },
]

const navigation = [
  { label: 'Übersicht', icon: '▦' },
  { label: 'Rechnungen', icon: '▤' },
  { label: 'Kunden', icon: '♙' },
  { label: 'Produkte', icon: '◇' },
]

type DashboardProps = {
  userEmail: string
  onSignOut: () => void
}

function Dashboard({ userEmail, onSignOut }: DashboardProps) {
  const [active, setActive] = useState('Übersicht')
  const [query, setQuery] = useState('')
  const filteredInvoices = invoices.filter((invoice) =>
    [invoice.number, invoice.customer, invoice.status].join(' ').toLowerCase().includes(query.toLowerCase()),
  )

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
          <button className="nav-item" onClick={() => setActive('Einstellungen')}>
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
            <span className="demo-pill"><i /> DEMO-DATEN</span>
            <div className="avatar small">{userEmail.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">BILLAPP 2.0 · TESTANSICHT</p>
              <h1>{active === 'Übersicht' ? 'Willkommen 👋' : active}</h1>
              <p className="subheading">
                {active === 'Übersicht'
                  ? 'Dein Konto ist angemeldet. Die angezeigten Rechnungen sind noch Beispieldaten.'
                  : `Dein Bereich ${active.toLowerCase()} auf einen Blick.`}
              </p>
            </div>
            <button className="primary-button" onClick={() => setActive('Neue Rechnung')}>
              <span>＋</span> Neue Rechnung
            </button>
          </section>

          <section className="stats-grid" aria-label="Beispiel-Kennzahlen">
            <article className="stat-card">
              <div className="stat-top"><span>Umsatz gesamt</span><span className="stat-icon purple">↗</span></div>
              <strong>12.840,00 €</strong>
              <div className="stat-foot">Beispielwert · keine echten Daten</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Offene Rechnungen</span><span className="stat-icon amber">◷</span></div>
              <strong>3.370,00 €</strong>
              <div className="stat-foot">Beispielwert · keine echten Daten</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Bezahlt</span><span className="stat-icon green">✓</span></div>
              <strong>9.470,00 €</strong>
              <div className="stat-foot">Beispielwert · keine echten Daten</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span>Kunden</span><span className="stat-icon blue">♙</span></div>
              <strong>24</strong>
              <div className="stat-foot">Beispielwert · keine echten Daten</div>
            </article>
          </section>

          <section className="content-card">
            <div className="card-heading">
              <div><h2>Letzte Rechnungen</h2><p>Diese Einträge sind Beispieldaten und gehören nicht zu deinem Konto.</p></div>
              <button className="text-button" onClick={() => setActive('Rechnungen')}>Alle Rechnungen <span>→</span></button>
            </div>
            <div className="table-toolbar">
              <label className="search-box">
                <span>⌕</span>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechnungen suchen..." />
              </label>
              <button className="filter-button">☷ <span>Filter</span></button>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>RECHNUNG</th><th>KUNDE</th><th>DATUM</th><th>BETRAG</th><th>STATUS</th><th /></tr></thead>
                <tbody>
                  {filteredInvoices.map((invoice) => (
                    <tr key={invoice.number}>
                      <td className="invoice-number">{invoice.number}</td>
                      <td>{invoice.customer}</td>
                      <td className="muted-cell">{invoice.date}</td>
                      <td className="amount-cell">{invoice.amount}</td>
                      <td><span className={`status status-${invoice.status === 'Bezahlt' ? 'paid' : invoice.status === 'Offen' ? 'open' : 'late'}`}><i />{invoice.status}</span></td>
                      <td><button className="more-button" aria-label={`Aktionen für ${invoice.number}`}>···</button></td>
                    </tr>
                  ))}
                  {filteredInvoices.length === 0 && <tr><td className="empty-state" colSpan={6}>Keine passenden Rechnungen gefunden.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>Beispielansicht · 4 Einträge</span><span className="pagination"><button disabled>←</button><button className="current-page">1</button><button disabled>→</button></span></div>
          </section>
          <footer className="page-footer"><span>Billapp 2.0</span><span>Einfach. Übersichtlich. Abgerechnet.</span></footer>
        </div>
      </main>
    </div>
  )
}

export default Dashboard
