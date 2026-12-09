import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import SectionEyebrow from "@/components/SectionEyebrow";
import { useAuth } from "@/contexts/AuthContext";
import { biometricsAvailable, confirmWithFingerprint } from "@/lib/biometricLogin";
import { supabase } from "@/lib/supabase";

// Whether money amounts are shown or replaced by "***". Hidden by default. The state lives only in
// memory, so reloading the app or signing out hides them again. Showing and hiding both need a
// check: the phone's fingerprint in the phone app, or the account password on the web (which has
// no fingerprint access).

interface MoneyVisibilityContextType {
  revealed: boolean;
  toggle: () => Promise<void>;
}

const MoneyVisibilityContext = createContext<MoneyVisibilityContextType | undefined>(undefined);

type PasswordRequest = { reason: string; resolve: (ok: boolean) => void };

export function MoneyVisibilityProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [revealed, setRevealed] = useState(false);
  const [passwordRequest, setPasswordRequest] = useState<PasswordRequest | null>(null);
  const busy = useRef(false);

  // A different account, or a sign-out, always starts hidden.
  useEffect(() => {
    setRevealed(false);
  }, [user?.id]);

  const verifyIdentity = useCallback(async (reason: string): Promise<boolean> => {
    if (await biometricsAvailable()) return confirmWithFingerprint(reason);
    return new Promise<boolean>((resolve) => setPasswordRequest({ reason, resolve }));
  }, []);

  const toggle = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const next = !revealed;
      const ok = await verifyIdentity(next ? "Show amounts in Morrow" : "Hide amounts in Morrow");
      if (ok) setRevealed(next);
    } finally {
      busy.current = false;
    }
  }, [revealed, verifyIdentity]);

  return (
    <MoneyVisibilityContext.Provider value={{ revealed, toggle }}>
      {children}
      {passwordRequest && (
        <PasswordCheckDialog
          reason={passwordRequest.reason}
          email={user?.email ?? ""}
          onDone={(ok) => {
            passwordRequest.resolve(ok);
            setPasswordRequest(null);
          }}
        />
      )}
    </MoneyVisibilityContext.Provider>
  );
}

export function useMoneyVisibility() {
  const context = useContext(MoneyVisibilityContext);
  if (!context) {
    throw new Error("useMoneyVisibility must be used within MoneyVisibilityProvider");
  }
  return context;
}

// Web fallback: the account password is checked by Supabase, so a correct password is the same
// proof of identity as a fingerprint on the phone.
function PasswordCheckDialog({ reason, email, onDone }: { reason: string; email: string; onDone: (ok: boolean) => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password || checking) return;
    setChecking(true);
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setChecking(false);
    if (signInError) {
      setError("That password is not right. Try again.");
      return;
    }
    onDone(true);
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onDone(false)}>
      <div className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="password-check-title">
        <div className="modal-head">
          <div>
            <SectionEyebrow>CONFIRM IT’S YOU</SectionEyebrow>
            <h2 id="password-check-title">{reason}</h2>
          </div>
        </div>
        <form onSubmit={submit}>
          <label>
            Account password
            <input type="password" autoFocus autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {error && <p className="auth-notice">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="button secondary" onClick={() => onDone(false)}>Cancel</button>
            <button type="submit" className="button primary" disabled={checking}>Confirm</button>
          </div>
        </form>
      </div>
    </div>
  );
}
