import { withCors } from "../../_lib/cors.js";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCurrentUserId } from "../../_lib/auth.js";
import { revokeConnection } from "../../_lib/oauth.js";

// Disconnects one app for the signed-in user. Other connected apps are unaffected.
async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "DELETE") {
    res.setHeader("Allow", "DELETE");
    return res.status(405).end();
  }

  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "unauthorized" });

  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : "";
  const ok = await revokeConnection(userId, clientId);
  if (!ok) return res.status(404).json({ error: "not_found" });
  return res.status(200).json({ ok: true });
}

export default withCors(handler);
