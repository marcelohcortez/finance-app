import { describe, expect, it, vi } from "vitest";
import type { CoinbaseTransaction } from "./coinbase";

// syncAccounts.ts imports supabaseAdmin/enablebanking/coinbase, each of which throws at import
// time without their own env vars - these tests only need the pure mapping functions below, so
// the modules are stubbed out rather than requiring real credentials just to import this file.
vi.mock("./supabaseAdmin", () => ({ supabaseAdmin: {} }));
vi.mock("./enablebanking", () => ({ getBalances: vi.fn(), getTransactions: vi.fn() }));
vi.mock("./coinbase", () => ({ listAccounts: vi.fn(), listTransactions: vi.fn() }));

const { extractReferencePrices, mapCoinbaseTransaction, mapEnableBankingTransaction, pickPrimaryBalance } = await import("./syncAccounts");

describe("extractReferencePrices", () => {
  it("keeps only the currencies the app supports, parsed to numbers", () => {
    const rates = { SEK: "123.45", EUR: "10.5", JPY: "999", GBP: "8" };
    expect(extractReferencePrices(rates)).toEqual({ SEK: 123.45, EUR: 10.5 });
  });

  it("drops a currency Coinbase didn't quote a rate for", () => {
    expect(extractReferencePrices({ USD: "60000" })).toEqual({ USD: 60000 });
  });

  it("returns an empty object when nothing matches", () => {
    expect(extractReferencePrices({ JPY: "999" })).toEqual({});
  });
});

describe("pickPrimaryBalance", () => {
  it("returns null for an empty list", () => {
    expect(pickPrimaryBalance([])).toBeNull();
  });

  it("prefers a balance explicitly typed CLBD (closing booked)", () => {
    const balances = [
      { name: "Available balance", amount: 150, currency: "EUR", balanceType: "XPCD" },
      { name: "Closing booked", amount: 100, currency: "EUR", balanceType: "CLBD" },
    ];
    expect(pickPrimaryBalance(balances)).toEqual({ amount: 100, currency: "EUR" });
  });

  it("matches a 'closing booked' name when the type code differs", () => {
    const balances = [{ name: "Closing booked balance", amount: 80, currency: "SEK", balanceType: "CUSTOM" }];
    expect(pickPrimaryBalance(balances)).toEqual({ amount: 80, currency: "SEK" });
  });

  it("falls back to the first entry when nothing matches", () => {
    const balances = [
      { name: "Interim available", amount: 42, currency: "EUR", balanceType: "ITAV" },
      { name: "Other", amount: 10, currency: "EUR", balanceType: "OTHR" },
    ];
    expect(pickPrimaryBalance(balances)).toEqual({ amount: 42, currency: "EUR" });
  });
});

describe("mapCoinbaseTransaction", () => {
  const base: CoinbaseTransaction = { id: "tx1", type: "send", amount: { amount: "0", currency: "BTC" }, created_at: "2026-11-01T00:00:00Z" };

  it("maps a positive amount to credit", () => {
    const result = mapCoinbaseTransaction({ ...base, amount: { amount: "0.5", currency: "BTC" } });
    expect(result).toEqual({ externalId: "tx1", amount: 0.5, direction: "credit", description: "send", date: "2026-11-01T00:00:00Z" });
  });

  it("maps a negative amount to debit, with an absolute amount", () => {
    const result = mapCoinbaseTransaction({ ...base, amount: { amount: "-0.5", currency: "BTC" } });
    expect(result).toEqual({ externalId: "tx1", amount: 0.5, direction: "debit", description: "send", date: "2026-11-01T00:00:00Z" });
  });

  it("returns null for a zero-amount entry (non-monetary event, e.g. a pending request)", () => {
    expect(mapCoinbaseTransaction({ ...base, amount: { amount: "0", currency: "BTC" } })).toBeNull();
  });
});

describe("mapEnableBankingTransaction", () => {
  it("maps a credit transaction using creditDebitIndicator", () => {
    const result = mapEnableBankingTransaction({
      transactionId: "tx1",
      bookingDate: "2026-11-01",
      transactionAmount: { amount: "100.50", currency: "EUR" },
      creditDebitIndicator: "CRDT",
      remittanceInformationUnstructured: "Salary",
    });
    expect(result).toEqual({ externalId: "tx1", amount: 100.5, direction: "credit", description: "Salary", date: "2026-11-01" });
  });

  it("maps a debit transaction and falls back to the creditor name for a description", () => {
    const result = mapEnableBankingTransaction({
      transactionId: "tx2",
      valueDate: "2026-11-02",
      transactionAmount: { amount: "-42.00", currency: "EUR" },
      creditDebitIndicator: "DBIT",
      creditorName: "K-Market",
    });
    expect(result).toEqual({ externalId: "tx2", amount: 42, direction: "debit", description: "K-Market", date: "2026-11-02" });
  });

  it("falls back to the amount's sign when creditDebitIndicator is absent", () => {
    const result = mapEnableBankingTransaction({
      transactionId: "tx3",
      bookingDate: "2026-11-03",
      transactionAmount: { amount: "-10.00", currency: "EUR" },
    });
    expect(result?.direction).toBe("debit");
  });

  it("uses entryReference when transactionId is absent", () => {
    const result = mapEnableBankingTransaction({
      entryReference: "ref-1",
      bookingDate: "2026-11-04",
      transactionAmount: { amount: "5.00", currency: "EUR" },
    });
    expect(result?.externalId).toBe("ref-1");
  });

  it("returns null when the amount is missing", () => {
    expect(mapEnableBankingTransaction({ transactionId: "tx4", bookingDate: "2026-11-05" })).toBeNull();
  });

  it("returns null when there's no transaction id or date", () => {
    expect(mapEnableBankingTransaction({ transactionAmount: { amount: "5.00", currency: "EUR" } })).toBeNull();
  });
});
