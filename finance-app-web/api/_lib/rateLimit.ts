import type { VercelRequest } from "@vercel/node";
import { supabaseAdmin } from "./supabaseAdmin.js";

export function clientIp(req: VercelRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ip = first?.split(",")[0]?.trim();
  return ip || "unknown";
}

/**
 * Checks and records one attempt against `key` using the `take_rate_limit_attempt` Postgres
 * function (see migration 012), which does the increment-and-compare atomically in the database -
 * necessary because serverless function instances share no memory with each other.
 *
 * Fails open: if the rate-limit check itself errors (e.g. a transient DB hiccup), the attempt is
 * allowed rather than locking everyone out of sign-in over an unrelated outage.
 */
export async function takeAttempt(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean }> {
  const { data, error } = await supabaseAdmin.rpc("take_rate_limit_attempt", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) return { allowed: true };
  return { allowed: Boolean(data) };
}
