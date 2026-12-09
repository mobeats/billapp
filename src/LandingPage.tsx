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
            <div className="mockup" role="img" aria-label="Produktmockup: PC-Monitor mit der fiktiven Beispielrechnung in der Billapp-Oberfläche">
              <div className="mockup-laptop">
                <div className="mockup-screen">
                  <div className="mockup-appbar">
                    <span className="mockup-appbrand"><i className="mockup-dot" aria-hidden="true" />billapp</span>
                    <span className="mockup-avatar" aria-hidden="true" />
                  </div>
                  <div className="mockup-body">
                    <div className="mockup-side">
                      <span className="mockup-nav is-active">Übersicht</span>
                      <span className="mockup-nav">Rechnungen</span>
                      <span className="mockup-nav">Kunden</span>
                      <span className="mockup-nav">Firmendaten</span>
                    </div>
                    <div className="mockup-content">
                      <div className="mockup-content-head">
                        <span className="mockup-title">Rechnung #2024-0142</span>
                        <span className="mockup-status mockup-status-paid">
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                          Bezahlt
                        </span>
                      </div>
                      <div className="mockup-client">
                        <strong>Muster GmbH</strong>
                        <span>Musterstraße 12 · 10115 Berlin</span>
                      </div>
                      <table className="mockup-table">
                        <thead>
                          <tr><th>Leistung</th><th className="num">Menge</th><th className="num">Betrag</th></tr>
                        </thead>
                        <tbody>
                          <tr><td>Beratung</td><td className="num">4 h</td><td className="num">480,00 €</td></tr>
                          <tr><td>Umsetzung</td><td className="num">1</td><td className="num">768,00 €</td></tr>
                        </tbody>
                      </table>
                      <div className="mockup-total">
                        <span>Gesamt</span>
                        <strong>1.248,00 €</strong>
                      </div>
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