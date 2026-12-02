import type { VercelRequest, VercelResponse } from "@vercel/node";

// Origins the Android app's WebView calls the API from. The web app is served from the same origin
// as the API, so it needs no CORS. Extra origins can be added with CORS_ALLOWED_ORIGINS (comma separated).
const APP_ORIGINS = ["https://localhost", "http://localhost", "capacitor://localhost"];

function allowedOrigins(): Set<string> {
  const extra = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return new Set([...APP_ORIGINS, ...extra]);
}

type Handler = (req: VercelRequest, res: VercelResponse) => unknown | Promise<unknown>;

// Adds CORS headers for the app's origins and answers preflight (OPTIONS) requests itself. Other
// origins get no CORS headers, so a browser on another site still cannot read the response. The API
// authenticates with a Bearer token, not cookies, so credentials are never allowed.
export function withCors(handler: Handler): Handler {
  return async (req, res) => {
    const origin = req.headers.origin;
    if (typeof origin === "string" && allowedOrigins().has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
      res.setHeader("Access-Control-Max-Age", "86400");
    }
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
    return handler(req, res);
  };
}
