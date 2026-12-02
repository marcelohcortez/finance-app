import type { VercelRequest, VercelResponse } from "@vercel/node";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withCors } from "./cors";

function fakeRequest(method: string, origin?: string): VercelRequest {
  return { method, headers: origin ? { origin } : {} } as unknown as VercelRequest;
}

function fakeResponse() {
  const headers: Record<string, string> = {};
  const res = {
    headers,
    statusCode: 0,
    ended: false,
    setHeader: (name: string, value: string) => {
      headers[name] = value;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    end() {
      res.ended = true;
      return res;
    },
  };
  return res;
}

afterEach(() => {
  delete process.env.CORS_ALLOWED_ORIGINS;
});

describe("withCors", () => {
  it("allows the app's origin and passes the request on", async () => {
    const handler = vi.fn();
    const res = fakeResponse();

    await withCors(handler)(fakeRequest("GET", "https://localhost"), res as unknown as VercelResponse);

    expect(res.headers["Access-Control-Allow-Origin"]).toBe("https://localhost");
    expect(res.headers["Access-Control-Allow-Headers"]).toContain("Authorization");
    expect(handler).toHaveBeenCalledOnce();
  });

  it("answers a preflight request itself without calling the handler", async () => {
    const handler = vi.fn();
    const res = fakeResponse();

    await withCors(handler)(fakeRequest("OPTIONS", "capacitor://localhost"), res as unknown as VercelResponse);

    expect(res.statusCode).toBe(204);
    expect(res.ended).toBe(true);
    expect(res.headers["Access-Control-Allow-Origin"]).toBe("capacitor://localhost");
    expect(handler).not.toHaveBeenCalled();
  });

  it("gives other origins no CORS headers", async () => {
    const res = fakeResponse();

    await withCors(vi.fn())(fakeRequest("GET", "https://evil.example"), res as unknown as VercelResponse);

    expect(res.headers["Access-Control-Allow-Origin"]).toBeUndefined();
  });

  it("allows extra origins from CORS_ALLOWED_ORIGINS", async () => {
    process.env.CORS_ALLOWED_ORIGINS = "https://example.app, https://other.app";
    const res = fakeResponse();

    await withCors(vi.fn())(fakeRequest("GET", "https://other.app"), res as unknown as VercelResponse);

    expect(res.headers["Access-Control-Allow-Origin"]).toBe("https://other.app");
  });

  it("never allows credentials", async () => {
    const res = fakeResponse();

    await withCors(vi.fn())(fakeRequest("GET", "https://localhost"), res as unknown as VercelResponse);

    expect(res.headers["Access-Control-Allow-Credentials"]).toBeUndefined();
  });
});
