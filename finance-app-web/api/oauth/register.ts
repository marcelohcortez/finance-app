import type { VercelRequest, VercelResponse } from "@vercel/node";
import { CORS_HEADERS, isAllowedRedirectUri, registerClient } from "../_lib/oauth.js";
import { clientIp, takeAttempt } from "../_lib/rateLimit.js";

// A legitimate client registers once; this only stops an IP spamming new oauth_clients rows.
const WINDOW_SECONDS = 60 * 60;

// Dynamic client registration (RFC 7591). Clients register here before starting sign-in.
// Registering alone grants no access: a user must still approve on the consent page.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) res.setHeader(key, value);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(405).end();
  }

  const { allowed } = await takeAttempt(`oauth-register:ip:${clientIp(req)}`, 10, WINDOW_SECONDS);
  if (!allowed) return res.status(429).json({ error: "rate_limited" });

  const body = (req.body ?? {}) as Record<string, unknown>;
  const redirectUris: unknown[] = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
  if (redirectUris.length === 0 || !redirectUris.every(isAllowedRedirectUri)) {
    return res.status(400).json({
      error: "invalid_redirect_uri",
      error_description: "redirect_uris must be HTTPS URLs (or localhost)",
    });
  }

  const name = typeof body.client_name === "string" ? body.client_name.trim().slice(0, 100) : "";
  const client = await registerClient(name || "MCP client", redirectUris as string[]);

  return res.status(201).json({
    client_id: client.clientId,
    client_name: client.clientName,
    redirect_uris: client.redirectUris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code"],
    response_types: ["code"],
  });
}
