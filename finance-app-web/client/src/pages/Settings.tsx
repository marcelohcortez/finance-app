import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

type Connection = {
  clientId: string;
  clientName: string;
  connectedAt: string;
  expiresAt: string;
};

export default function Settings() {
  const { session } = useAuth();
  const [connections, setConnections] = useState<Connection[] | null>(null);
  const [error, setError] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);

  const load = () => {
    if (!session) return;
    fetch("/api/oauth/connections", { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (!ok) {
          setError(data.error ?? "Could not load connected apps.");
          return;
        }
        setConnections(data.connections);
      })
      .catch(() => setError("Could not reach the server."));
  };

  useEffect(load, [session]);

  async function revoke(clientId: string) {
    if (!session) return;
    setRevoking(clientId);
    try {
      await fetch(`/api/oauth/connections/${clientId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      load();
    } finally {
      setRevoking(null);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card settings-card">
        <div className="brand-lockup" aria-label="Morrow">
          <span className="brand-wordmark">morrow</span>
        </div>
        <h1 className="oauth-title">Connected apps</h1>
        <p className="oauth-copy">
          Apps that can read and change your finance data over MCP, such as Claude. Revoking access here takes
          effect immediately.
        </p>
        {error && <p className="auth-error">{error}</p>}
        {!error && !connections && <p className="auth-notice">Loading…</p>}
        {connections && connections.length === 0 && <p className="auth-notice">No apps connected yet.</p>}
        {connections && connections.length > 0 && (
          <ul className="connections-list">
            {connections.map((connection) => (
              <li key={connection.clientId} className="connections-row">
                <div>
                  <strong>{connection.clientName}</strong>
                  <p className="connections-meta">
                    Connected {new Date(connection.connectedAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  className="button secondary compact"
                  onClick={() => revoke(connection.clientId)}
                  disabled={revoking === connection.clientId}
                >
                  {revoking === connection.clientId ? "Revoking…" : "Revoke"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
