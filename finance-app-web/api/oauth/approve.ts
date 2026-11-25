import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCurrentAdmin } from "../_lib/auth.js";
import { findClient, issueCode, publicBaseUrl, str } from "../_lib/oauth.js";

// Called by the consent page (same origin) when the signed-in user clicks Allow or Deny.
// Returns the URL to send the browser to: the app's redirect URI with ?code= (or ?error=).
// Only admins may connect apps: this is the only place access codes are issued.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const admin = await getCurrentAdmin(req);
  if (!admin) return res.status(403).json({ error: "forbidden", error_description: "Only admins can connect apps." });
  const userId = admin.userId;

  const p = (req.body ?? {}) as Record<string, unknown>;
  const clientId = str(p.client_id);
  const redirectUri = str(p.redirect_uri);

  // Until the redirect URI is verified as registered, errors must not be sent to it.
  const client = await findClient(clientId, redirectUri);
  if (!client) {
    return res.status(400).json({
      error: "unknown_client",
      error_description: "This app is not registered for this redirect address.",
    });
  }

  const state = str(p.state);
  const redirectWith = (params: Record<string, string>) => {
    const url = new URL(redirectUri);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    if (state) url.searchParams.set("state", state);
    return res.status(200).json({ redirect: url.toString() });
  };

  if (p.decision !== "allow") return redirectWith({ error: "access_denied" });
  if (str(p.response_type) !== "code") return redirectWith({ error: "unsupported_response_type" });
  if (str(p.code_challenge_method) !== "S256" || !str(p.code_challenge)) {
    return redirectWith({ error: "invalid_request", error_description: "PKCE with S256 is required" });
  }

  const base = publicBaseUrl(req);
  const resource = str(p.resource);
  if (resource && resource !== base && resource !== `${base}/api/mcp`) {
    return redirectWith({ error: "invalid_target" });
  }

  const code = await issueCode({ clientId, userId, redirectUri, codeChallenge: str(p.code_challenge) });
  return redirectWith({ code });
}
