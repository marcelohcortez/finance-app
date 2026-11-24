/* Ledger Garden finance domain model: warm editorial UI, clear calculations, and calm data density. */

export type Account = {
  id: string;
  name: string;
  institution: string;
  type: "bank" | "wallet" | "cash";
  balance: number;
  currency: "EUR";
  accent: string;
};

export type Bill = {
  id: string;
  name: string;
  category: string;
  amount: number;
  dueDate: string;
  frequency: "weekly" | "monthly" | "yearly";
  paid: boolean;
  color: string;
};

export type Investment = {
  id: string;
  symbol: string;
  name: string;
  type: "crypto" | "stock";
  quantity: number;
  purchasePrice: number;
  currentPrice: number;
  change: number;
  color: string;
  note: string;
};

export type Transaction = {
  id: string;
  merchant: string;
  category: string;
  account: string;
  amount: number;
  direction: "credit" | "debit";
  date: string;
  icon: string;
  color: string;
};

export const accounts: Account[] = [
  { id: "nordea", name: "Main account", institution: "Nordea", type: "bank", balance: 8420.82, currency: "EUR", accent: "blue" },
  { id: "revolut", name: "Everyday wallet", institution: "Revolut", type: "wallet", balance: 1245.4, currency: "EUR", accent: "coral" },
  { id: "cash", name: "Cash reserve", institution: "Personal", type: "cash", balance: 1120.67, currency: "EUR", accent: "lime" },
];

export const bills: Bill[] = [
  { id: "rent", name: "Home rent", category: "Housing", amount: 980, dueDate: "2026-09-01", frequency: "monthly", paid: false, color: "pine" },
  { id: "internet", name: "Home internet", category: "Utilities", amount: 42, dueDate: "2026-09-02", frequency: "monthly", paid: false, color: "blue" },
  { id: "gym", name: "Fysioline", category: "Health", amount: 29, dueDate: "2026-09-05", frequency: "monthly", paid: true, color: "coral" },
  { id: "insurance", name: "Home insurance", category: "Protection", amount: 118, dueDate: "2026-09-12", frequency: "yearly", paid: false, color: "gold" },
];

export const investments: Investment[] = [
  { id: "btc", symbol: "BTC", name: "Bitcoin", type: "crypto", quantity: 0.064, purchasePrice: 40200, currentPrice: 105450, change: 8.4, color: "#B88225", note: "Buy & HODL" },
  { id: "eth", symbol: "ETH", name: "Ethereum", type: "crypto", quantity: 1.18, purchasePrice: 1840, currentPrice: 3210, change: 4.1, color: "#6172B7", note: "Buy & HODL" },
  { id: "snow", symbol: "SNOW", name: "ServiceNow", type: "stock", quantity: 3.45160845, purchasePrice: 144.87, currentPrice: 168.42, change: 2.8, color: "#2E7C82", note: "Active watch" },
];

export const transactions: Transaction[] = [
  { id: "t1", merchant: "Salary · August", category: "Income", account: "Nordea", amount: 3240, direction: "credit", date: "Aug 28", icon: "arrow-down-left", color: "lime" },
  { id: "t2", merchant: "K-Market Ruoholahti", category: "Groceries", account: "Revolut", amount: 67.84, direction: "debit", date: "Aug 29", icon: "shopping-basket", color: "blue" },
  { id: "t3", merchant: "HSL travel card", category: "Transport", account: "Nordea", amount: 62.7, direction: "debit", date: "Aug 29", icon: "train-front", color: "coral" },
  { id: "t4", merchant: "Steam", category: "Leisure", account: "Revolut", amount: 24.99, direction: "debit", date: "Aug 30", icon: "gamepad-2", color: "gold" },
  { id: "t5", merchant: "Freelance invoice", category: "Income", account: "Nordea", amount: 480, direction: "credit", date: "Aug 30", icon: "sparkles", color: "lime" },
];

export const monthlyCashflow = [
  { month: "Mar", income: 2890, spending: 1760 },
  { month: "Apr", income: 3120, spending: 1880 },
  { month: "May", income: 3020, spending: 2050 },
  { month: "Jun", income: 3280, spending: 1920 },
  { month: "Jul", income: 3180, spending: 2140 },
  { month: "Aug", income: 3720, spending: 1890 },
];

export const spendingBreakdown = [
  { label: "Housing", value: 980, color: "#123B36" },
  { label: "Food", value: 390, color: "#4F7F92" },
  { label: "Transport", value: 206, color: "#E98267" },
  { label: "Leisure", value: 174, color: "#C7F36B" },
  { label: "Other", value: 140, color: "#D9CFBF" },
];

export const formatCurrency = (value: number, decimals = 2) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);

export const investmentValue = (investment: Investment) => investment.quantity * investment.currentPrice;
export const investmentCost = (investment: Investment) => investment.quantity * investment.purchasePrice;
export const totalAccountBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
export const totalInvestmentValue = investments.reduce((sum, investment) => sum + investmentValue(investment), 0);
export const totalInvestmentCost = investments.reduce((sum, investment) => sum + investmentCost(investment), 0);
export const totalAssets = totalAccountBalance + totalInvestmentValue;
export const totalGain = totalInvestmentValue - totalInvestmentCost;
export const monthlyIncome = monthlyCashflow[monthlyCashflow.length - 1].income;
export const monthlySpending = monthlyCashflow[monthlyCashflow.length - 1].spending;

export const daysUntil = (isoDate: string) => {
  const today = new Date("2026-08-31T12:00:00");
  const due = new Date(`${isoDate}T12:00:00`);
  return Math.max(0, Math.round((due.getTime() - today.getTime()) / 86400000));
};
