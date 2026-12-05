import React, { useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import { useLanguage } from "@/lib/LanguageContext";

export default function ResetPassword() {
  const { lang } = useLanguage();
  const labels = {
    de: { title: 'Neues Passwort', subtitle: 'Gib unten dein neues Passwort ein', password: 'Neues Passwort', confirm: 'Passwort bestätigen', mismatch: 'Die Passwörter stimmen nicht überein.', failed: 'Passwort konnte nicht zurückgesetzt werden.', busy: 'Wird zurückgesetzt…', submit: 'Passwort zurücksetzen' },
    pl: { title: 'Nowe hasło', subtitle: 'Wpisz poniżej nowe hasło', password: 'Nowe hasło', confirm: 'Potwierdź hasło', mismatch: 'Hasła nie są zgodne.', failed: 'Nie udało się zresetować hasła.', busy: 'Resetowanie…', submit: 'Zresetuj hasło' },
    en: { title: 'New password', subtitle: 'Enter your new password below', password: 'New password', confirm: 'Confirm password', mismatch: 'Passwords do not match.', failed: 'Failed to reset password.', busy: 'Resetting…', submit: 'Reset password' },
  }[lang] || { title: 'New password', subtitle: 'Enter your new password below', password: 'New password', confirm: 'Confirm password', mismatch: 'Passwords do not match.', failed: 'Failed to reset password.', busy: 'Resetting…', submit: 'Reset password' };
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError(labels.mismatch);
      return;
    }
    setLoading(true);
    try {
      const { error: authError } = await supabase.auth.updateUser({ password: newPassword });
      if (authError) throw authError;
      await supabase.auth.signOut();
      window.location.href = "/app/#/login";
    } catch (err) {
      setError(err.message || labels.failed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      icon={Lock}
      title={labels.title}
      subtitle={labels.subtitle}
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="password">{labels.password}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              autoFocus
              placeholder="••••••••"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">{labels.confirm}</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-10 h-12"
              required
            />
          </div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {labels.busy}
            </>
          ) : (
            labels.submit
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
