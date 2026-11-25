import { createSign, randomBytes } from "node:crypto";

// Server-only Coinbase CDP API key client (consumer/"Coinbase App" access, confirmed against a
// real account 2026-11-25 - see BANK_CONNECTIONS_RESEARCH.md). Unlike Enable Banking, there's no
// per-connection OAuth session: a CDP API key is itself the full, permanent credential, so it's
// never written to Supabase at all - it lives only in COINBASE_API_KEY_NAME/COINBASE_PRIVATE_KEY.

const KEY_NAME = process.env.COINBASE_API_KEY_NAME;
const PRIVATE_KEY = process.env.COINBASE_PRIVATE_KEY;
const API_HOST = "api.coinbase.com";

if (!KEY_NAME || !PRIVATE_KEY) {
  throw new Error("Missing COINBASE_API_KEY_NAME or COINBASE_PRIVATE_KEY server environment variables.");
}

function base64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Each CDP request carries its own short-lived (120s) JWT, signed with the key's own private key
// - there's no separate token-exchange step like OAuth. ES256 specifically: Coinbase's docs warn
// Ed25519 keys (their default) aren't supported for this consumer API, only ECDSA/ES256 ones.
// Node's ECDSA signatures are DER-encoded by default; `dsaEncoding: "ieee-p1363"` gets the raw
// r||s format JWS requires instead.
function signJwt(method: string, path: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "ES256", kid: KEY_NAME, nonce: randomBytes(16).toString("hex") };
  const payload = { sub: KEY_NAME, iss: "cdp", nbf: now, exp: now + 120, uri: `${method} ${API_HOST}${path}` };
  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const signature = createSign("sha256").update(signingInput).sign({ key: PRIVATE_KEY as string, dsaEncoding: "ieee-p1363" });
  return `${signingInput}.${base64url(signature)}`;
}

async function cbFetch<T>(method: string, path: string): Promise<T> {
  const res = await fetch(`https://${API_HOST}${path}`, {
    method,
    headers: { Authorization: `Bearer ${signJwt(method, path)}` },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message = (body && (body.message || body.error)) || `Coinbase request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

export type CoinbaseAccount = {
  id: string;
  name: string;
  type: string;
  currency: { code: string };
  balance: { amount: string; currency: string };
};

export async function listAccounts(): Promise<CoinbaseAccount[]> {
  const data = await cbFetch<{ data?: CoinbaseAccount[] }>("GET", "/v2/accounts");
  return data.data ?? [];
}

// Public market-data endpoint: the price of 1 unit of `currency` in every fiat currency Coinbase
// quotes (not just majors - confirmed to include SEK and BRL, not just EUR/USD). Lets the app
// convert a coin quantity to the household's selected display currency directly, with no separate
// USD-as-an-intermediate FX step.
export async function getExchangeRates(currency: string): Promise<Record<string, string>> {
  const data = await cbFetch<{ data?: { rates?: Record<string, string> } }>("GET", `/v2/exchange-rates?currency=${encodeURIComponent(currency)}`);
  return data.data?.rates ?? {};
}

export type CoinbaseTransaction = {
  id: string;
  type: string;
  amount: { amount: string; currency: string };
  created_at: string;
};

export async function listTransactions(
  accountId: string,
): Promise<{ transactions: CoinbaseTransaction[] }> {
  const data = await cbFetch<{ data?: CoinbaseTransaction[] }>("GET", `/v2/accounts/${accountId}/transactions`);
  return { transactions: data.data ?? [] };
}
