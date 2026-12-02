import { apiUrl } from "@/lib/native";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

type Params = Record<string, string>;

function redirectHost(redirectUri: string | undefined): string {
  try {
    return new URL(redirectUri ?? "").host;
  } catch {
    return "an unknown address";
  }
}

// Shown when an app (such as claude.ai) asks to connect to the user's finance data via MCP.
export default function OAuthAuthorize() {
  const { session, loading } = useAuth();
  const isAdmin = session?.user?.app_metadata?.role === "admin";
  const [, setLocation] = useLocation();
  const [params, setParams] = useState<Params | null>(null);
  const [clientName, setClientName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setParams(Object.fromEntries(new URLSearchParams(window.location.search)));
  }, []);

  useEffect(() => {
    if (loading || !params) return;
    if (!session) {
      const back = window.location.pathname + window.location.search;
      setLocation(`/login?next=${encodeURIComponent(back)}`);
      return;
    }
    if (!isAdmin) return;

    const query = new URLSearchParams({ client_id: params.client_id ?? "", redirect_uri: params.redirect_uri ?? "" });
    fetch(apiUrl(`/api/oauth/client?${query}`))
      .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (!ok) {
          setError(data.error_description ?? "This connection request is not valid.");
          return;
        }
        setClientName(data.client_name);
      })
      .catch(() => setError("Could not reach the server."));
  }, [loading, session, isAdmin, params, setLocation]);

  async function decide(decision: "allow" | "deny") {
    if (!params || !session) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(apiUrl("/api/oauth/approve"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ ...params, decision }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error_description ?? data.error ?? "Could not complete the request.");
        setBusy(false);
        return;
      }
      window.location.href = data.redirect;
    } catch {
      setError("Could not reach the server.");
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="brand-lockup" aria-label="Morrow">
          <span className="brand-wordmark">morrow</span>
        </div>
        <h1 className="oauth-title">Connect an app</h1>
        {error && <p className="auth-error">{error}</p>}
        {!loading && session && !isAdmin && (
          <p className="auth-error">Only an admin can connect apps to your finance data.</p>
        )}
        {!error && !clientName && session && isAdmin && <p className="auth-notice">Loading…</p>}
        {clientName && isAdmin && (
          <>
            <p className="oauth-copy">
              <strong>{clientName}</strong> wants to view and change your accounts, transactions, bills and
              investments.
            </p>
            <p className="oauth-copy">
              Approving sends access to <strong>{redirectHost(params?.redirect_uri)}</strong>. Only approve if you
              started this connection yourself.
            </p>
            <div className="oauth-actions">
              <button type="button" className="button primary" onClick={() => decide("allow")} disabled={busy}>
                Allow
              </button>
              <button type="button" className="button secondary" onClick={() => decide("deny")} disabled={busy}>
                Deny
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
