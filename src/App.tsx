import { useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import AuthScreen from './AuthScreen'
import Dashboard from './Dashboard'
import LandingPage from './LandingPage'
import { isSupabaseConfigured, supabase } from './lib/supabase'

type AuthModalProps = {
  supabase: SupabaseClient
  initialMode: 'login' | 'register'
  onClose: () => void
}

function AuthModal({ supabase, initialMode, onClose }: AuthModalProps) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="auth-overlay" role="dialog" aria-modal="true" aria-label="Anmeldung">
      <button
        type="button"
        className="auth-overlay-backdrop"
        onClick={onClose}
        aria-label="Schließen"
      />
      <div className="auth-overlay-panel">
        <button
          type="button"
          className="auth-overlay-close"
          onClick={onClose}
          aria-label="Schließen"
        >
          ×
        </button>
        <AuthScreen supabase={supabase} initialMode={initialMode} />
      </div>
    </div>
  )
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null)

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

  if (!session) {
    return (
      <>
        <LandingPage
          onLogin={() => setAuthMode('login')}
        />
        {authMode && <AuthModal supabase={supabase} initialMode={authMode} onClose={() => setAuthMode(null)} />}
      </>
    )
  }

  const client = supabase
  return (
    <Dashboard
      userEmail={session.user.email ?? 'Angemeldeter Nutzer'}
      userId={session.user.id}
      supabase={client}
      onSignOut={() => { void client.auth.signOut() }}
    />
  )
}

export default App
