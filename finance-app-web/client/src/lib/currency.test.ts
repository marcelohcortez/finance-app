import { describe, expect, it } from "vitest";
import { currencySymbol, formatMoney, MONEY_MASK, maskIfHidden } from "./currency";

describe("maskIfHidden", () => {
  it("shows the real amount when revealed", () => {
    expect(maskIfHidden(formatMoney(100, "USD", 0), true)).toBe("$100");
  });

  it("shows *** instead of the amount when hidden", () => {
    expect(maskIfHidden(formatMoney(100, "USD", 0), false)).toBe(MONEY_MASK);
    expect(MONEY_MASK).toBe("***");
  });
});

describe("formatMoney", () => {
  it("formats SEK with Swedish formatting", () => {
    expect(formatMoney(1234.5, "SEK", 0)).toContain("1");
    expect(formatMoney(1234.5, "SEK", 0)).toContain("kr");
  });

  it("formats EUR as before", () => {
    expect(formatMoney(1234.5, "EUR")).toBe("€1,234.50");
  });

  it("formats USD with a dollar sign", () => {
    expect(formatMoney(1234.5, "USD", 0)).toBe("$1,235");
  });

  it("formats BRL with the real sign", () => {
    expect(formatMoney(1234.5, "BRL", 0)).toContain("R$");
  });
});

describe("currencySymbol", () => {
  it("returns the euro sign for EUR", () => {
    expect(currencySymbol("EUR")).toBe("€");
  });

  it("returns the dollar sign for USD", () => {
    expect(currencySymbol("USD")).toBe("$");
  });
});
