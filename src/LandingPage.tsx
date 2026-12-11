type LandingPageProps = {
  onLogin: () => void
}

function LandingPage({ onLogin }: LandingPageProps) {
  return (
    <div className="landing">
      <header className="landing-header">
        <div className="landing-header-inner">
          <a className="brand" href="#top" aria-label="Billapp Startseite">
            <span className="brand-mark" aria-hidden="true">b</span>
            <span>
              billapp<span className="brand-version">2.0</span>
            </span>
          </a>
        </div>
      </header>

      <main id="top">
        <section className="hero" aria-label="Startseite">
          <div className="hero-inner">
            <span className="hero-badge">100 % KOSTENLOS</span>
            <h1>
              <strong>
                Rechnungen online erstellen.<br />
                <span className="hero-heading-sub">Einfach. Schnell. Kostenlos.</span>
              </strong>
            </h1>
            <p className="hero-text">
              Erstelle professionelle Rechnungen in wenigen Minuten — ohne Papier,
              ohne Aufwand und ohne Kosten.
            </p>
            <div className="hero-actions">
              <button type="button" className="cta-primary" onClick={onLogin}>
                Jetzt anmelden
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-browser-wrap" role="img" aria-label="Beispielansicht des Billapp-Dashboards auf einem Computer">
              <div className="hero-browser-glow" />
              <div className="hero-browser">
                <div className="hero-browser-bar">
                  <i /><i /><i />
                  <span>app.billapp.de</span>
                </div>
                <div className="hero-appbar">
                  <strong><i />billapp</strong>
                  <span />
                </div>
                <div className="hero-dashboard">
                  <aside className="hero-sidebar">
                    <small>ARBEITSBEREICH</small>
                    <span className="active">▦ &nbsp; Übersicht</span>
                    <span>▤ &nbsp; Rechnungen</span>
                    <span>♙ &nbsp; Kunden</span>
                    <span>⚙ &nbsp; Firmendaten</span>
                  </aside>
                  <div className="hero-dashboard-main">
                    <div className="hero-dashboard-heading">
                      <strong>Übersicht</strong>
                      <small>Dein Rechnungsbereich</small>
                    </div>
                    <div className="hero-metrics">
                      <div><small>Umsatz gesamt</small><strong>4.392 €</strong><em>↑ Dieser Monat</em></div>
                      <div><small>Offen</small><strong>2.144 €</strong><small>2 Rechnungen</small></div>
                      <div><small>Bezahlt</small><strong>8.640 €</strong><small>Alle Zeiten</small></div>
                    </div>
                    <div className="hero-invoices">
                      <div className="hero-invoices-heading"><strong>Letzte Rechnungen</strong><span>Alle anzeigen →</span></div>
                      <div className="hero-invoice-row"><b>RE-2026-0142</b><span>Muster GmbH</span><b>1.248 €</b><i>Bezahlt</i></div>
                      <div className="hero-invoice-row"><b>RE-2026-0143</b><span>Muster GmbH</span><b>896 €</b><i className="open">Offen</i></div>
                      <div className="hero-invoice-row"><b>RE-2026-0144</b><span>Beispiel KG</span><b>1.248 €</b><i className="open">Offen</i></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>


        <section className="features">
          <div className="features-inner">
            <div className="features-copy">
              <span className="eyebrow">Funktionen</span>
              <h2>Alles für deine Rechnungen in einer App</h2>

              <p>
                Von der ersten Entwurf bis zur gesetzten Rechnung bleibt jeder
                Schritt übersichtlich. Kein Zettelkram, kein Umweg über andere Tools.
              </p>
              <ul className="feature-list">
                <li>Rechnung in wenigen Schritten anlegen</li>
                <li>Kunden und Positionen übernehmen</li>
                <li>PDF-Export und Versand direkt aus Billapp</li>
                <li>Alle Daten übersichtlich gebündelt</li>
              </ul>
            </div>

            <div className="feature-mockup" aria-label="Ausschnitt der Billapp-Oberfläche">
              <div className="fmu-bar">
                <i className="fmu-dot" aria-hidden="true" />
                <span className="fmu-title">Rechnungen</span>
                <span className="fmu-pill">3 offen</span>
              </div>

              <div className="fmu-row fmu-row-draft">
                <i className="fmu-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M12 7v10M7 12h10" /></svg>
                </i>
                <span className="fmu-row-main">
                  <strong>Rechnung #2024-0142</strong>
                  <span>Muster GmbH · 09.12.2026</span>
                </span>
                <span className="fmu-amount">1.248,00 €</span>
                <span className="fmu-status fmu-status-draft">Entwurf</span>
              </div>

              <div className="fmu-row fmu-row-invoice">
                <i className="fmu-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></svg>
                </i>
                <span className="fmu-row-main">
                  <strong>Rechnung #2024-0143</strong>
                  <span>Muster GmbH · 12.12.2026</span>
                </span>
                <span className="fmu-amount">896,00 €</span>
                <span className="fmu-status fmu-status-invoice">Rechnung</span>
              </div>

              <div className="fmu-row fmu-row-paid">
                <i className="fmu-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5" /></svg>
                </i>
                <span className="fmu-row-main">
                  <strong>Rechnung #2024-0141</strong>
                  <span>Muster GmbH · 28.11.2026</span>
                </span>
                <span className="fmu-amount">1.248,00 €</span>
                <span className="fmu-status fmu-status-paid">Bezahlt</span>
              </div>

              <div className="fmu-foot">
                <span>Summe offen</span>
                <strong>2.144,00 €</strong>
              </div>
            </div>
          </div>
        </section>
      </main>


      <footer className="landing-footer">
        <div className="landing-footer-inner">
          <nav aria-label="Rechtliches" className="landing-footer-nav">
            <a href="/impressum">Impressum</a>
            <a href="/datenschutz">Datenschutz</a>
          </nav>
          <p className="footer-bottom">© {new Date().getFullYear()} Billapp 2.0</p>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage