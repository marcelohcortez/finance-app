/* Pure derived metrics for the dashboard, computed from real Supabase rows instead of mock data. */

import type { AccountRow } from "@/lib/data/accounts";
import type { CategoryRow } from "@/lib/data/categories";
import type { InvestmentRow } from "@/lib/data/investments";
import type { TransactionRow } from "@/lib/data/transactions";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const CATEGORY_PALETTE = ["#123B36", "#4F7F92", "#E98267", "#C7F36B", "#D9CFBF", "#6172B7", "#B88225"];

export const BILL_CATEGORY_COLORS: Record<string, string> = {
  Housing: "pine",
  Utilities: "blue",
  Health: "coral",
  Protection: "gold",
  Other: "blue",
};

// current_balance is a coin quantity for crypto accounts (e.g. 0.21996825 BTC), not an amount in
// the household's display currency - reference_prices (set by the sync job from Coinbase's
// exchange-rates endpoint) converts it; accounts without a matching rate yet (not synced, or the
// household just switched currencies before the next sync) fall back to the raw balance rather
// than silently showing nothing.
export const accountDisplayValue = (account: AccountRow, displayCurrency: string): number => {
  const rate = account.reference_prices?.[displayCurrency];
  if (account.type === "crypto" && typeof rate === "number") return account.current_balance * rate;
  return account.current_balance;
};

export const accountsTotal = (accounts: AccountRow[], displayCurrency: string) =>
  accounts.reduce((sum, account) => sum + accountDisplayValue(account, displayCurrency), 0);

// "Usable money" - everyday accounts you'd actually spend from, as opposed to money that's
// invested (crypto counts as invested even though it lives in the accounts table, not the
// investments one - see investedTotal).
export const liquidAccountsTotal = (accounts: AccountRow[], displayCurrency: string) =>
  accounts.filter((account) => account.type !== "crypto").reduce((sum, account) => sum + accountDisplayValue(account, displayCurrency), 0);

// Crypto accounts (Coinbase, synced with no cost-basis data - just a live balance) plus the
// investments table (BTC/ETH/SNOW-style positions with a tracked purchase price) - both are
// "invested" money from a net-worth point of view, just represented differently depending on
// whether this app knows what you originally paid for it.
export const investedTotal = (accounts: AccountRow[], investments: InvestmentRow[], displayCurrency: string) => {
  const cryptoAccounts = accounts
    .filter((account) => account.type === "crypto")
    .reduce((sum, account) => sum + accountDisplayValue(account, displayCurrency), 0);
  return cryptoAccounts + investmentsTotalValue(investments, displayCurrency);
};

// How much 1 unit of the investment's own currency is worth in the display currency. Falls back to
// 1 (unconverted) when the rates haven't been fetched yet, same spirit as accountDisplayValue.
export const investmentRate = (investment: InvestmentRow, displayCurrency?: string): number => {
  if (!displayCurrency || investment.currency === displayCurrency) return 1;
  return investment.reference_rates?.[displayCurrency] ?? 1;
};

// Without displayCurrency these are in the investment's own currency; with it, converted.
export const investmentValue = (investment: InvestmentRow, displayCurrency?: string) =>
  investment.quantity * investment.current_price * investmentRate(investment, displayCurrency);
export const investmentCost = (investment: InvestmentRow, displayCurrency?: string) =>
  investment.quantity * investment.purchase_price * investmentRate(investment, displayCurrency);

export const investmentsTotalValue = (investments: InvestmentRow[], displayCurrency?: string) =>
  investments.reduce((sum, investment) => sum + investmentValue(investment, displayCurrency), 0);
export const investmentsTotalCost = (investments: InvestmentRow[], displayCurrency?: string) =>
  investments.reduce((sum, investment) => sum + investmentCost(investment, displayCurrency), 0);

export const daysUntilDate = (isoDate: string, reference = new Date()): number => {
  const today = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const due = new Date(`${isoDate}T00:00:00`);
  return Math.round((due.getTime() - today.getTime()) / 86400000);
};

export type MonthlyCashflowPoint = { month: string; income: number; spending: number };

export function monthlyCashflow(
  transactions: TransactionRow[],
  monthsBack = 6,
  reference = new Date(),
): MonthlyCashflowPoint[] {
  const months: (MonthlyCashflowPoint & { key: string })[] = [];
  for (let i = monthsBack - 1; i >= 0; i--) {
    const d = new Date(reference.getFullYear(), reference.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, month: MONTH_LABELS[d.getMonth()], income: 0, spending: 0 });
  }
  const byKey = new Map(months.map((m) => [m.key, m]));

  for (const transaction of transactions) {
    const d = new Date(transaction.date);
    const bucket = byKey.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (!bucket) continue;
    if (transaction.direction === "credit") bucket.income += transaction.amount;
    else bucket.spending += transaction.amount;
  }

  return months.map(({ month, income, spending }) => ({ month, income, spending }));
}

export type SpendingSlice = { label: string; value: number; color: string };

export function spendingByCategory(
  transactions: TransactionRow[],
  categories: CategoryRow[],
  reference = new Date(),
): SpendingSlice[] {
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const totals = new Map<string, number>();

  for (const transaction of transactions) {
    if (transaction.direction !== "debit") continue;
    const d = new Date(transaction.date);
    if (d.getFullYear() !== reference.getFullYear() || d.getMonth() !== reference.getMonth()) continue;
    const label = (transaction.category_id && categoryById.get(transaction.category_id)?.name) || "Other";
    totals.set(label, (totals.get(label) ?? 0) + transaction.amount);
  }

  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], index) => ({ label, value, color: CATEGORY_PALETTE[index % CATEGORY_PALETTE.length] }));
}

// Income for one calendar month: money in (credit) that has been tagged with an income category.
// Untagged credits, such as transfers between the user's own accounts, don't count as income.
export function taggedIncomeForMonth(
  transactions: TransactionRow[],
  categories: CategoryRow[],
  month: { year: number; month: number },
): number {
  const incomeCategoryIds = new Set(categories.filter((category) => category.type === "income").map((category) => category.id));
  let total = 0;
  for (const transaction of transactions) {
    if (transaction.direction !== "credit" || !transaction.category_id || !incomeCategoryIds.has(transaction.category_id)) continue;
    const d = new Date(transaction.date);
    if (d.getFullYear() === month.year && d.getMonth() + 1 === month.month) total += transaction.amount;
  }
  return total;
}
