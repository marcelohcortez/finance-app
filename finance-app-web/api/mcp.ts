import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleMessage, householdIdForUser } from "./_lib/mcp.js";
import { publicBaseUrl, userIdForAccessToken } from "./_lib/oauth.js";

// MCP endpoint (Streamable HTTP transport, JSON responses).
// Clients authenticate with: Authorization: Bearer <OAuth access token>

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const userId = token ? await userIdForAccessToken(token) : null;

  if (!userId) {
    const metadata = `${publicBaseUrl(req)}/.well-known/oauth-protected-resource`;
    res.setHeader("WWW-Authenticate", `Bearer realm="morrow", resource_metadata="${metadata}"`);
    return res.status(401).json({ error: "Unauthorized" });
  }

  const householdId = await householdIdForUser(userId);
  if (!householdId) {
    return res.status(500).json({ error: "No household found for this user" });
  }

  const body = req.body;
  const batch = Array.isArray(body) ? body : [body];
  const responses: unknown[] = [];
  for (const message of batch) {
    const response = await handleMessage(message, userId, householdId);
    if (response !== null) responses.push(response);
  }

  if (responses.length === 0) return res.status(202).end();
  return res.status(200).json(Array.isArray(body) ? responses : responses[0]);
}
