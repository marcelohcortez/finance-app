import type { VercelRequest, VercelResponse } from "@vercel/node";
import { exchangeCode, verifyState } from "../../_lib/enablebanking.js";
import { supabaseAdmin } from "../../_lib/supabaseAdmin.js";

// The bank redirects the PSU's browser straight here after consent - no Authorization header,
// no signed-in session to read. `state` (HMAC-signed by start.ts) is what tells us which
// household/user this connection belongs to.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }

  const { code, state, error, error_description } = req.query as Record<string, string | undefined>;

  if (error) {
    return res.redirect(302, `/?connection_error=${encodeURIComponent(error_description ?? error)}`);
  }
  if (!code || !state) {
    return res.status(400).send("Missing code or state");
  }

  const parsed = verifyState(state);
  if (!parsed) {
    return res.status(400).send("Invalid or expired consent link");
  }

  try {
    const session = await exchangeCode(code);

    const { data: connection, error: insertError } = await supabaseAdmin
      .from("external_connections")
      .insert({
        household_id: parsed.householdId,
        provider: "enablebanking",
        institution_name: session.aspsp?.name ?? null,
        status: "active",
        consent_expires_at: session.validUntil,
        created_by: parsed.userId,
        provider_session_id: session.sessionId,
      })
      .select()
      .single();

    if (insertError || !connection) {
      throw new Error(insertError?.message ?? "Could not save the connection");
    }

    if (session.accounts.length > 0) {
      const links = session.accounts.map((account) => ({
        household_id: parsed.householdId,
        connection_id: connection.id,
        external_account_id: account.uid,
        raw_metadata: account,
      }));
      const { error: linksError } = await supabaseAdmin.from("external_account_links").insert(links);
      if (linksError) throw new Error(linksError.message);
    }

    return res.redirect(302, "/?connection=success");
  } catch (err) {
    return res.redirect(302, `/?connection_error=${encodeURIComponent(err instanceof Error ? err.message : "Connection failed")}`);
  }
}
