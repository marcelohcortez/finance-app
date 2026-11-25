import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryBuilder } from "./testing/supabaseMock";

const supabaseMock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: supabaseMock }));

import {
  createInvestment,
  deleteInvestment,
  investmentCost,
  investmentValue,
  listInvestments,
  updateInvestment,
  updateInvestmentPrice,
  type InvestmentRow,
} from "./investments";

describe("investments data layer", () => {
  beforeEach(() => {
    supabaseMock.from.mockReset();
  });

  it("lists investments", async () => {
    const rows = [{ id: "1", asset_symbol: "BTC" }];
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: rows, error: null }));

    const result = await listInvestments();

    expect(result).toBe(rows);
    expect(supabaseMock.from).toHaveBeenCalledWith("investments");
  });

  it("throws when Supabase returns an error", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: null, error: new Error("boom") }));

    await expect(listInvestments()).rejects.toThrow("boom");
  });

  it("creates an investment", async () => {
    const row = { id: "2", asset_symbol: "SNOW" };
    const builder = createQueryBuilder({ data: row, error: null });
    supabaseMock.from.mockReturnValue(builder);

    const result = await createInvestment({
      user_id: "u1",
      household_id: "h1",
      asset_type: "stock",
      asset_symbol: "SNOW",
      quantity: 3.4516,
      purchase_price: 144.87,
      purchase_date: "2026-08-28",
    });

    expect(result).toBe(row);
    expect(builder.insert).toHaveBeenCalledWith({
      user_id: "u1",
      household_id: "h1",
      asset_type: "stock",
      asset_symbol: "SNOW",
      quantity: 3.4516,
      purchase_price: 144.87,
      purchase_date: "2026-08-28",
    });
  });

  it("updates an investment's current price and timestamp", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-01T12:00:00Z"));
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await updateInvestmentPrice("inv1", 168.42);

    expect(builder.update).toHaveBeenCalledWith({
      current_price: 168.42,
      last_price_update: "2026-09-01T12:00:00.000Z",
    });
    expect(builder.eq).toHaveBeenCalledWith("id", "inv1");
    vi.useRealTimers();
  });

  it("edits an investment by id and returns the updated row", async () => {
    const row = { id: "inv1", asset_symbol: "ANT", currency: "SEK" };
    const builder = createQueryBuilder({ data: row, error: null });
    supabaseMock.from.mockReturnValue(builder);

    const result = await updateInvestment("inv1", { asset_symbol: "ANT", currency: "SEK" });

    expect(result).toBe(row);
    expect(builder.update).toHaveBeenCalledWith({ asset_symbol: "ANT", currency: "SEK" });
    expect(builder.eq).toHaveBeenCalledWith("id", "inv1");
  });

  it("throws when an edit fails", async () => {
    supabaseMock.from.mockReturnValue(createQueryBuilder({ data: null, error: new Error("nope") }));
    await expect(updateInvestment("inv1", { quantity: 1 })).rejects.toThrow("nope");
  });

  it("deletes an investment by id", async () => {
    const builder = createQueryBuilder({ error: null });
    supabaseMock.from.mockReturnValue(builder);

    await deleteInvestment("inv1");

    expect(builder.delete).toHaveBeenCalled();
    expect(builder.eq).toHaveBeenCalledWith("id", "inv1");
  });

  describe("pure value calculations", () => {
    const investment: InvestmentRow = {
      id: "1",
      user_id: "u1",
      account_id: null,
      asset_type: "crypto",
      asset_symbol: "BTC",
      quantity: 0.064,
      purchase_price: 40200,
      purchase_date: "2026-01-01",
      current_price: 105450,
      last_price_update: null,
      created_at: "2026-01-01",
    };

    it("computes current value as quantity times current price", () => {
      expect(investmentValue(investment)).toBeCloseTo(0.064 * 105450);
    });

    it("computes cost basis as quantity times purchase price", () => {
      expect(investmentCost(investment)).toBeCloseTo(0.064 * 40200);
    });
  });
});
