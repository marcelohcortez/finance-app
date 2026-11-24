import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseMock";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: supabaseMock }));

import { createTransaction, deleteTransaction, listTransactions } from "./transactions";

describe("transactions data layer", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
  });

  it("lists the most recent transactions up to the given limit", async () => {
    const rows = [{ id: "1", amount: 12.5 }];
    const builder = createQueryBuilder({ data: rows, error: null });
    supabaseMock.from.mockReturnValue(builder);

    const result = await listTransactions(10);

    expect(result).toBe(rows);
    expect(supabaseMock.from).toHaveBeenCalledWith("transactions");
    expect(builder.limit).toHaveBeenCalledWith(10);
  });

  it("defaults to a limit of 50", async () => {
    const builder = createQueryBuilder({ data: [], error: null });
    supabaseMock.from.mockReturnValue(builder);

    await listTransactions();

    expect(builder.limit).toHaveBeenCalledWith(50);
  });

  it("throws when Supabase returns an error", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: null, error: new Error("boom") }));

    await expect(listTransactions()).rejects.toThrow("boom");
  });

  it("creates a transaction", async () => {
    const row = { id: "2", amount: 67.84, direction: "debit" };
    const builder = createQueryBuilder({ data: row, error: null });
    supabaseMock.from.mockReturnValue(builder);

    const result = await createTransaction({
      user_id: "u1",
      household_id: "h1",
      account_id: "acc1",
      amount: 67.84,
      direction: "debit",
    });

    expect(result).toBe(row);
    expect(builder.insert).toHaveBeenCalledWith({
      user_id: "u1",
      household_id: "h1",
      account_id: "acc1",
      amount: 67.84,
      direction: "debit",
    });
  });

  it("deletes a transaction by id", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await deleteTransaction("t1");

    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", "t1");
  });
});
