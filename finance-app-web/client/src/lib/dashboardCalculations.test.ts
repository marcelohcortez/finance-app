import { describe, expect, it } from "vitest";
import type { AccountRow } from "@/lib/data/accounts";
import type { CategoryRow } from "@/lib/data/categories";
import type { InvestmentRow } from "@/lib/data/investments";
import type { TransactionRow } from "@/lib/data/transactions";
import {
  accountDisplayValue,
  accountsTotal,
  daysUntilDate,
  investedTotal,
  investmentCost,
  investmentValue,
  investmentsTotalCost,
  investmentsTotalValue,
  liquidAccountsTotal,
  monthlyCashflow,
  spendingByCategory,
} from "./dashboardCalculations";

const account = (overrides: Partial<AccountRow>): AccountRow => ({
  id: "a1",
  user_id: "u1",
  household_id: "h1",
  name: "Main",
  type: "bank",
  currency: "EUR",
  current_balance: 0,
  institution: null,
  reference_prices: null,
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

const investment = (overrides: Partial<InvestmentRow>): InvestmentRow => ({
  id: "i1",
  user_id: "u1",
  household_id: "h1",
  account_id: null,
  asset_type: "crypto",
  asset_symbol: "BTC",
  quantity: 1,
  purchase_price: 100,
  purchase_date: "2026-01-01T00:00:00Z",
  current_price: 100,
  last_price_update: null,
  created_at: "2026-01-01T00:00:00Z",
  currency: "USD",
  reference_rates: null,
  ...overrides,
});

const transaction = (overrides: Partial<TransactionRow>): TransactionRow => ({
  id: "t1",
  user_id: "u1",
  household_id: "h1",
  account_id: "a1",
  category_id: null,
  amount: 0,
  direction: "debit",
  description: null,
  date: "2026-08-15T00:00:00Z",
  synced: false,
  created_at: "2026-08-15T00:00:00Z",
  ...overrides,
});

describe("accountDisplayValue", () => {
  it("returns the raw balance for a non-crypto account", () => {
    expect(accountDisplayValue(account({ type: "bank", current_balance: 100 }), "SEK")).toBe(100);
  });

  it("converts a crypto quantity using its reference price for the display currency", () => {
    const btc = account({ type: "crypto", current_balance: 0.5, reference_prices: { SEK: 600000, USD: 60000 } });
    expect(accountDisplayValue(btc, "USD")).toBe(30000);
    expect(accountDisplayValue(btc, "SEK")).toBe(300000);
  });

  it("falls back to the raw balance when there's no rate for the display currency yet", () => {
    const btc = account({ type: "crypto", current_balance: 0.5, reference_prices: { USD: 60000 } });
    expect(accountDisplayValue(btc, "BRL")).toBe(0.5);
  });

  it("falls back to the raw balance when reference_prices is null", () => {
    expect(accountDisplayValue(account({ type: "crypto", current_balance: 0.5, reference_prices: null }), "USD")).toBe(0.5);
  });
});

describe("accountsTotal", () => {
  it("sums balances across accounts", () => {
    expect(accountsTotal([account({ current_balance: 100 }), account({ current_balance: 50 })], "EUR")).toBe(150);
  });

  it("returns 0 for no accounts", () => {
    expect(accountsTotal([], "EUR")).toBe(0);
  });

  it("converts crypto accounts before summing alongside fiat ones", () => {
    const accounts = [
      account({ type: "bank", current_balance: 100 }),
      account({ type: "crypto", current_balance: 0.5, reference_prices: { EUR: 50000 } }),
    ];
    expect(accountsTotal(accounts, "EUR")).toBe(25100);
  });
});

describe("liquidAccountsTotal / investedTotal", () => {
  const accounts = [
    account({ type: "bank", current_balance: 1000 }),
    account({ type: "cash", current_balance: 200 }),
    account({ type: "crypto", current_balance: 0.5, reference_prices: { EUR: 50000 } }),
  ];
  const investments = [investment({ quantity: 2, current_price: 150, purchase_price: 100 })];

  it("liquidAccountsTotal excludes crypto accounts", () => {
    expect(liquidAccountsTotal(accounts, "EUR")).toBe(1200);
  });

  it("investedTotal sums converted crypto accounts and the investments table", () => {
    expect(investedTotal(accounts, investments, "EUR")).toBe(25000 + 300);
  });

  it("both return 0 for empty input", () => {
    expect(liquidAccountsTotal([], "EUR")).toBe(0);
    expect(investedTotal([], [], "EUR")).toBe(0);
  });
});

describe("investmentValue / investmentCost", () => {
  it("multiplies quantity by current price for value", () => {
    expect(investmentValue(investment({ quantity: 2, current_price: 150 }))).toBe(300);
  });

  it("multiplies quantity by purchase price for cost", () => {
    expect(investmentCost(investment({ quantity: 2, purchase_price: 100 }))).toBe(200);
  });

  it("totals value and cost across a list", () => {
    const investments = [investment({ quantity: 2, current_price: 150, purchase_price: 100 }), investment({ quantity: 1, current_price: 50, purchase_price: 40 })];
    expect(investmentsTotalValue(investments)).toBe(350);
    expect(investmentsTotalCost(investments)).toBe(240);
  });

  it("converts into the display currency using the investment's reference rates", () => {
    const usd = investment({ quantity: 2, current_price: 100, purchase_price: 50, currency: "USD", reference_rates: { USD: 1, SEK: 10 } });
    expect(investmentValue(usd, "SEK")).toBe(2000);
    expect(investmentCost(usd, "SEK")).toBe(1000);
    expect(investmentValue(usd, "USD")).toBe(200);
  });

  it("falls back to the unconverted amount when rates haven't been fetched yet", () => {
    expect(investmentValue(investment({ quantity: 1, current_price: 100, currency: "USD", reference_rates: null }), "SEK")).toBe(100);
  });

  it("totals investments held in different currencies in one display currency", () => {
    const investments = [
      investment({ quantity: 1, current_price: 100, currency: "USD", reference_rates: { USD: 1, SEK: 10 } }),
      investment({ quantity: 1, current_price: 500, currency: "SEK", reference_rates: { SEK: 1, USD: 0.1 } }),
    ];
    expect(investmentsTotalValue(investments, "SEK")).toBe(1500);
  });
});

describe("daysUntilDate", () => {
  const reference = new Date("2026-08-31T12:00:00");

  it("returns 0 for today", () => {
    expect(daysUntilDate("2026-08-31", reference)).toBe(0);
  });

  it("returns a positive count for a future date", () => {
    expect(daysUntilDate("2026-09-05", reference)).toBe(5);
  });

  it("returns a negative count for an overdue date", () => {
    expect(daysUntilDate("2026-08-29", reference)).toBe(-2);
  });
});

describe("monthlyCashflow", () => {
  const reference = new Date("2026-08-31T12:00:00");

  it("buckets credit/debit transactions by month", () => {
    const result = monthlyCashflow(
      [
        transaction({ date: "2026-08-05T00:00:00Z", direction: "credit", amount: 1000 }),
        transaction({ date: "2026-08-10T00:00:00Z", direction: "debit", amount: 200 }),
        transaction({ date: "2026-07-20T00:00:00Z", direction: "credit", amount: 500 }),
      ],
      6,
      reference,
    );

    expect(result).toHaveLength(6);
    expect(result[result.length - 1]).toEqual({ month: "Aug", income: 1000, spending: 200 });
    expect(result[result.length - 2]).toEqual({ month: "Jul", income: 500, spending: 0 });
    expect(result[0]).toEqual({ month: "Mar", income: 0, spending: 0 });
  });

  it("returns zeroed months when there are no transactions", () => {
    const result = monthlyCashflow([], 3, reference);
    expect(result).toEqual([
      { month: "Jun", income: 0, spending: 0 },
      { month: "Jul", income: 0, spending: 0 },
      { month: "Aug", income: 0, spending: 0 },
    ]);
  });
});

describe("spendingByCategory", () => {
  const reference = new Date("2026-08-31T12:00:00");
  const categories: CategoryRow[] = [
    { id: "c1", user_id: "u1", household_id: "h1", name: "Groceries", icon: null, color: null, type: "expense", created_at: "" },
  ];

  it("groups debit transactions in the reference month by category name", () => {
    const result = spendingByCategory(
      [
        transaction({ date: "2026-08-05T00:00:00Z", direction: "debit", amount: 40, category_id: "c1" }),
        transaction({ date: "2026-08-10T00:00:00Z", direction: "debit", amount: 60, category_id: "c1" }),
        transaction({ date: "2026-08-10T00:00:00Z", direction: "debit", amount: 10, category_id: null }),
        transaction({ date: "2026-07-10T00:00:00Z", direction: "debit", amount: 999, category_id: "c1" }),
        transaction({ date: "2026-08-10T00:00:00Z", direction: "credit", amount: 999, category_id: "c1" }),
      ],
      categories,
      reference,
    );

    expect(result).toEqual([
      { label: "Groceries", value: 100, color: "#123B36" },
      { label: "Other", value: 10, color: "#4F7F92" },
    ]);
  });

  it("returns an empty list when there's no spending this month", () => {
    expect(spendingByCategory([], categories, reference)).toEqual([]);
  });
});
