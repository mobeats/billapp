import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

type AuthScreenProps = {
  supabase: SupabaseClient
  initialMode?: 'login' | 'register'
}

function AuthScreen({ supabase, initialMode = 'login' }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)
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

    try {
      if (mode === 'register') {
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
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (signInError) throw signInError
      }
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : 'Es ist ein Fehler aufgetreten. Bitte versuche es erneut.')
    } finally {
      setLoading(false)
    }
  }

  function switchMode(nextMode: 'login' | 'register') {
    setMode(nextMode)
    setError('')
    setMessage('')
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="brand auth-brand" href="/">
          <span className="brand-mark">b</span>
          <span>billapp<span className="brand-version">2.0</span></span>
        </a>
        <div className="auth-intro">
          <p className="eyebrow">EINFACH. ÜBERSICHTLICH. ABGERECHNET.</p>
          <h1>{mode === 'login' ? 'Willkommen zurück' : 'Konto erstellen'}</h1>
          <p>{mode === 'login' ? 'Melde dich an, um deine Rechnungen zu verwalten.' : 'Registriere dich kostenlos und verwalte deine Rechnungen an einem Ort.'}</p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Konto-Zugang">
          <button type="button" className={mode === 'login' ? 'selected' : ''} onClick={() => switchMode('login')}>Anmelden</button>
          <button type="button" className={mode === 'register' ? 'selected' : ''} onClick={() => switchMode('register')}>Registrieren</button>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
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

          {error && <p className="auth-alert error" role="alert">{error}</p>}
          {message && <p className="auth-alert success" role="status">{message}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? 'Bitte warten …' : mode === 'login' ? 'Anmelden' : 'Kostenlos registrieren'}
          </button>
        </form>

        <p className="auth-legal">Mit der Nutzung stimmst du unseren Nutzungsbedingungen und Datenschutzhinweisen zu.</p>
      </section>
      <p className="auth-footer">© 2026 Billapp 2.0 · Deine Rechnungen, an einem Ort.</p>
    </main>
  )
}

export default AuthScreen
