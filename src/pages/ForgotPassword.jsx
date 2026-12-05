import React, { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, ArrowLeft, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useLanguage } from "@/lib/LanguageContext";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { lang } = useLanguage();
  const labels = {
    de: { title: 'Passwort zurücksetzen', subtitle: 'Wir senden dir einen Link zum Zurücksetzen.', back: 'Zurück zur Anmeldung', email: 'E-Mail-Adresse', sending: 'Wird gesendet…', send: 'Link senden', sent: 'Falls ein Konto mit dieser Adresse existiert, erhältst du in Kürze einen Link.' },
    pl: { title: 'Zresetuj hasło', subtitle: 'Wyślemy link do zresetowania hasła.', back: 'Wróć do logowania', email: 'Adres e-mail', sending: 'Wysyłanie…', send: 'Wyślij link', sent: 'Jeśli istnieje konto z tym adresem, wkrótce otrzymasz link.' },
    en: { title: 'Reset password', subtitle: "We'll send you a link to reset it", back: 'Back to log in', email: 'Email address', sending: 'Sending…', send: 'Send reset link', sent: "If an account exists with that email, you'll receive a password reset link shortly." },
  }[lang] || { title: 'Reset password', subtitle: "We'll send you a link to reset it", back: 'Back to log in', email: 'Email address', sending: 'Sending…', send: 'Send reset link', sent: "If an account exists with that email, you'll receive a password reset link shortly." };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
    } catch {
      // Always show success regardless
    } finally {
      setLoading(false);
      setSent(true);
    }
  };

  return (
    <AuthLayout
      icon={Mail}
      title={labels.title}
      subtitle={labels.subtitle}
      footer={
        <Link to="/login" className="text-primary font-medium hover:underline">
          <ArrowLeft className="w-3 h-3 inline mr-1" />{labels.back}
        </Link>
      }
    >
      {sent ? (
        <p className="text-sm text-foreground text-center">
          {labels.sent}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">{labels.email}</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 h-12"
                required
              />
            </div>
          </div>
          <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {labels.sending}
              </>
            ) : (
              labels.send
            )}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
