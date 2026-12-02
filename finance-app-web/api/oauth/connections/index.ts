import { withCors } from "../../_lib/cors.js";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCurrentUserId } from "../../_lib/auth.js";
import { listConnections } from "../../_lib/oauth.js";

// Lists apps connected to this account, for the Settings page.
async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }

  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "unauthorized" });

  const connections = await listConnections(userId);
  return res.status(200).json({ connections });
}

export default withCors(handler);
