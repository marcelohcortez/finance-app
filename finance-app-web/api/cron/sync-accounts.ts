import type { VercelRequest, VercelResponse } from "@vercel/node";
import { refreshInvestmentPrices } from "../_lib/prices.js";
import { syncAllConnections } from "../_lib/syncAccounts.js";

// Vercel's own convention for securing cron endpoints: set CRON_SECRET yourself, and Vercel's
// scheduler includes it as a Bearer token on every invocation it makes - this rejects anyone else
// who finds the URL. https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const expected = `Bearer ${process.env.CRON_SECRET}`;
  if (!process.env.CRON_SECRET || req.headers.authorization !== expected) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    const summary = await syncAllConnections();
    // Investment price refresh rides the same 3x/day schedule as the account sync - public market
    // data has no PSD2-style access-frequency limit to worry about, so no separate cadence or
    // manual-trigger endpoint is needed for this (unlike bank syncing).
    const prices = await refreshInvestmentPrices().catch((err) => ({
      updated: 0,
      skipped: [],
      error: err instanceof Error ? err.message : "Price refresh failed",
    }));
    return res.status(200).json({ ...summary, prices });
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Sync failed" });
  }
}
