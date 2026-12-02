import { apiUrl, isNativeApp } from "@/lib/native";
import { APP_VERSION } from "@/lib/appVersion";
import { checkForUpdate, type AppUpdate } from "@/lib/appUpdate";
import { biometricsAvailable, clearSavedLogin, hasSavedLogin } from "@/lib/biometricLogin";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import SectionEyebrow from "@/components/SectionEyebrow";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/contexts/ProfileContext";
import { CURRENCIES, type CurrencyCode } from "@/lib/currency";
import { listConnections, type ConnectionRow } from "@/lib/data/connections";
import {
  inviteUserByEmail,
  listHouseholdMembers,
  listMyInvites,
  listOtherUsers,
  type HouseholdInvite,
  type HouseholdMember,
  type OtherUser,
} from "@/lib/data/household";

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
    <section className="panel settings-panel">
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
    <section className="panel settings-panel">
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

// Phone app only. The fingerprint is checked by the phone itself, using the fingerprints already
// registered on it; the app only decides whether to unlock the saved login after that check passes.
function FingerprintSection() {
  const [available, setAvailable] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isNativeApp()) return;
    biometricsAvailable().then(setAvailable);
    hasSavedLogin().then(setSaved);
  }, []);

  if (!isNativeApp()) return null;

  return (
    <section className="panel settings-panel">
      <h2 className="oauth-title">Fingerprint sign-in</h2>
      <p className="oauth-copy">
        Sign in with a fingerprint already registered on this phone instead of typing your password. Your password still works.
      </p>
      {!available && <p className="auth-notice">No fingerprint is set up on this phone. Add one in the phone’s settings to use this.</p>}
      {available && saved && (
        <>
          <p className="auth-notice">Fingerprint sign-in is on.</p>
          <button
            type="button"
            className="button secondary compact"
            onClick={async () => {
              await clearSavedLogin();
              setSaved(false);
            }}
          >
            Turn off
          </button>
        </>
      )}
      {available && !saved && (
        <p className="auth-notice">Off. To turn it on, sign out and tick “Use fingerprint to sign in next time” when you sign in.</p>
      )}
    </section>
  );
}

type UpdateStatus = "idle" | "checking" | "current" | "failed" | AppUpdate;

function AboutSection() {
  const [status, setStatus] = useState<UpdateStatus>("idle");
  const check = () => {
    setStatus("checking");
    checkForUpdate().then((found) => setStatus(found ?? "current"), () => setStatus("failed"));
  };
  return (
    <section className="panel settings-panel">
      <h2 className="oauth-title">About</h2>
      <p className="oauth-copy">Morrow version {APP_VERSION} · {isNativeApp() ? "Android app" : "Web"}</p>
      {isNativeApp() && (
        <>
          <button className="button secondary" type="button" onClick={check} disabled={status === "checking"}>
            {status === "checking" ? "Checking…" : "Check for updates"}
          </button>
          {status === "current" && <p className="oauth-copy">You have the latest version.</p>}
          {status === "failed" && <p className="auth-error">Could not check for updates. Try again when you are online.</p>}
          {typeof status === "object" && (
            <p className="oauth-copy">
              Version {status.version} is available.{" "}
              <a href={status.apkUrl} target="_blank" rel="noopener noreferrer">Download it</a>, then open the file to install.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function SharingSection() {
  const { user } = useAuth();
  const [members, setMembers] = useState<HouseholdMember[] | null>(null);
  const [others, setOthers] = useState<OtherUser[]>([]);
  const [invites, setInvites] = useState<HouseholdInvite[]>([]);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    if (!user) return;
    Promise.all([listHouseholdMembers(), listOtherUsers(), listMyInvites()])
      .then(([memberRows, otherUsers, inviteRows]) => {
        setMembers(memberRows);
        setOthers(otherUsers);
        setInvites(inviteRows.filter((invite) => invite.inviter_id === user.id));
      })
      .catch(() => setError("Could not load sharing info."));
  };

  useEffect(load, [user]);

  const emailFor = (id: string) => (id === user?.id ? "You" : others.find((other) => other.id === id)?.email ?? "Unknown");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await inviteUserByEmail(email.trim());
      setNotice(`Invite sent to ${email.trim()}.`);
      setEmail("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send invite.");
    } finally {
      setSubmitting(false);
    }
  };

  const pendingInvites = invites.filter((invite) => invite.status === "pending");

  return (
    <section className="panel settings-panel">
      <h2 className="oauth-title">Sharing</h2>
      <p className="oauth-copy">Share your accounts, bills, transactions and investments with another user. They'll see and can add to the same data as you, once they accept.</p>

      <h3 className="connections-meta">Currently sharing with</h3>
      {!members && <p className="auth-notice">Loading…</p>}
      {members && (
        <ul className="connections-list">
          {members.map((member) => (
            <li key={member.user_id} className="connections-row">
              <div>
                <strong>{emailFor(member.user_id)}</strong>
                <p className="connections-meta">{member.role === "owner" ? "Owner" : "Member"}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="settings-form">
        <label>
          Invite by email
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.com" />
        </label>
        {error && <p className="auth-error">{error}</p>}
        {notice && <p className="auth-notice">{notice}</p>}
        <button type="submit" className="button primary compact" disabled={submitting}>
          {submitting ? "Sending…" : "Send invite"}
        </button>
      </form>

      {pendingInvites.length > 0 && (
        <>
          <h3 className="connections-meta">Pending invites you've sent</h3>
          <ul className="connections-list">
            {pendingInvites.map((invite) => (
              <li key={invite.id} className="connections-row">
                <div>
                  <strong>{emailFor(invite.invitee_id)}</strong>
                  <p className="connections-meta">Waiting for them to accept</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// Only banks confirmed reachable via GET /api/connections/aspsps for this (production) app are
// listed here. Revolut returned zero results under the old sandbox app (see
// BANK_CONNECTIONS_RESEARCH.md §6a) but is reachable now that the production app is active -
// re-checked via the lookup endpoint each time, not assumed to still hold from an earlier check.
// Klarna was deliberately removed (see BANK_CONNECTIONS_RESEARCH.md): PSD2 AIS only exposes a
// generic account balance for it, no upcoming-payment schedule and no transactions - the one
// thing it was connected for - so there's no reason to offer it here. See
// ENABLE_BANKING_SETUP.md (repo root) for how to add a bank back.
const BANK_OPTIONS = [
  { label: "Nordea (Sweden)", aspspName: "Nordea", aspspCountry: "SE" },
  { label: "Revolut (Sweden)", aspspName: "Revolut", aspspCountry: "SE" },
  // Enable Banking's actual aspsp name is "novobanco" (one word, lowercase) - confirmed via
  // GET /api/connections/aspsps?country=PT, not the "Novo Banco" spelling everywhere else
  // (including Enable Banking's own docs page) uses, which produced a "wrong ASPSP" error.
  { label: "Novo Banco (Portugal)", aspspName: "novobanco", aspspCountry: "PT" },
];

function daysUntil(iso: string): number {
  const today = new Date();
  const target = new Date(iso);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function ConnectedAccountsSection() {
  const { session } = useAuth();
  const [connections, setConnections] = useState<ConnectionRow[] | null>(null);
  const [error, setError] = useState("");
  const [selectedBank, setSelectedBank] = useState(0);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState<string | null>(null);
  const [syncCount, setSyncCount] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");

  const load = () => {
    listConnections()
      .then(setConnections)
      .catch(() => setError("Could not load connected accounts."));
  };

  const loadSyncCount = () => {
    if (!session) return;
    fetch(apiUrl("/api/connections/sync"), { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then((res) => res.json())
      .then((data) => setSyncCount(typeof data.count === "number" ? data.count : null))
      .catch(() => {});
  };

  useEffect(load, [session]);
  useEffect(loadSyncCount, [session]);

  async function syncNow() {
    if (!session) return;
    setSyncing(true);
    setSyncError("");
    try {
      const res = await fetch(apiUrl("/api/connections/sync"), {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSyncError(data.error ?? "Sync failed.");
        return;
      }
      if (typeof data.count === "number") setSyncCount(data.count);
      load();
    } catch {
      setSyncError("Could not reach the server.");
    } finally {
      setSyncing(false);
    }
  }

  async function connectBank() {
    if (!session) return;
    setConnecting(true);
    setError("");
    try {
      const bank = BANK_OPTIONS[selectedBank];
      const res = await fetch(apiUrl("/api/connections/enablebanking"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ aspspName: bank.aspspName, aspspCountry: bank.aspspCountry, psuType: "personal" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setError(data.error ?? "Could not start the bank connection.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the server.");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnect(id: string) {
    if (!session) return;
    setDisconnecting(id);
    try {
      await fetch(apiUrl(`/api/connections/${id}`), { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } });
      load();
    } finally {
      setDisconnecting(null);
    }
  }

  return (
    <section className="panel settings-panel">
      <h2 className="oauth-title">Connected accounts</h2>
      <p className="oauth-copy">
        Banks and crypto accounts synced into your ledger automatically. Read-only - nothing here can move money.
        Synced automatically 3 times a day; use the button below if you want fresher data sooner.
      </p>
      <div className="settings-form">
        <button type="button" className="button secondary compact" onClick={syncNow} disabled={syncing}>
          {syncing ? "Syncing…" : "Sync now"}
        </button>
        <p className="connections-meta">
          {syncCount !== null ? `Synced ${syncCount} time${syncCount === 1 ? "" : "s"} today` : " "}
        </p>
      </div>
      {syncError && (
        <p className="auth-error">
          {syncError} Banks only allow a handful of unattended checks per day - if this keeps failing, it's likely
          your bank's own rate limit, not a bug; wait a bit and try again.
        </p>
      )}
      {error && <p className="auth-error">{error}</p>}
      {!error && !connections && <p className="auth-notice">Loading…</p>}
      {connections && connections.length === 0 && <p className="auth-notice">No accounts connected yet.</p>}
      {connections && connections.length > 0 && (
        <ul className="connections-list">
          {connections.map((connection) => {
            const expiry = connection.consent_expires_at ? daysUntil(connection.consent_expires_at) : null;
            return (
              <li key={connection.id} className="connections-row">
                <div>
                  <strong>{connection.institution_name ?? connection.provider}</strong>
                  <p className="connections-meta">
                    {connection.status === "revoked"
                      ? "Disconnected"
                      : expiry !== null
                        ? expiry > 0
                          ? `Connected · expires in ${expiry} days`
                          : "Connected · consent expired, reconnect to keep syncing"
                        : "Connected"}
                  </p>
                </div>
                {connection.status !== "revoked" && (
                  <button
                    type="button"
                    className="button secondary compact"
                    onClick={() => disconnect(connection.id)}
                    disabled={disconnecting === connection.id}
                  >
                    {disconnecting === connection.id ? "Disconnecting…" : "Disconnect"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <h3 className="connections-meta">Connect a bank</h3>
      {isNativeApp() ? (
        // The bank sends you back to the website when you finish, not to this app, so a new bank
        // is connected from the web version for now. Accounts already connected sync here as usual.
        <p className="auth-notice">Connect a new bank from the web version for now. Accounts that are already connected sync here as usual.</p>
      ) : (
        <div className="settings-form">
          <label>
            Institution
            <select value={selectedBank} onChange={(event) => setSelectedBank(Number(event.target.value))}>
              {BANK_OPTIONS.map((bank, index) => (
                <option key={bank.aspspName} value={index}>
                  {bank.label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="button primary compact" onClick={connectBank} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect bank"}
          </button>
        </div>
      )}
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
    fetch(apiUrl("/api/oauth/connections"), { headers: { Authorization: `Bearer ${session.access_token}` } })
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
      await fetch(apiUrl(`/api/oauth/connections/${clientId}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      load();
    } finally {
      setRevoking(null);
    }
  }

  return (
    <section className="panel settings-panel">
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

export default function SettingsView() {
  return (
    <div className="section-view">
      <div className="view-heading">
        <div>
          <SectionEyebrow>SETTINGS</SectionEyebrow>
          <h1>Your account.</h1>
          <p>Profile, preferences, sharing, and connected apps.</p>
        </div>
      </div>
      <div className="settings-grid">
        <ProfileSection />
        <PreferencesSection />
        <FingerprintSection />
        <SharingSection />
        <ConnectedAccountsSection />
        <ConnectedAppsSection />
        <AboutSection />
      </div>
    </div>
  );
}
