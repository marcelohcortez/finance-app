import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseMock";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: supabaseMock }));

import { createBill, deleteBill, listBills, setBillPaid } from "./bills";

describe("bills data layer", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
    supabaseMock.rpc.mockReset();
    supabaseMock.rpc.mockResolvedValue({ data: 0, error: null });
    vi.useRealTimers();
  });

  it("lists bills ordered by due date", async () => {
    const rows = [{ id: "1", name: "Rent" }];
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: rows, error: null }));

    const result = await listBills();

    expect(result).toBe(rows);
    expect(supabaseMock.from).toHaveBeenCalledWith("bills");
  });

  it("adds monthly occurrences up to six months ahead before listing", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-26T12:00:00Z"));
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: [], error: null }));

    await listBills();

    expect(supabaseMock.rpc).toHaveBeenCalledWith("materialize_monthly_bills", { p_until: "2027-05-01" });
    expect(supabaseMock.rpc.mock.invocationCallOrder[0]).toBeLessThan(supabaseMock.from.mock.invocationCallOrder[0]);
  });

  it("throws when Supabase returns an error", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: null, error: new Error("boom") }));

    await expect(listBills()).rejects.toThrow("boom");
  });

  it("throws when adding monthly occurrences fails", async () => {
    supabaseMock.rpc.mockResolvedValue({ data: null, error: new Error("rpc failed") });

    await expect(listBills()).rejects.toThrow("rpc failed");
    expect(supabaseMock.from).not.toHaveBeenCalled();
  });

  it("creates a bill", async () => {
    const row = { id: "2", name: "Internet" };
    const builder = createQueryBuilder({ data: row, error: null });
    supabaseMock.from.mockReturnValue(builder);

    const result = await createBill({
      user_id: "u1",
      household_id: "h1",
      name: "Internet",
      amount: 42,
      frequency: "monthly",
      due_date: "2026-09-02",
    });

    expect(result).toBe(row);
    expect(builder.insert).toHaveBeenCalledWith({
      user_id: "u1",
      household_id: "h1",
      name: "Internet",
      amount: 42,
      frequency: "monthly",
      due_date: "2026-09-02",
    });
  });

  it("marks a bill as paid and stamps today's date", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-01T12:00:00Z"));
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await setBillPaid("bill1", true);

    expect(builder.update).toHaveBeenCalledWith({ paid: true, paid_date: "2026-09-01" });
    expect(builder.eq).toHaveBeenCalledWith("id", "bill1");
  });

  it("marks a bill as unpaid and clears the paid date", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await setBillPaid("bill1", false);

    expect(builder.update).toHaveBeenCalledWith({ paid: false, paid_date: null });
  });

  it("deletes a bill by id", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await deleteBill("bill1");

    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", "bill1");
  });
});
