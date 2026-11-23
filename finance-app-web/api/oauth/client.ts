import type { VercelRequest, VercelResponse } from "@vercel/node";
import { findClient } from "../_lib/oauth.js";

// Used by the consent page to show the connecting app's name before the user approves.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }

  const clientId = typeof req.query.client_id === "string" ? req.query.client_id : "";
  const redirectUri = typeof req.query.redirect_uri === "string" ? req.query.redirect_uri : "";
  const client = await findClient(clientId, redirectUri);
  if (!client) {
    return res.status(400).json({
      error: "unknown_client",
      error_description: "This app is not registered for this redirect address.",
    });
  }
  return res.status(200).json({ client_name: client.clientName });
}
