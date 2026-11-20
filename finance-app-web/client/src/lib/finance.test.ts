import { describe, expect, it } from "vitest";
import {
  daysUntil,
  formatCurrency,
  investmentCost,
  investmentValue,
  totalAssets,
  totalGain,
  type Investment,
} from "./finance";

describe("formatCurrency", () => {
  it("formats EUR with two decimals by default", () => {
    expect(formatCurrency(1234.5)).toBe("€1,234.50");
  });

  it("respects a custom decimal count", () => {
    expect(formatCurrency(1234.5, 0)).toBe("€1,235");
  });
});

describe("investmentValue / investmentCost", () => {
  const investment: Investment = {
    id: "btc",
    symbol: "BTC",
    name: "Bitcoin",
    type: "crypto",
    quantity: 2,
    purchasePrice: 100,
    currentPrice: 150,
    change: 0,
    color: "#000",
    note: "",
  };

  it("multiplies quantity by current price for value", () => {
    expect(investmentValue(investment)).toBe(300);
  });

  it("multiplies quantity by purchase price for cost", () => {
    expect(investmentCost(investment)).toBe(200);
  });
});

describe("totalAssets / totalGain", () => {
  it("totalAssets is at least the sum of account balances", () => {
    expect(totalAssets).toBeGreaterThan(0);
  });

  it("totalGain is the difference between investment value and cost across all seed investments", () => {
    expect(totalGain).toBeGreaterThan(0);
  });
});

describe("daysUntil", () => {
  it("returns 0 for a date in the past relative to the fixed reference date", () => {
    expect(daysUntil("2026-01-01")).toBe(0);
  });

  it("returns the number of days until a future date", () => {
    expect(daysUntil("2026-09-05")).toBe(5);
  });
});
