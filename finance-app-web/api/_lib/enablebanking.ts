import { createHmac, createSign, timingSafeEqual } from "node:crypto";

// Server-only PSD2 AIS client (Nordea, Revolut, Novo Banco - read-only; any ASPSP the aggregator
// supports works the same way, see ENABLE_BANKING_SETUP.md at the repo root). The
// payment-initiation (PIS) side of Enable Banking's API is never called, by design.
// Contract confirmed against the real sandbox API 2026-11-24 (POST /auth, POST /sessions,
// GET /accounts/{uid}/balances|/transactions) - see BANK_CONNECTIONS_RESEARCH.md.

const APPLICATION_ID = process.env.EB_APPLICATION_ID;
const PRIVATE_KEY = process.env.EB_PRIVATE_KEY;
const API_BASE = process.env.EB_API_BASE ?? "https://api.enablebanking.com";
const STATE_SECRET = process.env.EB_STATE_SECRET;

if (!APPLICATION_ID || !PRIVATE_KEY) {
  throw new Error("Missing EB_APPLICATION_ID or EB_PRIVATE_KEY server environment variables.");
}
if (!STATE_SECRET) {
  throw new Error("Missing EB_STATE_SECRET server environment variable.");
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64urlDecode(input: string): Buffer {
  return Buffer.from(input.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

let cachedJwt: { token: string; expiresAt: number } | null = null;

// Enable Banking requires a JWT Bearer token (RS256, kid = application id) signed with this
// application's private key. Cached across calls within the same function invocation.
function signJwt(): string {
  const now = Math.floor(Date.now() / 1000);
  if (cachedJwt && cachedJwt.expiresAt > now + 60) return cachedJwt.token;

  const header = { typ: "JWT", alg: "RS256", kid: APPLICATION_ID };
  const expiresAt = now + 3600;
  const payload = { iss: "enablebanking.com", aud: "api.enablebanking.com", iat: now, exp: expiresAt };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const signature = createSign("RSA-SHA256").update(signingInput).sign(PRIVATE_KEY as string);
  const token = `${signingInput}.${base64url(signature)}`;
  cachedJwt = { token, expiresAt };
  return token;
}

async function ebFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${signJwt()}`, "Content-Type": "application/json" },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (body && (body.message || body.error)) || `Enable Banking request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

export type Aspsp = { name: string; country: string; logo?: string; psu_types: string[]; beta?: boolean };

export async function listAspsps(country?: string): Promise<Aspsp[]> {
  const query = country ? `?country=${encodeURIComponent(country)}` : "";
  const data = await ebFetch<{ aspsps?: Aspsp[] }>(`/aspsps${query}`);
  return data.aspsps ?? [];
}

export async function startAuthorization(input: {
  aspspName: string;
  aspspCountry: string;
  psuType: "personal" | "business";
  redirectUrl: string;
  state: string;
  validUntil: string;
}): Promise<{ url: string; authorizationId: string }> {
  const data = await ebFetch<{ url: string; authorization_id: string }>("/auth", {
    method: "POST",
    body: JSON.stringify({
      access: { valid_until: input.validUntil },
      aspsp: { name: input.aspspName, country: input.aspspCountry },
      state: input.state,
      redirect_url: input.redirectUrl,
      psu_type: input.psuType,
    }),
  });
  return { url: data.url, authorizationId: data.authorization_id };
}

export type EbAccount = {
  uid: string;
  name?: string;
  product?: string;
  currency?: string;
  cash_account_type?: string;
  [key: string]: unknown;
};

export async function exchangeCode(code: string): Promise<{
  sessionId: string;
  accounts: EbAccount[];
  aspsp: { name: string; country: string };
  validUntil: string | null;
}> {
  const data = await ebFetch<{
    session_id: string;
    accounts?: EbAccount[];
    aspsp: { name: string; country: string };
    access?: { valid_until?: string };
  }>("/sessions", { method: "POST", body: JSON.stringify({ code }) });
  return {
    sessionId: data.session_id,
    accounts: data.accounts ?? [],
    aspsp: data.aspsp,
    validUntil: data.access?.valid_until ?? null,
  };
}

// Some ASPSPs (Novo Banco, confirmed - its own docs note "variations" in consent handling across
// Portuguese banks) don't finish confirming account access by the time POST /sessions returns, if
// the PSU still needs to approve a second step in their mobile banking app. The initial exchangeCode
// response can come back with an empty accounts list even though the session itself is valid -
// this re-checks it later for accounts that have since become available.
export async function getSession(sessionId: string): Promise<{ status: string; accountUids: string[] }> {
  const data = await ebFetch<{ status?: string; accounts?: string[] }>(`/sessions/${sessionId}`);
  return { status: data.status ?? "UNKNOWN", accountUids: data.accounts ?? [] };
}

export async function getBalances(accountUid: string): Promise<{ name: string; amount: number; currency: string; balanceType: string }[]> {
  const data = await ebFetch<{
    balances?: { name: string; balance_amount: { amount: string; currency: string }; balance_type: string }[];
  }>(`/accounts/${accountUid}/balances`);
  return (data.balances ?? []).map((b) => ({
    name: b.name,
    amount: Number(b.balance_amount.amount),
    currency: b.balance_amount.currency,
    balanceType: b.balance_type,
  }));
}

export async function getTransactions(
  accountUid: string,
  params: { dateFrom?: string; dateTo?: string; continuationKey?: string } = {},
): Promise<{ transactions: Record<string, unknown>[]; continuationKey: string | null }> {
  const query = new URLSearchParams();
  if (params.dateFrom) query.set("date_from", params.dateFrom);
  if (params.dateTo) query.set("date_to", params.dateTo);
  if (params.continuationKey) query.set("continuation_key", params.continuationKey);
  const qs = query.toString();
  const data = await ebFetch<{ transactions?: Record<string, unknown>[]; continuation_key?: string | null }>(
    `/accounts/${accountUid}/transactions${qs ? `?${qs}` : ""}`,
  );
  return { transactions: data.transactions ?? [], continuationKey: data.continuation_key ?? null };
}

export async function closeSession(sessionId: string): Promise<void> {
  await ebFetch(`/sessions/${sessionId}`, { method: "DELETE" });
}

// ---------- OAuth-style `state` round-trip ----------
// The bank redirects the PSU's browser straight back to our callback with no Authorization
// header, so there's no signed-in session to read household/user from at that point. Instead,
// `state` carries them itself, HMAC-signed so a PSU can't tamper with it to attribute their own
// bank connection to a different household's data.

export type AuthState = { userId: string; householdId: string; nonce: string };

export function signState(state: AuthState): string {
  const payload = base64url(JSON.stringify(state));
  const signature = base64url(createHmac("sha256", STATE_SECRET as string).update(payload).digest());
  return `${payload}.${signature}`;
}

export function verifyState(token: string): AuthState | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;

  const expected = base64url(createHmac("sha256", STATE_SECRET as string).update(payload).digest());
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(base64urlDecode(payload).toString("utf8"));
    if (typeof parsed.userId !== "string" || typeof parsed.householdId !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}
