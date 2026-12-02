import { withCors } from "../_lib/cors.js";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getCurrentAdmin } from "../_lib/auth.js";
import { supabaseAdmin } from "../_lib/supabaseAdmin.js";

// Account creation is admin-only: there is no public sign-up (disable_signup is set on the
// Supabase project, and the client no longer has a sign-up form). This is the only way new
// accounts get created. It never accepts or sets app_metadata/role, so it can only ever create
// ordinary users - the admin role is granted to exactly one account, out of band, and can't be
// escalated to through this endpoint.
async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST" && req.method !== "GET") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).end();
  }

  const admin = await getCurrentAdmin(req);
  if (!admin) {
    return res.status(403).json({ error: "Forbidden" });
  }

  if (req.method === "GET") {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers();
    if (error) {
      return res.status(400).json({ error: error.message });
    }
    const users = data.users.map((u) => ({
      id: u.id,
      email: u.email,
      createdAt: u.created_at,
      role: u.app_metadata?.role === "admin" ? "admin" : "member",
    }));
    return res.status(200).json({ users });
  }

  const body = req.body ?? {};
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Invalid email" });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" });
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error || !data.user) {
    return res.status(400).json({ error: error?.message ?? "Could not create user" });
  }

  return res.status(201).json({ id: data.user.id, email: data.user.email });
}

export default withCors(handler);
