import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { biometricsAvailable, clearSavedLogin, hasSavedLogin, readSavedLogin, saveLogin } from "@/lib/biometricLogin";

export default function Login() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Phone app only: a saved login that the phone's fingerprint can unlock, or the chance to save one.
  const [fingerprintReady, setFingerprintReady] = useState(false);
  const [fingerprintOffer, setFingerprintOffer] = useState(false);
  const [rememberFingerprint, setRememberFingerprint] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!(await biometricsAvailable()) || cancelled) return;
      const saved = await hasSavedLogin();
      if (cancelled) return;
      setFingerprintReady(saved);
      setFingerprintOffer(!saved);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const result = await signIn(email, password);

    setSubmitting(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (fingerprintOffer && rememberFingerprint) {
      try {
        await saveLogin({ email, password });
      } catch {
        // Signing in worked; only saving for next time did not. The password still works.
      }
    }
  };

  const signInWithFingerprint = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const saved = await readSavedLogin();
      if (!saved) {
        await clearSavedLogin();
        setFingerprintReady(false);
        setFingerprintOffer(true);
        setError("The saved login could not be read. Sign in with your password.");
        return;
      }
      const result = await signIn(saved.email, saved.password);
      if (result.error) {
        if (/invalid login credentials/i.test(result.error)) {
          // The password was changed since it was saved, so the saved login is no use any more.
          await clearSavedLogin();
          setFingerprintReady(false);
          setFingerprintOffer(true);
          setError("The saved login no longer works, probably because the password changed. Sign in with your password.");
        } else {
          setError(result.error);
        }
      }
    } catch {
      // The fingerprint check was cancelled or not recognised: stay on the password form.
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand-lockup" aria-label="Morrow">
          <span className="brand-wordmark">morrow</span>
        </div>
        {fingerprintReady && (
          <button type="button" className="button secondary" onClick={signInWithFingerprint} disabled={submitting}>
            Sign in with fingerprint
          </button>
        )}
        <form onSubmit={submit}>
          <label>
            Email
            <input
              type="email"
              required
              autoFocus={!fingerprintReady}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
            />
          </label>
          {fingerprintOffer && (
            <label className="fingerprint-option">
              <input type="checkbox" checked={rememberFingerprint} onChange={(event) => setRememberFingerprint(event.target.checked)} />
              Use fingerprint to sign in next time
            </label>
          )}
          {error && <p className="auth-error">{error}</p>}
          <button type="submit" className="button primary" disabled={submitting}>
            {submitting ? "Please wait…" : "Sign in"}
          </button>
        </form>
        <p className="auth-notice">Accounts are created by an administrator — there is no public sign-up.</p>
      </div>
    </div>
  );
}
