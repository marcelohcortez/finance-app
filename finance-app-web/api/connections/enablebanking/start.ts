import { randomUUID } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCurrentUserId } from "../../_lib/auth.js";
import { signState, startAuthorization } from "../../_lib/enablebanking.js";
import { householdIdForUser } from "../../_lib/mcp.js";

// Begins a PSD2 consent redirect for one bank (aspsp). The browser calls this signed in, gets
// back a URL to the bank's own consent screen, and is sent there - enablebanking/callback.ts picks
// up when the bank redirects back.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const householdId = await householdIdForUser(userId);
  if (!householdId) return res.status(400).json({ error: "No household found for this user" });

  const body = req.body ?? {};
  const aspspName = typeof body.aspspName === "string" ? body.aspspName : "";
  const aspspCountry = typeof body.aspspCountry === "string" ? body.aspspCountry : "";
  const psuType = body.psuType === "business" ? "business" : "personal";
  if (!aspspName || !aspspCountry) {
    return res.status(400).json({ error: "aspspName and aspspCountry are required" });
  }

  const redirectBase = process.env.EB_REDIRECT_BASE_URL;
  if (!redirectBase) {
    return res.status(500).json({ error: "Server is missing EB_REDIRECT_BASE_URL" });
  }

  const state = signState({ userId, householdId, nonce: randomUUID() });
  // Enable Banking's documented cap is 180 days; the ASPSP may shorten it further.
  const validUntil = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();

  try {
    const { url } = await startAuthorization({
      aspspName,
      aspspCountry,
      psuType,
      redirectUrl: `${redirectBase}/api/connections/enablebanking/callback`,
      state,
      validUntil,
    });
    return res.status(200).json({ url });
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : "Enable Banking request failed" });
  }
}
