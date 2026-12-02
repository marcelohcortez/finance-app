import { apiUrl } from "@/lib/native";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import SectionEyebrow from "@/components/SectionEyebrow";
import { useAuth } from "@/contexts/AuthContext";

type AdminUser = {
  id: string;
  email: string;
  createdAt: string;
  role: "admin" | "member";
};

export default function AdminView() {
  const { session } = useAuth();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [listError, setListError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = () => {
    if (!session) return;
    fetch(apiUrl("/api/admin/users"), { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (!ok) {
          setListError(data.error ?? "Could not load users.");
          return;
        }
        setUsers(data.users);
      })
      .catch(() => setListError("Could not reach the server."));
  };

  useEffect(load, [session]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!session) return;
    setFormError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch(apiUrl("/api/admin/users"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error ?? "Could not create user.");
        return;
      }
      setNotice(`Account created for ${data.email}.`);
      setEmail("");
      setPassword("");
      load();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="section-view">
      <div className="view-heading">
        <div>
          <SectionEyebrow>ADMIN</SectionEyebrow>
          <h1>Manage users.</h1>
          <p>There is no public sign-up - this is the only way new accounts get created.</p>
        </div>
      </div>
      <div className="settings-grid">
        <section className="panel settings-panel">
          <h2 className="oauth-title">Create a user</h2>
          <form onSubmit={submit} className="settings-form">
            <label>
              Email
              <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="person@example.com" />
            </label>
            <label>
              Password
              <input type="password" required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 6 characters" />
            </label>
            {formError && <p className="auth-error">{formError}</p>}
            {notice && <p className="auth-notice">{notice}</p>}
            <button type="submit" className="button primary compact" disabled={submitting}>
              {submitting ? "Creating…" : "Create account"}
            </button>
          </form>
        </section>

        <section className="panel settings-panel">
          <h2 className="oauth-title">Users</h2>
          {listError && <p className="auth-error">{listError}</p>}
          {!listError && !users && <p className="auth-notice">Loading…</p>}
          {users && (
            <ul className="connections-list">
              {users.map((user) => (
                <li key={user.id} className="connections-row">
                  <div>
                    <strong>{user.email}</strong>
                    <p className="connections-meta">
                      Joined {new Date(user.createdAt).toLocaleDateString()} · {user.role === "admin" ? "Admin" : "Member"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
