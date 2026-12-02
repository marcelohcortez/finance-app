import { withCors } from "../_lib/cors.js";
import { randomUUID } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCurrentUserId } from "../_lib/auth.js";
import { closeSession, exchangeCode, listAspsps, signState, startAuthorization, verifyState } from "../_lib/enablebanking.js";
import { householdIdForUser } from "../_lib/mcp.js";
import { decryptSecret, encryptSecret } from "../_lib/secretBox.js";
import { supabaseAdmin } from "../_lib/supabaseAdmin.js";
import { refreshInvestmentPrices } from "../_lib/prices.js";
import { getTodaySyncCount, syncAllConnections } from "../_lib/syncAccounts.js";

// A single dynamic-segment function for every /api/connections/* route. The Vercel Hobby plan
// caps a deployment at 12 serverless functions - this project was already at 10, and the bank
// connections work needs an enablebanking endpoint now, a Coinbase one later, plus disconnect.
// Folding them into one function (dispatched on the `action` segment + method here, not separate
// files) keeps the function count flat no matter how many providers this grows to. (A `[...path]`
// catch-all would have let start/callback/disconnect keep distinct URL suffixes, but Vercel's
// zero-config function routing - this isn't a Next.js project - doesn't recognize that syntax;
// confirmed by a real deploy returning a platform-level 404 for it. Single `[action]` segments
// are the convention that actually works here, same as the existing [clientId].ts route.)

async function handleEnablebankingStart(req: VercelRequest, res: VercelResponse) {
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
      redirectUrl: `${redirectBase}/api/connections/enablebanking`,
      state,
      validUntil,
    });
    return res.status(200).json({ url });
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : "Enable Banking request failed" });
  }
}

// The bank redirects the PSU's browser straight here after consent - no Authorization header,
// no signed-in session to read. `state` (HMAC-signed by handleEnablebankingStart) is what tells
// us which household/user this connection belongs to.
async function handleEnablebankingCallback(req: VercelRequest, res: VercelResponse) {
  const { code, state, error, error_description } = req.query as Record<string, string | undefined>;

  if (error) {
    return res.redirect(302, `/settings?connection_error=${encodeURIComponent(error_description ?? error)}`);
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
        provider_session_id_encrypted: encryptSecret(session.sessionId),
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

    return res.redirect(302, "/settings?connection=success");
  } catch (err) {
    return res.redirect(302, `/settings?connection_error=${encodeURIComponent(err instanceof Error ? err.message : "Connection failed")}`);
  }
}

// Looks up Enable Banking's own exact aspsp name/country for a given country - exists because
// guessing the exact string (e.g. "Novo Banco" vs whatever Enable Banking actually calls it)
// twice already produced a "wrong ASPSP"/404-style rejection instead of a working connection.
// No auth check: this just lists which banks exist in a country (the same public information
// Enable Banking's own docs list), nothing account- or household-specific.
async function handleListAspsps(req: VercelRequest, res: VercelResponse) {
  const country = typeof req.query.country === "string" ? req.query.country : "";
  if (!country) return res.status(400).json({ error: "country is required" });

  try {
    const aspsps = await listAspsps(country);
    return res.status(200).json({ aspsps: aspsps.map((a) => ({ name: a.name, country: a.country, psu_types: a.psu_types })) });
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : "Enable Banking request failed" });
  }
}

// The Settings page's "Sync now" button - unlike the cron (CRON_SECRET-gated, syncs every
// household), this is a normal authenticated request scoped to the caller's own household only.
// GET just reports today's count (so the button can show it without triggering a sync); POST
// triggers one and returns the updated count alongside the result.
async function handleGetSyncCount(req: VercelRequest, res: VercelResponse) {
  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const householdId = await householdIdForUser(userId);
  if (!householdId) return res.status(400).json({ error: "No household found for this user" });

  try {
    const count = await getTodaySyncCount(householdId);
    return res.status(200).json({ count });
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : "Could not load the sync count" });
  }
}

async function handleManualSync(req: VercelRequest, res: VercelResponse) {
  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const householdId = await householdIdForUser(userId);
  if (!householdId) return res.status(400).json({ error: "No household found for this user" });

  try {
    const summary = await syncAllConnections({ householdId, triggeredBy: "manual" });
    const count = await getTodaySyncCount(householdId);
    return res.status(200).json({ ...summary, count });
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : "Sync failed" });
  }
}

// The Investments tab's "Sync now" button - refreshes current_price for every tracked investment
// immediately instead of waiting for the next 3x/day cron run. Unlike bank syncing, this isn't
// household-scoped: prices are shared public market data (CoinGecko/Stooq), not a per-consent
// resource, so there's no reason to filter by household - just require a signed-in caller so the
// endpoint isn't openly hammerable by anyone who finds the URL.
async function handlePricesSync(req: VercelRequest, res: VercelResponse) {
  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  try {
    const result = await refreshInvestmentPrices();
    return res.status(200).json(result);
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : "Price refresh failed" });
  }
}

// Provider-agnostic: works the same for enablebanking and (once built) coinbase connections.
async function handleDisconnect(req: VercelRequest, res: VercelResponse, connectionId: string) {
  const userId = await getCurrentUserId(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const householdId = await householdIdForUser(userId);
  if (!householdId) return res.status(400).json({ error: "No household found for this user" });

  const { data: connection, error } = await supabaseAdmin
    .from("external_connections")
    .select("*")
    .eq("id", connectionId)
    .eq("household_id", householdId)
    .maybeSingle();

  if (error || !connection) return res.status(404).json({ error: "Connection not found" });

  if (connection.provider === "enablebanking" && connection.provider_session_id_encrypted) {
    try {
      await closeSession(decryptSecret(connection.provider_session_id_encrypted));
    } catch {
      // The bank-side session may already be expired or closed - still mark it revoked below.
    }
  }

  const { error: updateError } = await supabaseAdmin
    .from("external_connections")
    .update({ status: "revoked" })
    .eq("id", connectionId);
  if (updateError) return res.status(500).json({ error: updateError.message });

  return res.status(200).json({ ok: true });
}

async function handler(req: VercelRequest, res: VercelResponse) {
  const action = typeof req.query.action === "string" ? req.query.action : "";

  if (action === "enablebanking") {
    if (req.method === "POST") return handleEnablebankingStart(req, res);
    if (req.method === "GET") return handleEnablebankingCallback(req, res);
    res.setHeader("Allow", "GET, POST");
    return res.status(405).end();
  }

  if (action === "aspsps") {
    if (req.method === "GET") return handleListAspsps(req, res);
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }

  if (action === "sync") {
    if (req.method === "GET") return handleGetSyncCount(req, res);
    if (req.method === "POST") return handleManualSync(req, res);
    res.setHeader("Allow", "GET, POST");
    return res.status(405).end();
  }

  if (action === "prices") {
    if (req.method === "POST") return handlePricesSync(req, res);
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  // Anything else is treated as a connection id, to disconnect it.
  if (req.method === "POST") return handleDisconnect(req, res, action);
  res.setHeader("Allow", "POST");
  return res.status(405).end();
}

export default withCors(handler);
