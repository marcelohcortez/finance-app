import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseMock";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: supabaseMock }));

import { createAccount, deleteAccount, listAccounts, updateAccountBalance } from "./accounts";

describe("accounts data layer", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
  });

  it("lists accounts from the accounts table", async () => {
    const rows = [{ id: "1", name: "Nordea" }];
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: rows, error: null }));

    const result = await listAccounts();

    expect(result).toBe(rows);
    expect(supabaseMock.from).toHaveBeenCalledWith("accounts");
  });

  it("returns an empty array when no rows come back", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: null, error: null }));

    const result = await listAccounts();

    expect(result).toEqual([]);
  });

  it("throws when Supabase returns an error", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: null, error: new Error("boom") }));

    await expect(listAccounts()).rejects.toThrow("boom");
  });

  it("creates an account with the given fields", async () => {
    const row = { id: "2", name: "Revolut" };
    const builder = createQueryBuilder({ data: row, error: null });
    supabaseMock.from.mockReturnValue(builder);

    const result = await createAccount({ user_id: "u1", household_id: "h1", name: "Revolut", type: "wallet" });

    expect(result).toBe(row);
    expect(builder.insert).toHaveBeenCalledWith({ user_id: "u1", household_id: "h1", name: "Revolut", type: "wallet" });
  });

  it("updates an account's balance by id", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await updateAccountBalance("acc1", 1200.5);

    expect(builder.update).toHaveBeenCalledWith({ current_balance: 1200.5 });
    expect(builder.eq).toHaveBeenCalledWith("id", "acc1");
  });

  it("deletes an account by id", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await deleteAccount("acc1");

    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", "acc1");
  });
});
