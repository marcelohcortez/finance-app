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

/**
 * Resolves the signed-in user and whether they hold the admin role, from the same Bearer token
 * used by getCurrentUserId. The role lives in app_metadata, which only the service-role key can
 * set (see api/admin/users.ts) - a signed-in user can never grant it to themselves.
 */
export async function getCurrentAdmin(req: VercelRequest): Promise<{ userId: string } | null> {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;
  if (data.user.app_metadata?.role !== "admin") return null;
  return { userId: data.user.id };
}
