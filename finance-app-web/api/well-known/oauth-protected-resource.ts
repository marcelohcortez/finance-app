import type { VercelRequest, VercelResponse } from "@vercel/node";
import { CORS_HEADERS, protectedResourceMetadata, publicBaseUrl } from "../_lib/oauth.js";

// RFC 9728. Exposed at the root path /.well-known/oauth-protected-resource via a vercel.json
// rewrite, since Vercel functions must live under api/ but this must be served from the root.
// The source directory deliberately does NOT start with a dot - Vercel's zero-config function
// discovery silently skips dot-prefixed directories under api/, so api/.well-known/ never became
// a function at all (confirmed: it 404'd even when hit directly at /api/.well-known/...).
export default function handler(req: VercelRequest, res: VercelResponse) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) res.setHeader(key, value);
  return res.status(200).json(protectedResourceMetadata(publicBaseUrl(req)));
}
