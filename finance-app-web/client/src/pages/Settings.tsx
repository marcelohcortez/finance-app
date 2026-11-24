import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/contexts/ProfileContext";
import { CURRENCIES, type CurrencyCode } from "@/lib/currency";

type Connection = {
  clientId: string;
  clientName: string;
  connectedAt: string;
  expiresAt: string;
};

function ProfileSection() {
  const { displayName, setDisplayName } = useProfile();
  const [name, setName] = useState(displayName ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => setName(displayName ?? ""), [displayName]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await setDisplayName(name.trim());
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="settings-section">
      <h2 className="oauth-title">Profile</h2>
      <form onSubmit={submit} className="settings-form">
        <label>
          Display name
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" />
        </label>
        <button type="submit" className="button primary compact" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && <span className="auth-notice">Saved.</span>}
      </form>
    </section>
  );
}

function PreferencesSection() {
  const { currency, setCurrency } = useProfile();
  const [saving, setSaving] = useState(false);

  const onChange = async (next: CurrencyCode) => {
    setSaving(true);
    try {
      await setCurrency(next);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="settings-section">
      <h2 className="oauth-title">Preferences</h2>
      <label className="settings-form">
        Currency
        <select value={currency} onChange={(event) => onChange(event.target.value as CurrencyCode)} disabled={saving}>
          {CURRENCIES.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <p className="connections-meta">
        Changes how amounts are displayed across the app. This is a display preference, not a live
        currency conversion.
      </p>
    </section>
  );
}

function ConnectedAppsSection() {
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
    <section className="settings-section">
      <h2 className="oauth-title">Connected apps</h2>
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
                <p className="connections-meta">Connected {new Date(connection.connectedAt).toLocaleDateString()}</p>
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
    </section>
  );
}

export default function Settings() {
  return (
    <div className="auth-page">
      <div className="auth-card settings-card">
        <div className="brand-lockup" aria-label="Morrow">
          <span className="brand-wordmark">morrow</span>
        </div>
        <ProfileSection />
        <PreferencesSection />
        <ConnectedAppsSection />
      </div>
    </div>
  );
}
