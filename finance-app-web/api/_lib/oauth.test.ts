import { createHash } from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseAdminMock";

const supabaseAdminMock = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), auth: { getUser: vi.fn() } }));
vi.mock("./supabaseAdmin", () => ({ supabaseAdmin: supabaseAdminMock }));

import {
  authServerMetadata,
  findClient,
  issueAccessToken,
  issueCode,
  isAllowedRedirectUri,
  pkceMatches,
  protectedResourceMetadata,
  registerClient,
  sha256,
  userIdForAccessToken,
} from "./oauth";

beforeEach(() => {
  supabaseAdminMock.from.mockReset();
  delete process.env.ALLOWED_REDIRECT_HOSTS;
});

describe("sha256 / pkceMatches", () => {
  it("hashes deterministically", () => {
    expect(sha256("abc")).toBe(createHash("sha256").update("abc").digest("hex"));
  });

  it("matches a verifier against its S256 challenge", () => {
    const verifier = "some-random-verifier";
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    expect(pkceMatches(verifier, challenge)).toBe(true);
    expect(pkceMatches("wrong-verifier", challenge)).toBe(false);
  });
});

describe("isAllowedRedirectUri", () => {
  it("allows https URLs on claude.ai or claude.com", () => {
    expect(isAllowedRedirectUri("https://claude.ai/api/mcp/callback")).toBe(true);
    expect(isAllowedRedirectUri("https://claude.com/callback")).toBe(true);
  });

  it("rejects http on a non-localhost host", () => {
    expect(isAllowedRedirectUri("http://claude.ai/callback")).toBe(false);
  });

  it("allows http on localhost for local testing", () => {
    expect(isAllowedRedirectUri("http://localhost:3000/callback")).toBe(true);
    expect(isAllowedRedirectUri("http://127.0.0.1:3000/callback")).toBe(true);
  });

  it("rejects an unrelated host", () => {
    expect(isAllowedRedirectUri("https://evil.example.com/callback")).toBe(false);
  });

  it("rejects a redirect URI with a fragment", () => {
    expect(isAllowedRedirectUri("https://claude.ai/callback#token=x")).toBe(false);
  });

  it("honors ALLOWED_REDIRECT_HOSTS for extra hosts", () => {
    process.env.ALLOWED_REDIRECT_HOSTS = "example.ai";
    expect(isAllowedRedirectUri("https://example.ai/callback")).toBe(true);
  });

  it("rejects non-string values", () => {
    expect(isAllowedRedirectUri(42)).toBe(false);
  });
});

describe("discovery documents", () => {
  it("protectedResourceMetadata points at /api/mcp", () => {
    expect(protectedResourceMetadata("https://morrow.example")).toEqual({
      resource: "https://morrow.example/api/mcp",
      authorization_servers: ["https://morrow.example"],
      bearer_methods_supported: ["header"],
      resource_name: "Morrow",
    });
  });

  it("authServerMetadata requires S256 PKCE and the authorization_code grant", () => {
    const metadata = authServerMetadata("https://morrow.example");
    expect(metadata.code_challenge_methods_supported).toEqual(["S256"]);
    expect(metadata.grant_types_supported).toEqual(["authorization_code"]);
  });
});

describe("registerClient", () => {
  it("inserts a client row and returns its generated id", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseAdminMock.from.mockReturnValue(builder);

    const client = await registerClient("Claude", ["https://claude.ai/callback"]);

    expect(client.clientId).toMatch(/^mfc_/);
    expect(client.clientName).toBe("Claude");
    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ client_name: "Claude", redirect_uris: ["https://claude.ai/callback"] })
    );
  });
});

describe("findClient", () => {
  it("returns null when the redirect URI wasn't registered for this client", async () => {
    supabaseAdminMock.from.mockReturnValue(
      createQueryBuilder({ data: { client_id: "c1", client_name: "Claude", redirect_uris: ["https://claude.ai/a"] }, error: null })
    );

    const client = await findClient("c1", "https://claude.ai/b");
    expect(client).toBeNull();
  });

  it("returns the client when the redirect URI matches", async () => {
    supabaseAdminMock.from.mockReturnValue(
      createQueryBuilder({ data: { client_id: "c1", client_name: "Claude", redirect_uris: ["https://claude.ai/a"] }, error: null })
    );

    const client = await findClient("c1", "https://claude.ai/a");
    expect(client).toEqual({ clientId: "c1", clientName: "Claude", redirectUris: ["https://claude.ai/a"] });
  });

  it("rejects a redirect URI that isn't on the allowlist before even querying", async () => {
    const client = await findClient("c1", "https://evil.example.com");
    expect(client).toBeNull();
    expect(supabaseAdminMock.from).not.toHaveBeenCalled();
  });
});

describe("issueCode", () => {
  it("stores a hash of the code, not the code itself", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseAdminMock.from.mockReturnValue(builder);

    const code = await issueCode({
      clientId: "c1",
      userId: "u1",
      redirectUri: "https://claude.ai/callback",
      codeChallenge: "challenge",
    });

    expect(code).toBeTruthy();
    const insertedRow = builder.insert.mock.calls[0][0] as { code_hash: string };
    expect(insertedRow.code_hash).toBe(sha256(code));
  });
});

describe("issueAccessToken / userIdForAccessToken", () => {
  it("issues a token hashed consistently with how lookups hash it", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseAdminMock.from.mockReturnValue(builder);

    const token = await issueAccessToken("c1", "u1");

    expect(token).toMatch(/^mat_/);
    const insertedRow = builder.insert.mock.calls[0][0] as { token_hash: string };
    expect(insertedRow.token_hash).toBe(sha256(token));
  });

  it("resolves the user id for a valid token", async () => {
    supabaseAdminMock.from.mockReturnValue(createQueryBuilder({ data: { user_id: "u1" }, error: null }));

    await expect(userIdForAccessToken("mat_whatever")).resolves.toBe("u1");
  });

  it("returns null for an unknown or expired token", async () => {
    supabaseAdminMock.from.mockReturnValue(createQueryBuilder({ data: null, error: null }));

    await expect(userIdForAccessToken("mat_bogus")).resolves.toBeNull();
  });
});
