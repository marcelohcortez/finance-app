import type { VercelRequest, VercelResponse } from "@vercel/node";
import { ACCESS_TOKEN_TTL_SECONDS, CORS_HEADERS, consumeCode, issueAccessToken, pkceMatches, str } from "../_lib/oauth.js";
import { clientIp, takeAttempt } from "../_lib/rateLimit.js";

// A code exchange is normally one try per sign-in; this only stops an IP hammering the endpoint
// to guess code_verifier values or exhaust codes before the real client can redeem them.
const WINDOW_SECONDS = 15 * 60;

// Exchanges an authorization code for an access token (OAuth 2.1, PKCE required).
export default async function handler(req: VercelRequest, res: VercelResponse) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) res.setHeader(key, value);
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(405).end();
  }

  const { allowed } = await takeAttempt(`oauth-token:ip:${clientIp(req)}`, 20, WINDOW_SECONDS);
  if (!allowed) return res.status(429).json({ error: "rate_limited" });

  // Vercel parses both application/json and application/x-www-form-urlencoded bodies into req.body.
  const p = (req.body ?? {}) as Record<string, unknown>;

  if (str(p.grant_type) !== "authorization_code") {
    return res
      .status(400)
      .json({ error: "unsupported_grant_type", error_description: "grant_type must be authorization_code" });
  }

  const code = str(p.code);
  const verifier = str(p.code_verifier);
  if (!code || !verifier) {
    return res.status(400).json({ error: "invalid_request", error_description: "code and code_verifier are required" });
  }

  // consumeCode deletes the code, so it cannot be used twice even if the checks below fail.
  const stored = await consumeCode(code);
  if (
    !stored ||
    stored.clientId !== str(p.client_id) ||
    stored.redirectUri !== str(p.redirect_uri) ||
    !pkceMatches(verifier, stored.codeChallenge)
  ) {
    return res
      .status(400)
      .json({ error: "invalid_grant", error_description: "The authorization code is invalid, expired or already used" });
  }

  const accessToken = await issueAccessToken(stored.clientId, stored.userId);
  return res.status(200).json({ access_token: accessToken, token_type: "Bearer", expires_in: ACCESS_TOKEN_TTL_SECONDS });
}
