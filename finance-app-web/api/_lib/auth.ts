import type { VercelRequest } from "@vercel/node";
import { supabaseAdmin } from "./supabaseAdmin.js";

/**
 * Resolves the signed-in user from a Supabase access token sent as `Authorization: Bearer <jwt>`.
 * Used by the OAuth consent/connections endpoints, which run in the browser as the logged-in user
 * (as opposed to the MCP endpoint itself, which authenticates with our own OAuth access tokens).
 */
export async function getCurrentUserId(req: VercelRequest): Promise<string | null> {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}
