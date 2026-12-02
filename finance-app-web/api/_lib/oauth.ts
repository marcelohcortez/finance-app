import { createHash, randomBytes } from "crypto";
import type { VercelRequest } from "@vercel/node";
import { supabaseAdmin } from "./supabaseAdmin.js";

// Access tokens last 90 days. A client with an expired token asks the user to connect again.
export const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 90;
// An authorization code only needs to live long enough to be exchanged for a token.
const CODE_TTL_SECONDS = 60 * 5;

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

// ---------- URLs ----------

/** The public origin claude.ai and the browser use, e.g. https://finance-app-web-alpha.vercel.app. */
export function publicBaseUrl(req: VercelRequest): string {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, "");
  const forwardedProto = req.headers["x-forwarded-proto"];
  const proto = (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto) ?? "https";
  const forwardedHost = req.headers["x-forwarded-host"];
  const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) ?? req.headers.host ?? "";
  return `${proto}://${host}`;
}

// ---------- discovery documents (RFC 9728 and RFC 8414) ----------

export function protectedResourceMetadata(base: string) {
  return {
    resource: `${base}/api/mcp`,
    authorization_servers: [base],
    bearer_methods_supported: ["header"],
    resource_name: "Morrow",
  };
}

export function authServerMetadata(base: string) {
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/api/oauth/token`,
    registration_endpoint: `${base}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
  };
}

// ---------- clients (RFC 7591) ----------

// Hosts an app may redirect the approval code to. Anything else is refused, so an app that isn't
// claude.ai can't receive a code even if the user clicks Allow. Add others via ALLOWED_REDIRECT_HOSTS
// (comma-separated, e.g. "chatgpt.com,example.ai").
const DEFAULT_REDIRECT_HOSTS = ["claude.ai", "claude.com"];

function allowedRedirectHosts(): string[] {
  const extra = (process.env.ALLOWED_REDIRECT_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return [...DEFAULT_REDIRECT_HOSTS, ...extra];
}

/**
 * Redirect URIs must be HTTPS on an allowed host, with no fragment. Plain HTTP is allowed only
 * for localhost, which only the person's own machine can reach.
 */
export function isAllowedRedirectUri(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    if (url.hash) return false;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") return url.protocol === "http:" || url.protocol === "https:";
    return url.protocol === "https:" && allowedRedirectHosts().includes(host);
  } catch {
    return false;
  }
}

export interface OAuthClient {
  clientId: string;
  clientName: string;
  redirectUris: string[];
}

export async function registerClient(clientName: string, redirectUris: string[]): Promise<OAuthClient> {
  const clientId = "mfc_" + randomBytes(16).toString("hex");
  const { error } = await supabaseAdmin
    .from("oauth_clients")
    .insert({ client_id: clientId, client_name: clientName, redirect_uris: redirectUris });
  if (error) throw error;
  return { clientId, clientName, redirectUris };
}

/** Returns the client only if the redirect URI is one it registered (exact match). */
export async function findClient(clientId: string, redirectUri: string): Promise<OAuthClient | null> {
  if (!clientId || !redirectUri || !isAllowedRedirectUri(redirectUri)) return null;
  const { data } = await supabaseAdmin
    .from("oauth_clients")
    .select("client_id, client_name, redirect_uris")
    .eq("client_id", clientId)
    .maybeSingle();
  if (!data || !data.redirect_uris.includes(redirectUri)) return null;
  return { clientId: data.client_id, clientName: data.client_name, redirectUris: data.redirect_uris };
}

// ---------- authorization codes ----------

export async function issueCode(params: {
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
}): Promise<string> {
  const code = randomBytes(32).toString("base64url");
  const { error } = await supabaseAdmin.from("oauth_codes").insert({
    code_hash: sha256(code),
    client_id: params.clientId,
    user_id: params.userId,
    redirect_uri: params.redirectUri,
    code_challenge: params.codeChallenge,
    expires_at: new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString(),
  });
  if (error) throw error;
  return code;
}

export interface ConsumedCode {
  clientId: string;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
}

/** Single use: the code is deleted as it is read, so a replay finds nothing. */
export async function consumeCode(code: string): Promise<ConsumedCode | null> {
  const hash = sha256(code);
  const { data } = await supabaseAdmin
    .from("oauth_codes")
    .select("client_id, user_id, redirect_uri, code_challenge")
    .eq("code_hash", hash)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (!data) return null;

  await supabaseAdmin.from("oauth_codes").delete().eq("code_hash", hash);
  return {
    clientId: data.client_id,
    userId: data.user_id,
    redirectUri: data.redirect_uri,
    codeChallenge: data.code_challenge,
  };
}

/** PKCE (RFC 7636) with the S256 method. */
export function pkceMatches(verifier: string, challenge: string): boolean {
  return createHash("sha256").update(verifier).digest("base64url") === challenge;
}

// ---------- access tokens ----------

export async function issueAccessToken(clientId: string, userId: string): Promise<string> {
  const token = "mat_" + randomBytes(32).toString("hex");
  const { error } = await supabaseAdmin.from("oauth_tokens").insert({
    token_hash: sha256(token),
    client_id: clientId,
    user_id: userId,
    expires_at: new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000).toISOString(),
  });
  if (error) throw error;
  return token;
}

export interface Connection {
  clientId: string;
  clientName: string;
  connectedAt: string;
  expiresAt: string;
}

/** Apps the user has connected with OAuth and whose access has not expired, newest first. */
export async function listConnections(userId: string): Promise<Connection[]> {
  const { data: tokens } = await supabaseAdmin
    .from("oauth_tokens")
    .select("client_id, created_at, expires_at")
    .eq("user_id", userId)
    .gt("expires_at", new Date().toISOString());
  if (!tokens || tokens.length === 0) return [];

  // One app can have several tokens (e.g. after reconnecting); keep one row per app.
  const byClient = new Map<string, { connectedAt: string; expiresAt: string }>();
  for (const token of tokens) {
    const current = byClient.get(token.client_id);
    if (!current || token.created_at > current.connectedAt) {
      byClient.set(token.client_id, { connectedAt: token.created_at, expiresAt: token.expires_at });
    }
  }

  const { data: clients } = await supabaseAdmin
    .from("oauth_clients")
    .select("client_id, client_name")
    .in("client_id", Array.from(byClient.keys()));
  const nameOf = new Map((clients ?? []).map((client) => [client.client_id, client.client_name]));

  return Array.from(byClient.entries())
    .map(([clientId, { connectedAt, expiresAt }]) => ({
      clientId,
      clientName: nameOf.get(clientId) ?? "Unknown app",
      connectedAt,
      expiresAt,
    }))
    .sort((a, b) => b.connectedAt.localeCompare(a.connectedAt));
}

/** Disconnects one app for this user. Other apps are unaffected. */
export async function revokeConnection(userId: string, clientId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("oauth_tokens")
    .delete()
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .select("token_hash");
  return (data?.length ?? 0) > 0;
}

export async function userIdForAccessToken(token: string): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from("oauth_tokens")
    .select("user_id")
    .eq("token_hash", sha256(token))
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  return data?.user_id ?? null;
}
