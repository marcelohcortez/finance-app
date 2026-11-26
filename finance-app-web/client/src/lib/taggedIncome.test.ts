import { describe, expect, it } from "vitest";
import type { CategoryRow } from "@/lib/data/categories";
import type { TransactionRow } from "@/lib/data/transactions";
import { taggedIncomeForMonth } from "./dashboardCalculations";

const categories: CategoryRow[] = [
  { id: "salary", user_id: "u", household_id: "h", name: "Salary", icon: null, color: null, type: "income", created_at: "" },
  { id: "groceries", user_id: "u", household_id: "h", name: "Groceries", icon: null, color: null, type: "expense", created_at: "" },
];

const tx = (overrides: Partial<TransactionRow>): TransactionRow => ({
  id: "t",
  user_id: "u",
  household_id: "h",
  account_id: "a",
  category_id: null,
  amount: 0,
  direction: "credit",
  description: null,
  date: "2026-11-23T00:00:00Z",
  synced: true,
  source: "enablebanking",
  created_at: "",
  ...overrides,
});

describe("taggedIncomeForMonth", () => {
  it("counts only credits tagged with an income category", () => {
    const transactions = [
      tx({ id: "1", amount: 52460.85, category_id: "salary" }),
      tx({ id: "2", amount: 693 }), // untagged credit, e.g. a transfer: not income
      tx({ id: "3", amount: 500, category_id: "groceries" }), // expense category on a credit: not income
    ];
    expect(taggedIncomeForMonth(transactions, categories, { year: 2026, month: 11 })).toBe(52460.85);
  });

  it("ignores debits even when tagged with an income category", () => {
    const transactions = [tx({ amount: 100, direction: "debit", category_id: "salary" })];
    expect(taggedIncomeForMonth(transactions, categories, { year: 2026, month: 11 })).toBe(0);
  });

  it("only counts the requested month", () => {
    const transactions = [
      tx({ id: "1", amount: 1000, category_id: "salary", date: "2026-10-28T12:00:00Z" }),
      tx({ id: "2", amount: 2000, category_id: "salary", date: "2026-11-23T12:00:00Z" }),
    ];
    expect(taggedIncomeForMonth(transactions, categories, { year: 2026, month: 11 })).toBe(2000);
    expect(taggedIncomeForMonth(transactions, categories, { year: 2026, month: 10 })).toBe(1000);
    expect(taggedIncomeForMonth(transactions, categories, { year: 2026, month: 9 })).toBe(0);
  });
});
