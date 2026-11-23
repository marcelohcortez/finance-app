import type { VercelRequest, VercelResponse } from "@vercel/node";
import { CORS_HEADERS, protectedResourceMetadata, publicBaseUrl } from "../_lib/oauth.js";

// RFC 9728. Exposed at the root path /.well-known/oauth-protected-resource via a vercel.json
// rewrite, since Vercel functions must live under api/ but this must be served from the root.
export default function handler(req: VercelRequest, res: VercelResponse) {
  for (const [key, value] of Object.entries(CORS_HEADERS)) res.setHeader(key, value);
  return res.status(200).json(protectedResourceMetadata(publicBaseUrl(req)));
}
