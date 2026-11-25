import type { VercelRequest, VercelResponse } from "@vercel/node";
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
    return res.status(200).json(summary);
  } catch (err) {
    return res.status(500).json({ error: err instanceof Error ? err.message : "Sync failed" });
  }
}
