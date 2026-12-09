import { useState, type FormEvent, type ReactNode } from 'react'
import { isSupabaseConfigured, supabase } from './lib/supabase'

type AuthShellProps = {
  mode: 'login' | 'register'
  children: ReactNode
  restricted?: boolean
}

function AuthShell({ mode, children, restricted = false }: AuthShellProps) {
  return (
    <div className="auth-shell">
      <header className="auth-shell-header">
        <div className="auth-shell-header-inner">
          <a className="brand" href="/" aria-label="Billapp Startseite">
            <span className="brand-mark" aria-hidden="true">b</span>
            <span>
              billapp<span className="brand-version">2.0</span>
            </span>
          </a>
          <nav aria-label="Hauptnavigation" className="auth-shell-nav">
            <a href="/">Startseite</a>
            {mode === 'login'
              ? <a href="/registrieren">Registrieren</a>
              : <a href="/login">Anmelden</a>}
          </nav>
        </div>
      </header>

      {children}

      <p className="auth-shell-footer">
        © {new Date().getFullYear()} Billapp 2.0 ·{' '}
        <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a>
        {restricted && (
          <span className="auth-shell-restricted">
            Bitte melden Sie sich an, um zum Dashboard zu gelangen.
          </span>
        )}
      </p>
    </div>
  )
}

function AuthTabs({ mode }: { mode: 'login' | 'register' }) {
  return (
    <div className="auth-tabs" role="tablist" aria-label="Konto-Zugang">
      <a href="/login" className={mode === 'login' ? 'selected' : ''} role="tab" aria-selected={mode === 'login'}>
        Anmelden
      </a>
      <a href="/registrieren" className={mode === 'register' ? 'selected' : ''} role="tab" aria-selected={mode === 'register'}>
        Registrieren
      </a>
    </div>
  )
}

function AuthFields({
  mode,
  fullName,
  setFullName,
  email,
  setEmail,
  password,
  setPassword,
}: {
  mode: 'login' | 'register'
  fullName: string
  setFullName: (value: string) => void
  email: string
  setEmail: (value: string) => void
  password: string
  setPassword: (value: string) => void
}) {
  return (
    <>
      {mode === 'register' && (
        <label>
          <span>Dein Name</span>
          <input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="Vor- und Nachname" required />
        </label>
      )}
      <label>
        <span>E-Mail-Adresse</span>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="name@beispiel.de" required />
      </label>
      <label>
        <span>Passwort</span>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Mindestens 8 Zeichen" minLength={8} required />
      </label>
    </>
  )
}

export default function LoginPage() {
  return (
    <AuthShell mode="login">
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-intro">
            <p className="eyebrow">EINFACH. ÜBERSICHTLICH. ABGERECHNET.</p>
            <h1>Willkommen zurück</h1>
            <p>Melde dich mit Ihrer E-Mail-Adresse und Ihrem Passwort an.</p>
          </div>

          <AuthTabs mode="login" />
          <LoginForm />

          <p className="auth-legal">
            Mit der Nutzung stimmst du unseren Nutzungsbedingungen und Datenschutzhinweisen zu.{' '}
            <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a>
          </p>
        </section>
      </main>
    </AuthShell>
  )
}

export function RegisterPage() {
  return (
    <AuthShell mode="register">
      <main className="auth-page">
        <section className="auth-card">
          <div className="auth-intro">
            <p className="eyebrow">EINFACH. ÜBERSICHTLICH. ABGERECHNET.</p>
            <h1>Konto erstellen</h1>
            <p>Registriere dich kostenlos und verwalte deine Rechnungen an einem Ort.</p>
          </div>

          <AuthTabs mode="register" />
          <RegisterForm />

          <p className="auth-legal">
            Mit der Nutzung stimmst du unseren Nutzungsbedingungen und Datenschutzhinweisen zu.{' '}
            <a href="/impressum">Impressum</a> · <a href="/datenschutz">Datenschutz</a>
          </p>
        </section>
      </main>
    </AuthShell>
  )
}

function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')

    if (!isSupabaseConfigured || !supabase) {
      setError('Die Anmeldung ist nicht konfiguriert.')
      setLoading(false)
      return
    }

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (signInError) throw signInError
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Es ist ein Fehler aufgetreten. Bitte versuche es erneut.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <AuthFields
        mode="login"
        fullName=""
        setFullName={() => {}}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
      />

      {error && <p className="auth-alert error" role="alert">{error}</p>}

      <button className="auth-submit" type="submit" disabled={loading}>
        {loading ? 'Bitte warten …' : 'Anmelden'}
      </button>
    </form>
  )
}

function RegisterForm() {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')

    if (!isSupabaseConfigured || !supabase) {
      setError('Die Registrierung ist nicht konfiguriert.')
      setLoading(false)
      return
    }

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: window.location.origin,
        },
      })
      if (signUpError) throw signUpError

      if (data.session) {
        setMessage('Dein Konto wurde erstellt. Du bist jetzt angemeldet.')
      } else {
        setMessage('Fast geschafft! Bitte bestätige deine E-Mail-Adresse über den Link in deinem Postfach.')
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Es ist ein Fehler aufgetreten. Bitte versuche es erneut.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <AuthFields
        mode="register"
        fullName={fullName}
        setFullName={setFullName}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
      />

      {error && <p className="auth-alert error" role="alert">{error}</p>}
      {message && <p className="auth-alert success" role="status">{message}</p>}

      <button className="auth-submit" type="submit" disabled={loading}>
        {loading ? 'Bitte warten …' : 'Kostenlos registrieren'}
      </button>
    </form>
  )
}