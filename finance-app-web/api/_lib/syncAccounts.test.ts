import { describe, expect, it, vi } from "vitest";
import type { CoinbaseTransaction } from "./coinbase";

// syncAccounts.ts imports supabaseAdmin/enablebanking/coinbase, each of which throws at import
// time without their own env vars - these tests only need the pure mapping functions below, so
// the modules are stubbed out rather than requiring real credentials just to import this file.
vi.mock("./supabaseAdmin", () => ({ supabaseAdmin: {} }));
vi.mock("./enablebanking", () => ({ getBalances: vi.fn(), getTransactions: vi.fn(), getSession: vi.fn() }));
vi.mock("./secretBox", () => ({ decryptSecret: vi.fn(), encryptSecret: vi.fn() }));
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

  // Real bug, confirmed against a live Novo Banco account 2026-11-25: "Accounting balance" (CLBD)
  // read 0 while "Interim available balance" (ITAV) - the true spendable figure - read 400. CLBD
  // used to be preferred, which synced 0 instead of the real balance.
  it("prefers ITAV (interim available) over CLBD when both are present and disagree", () => {
    const balances = [
      { name: "Interim available balance", amount: 400, currency: "EUR", balanceType: "ITAV" },
      { name: "Accounting balance", amount: 0, currency: "EUR", balanceType: "CLBD" },
    ];
    expect(pickPrimaryBalance(balances)).toEqual({ amount: 400, currency: "EUR" });
  });

  it("falls back to CLBD (closing booked) when there's no ITAV entry", () => {
    const balances = [
      { name: "Available balance", amount: 150, currency: "EUR", balanceType: "XPCD" },
      { name: "Closing booked", amount: 100, currency: "EUR", balanceType: "CLBD" },
    ];
    expect(pickPrimaryBalance(balances)).toEqual({ amount: 100, currency: "EUR" });
  });

  it("matches an 'interim available' name when the type code differs", () => {
    const balances = [{ name: "Interim available balance", amount: 80, currency: "SEK", balanceType: "CUSTOM" }];
    expect(pickPrimaryBalance(balances)).toEqual({ amount: 80, currency: "SEK" });
  });

  it("matches a 'closing booked' name when the type code differs", () => {
    const balances = [{ name: "Closing booked balance", amount: 80, currency: "SEK", balanceType: "CUSTOM" }];
    expect(pickPrimaryBalance(balances)).toEqual({ amount: 80, currency: "SEK" });
  });

  it("falls back to the first entry when nothing matches ITAV or CLBD", () => {
    const balances = [
      { name: "Balance of type Other", amount: 42, currency: "EUR", balanceType: "OTHR" },
      { name: "Something else", amount: 10, currency: "EUR", balanceType: "XPCD" },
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
  // Shape (snake_case, transaction_id null, remittance_information an array) confirmed against a
  // real Nordea response 2026-11-25 via api.enablebanking.com - the original camelCase mapping
  // silently dropped every one of 145 real transactions until this was fixed. Values here are
  // fabricated, not the real account's data.
  it("maps a real-shaped debit transaction, joining the remittance_information array", () => {
    const result = mapEnableBankingTransaction({
      entry_reference: "2026-11-20-00.00.00.000000",
      transaction_amount: { amount: "250.00", currency: "SEK" },
      credit_debit_indicator: "DBIT",
      status: "BOOK",
      booking_date: "2026-11-20",
      value_date: "2026-11-20",
      transaction_date: "2026-11-20",
      remittance_information: ["000012345", "Some Merchant"],
      transaction_id: null,
      creditor: null,
      debtor: null,
    });
    expect(result).toEqual({ externalId: "2026-11-20-00.00.00.000000", amount: 250, direction: "debit", description: "000012345 Some Merchant", date: "2026-11-20" });
  });

  it("maps a credit transaction", () => {
    const result = mapEnableBankingTransaction({
      entry_reference: "tx1",
      booking_date: "2026-11-01",
      transaction_amount: { amount: "100.50", currency: "EUR" },
      credit_debit_indicator: "CRDT",
      remittance_information: ["Salary"],
    });
    expect(result).toEqual({ externalId: "tx1", amount: 100.5, direction: "credit", description: "Salary", date: "2026-11-01" });
  });

  it("falls back to the creditor/debtor name when remittance_information is empty", () => {
    const result = mapEnableBankingTransaction({
      entry_reference: "tx2",
      value_date: "2026-11-02",
      transaction_amount: { amount: "-42.00", currency: "EUR" },
      credit_debit_indicator: "DBIT",
      remittance_information: [],
      creditor: { name: "K-Market" },
    });
    expect(result).toEqual({ externalId: "tx2", amount: 42, direction: "debit", description: "K-Market", date: "2026-11-02" });
  });

  it("falls back to the amount's sign when credit_debit_indicator is absent", () => {
    const result = mapEnableBankingTransaction({
      entry_reference: "tx3",
      booking_date: "2026-11-03",
      transaction_amount: { amount: "-10.00", currency: "EUR" },
    });
    expect(result?.direction).toBe("debit");
  });

  it("falls back to transaction_id when entry_reference is absent", () => {
    const result = mapEnableBankingTransaction({
      transaction_id: "tid-1",
      booking_date: "2026-11-04",
      transaction_amount: { amount: "5.00", currency: "EUR" },
    });
    expect(result?.externalId).toBe("tid-1");
  });

  it("returns null when transaction_id is null and entry_reference is absent", () => {
    expect(
      mapEnableBankingTransaction({ transaction_id: null, booking_date: "2026-11-05", transaction_amount: { amount: "5.00", currency: "EUR" } }),
    ).toBeNull();
  });

  it("returns null when the amount is missing", () => {
    expect(mapEnableBankingTransaction({ entry_reference: "tx4", booking_date: "2026-11-05" })).toBeNull();
  });

  it("returns null for a zero amount", () => {
    expect(
      mapEnableBankingTransaction({ entry_reference: "tx5", booking_date: "2026-11-05", transaction_amount: { amount: "0.00", currency: "EUR" } }),
    ).toBeNull();
  });

  it("returns null when there's no transaction id or date", () => {
    expect(mapEnableBankingTransaction({ transaction_amount: { amount: "5.00", currency: "EUR" } })).toBeNull();
  });
});
