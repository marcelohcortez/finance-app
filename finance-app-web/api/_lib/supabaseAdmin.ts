import { createClient } from "@supabase/supabase-js";

// Server-only client for the api/ routes. Deliberately reads plain (non-VITE_-prefixed) env vars
// so this service-role key can never end up inlined into the browser bundle by Vite.
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY server environment variables.");
}

export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});
