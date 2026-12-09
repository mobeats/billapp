import { useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import Dashboard from './Dashboard'
import LandingPage from './LandingPage'
import LoginPage, { RegisterPage } from './LoginPage'
import ImpressumPage from './ImpressumPage'
import DatenschutzPage from './DatenschutzPage'
import { getRoute, navigate } from './router'
import { isSupabaseConfigured, supabase } from './lib/supabase'

function LegalLayout({
  title,
  kicker,
  children,
}: {
  title: string
  kicker: string
  children: React.ReactNode
}) {
  return (
    <div className="legal-page">
      <header className="legal-header">
        <div className="legal-header-inner">
          <a className="brand" href="/" aria-label="Billapp Startseite">
            <span className="brand-mark" aria-hidden="true">b</span>
            <span>
              billapp<span className="brand-version">2.0</span>
            </span>
          </a>
          <nav aria-label="Hauptnavigation" className="legal-nav">
            <a href="/">Startseite</a>
            <a href="/login">Login</a>
            <a href="/registrieren">Registrieren</a>
          </nav>
        </div>
      </header>

      <main className="legal-main">
        <article className="legal-card">
          <a className="legal-back" href="/">← Zurück zur Startseite</a>
          <p className="eyebrow">{kicker}</p>
          <h1>{title}</h1>
          <p className="legal-last-updated">Stand: 9. Dezember 2026</p>
          {children}
        </article>
      </main>

      <footer className="legal-footer">
        <div className="legal-footer-inner">
          <nav aria-label="Rechtliches" className="legal-footer-nav">
            <a href="/impressum">Impressum</a>
            <a href="/datenschutz">Datenschutz</a>
          </nav>
          <p className="footer-bottom">© {new Date().getFullYear()} Billapp 2.0</p>
        </div>
      </footer>
    </div>
  )
}

function NotFoundPage() {
  return (
    <main className="auth-page">
      <section className="auth-card setup-card">
        <div className="brand"><span className="brand-mark">b</span><span>billapp<span className="brand-version">2.0</span></span></div>
        <h1>Seite nicht gefunden</h1>
        <p className="setup-note">Die Adresse existiert nicht. Möglicherweise wurde sie verschoben oder die Verknüpfung ist veraltet.</p>
        <p style={{ marginTop: 20 }}>
          <a className="primary-button" href="/">Zur Startseite</a>
        </p>
      </section>
    </main>
  )
}

function App() {
  const [route, setRoute] = useState(() => getRoute(window.location.pathname))
  const [session, setSession] = useState<Session | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)

  useEffect(() => {
    function onPopState() {
      setRoute(getRoute(window.location.pathname))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    if (!supabase) {
      setCheckingSession(false)
      return
    }

    const client = supabase
    let active = true
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession)
        setCheckingSession(false)
      }
    })

    client.auth.getSession().then(({ data, error }) => {
      if (!active) return
      if (error) console.error('Session konnte nicht geladen werden:', error.message)
      setSession(data.session)
      setCheckingSession(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const titles: Record<string, string> = {
      login: 'Login – Billapp',
      register: 'Registrieren – Billapp',
      impressum: 'Impressum – Billapp',
      datenschutz: 'Datenschutz – Billapp',
      dashboard: 'Dashboard – Billapp',
      'not-found': 'Seite nicht gefunden – Billapp',
      landing: 'Billapp – Kostenlos online Rechnungen erstellen',
    }
    document.title = titles[route.name] ?? 'Billapp'
  }, [route.name])

  const authenticatedSession = session as Session
  const isAuthenticated = Boolean(authenticatedSession)

  useEffect(() => {
    // Keep the URL clean: logged out users on /dashboard go to /login,
    // logged in users on /login or /registrieren go to /dashboard.
    if (checkingSession) return
    if (!isAuthenticated && route.name === 'dashboard') navigate('/login', true)
    else if (isAuthenticated && (route.name === 'login' || route.name === 'register')) navigate('/dashboard', true)
  }, [checkingSession, isAuthenticated, route.name])

  if (!isSupabaseConfigured || !supabase) {
    return (
      <main className="setup-page">
        <section className="setup-card">
          <div className="brand"><span className="brand-mark">b</span><span>billapp<span className="brand-version">2.0</span></span></div>
          <h1>Supabase verbinden</h1>
          <p>Die Anmeldung ist vorbereitet. Damit Registrierung und Login funktionieren, müssen noch die Supabase-Projektadresse und der Publishable Key als Umgebungsvariablen hinterlegt werden.</p>
          <code>VITE_SUPABASE_URL</code>
          <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>
          <p className="setup-note">Es werden keine Demo-Daten oder ungeschützten Rechnungsbereiche angezeigt, solange die Verbindung fehlt.</p>
        </section>
      </main>
    )
  }

  if (checkingSession) {
    return <main className="auth-page"><div className="auth-loading">Billapp wird geladen …</div></main>
  }

  const authClient = supabase as SupabaseClient
  const currentSession = authenticatedSession

  switch (route.name) {
    case 'impressum':
      return (
        <LegalLayout title="Impressum" kicker="Rechtliche Angaben">
          <ImpressumPage />
        </LegalLayout>
      )
    case 'datenschutz':
      return (
        <LegalLayout title="Datenschutzerklärung" kicker="Datenschutz">
          <DatenschutzPage />
        </LegalLayout>
      )
    case 'login':
      return <LoginPage />
    case 'register':
      return <RegisterPage />
    case 'dashboard': {
      if (!isAuthenticated) {
        // Not signed in: show login (URL redirect handled above).
        return <LoginPage />
      }
      return (
        <Dashboard
          userEmail={currentSession.user.email ?? 'Angemeldeter Nutzer'}
          userId={currentSession.user.id}
          supabase={authClient}
          onSignOut={() => {
            void authClient.auth.signOut()
            navigate('/login', true)
          }}
        />
      )
    }
    case 'not-found':
      return <NotFoundPage />
    default:
      return <LandingPage onLogin={() => navigate('/login')} />
  }
}

export default App