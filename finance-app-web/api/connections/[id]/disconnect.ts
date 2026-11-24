import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCurrentUserId } from "../../_lib/auth.js";
import { closeSession } from "../../_lib/enablebanking.js";
import { householdIdForUser } from "../../_lib/mcp.js";
import { supabaseAdmin } from "../../_lib/supabaseAdmin.js";

// Provider-agnostic: works the same for enablebanking and (once built) coinbase connections.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const householdId = await householdIdForUser(userId);
  if (!householdId) return res.status(400).json({ error: "No household found for this user" });

  const id = typeof req.query.id === "string" ? req.query.id : "";
  if (!id) return res.status(400).json({ error: "Missing connection id" });

  const { data: connection, error } = await supabaseAdmin
    .from("external_connections")
    .select("*")
    .eq("id", id)
    .eq("household_id", householdId)
    .maybeSingle();

  if (error || !connection) return res.status(404).json({ error: "Connection not found" });

  if (connection.provider === "enablebanking" && connection.provider_session_id) {
    try {
      await closeSession(connection.provider_session_id);
    } catch {
      // The bank-side session may already be expired or closed - still mark it revoked below.
    }
  }

  const { error: updateError } = await supabaseAdmin
    .from("external_connections")
    .update({ status: "revoked" })
    .eq("id", id);
  if (updateError) return res.status(500).json({ error: updateError.message });

  return res.status(200).json({ ok: true });
}
