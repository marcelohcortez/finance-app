import type { VercelRequest, VercelResponse } from "@vercel/node";
import { authServerMetadata, CORS_HEADERS, publicBaseUrl } from "../_lib/oauth.js";

// RFC 8414. Exposed at the root path /.well-known/oauth-authorization-server via a vercel.json
// rewrite, since Vercel functions must live under api/ but this must be served from the root.
export default function handler(req: VercelRequest, res: VercelResponse) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) res.setHeader(key, value);
  return res.status(200).json(authServerMetadata(publicBaseUrl(req)));
}
