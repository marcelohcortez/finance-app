import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseAdminMock";

const supabaseAdminMock = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), auth: { getUser: vi.fn() } }));
vi.mock("./supabaseAdmin", () => ({ supabaseAdmin: supabaseAdminMock }));

import { handleMessage, householdIdForUser } from "./mcp";

beforeEach(() => {
  supabaseAdminMock.from.mockReset();
});

describe("handleMessage / initialize & discovery", () => {
  it("answers initialize with the protocol version and server info", async () => {
    const response = (await handleMessage({ id: 1, method: "initialize" }, "u1", "h1")) as {
      result: { protocolVersion: string; serverInfo: { name: string } };
    };
    expect(response.result.protocolVersion).toBe("2025-03-26");
    expect(response.result.serverInfo.name).toBe("morrow-finance");
  });

  it("returns null for the initialized notification (no id)", async () => {
    const response = await handleMessage({ method: "notifications/initialized" }, "u1", "h1");
    expect(response).toBeNull();
  });

  it("lists every finance tool", async () => {
    const response = (await handleMessage({ id: 1, method: "tools/list" }, "u1", "h1")) as {
      result: { tools: { name: string }[] };
    };
    const names = response.result.tools.map((tool) => tool.name);
    expect(names).toContain("list_accounts");
    expect(names).toContain("create_transaction");
    expect(names).toContain("get_financial_summary");
  });

  it("returns a JSON-RPC error for an unknown method", async () => {
    const response = (await handleMessage({ id: 1, method: "bogus" }, "u1", "h1")) as { error: { code: number } };
    expect(response.error.code).toBe(-32601);
  });
});

describe("handleMessage / tools/call", () => {
  it("list_accounts scopes the query to the caller's household, not just their own user id", async () => {
    const rows = [{ id: "a1", name: "Nordea" }];
    const builder = createQueryBuilder({ data: rows, error: null });
    supabaseAdminMock.from.mockReturnValue(builder);

    const response = (await handleMessage(
      { id: 1, method: "tools/call", params: { name: "list_accounts", arguments: {} } },
      "u1",
      "h1"
    )) as { result: { content: { text: string }[] } };

    expect(supabaseAdminMock.from).toHaveBeenCalledWith("accounts");
    expect(builder.eq).toHaveBeenCalledWith("household_id", "h1");
    expect(JSON.parse(response.result.content[0].text)).toEqual(rows);
  });

  it("create_account rejects a missing name as a tool error, not a thrown exception", async () => {
    const response = (await handleMessage(
      { id: 1, method: "tools/call", params: { name: "create_account", arguments: { type: "bank" } } },
      "u1",
      "h1"
    )) as { result: { content: { text: string }[]; isError: boolean } };

    expect(response.result.isError).toBe(true);
    expect(response.result.content[0].text).toMatch(/name is required/);
  });

  it("create_account records both the creator's user id and the household id", async () => {
    const builder = createQueryBuilder({ data: { id: "a2" }, error: null });
    supabaseAdminMock.from.mockReturnValue(builder);

    await handleMessage(
      { id: 1, method: "tools/call", params: { name: "create_account", arguments: { name: "Shared wallet", type: "wallet" } } },
      "u1",
      "h1"
    );

    expect(builder.insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "u1", household_id: "h1" }));
  });

  it("update_account reports not found when no row matches id + household_id", async () => {
    const builder = createQueryBuilder({ data: null, error: null });
    supabaseAdminMock.from.mockReturnValue(builder);

    const response = (await handleMessage(
      { id: 1, method: "tools/call", params: { name: "update_account", arguments: { id: "missing", name: "x" } } },
      "u1",
      "h1"
    )) as { result: { content: { text: string }[]; isError: boolean } };

    expect(response.result.isError).toBe(true);
    expect(response.result.content[0].text).toMatch(/not found/);
  });

  it("an unknown tool name comes back as a tool error, not a protocol error", async () => {
    const response = (await handleMessage(
      { id: 1, method: "tools/call", params: { name: "delete_everything", arguments: {} } },
      "u1",
      "h1"
    )) as { result: { content: { text: string }[]; isError: boolean } };

    expect(response.result.isError).toBe(true);
    expect(response.result.content[0].text).toMatch(/unknown tool/);
  });
});

describe("householdIdForUser", () => {
  it("returns the household id for a member", async () => {
    supabaseAdminMock.from.mockReturnValue(createQueryBuilder({ data: { household_id: "h1" }, error: null }));

    const result = await householdIdForUser("u1");

    expect(result).toBe("h1");
    expect(supabaseAdminMock.from).toHaveBeenCalledWith("household_members");
  });

  it("returns null when the user has no household", async () => {
    supabaseAdminMock.from.mockReturnValue(createQueryBuilder({ data: null, error: null }));

    const result = await householdIdForUser("u1");

    expect(result).toBeNull();
  });
});
