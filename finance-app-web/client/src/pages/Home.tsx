import Brand from "@/components/Brand";
/* Ledger Garden dashboard: editorial asymmetry, parchment surfaces, pine ink, and chartreuse action cues. */

import { apiUrl } from "@/lib/native";
import { useEffect, useMemo, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { FormEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { useLocation } from "wouter";
import AdminView from "@/components/AdminView";
import InvitesBell from "@/components/InvitesBell";
import ProfileMenu from "@/components/ProfileMenu";
import SectionEyebrow from "@/components/SectionEyebrow";
import SettingsView from "@/components/SettingsView";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useFinanceData } from "@/hooks/useFinanceData";
import { useCurrencyFormatter } from "@/hooks/useCurrencyFormatter";
import { useMoneyVisibility } from "@/contexts/MoneyVisibilityContext";
import { CURRENCIES, MONEY_MASK, type CurrencyCode } from "@/lib/currency";
import {
  accountDisplayValue,
  BILL_CATEGORY_COLORS,
  daysUntilDate,
  investedTotal,
  investmentCost,
  investmentValue,
  investmentsTotalCost,
  investmentsTotalValue,
  liquidAccountsTotal,
  taggedIncomeForMonth,
} from "@/lib/dashboardCalculations";
import { updateAccountBalance, type AccountRow, type AccountType } from "@/lib/data/accounts";
import { createBill, listBills, setBillPaid, updateBill, type BillRow } from "@/lib/data/bills";
import {
  BILL_STEP_LABELS,
  BILL_VIEWS,
  addMonths,
  billsInPeriod,
  compareYearMonth,
  currentYearMonth,
  formatPeriodLabel,
  formatShortDate,
  periodOverlaps,
  periodRange,
  periodStarts,
  stepPeriod,
  yearMonthOf,
  yearMonthToIso,
  type BillView,
  type YearMonth,
} from "@/lib/billPeriods";
import type { CategoryRow } from "@/lib/data/categories";
import { createInvestment, updateInvestment, type InvestmentRow } from "@/lib/data/investments";
import { createTransaction, updateTransaction, type TransactionRow } from "@/lib/data/transactions";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Bitcoin,
  CalendarDays,
  Check,
  ChevronDown,
  CreditCard,
  Database,
  Euro,
  Eye,
  EyeOff,
  Gauge,
  Landmark,
  LayoutDashboard,
  Menu,
  Pencil,
  Plus,
  Search,
  ShoppingBasket,
  Lightbulb,
  TrendingUp,
  WalletCards,
  X,
  ArrowLeftRight,
} from "lucide-react";

const navItems: { label: string; icon: LucideIcon; section: string }[] = [
  { label: "Overview", icon: LayoutDashboard, section: "overview" },
  { label: "Accounts", icon: WalletCards, section: "accounts" },
  { label: "Bills", icon: CalendarDays, section: "bills" },
  { label: "Transactions", icon: ArrowLeftRight, section: "transactions" },
  { label: "Investments", icon: TrendingUp, section: "investments" },
];

// Sections reachable by URL but not listed in navItems above (each has its own nav trigger
// elsewhere - Financial tips, the profile menu's Settings/Admin links) - only needed so the
// topbar breadcrumb shows the right title instead of falling back to "Overview" for these.
const EXTRA_PAGE_TITLES: Record<string, string> = { tips: "Financial tips", settings: "Settings", admin: "Admin" };

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: "Bank",
  wallet: "Wallet",
  cash: "Cash",
  crypto: "Crypto",
  credit_card: "Credit card",
  loan: "Loan",
};

const ASSET_NAMES: Record<string, string> = { BTC: "Bitcoin", ETH: "Ethereum", SNOW: "ServiceNow" };

const currentMonthLabel = () => new Date().toLocaleDateString("en-GB", { month: "long" }).toUpperCase();

const formatTransactionDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });

// Trims trailing zeros (0.21996825 BTC stays as-is; 0.50000000 shows as 0.5) rather than always
// padding to 8 places.
const formatCryptoQuantity = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 }).format(value);

// Coinbase crypto is always shown in this currency (not the display currency), per Marcelo.
const COINBASE_CRYPTO_CURRENCY = "USD" as const;
// Preset platforms offered in the investment form; "Other" reveals a free-text name.
const PLATFORM_OPTIONS = ["Nordnet", "Revolut", "Coinbase"];
const OTHER_PLATFORM = "Other";

function AccountValue({ account }: { account: AccountRow }) {
  const { formatCurrency, formatInCurrency } = useCurrencyFormatter();
  if (account.type !== "crypto") {
    return <strong className="account-value">{formatCurrency(account.current_balance)}</strong>;
  }
  // Coinbase crypto is always shown in USD, whatever the display currency is.
  const hasRate = typeof account.reference_prices?.[COINBASE_CRYPTO_CURRENCY] === "number";
  return (
    <div className="account-value">
      <strong>{hasRate ? formatInCurrency(accountDisplayValue(account, COINBASE_CRYPTO_CURRENCY), COINBASE_CRYPTO_CURRENCY) : "Price pending"}</strong>
      <span className="crypto-quantity">{formatCryptoQuantity(account.current_balance)} {account.currency}</span>
    </div>
  );
}

// Eye icon beside the dashboard total. Each press asks for the fingerprint (or password on the web)
// before showing or hiding the amounts.
function MoneyToggle() {
  const { revealed, toggle } = useMoneyVisibility();
  const label = revealed ? "Hide amounts" : "Show amounts";
  return (
    <button type="button" className="money-toggle" onClick={() => void toggle()} aria-pressed={revealed} aria-label={label} title={label}>
      {revealed ? <EyeOff size={17} strokeWidth={1.9} /> : <Eye size={17} strokeWidth={1.9} />}
    </button>
  );
}

function BrandMark() {
  return <Brand onDark label="Morrow home" />;
}

function TrendLine() {
  return (
    <svg className="trend-line" viewBox="0 0 310 72" preserveAspectRatio="none" aria-label="Portfolio value trend">
      <defs>
        <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#C7F36B" stopOpacity="0.26" />
          <stop offset="1" stopColor="#C7F36B" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 58 C24 60 31 50 49 53 S78 43 92 49 S113 45 128 37 S145 43 160 35 S182 39 197 28 S219 30 231 20 S251 24 265 14 S284 16 310 5 L310 72 L0 72Z" fill="url(#trendFill)" />
      <path d="M0 58 C24 60 31 50 49 53 S78 43 92 49 S113 45 128 37 S145 43 160 35 S182 39 197 28 S219 30 231 20 S251 24 265 14 S284 16 310 5" fill="none" stroke="#C7F36B" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      <circle cx="310" cy="5" r="4" fill="#C7F36B" />
    </svg>
  );
}

function CashflowChart({ data }: { data: { month: string; income: number; spending: number }[] }) {
  const { formatCompact, symbol, revealed } = useCurrencyFormatter();
  const axis = (text: string) => (revealed ? `${symbol}${text}` : MONEY_MASK);
  const maxValue = Math.max(1, ...data.flatMap((item) => [item.income, item.spending]));
  return (
    <div className="cashflow-chart" role="img" aria-label="Income and spending chart for the last six months">
      <div className="chart-y-axis">
        <span>{axis("4k")}</span><span>{axis("3k")}</span><span>{axis("2k")}</span><span>{axis("1k")}</span><span>{axis("0")}</span>
      </div>
      <div className="bars-area">
        <div className="chart-guides"><span /><span /><span /><span /><span /></div>
        <div className="bars-row">
          {data.map((item, index) => (
            <div className="bar-group" key={item.month}>
              <div className="bars">
                <span className="bar income" style={{ height: `${(item.income / maxValue) * 100}%` }} title={`${formatCompact(item.income)} income`} />
                <span className="bar spending" style={{ height: `${(item.spending / maxValue) * 100}%` }} title={`${formatCompact(item.spending)} spending`} />
              </div>
              <span className={index === data.length - 1 ? "bar-label selected" : "bar-label"}>{item.month}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DonutChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const { formatCompact } = useCurrencyFormatter();
  const total = data.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) {
    return <p className="auth-notice">No spending recorded this month yet.</p>;
  }
  let start = 0;
  const gradient = data.map((item) => {
    const end = start + (item.value / total) * 100;
    const slice = `${item.color} ${start}% ${end}%`;
    start = end;
    return slice;
  }).join(", ");

  return (
    <div className="donut-wrap">
      <div className="donut" style={{ background: `conic-gradient(${gradient})` }}>
        <div className="donut-hole"><strong>{formatCompact(total)}</strong><span>this month</span></div>
      </div>
      <div className="legend-list">
        {data.map((item) => (
          <div className="legend-item" key={item.label}>
            <span className="legend-swatch" style={{ background: item.color }} />
            <span>{item.label}</span>
            <strong>{formatCompact(item.value)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function AccountGlyph({ type }: { type: string }) {
  const Icon = type === "bank" ? Landmark : type === "wallet" ? CreditCard : Euro;
  return <div className={`account-glyph ${type}`}><Icon size={17} strokeWidth={1.8} /></div>;
}

function InvestmentBadge({ symbol, type }: { symbol: string; type: string }) {
  return (
    <div className={`investment-badge ${type}`}>
      {type === "crypto" ? <Bitcoin size={17} strokeWidth={2.1} /> : <span className="snow-mark">{symbol.charAt(0)}</span>}
      <span>{symbol}</span>
    </div>
  );
}

function BillRowItem({ bill, onToggle, onEdit }: { bill: BillRow; onToggle: (id: string) => void; onEdit: (bill: BillRow) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  const days = daysUntilDate(bill.due_date);
  const due = bill.paid ? (bill.paid_date ? `Paid ${formatShortDate(bill.paid_date)}` : "Paid") : days < 0 ? `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue` : days === 0 ? "Due today" : days === 1 ? "Tomorrow" : `In ${days} days`;
  const colorClass = BILL_CATEGORY_COLORS[bill.category] ?? "blue";
  return (
    <div className={`bill-row ${bill.paid ? "is-paid" : ""}`}>
      <div className={`bill-color ${colorClass}`} />
      <div className="bill-main">
        <div className="bill-name">{bill.name}</div>
        <div className="bill-meta">{bill.category} <span>·</span> {due}</div>
      </div>
      <strong className="bill-amount">{formatCurrency(bill.amount, 0)}</strong>
      <button className={`bill-status ${bill.paid ? "paid" : "due"}`} onClick={() => onToggle(bill.id)} aria-label={`Mark ${bill.name} as ${bill.paid ? "unpaid" : "paid"}`}>
        {bill.paid ? <Check size={14} strokeWidth={3} /> : "Mark paid"}
      </button>
      <button className="icon-button subtle" aria-label={`Edit ${bill.name}`} title="Edit" onClick={() => onEdit(bill)}><Pencil size={16} /></button>
    </div>
  );
}

function TransactionRowItem({ transaction, accountName, categoryName, onEdit }: { transaction: TransactionRow; accountName: string; categoryName: string; onEdit: (transaction: TransactionRow) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  const isCredit = transaction.direction === "credit";
  const Icon = isCredit ? ArrowDownLeft : ShoppingBasket;
  return (
    <div className="transaction-row">
      <div className={`transaction-icon ${isCredit ? "lime" : "blue"}`}><Icon size={16} strokeWidth={2} /></div>
      <div className="transaction-main"><strong>{transaction.description || (isCredit ? "Income" : "Expense")}</strong><span>{categoryName} <i>·</i> {accountName}</span></div>
      <span className="transaction-date">{formatTransactionDate(transaction.date)}</span>
      <strong className={`transaction-amount ${isCredit ? "credit" : "debit"}`}>{isCredit ? "+" : "−"}{formatCurrency(transaction.amount)}</strong>
      {transaction.source === "manual" && <button className="icon-button subtle" aria-label="Edit entry" title="Edit" onClick={() => onEdit(transaction)}><Pencil size={15} /></button>}
    </div>
  );
}

// Only real bank accounts can be picked when logging an entry or a bill - crypto wallets and the
// like aren't somewhere you pay from. Several accounts can share a name (e.g. Revolut keeps one
// per currency), so the currency is appended only when a name would otherwise be ambiguous.
function bankAccountOptions(accounts: AccountRow[]): { id: string; label: string }[] {
  const banks = accounts.filter((account) => account.type === "bank");
  return banks.map((account) => ({
    id: account.id,
    label: banks.filter((other) => other.name === account.name).length > 1 ? account.name + " (" + account.currency + ")" : account.name,
  }));
}

type EntryFormInput = {
  accountId: string | null;
  categoryId: string | null;
  amount: number;
  direction: "credit" | "debit";
  description: string;
};

// Used for both adding and editing: pass `transaction` to edit it, omit it to add a new one. The
// account is optional - leave it empty for something not paid from a bank yet (e.g. a Klarna
// purchase you still owe) and attach the bank later by editing the entry.
function Modal({
  accounts,
  categories,
  transaction,
  onClose,
  onSave,
}: {
  accounts: AccountRow[];
  categories: CategoryRow[];
  transaction?: TransactionRow;
  onClose: () => void;
  onSave: (input: EntryFormInput) => void;
}) {
  const editing = Boolean(transaction);
  const bankOptions = bankAccountOptions(accounts);
  const [direction, setDirection] = useState<"debit" | "credit">(transaction?.direction ?? "debit");
  const [description, setDescription] = useState(transaction?.description ?? "");
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : "");
  const [accountId, setAccountId] = useState(transaction?.account_id ?? "");
  const relevantCategories = categories.filter((category) => category.type === (direction === "credit" ? "income" : "expense"));
  const [categoryId, setCategoryId] = useState(transaction?.category_id ?? relevantCategories[0]?.id ?? "");

  const switchDirection = (next: "debit" | "credit") => {
    setDirection(next);
    const nextCategories = categories.filter((category) => category.type === (next === "credit" ? "income" : "expense"));
    setCategoryId(nextCategories[0]?.id ?? "");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!description.trim() || !amount || Number(amount) <= 0) return;
    onSave({ accountId: accountId || null, categoryId: categoryId || null, amount: Number(amount), direction, description: description.trim() });
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="entry-title">
        <div className="modal-head"><div><SectionEyebrow>{editing ? "Edit ledger line" : "New ledger line"}</SectionEyebrow><h2 id="entry-title">{editing ? "Edit entry" : "Add an entry"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
        <div className="entry-tabs"><button type="button" className={direction === "debit" ? "active" : ""} onClick={() => switchDirection("debit")}>Expense</button><button type="button" className={direction === "credit" ? "active" : ""} onClick={() => switchDirection("credit")}>Income</button></div>
        <form onSubmit={submit}>
          <label>Merchant or description<input autoFocus value={description} onChange={(event) => setDescription(event.target.value)} placeholder="e.g. Friday groceries" /></label>
          <div className="form-grid">
            <label>Amount<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /></label>
            <label>Category<select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>{relevantCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          </div>
          <label>Bank account (optional)<select value={accountId} onChange={(event) => setAccountId(event.target.value)}><option value="">Not paid from a bank yet</option>{bankOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary">{editing ? <><Check size={16} /> Save changes</> : <><Plus size={16} /> Add to ledger</>}</button></div>
        </form>
      </div>
    </div>
  );
}

const BILL_CATEGORIES = ["Housing", "Utilities", "Health", "Protection", "Other"];

type BillFormInput = { name: string; category: string; amount: number; frequency: BillRow["frequency"]; dueDate: string; accountId: string | null };

// Used for both adding and editing: pass `bill` to edit it, omit it to add a new one. The account
// is optional - set it once you know which bank the bill gets paid from.
function BillModal({
  accounts,
  bill,
  onClose,
  onSave,
}: {
  accounts: AccountRow[];
  bill?: BillRow;
  onClose: () => void;
  onSave: (input: BillFormInput) => void;
}) {
  const editing = Boolean(bill);
  const bankOptions = bankAccountOptions(accounts);
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? String(bill.amount) : "");
  const [category, setCategory] = useState(bill?.category ?? BILL_CATEGORIES[0]);
  const [frequency, setFrequency] = useState<BillRow["frequency"]>(bill?.frequency ?? "monthly");
  const [dueDate, setDueDate] = useState(bill?.due_date ?? "");
  const [accountId, setAccountId] = useState(bill?.account_id ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !amount || Number(amount) <= 0 || !dueDate) return;
    onSave({ name: name.trim(), category, amount: Number(amount), frequency, dueDate, accountId: accountId || null });
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="bill-title">
        <div className="modal-head"><div><SectionEyebrow>{editing ? "Edit bill" : "New recurring bill"}</SectionEyebrow><h2 id="bill-title">{editing ? "Edit bill" : "Add a bill"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
        <form onSubmit={submit}>
          <label>Bill name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Home internet" /></label>
          <div className="form-grid">
            <label>Amount<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /></label>
            <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}>{BILL_CATEGORIES.map((option) => <option key={option}>{option}</option>)}</select></label>
          </div>
          <div className="form-grid">
            <label>Frequency<select value={frequency} onChange={(event) => setFrequency(event.target.value as BillRow["frequency"])}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option><option value="once">Once</option></select></label>
            <label>Due date<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
          </div>
          <label>Bank account (optional)<select value={accountId} onChange={(event) => setAccountId(event.target.value)}><option value="">Not assigned to a bank yet</option>{bankOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary">{editing ? <><Check size={16} /> Save changes</> : <><Plus size={16} /> Add bill</>}</button></div>
        </form>
      </div>
    </div>
  );
}

type InvestmentFormInput = {
  assetType: "crypto" | "stock";
  symbol: string;
  quantity: number;
  purchasePrice: number;
  purchaseDate: string;
  purchaseTime: string;
  currency: CurrencyCode;
  platform: string | null;
};

// Used for both adding and editing: pass `investment` to edit it (fields prefill, saving calls
// onSave with the new values), omit it to add a new one.
function InvestmentModal({
  investment,
  onClose,
  onSave,
}: {
  investment?: InvestmentRow;
  onClose: () => void;
  onSave: (input: InvestmentFormInput) => void;
}) {
  const { currency: displayCurrency } = useCurrencyFormatter();
  const editing = Boolean(investment);
  // purchase_date is a timestamptz; a stored midnight means "no time given" (time is optional).
  const storedTime = investment?.purchase_date.slice(11, 16) ?? "";
  const [assetType, setAssetType] = useState<"crypto" | "stock">(investment?.asset_type ?? "stock");
  const [symbol, setSymbol] = useState(investment?.asset_symbol ?? "");
  const [quantity, setQuantity] = useState(investment ? String(investment.quantity) : "");
  const [purchasePrice, setPurchasePrice] = useState(investment ? String(investment.purchase_price) : "");
  const [purchaseDate, setPurchaseDate] = useState(investment?.purchase_date.slice(0, 10) ?? "");
  const [purchaseTime, setPurchaseTime] = useState(storedTime === "00:00" ? "" : storedTime);
  const [investmentCurrency, setInvestmentCurrency] = useState<CurrencyCode>(investment?.currency ?? displayCurrency);
  const storedPlatform = investment?.platform ?? "";
  const [platformChoice, setPlatformChoice] = useState(
    !storedPlatform ? "" : PLATFORM_OPTIONS.includes(storedPlatform) ? storedPlatform : OTHER_PLATFORM,
  );
  const [customPlatform, setCustomPlatform] = useState(storedPlatform && !PLATFORM_OPTIONS.includes(storedPlatform) ? storedPlatform : "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!symbol.trim() || !quantity || Number(quantity) <= 0 || !purchasePrice || Number(purchasePrice) <= 0 || !purchaseDate) return;
    const platform = platformChoice === OTHER_PLATFORM ? customPlatform.trim() : platformChoice;
    onSave({ assetType, symbol: symbol.trim().toUpperCase(), quantity: Number(quantity), purchasePrice: Number(purchasePrice), purchaseDate, purchaseTime, currency: investmentCurrency, platform: platform || null });
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="investment-title">
        <div className="modal-head"><div><SectionEyebrow>{editing ? "Edit position" : "New position"}</SectionEyebrow><h2 id="investment-title">{editing ? "Edit investment" : "Add an investment"}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
        <form onSubmit={submit}>
          <div className="entry-tabs"><button type="button" className={assetType === "stock" ? "active" : ""} onClick={() => setAssetType("stock")}>Stock</button><button type="button" className={assetType === "crypto" ? "active" : ""} onClick={() => setAssetType("crypto")}>Crypto</button></div>
          <label>Symbol<input autoFocus value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="e.g. AAPL, BTC" /></label>
          <div className="form-grid">
            <label>Quantity<input inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="e.g. 0.5 or 12" /></label>
            <label>Price per unit, at purchase<input inputMode="decimal" value={purchasePrice} onChange={(event) => setPurchasePrice(event.target.value)} placeholder="0.00" /></label>
          </div>
          <label>Currency<select value={investmentCurrency} onChange={(event) => setInvestmentCurrency(event.target.value as CurrencyCode)}>{CURRENCIES.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}</select></label>
          <label>Bought on<select value={platformChoice} onChange={(event) => setPlatformChoice(event.target.value)}><option value="">Not set</option>{PLATFORM_OPTIONS.map((name) => <option key={name} value={name}>{name}</option>)}<option value={OTHER_PLATFORM}>Other…</option></select></label>
          {platformChoice === OTHER_PLATFORM && <label>Platform name<input value={customPlatform} onChange={(event) => setCustomPlatform(event.target.value)} placeholder="e.g. Avanza" /></label>}
          <div className="form-grid">
            <label>Purchase date<input type="date" value={purchaseDate} onChange={(event) => setPurchaseDate(event.target.value)} /></label>
            <label>Time (optional)<input type="time" value={purchaseTime} onChange={(event) => setPurchaseTime(event.target.value)} /></label>
          </div>
          <p className="connections-meta">
            {editing
              ? "If you change the symbol, type or currency, the current price resets to your purchase price until the next price refresh."
              : "The purchase price is in the currency above. It starts valued at that price (no gain/loss shown yet) - the current price updates automatically, then gain/loss is tracked from there."}
          </p>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary">{editing ? <><Check size={16} /> Save changes</> : <><Plus size={16} /> Add investment</>}</button></div>
        </form>
      </div>
    </div>
  );
}

const formatClock = (date: Date) => date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const SPENDING_MIX_COLORS =["#123B36", "#4F7F92", "#E98267", "#C7F36B", "#D9CFBF", "#8FB3A6", "#F2B880"];

// Month selector for the Overview: any month from the first month with a bill to six months ahead,
// empty or not. Steps back and forward one month at a time, or jumps from the list.
function OverviewMonthPicker({ value, min, max, onChange }: { value: YearMonth; min: YearMonth; max: YearMonth; onChange: (month: YearMonth) => void }) {
  const months: YearMonth[] = [];
  for (let cursor = min; compareYearMonth(cursor, max) <= 0; cursor = addMonths(cursor, 1)) months.push(cursor);
  const previous = addMonths(value, -1);
  const next = addMonths(value, 1);
  return (
    <div className="bill-period-nav overview-month-picker">
      <button type="button" className="button secondary compact" disabled={compareYearMonth(previous, min) < 0} onClick={() => onChange(previous)}>← {BILL_STEP_LABELS.month.previous}</button>
      <select className="select-button" aria-label="Choose month" value={yearMonthToIso(value)} onChange={(event) => onChange(yearMonthOf(event.target.value))}>
        {months.map((month) => (
          <option key={yearMonthToIso(month)} value={yearMonthToIso(month)}>{formatPeriodLabel("month", month)}</option>
        ))}
      </select>
      <button type="button" className="button secondary compact" disabled={compareYearMonth(next, max) > 0} onClick={() => onChange(next)}>{BILL_STEP_LABELS.month.next} →</button>
    </div>
  );
}

function Overview({
  accounts,
  bills,
  transactions,
  investments,
  categories,
  onOpenModal,
  onToggleBill,
  onEditBill,
  onEditTransaction,
  onSelectSection,
  onNotice,
  loadedAt,
}: {
  accounts: AccountRow[];
  bills: BillRow[];
  transactions: TransactionRow[];
  investments: InvestmentRow[];
  categories: CategoryRow[];
  onOpenModal: () => void;
  onToggleBill: (id: string) => void;
  onEditBill: (bill: BillRow) => void;
  onEditTransaction: (transaction: TransactionRow) => void;
  onSelectSection: (section: string) => void;
  onNotice: (message: string) => void;
  loadedAt: Date | null;
}) {
  const { formatCurrency, currency } = useCurrencyFormatter();
  const accountsById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);
  const categoriesById = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories]);
  // The month selector drives the whole lower half of the Overview: cash flow, spending mix, the
  // monthly summary and the bills.
  const nowMonth = currentYearMonth();
  const [selectedMonth, setSelectedMonth] = useState<YearMonth>(nowMonth);
  const firstWithBills = bills.reduce<string | null>((first, bill) => (first === null || bill.due_date < first ? bill.due_date : first), null);
  const minMonth = firstWithBills ? yearMonthOf(firstWithBills) : nowMonth;
  const maxMonth = addMonths(nowMonth, 6);
  const month = compareYearMonth(selectedMonth, minMonth) < 0 ? minMonth : compareYearMonth(selectedMonth, maxMonth) > 0 ? maxMonth : selectedMonth;
  const isCurrentMonth = compareYearMonth(month, nowMonth) === 0;
  const monthLabel = formatPeriodLabel("month", month);
  const monthBills = billsInPeriod(bills, "month", month);
  const unpaidMonthBills = monthBills.filter((bill) => !bill.paid);
  const unpaidMonthTotal = unpaidMonthBills.reduce((sum, bill) => sum + bill.amount, 0);
  const categoryTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const bill of monthBills) totals.set(bill.category, (totals.get(bill.category) ?? 0) + bill.amount);
    return Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
  }, [monthBills]);
  // Spending is the paid bills due in each month, so every past month has a figure and the mix is
  // by bill category. Income is the bank credits tagged with an income category.
  const paidTotalsByMonth = useMemo(() => {
    const totals = new Map<string, number>();
    for (const bill of bills) {
      if (!bill.paid) continue;
      const key = bill.due_date.slice(0, 7);
      totals.set(key, (totals.get(key) ?? 0) + bill.amount);
    }
    return totals;
  }, [bills]);
  // Six months ending at the selected month. Income is the credits tagged with an income category.
  const cashflow = Array.from({ length: 6 }, (_, index) => {
    const monthAt = addMonths(month, index - 5);
    return {
      month: new Date(monthAt.year, monthAt.month - 1, 1).toLocaleDateString("en-GB", { month: "short" }),
      income: taggedIncomeForMonth(transactions, categories, monthAt),
      spending: paidTotalsByMonth.get(yearMonthToIso(monthAt).slice(0, 7)) ?? 0,
    };
  });
  const paidMonthBills = monthBills.filter((bill) => bill.paid);
  const spending = useMemo(() => {
    const totals = new Map<string, number>();
    for (const bill of paidMonthBills) totals.set(bill.category, (totals.get(bill.category) ?? 0) + bill.amount);
    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], index) => ({ label, value, color: SPENDING_MIX_COLORS[index % SPENDING_MIX_COLORS.length] }));
  }, [paidMonthBills]);
  // Crypto lives in the Investments tab now, alongside manually-tracked positions - it's all "an
  // investment" from Marcelo's point of view, not "money on hand".
  const visibleAccounts = useMemo(() => accounts.filter((account) => account.type !== "crypto"), [accounts]);
  const totalInvestmentValue = investmentsTotalValue(investments, currency);
  const totalInvestmentCost = investmentsTotalCost(investments, currency);
  const totalGain = totalInvestmentValue - totalInvestmentCost;
  const liquid = liquidAccountsTotal(accounts, currency);
  const invested = investedTotal(accounts, investments, currency);
  const totalAssets = liquid + invested;
  const monthlyIncome = cashflow[cashflow.length - 1]?.income ?? 0;
  const monthlySpending = cashflow[cashflow.length - 1]?.spending ?? 0;
  const today = useMemo(() => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), []);

  return (
    <>
      <section className="portfolio-hero">
        <div className="hero-copy"><SectionEyebrow>{today} · {loadedAt ? `Data as of ${formatClock(loadedAt)}` : "Loading data"}</SectionEyebrow><h1>Your money,<br /><em>in better focus.</em></h1><p>One calm view across today’s cash flow and tomorrow’s plans.</p><div className="hero-actions"><button className="button primary" onClick={onOpenModal}><Plus size={16} /> Add entry</button><button className="text-button" onClick={() => onSelectSection("bills")}>Review monthly plan <ArrowUpRight size={15} /></button></div></div>
        <div className="portfolio-total"><span className="mono-label">TOTAL CAPITAL</span><div className="total-value"><strong>{formatCurrency(totalAssets, 0)}</strong><MoneyToggle /></div><span className="gain-line"><span className={`gain-pill ${totalGain >= 0 ? "positive-text" : "negative-text"}`}>{totalGain >= 0 ? "+" : "−"}{formatCurrency(Math.abs(totalGain), 0)}</span> all time <span className="tiny-up">↗</span></span><div className="hero-chart"><TrendLine /><div className="chart-range"><span>{cashflow[0]?.month}</span><span>Now</span></div></div></div>
      </section>

      <section className="metric-strip" aria-label="Net worth breakdown">
        <div className="metric-card"><span className="metric-label">USABLE MONEY</span><strong>{formatCurrency(liquid, 0)}</strong><span className="metric-trend">Bank, wallet, and cash accounts</span></div>
        <div className="metric-card"><span className="metric-label">INVESTED</span><strong>{formatCurrency(invested, 0)}</strong><span className="metric-trend">Crypto and tracked positions, at today’s price</span></div>
        <div className="metric-card accent-card"><span className="metric-label">TOTAL CAPITAL</span><strong>{formatCurrency(totalAssets, 0)}</strong><span className="metric-trend">Usable + invested</span></div>
      </section>

      <div className="content-grid top-grid">
        <section className="panel cashflow-panel"><div className="panel-heading"><div><SectionEyebrow>CASH FLOW · 6 MONTHS TO {monthLabel.toUpperCase()}</SectionEyebrow><h2>Room to breathe</h2></div></div><CashflowChart data={cashflow} /><div className="chart-key"><span><i className="key-dot income" /> Income</span><span><i className="key-dot spending" /> Spending</span></div></section>
        <section className="panel spending-panel"><div className="panel-heading"><div><SectionEyebrow>SPENDING MIX</SectionEyebrow><h2>Where it goes</h2></div></div><DonutChart data={spending} /></section>
      </div>

      <OverviewMonthPicker value={month} min={minMonth} max={maxMonth} onChange={setSelectedMonth} />

      <section className="metric-strip" aria-label="Monthly summary">
        <div className="metric-card"><span className="metric-label">MONTHLY INCOME</span><strong>{formatCurrency(monthlyIncome, 0)}</strong></div>
        <div className="metric-card"><span className="metric-label">MONTHLY SPENDING</span><strong>{formatCurrency(monthlySpending, 0)}</strong></div>
        {isCurrentMonth && <div className="metric-card accent-card"><span className="metric-label">LEFT TO PLAN</span><strong>{formatCurrency(monthlyIncome - monthlySpending - unpaidMonthTotal, 0)}</strong><span className="metric-trend"><Gauge size={13} /> Open bills counted <small>against this month</small></span></div>}
      </section>

      <section className="panel bills-panel"><div className="panel-heading"><div><SectionEyebrow>{monthLabel.toUpperCase()} · {unpaidMonthBills.length} OPEN</SectionEyebrow><h2>Bills to keep in sight</h2></div><button className="panel-link" onClick={() => onSelectSection("bills")}>Manage bills <ArrowUpRight size={14} /></button></div><div className="bill-list">{categoryTotals.length > 0 && <div className="allocation-chips">{categoryTotals.map(([category, total]) => <span key={category} className="allocation-chip">{category} <strong>{formatCurrency(total, 0)}</strong></span>)}</div>}{monthBills.length === 0 ? <p className="auth-notice">No bills due in {monthLabel}. Add one from the Bills tab.</p> : monthBills.map((bill) => <BillRowItem key={bill.id} bill={bill} onToggle={onToggleBill} onEdit={onEditBill} />)}</div></section>

      <div className="content-grid lower-grid">
        <section className="panel accounts-panel"><div className="panel-heading"><div><SectionEyebrow>YOUR ACCOUNTS</SectionEyebrow><h2>Money on hand</h2></div></div><div className="account-list">{visibleAccounts.length === 0 ? <p className="auth-notice">No accounts yet. Connect a bank account in Settings.</p> : visibleAccounts.map((account) => <div className="account-row" key={account.id}><AccountGlyph type={account.type} /><div className="account-main"><strong>{account.name}</strong><span>{account.institution}</span></div><AccountValue account={account} /></div>)}</div><div className="account-total"><span>Available across accounts</span><strong>{formatCurrency(liquid)}</strong></div></section>
        <section className="panel transactions-panel"><div className="panel-heading"><div><SectionEyebrow>RECENT ACTIVITY</SectionEyebrow><h2>Latest entries</h2></div></div><div className="transaction-list">{transactions.length === 0 ? <p className="auth-notice">No activity yet.</p> : transactions.slice(0, 4).map((transaction) => <TransactionRowItem key={transaction.id} transaction={transaction} accountName={(transaction.account_id && accountsById.get(transaction.account_id)?.name) || "No bank account yet"} onEdit={onEditTransaction} categoryName={(transaction.category_id && categoriesById.get(transaction.category_id)?.name) || "Uncategorized"} />)}</div></section>
      </div>

      <section className="investment-callout"><div className="callout-copy"><SectionEyebrow>LONG-TERM VIEW · INVESTMENTS</SectionEyebrow><h2>Let the quiet compounding do some work.</h2><p>{investments.length === 0 ? "No investments tracked yet." : <>Your portfolio is {totalGain >= 0 ? "up" : "down"} <strong>{formatCurrency(Math.abs(totalGain), 0)}</strong> from purchase value.</>}</p><button className="text-button light" onClick={() => onSelectSection("investments")}>Open investment view <ArrowUpRight size={15} /></button></div>{totalInvestmentCost > 0 && <div className="callout-number">{totalGain >= 0 ? "+" : "−"}{Math.abs(Math.round((totalGain / totalInvestmentCost) * 100))}<span>%</span><small>since purchase</small></div>}</section>
    </>
  );
}

function AccountsView({ accounts, onSynced }: { accounts: AccountRow[]; onSynced: () => void }) {
  const { session } = useAuth();
  const { formatCurrency, currency } = useCurrencyFormatter();
  // Crypto shows in the Investments tab instead - this is "money on hand", not invested money.
  const visibleAccounts = accounts.filter((account) => account.type !== "crypto");
  const [syncing, setSyncing] = useState(false);
  const [syncCount, setSyncCount] = useState<number | null>(null);
  const [syncError, setSyncError] = useState("");

  const loadSyncCount = () => {
    if (!session) return;
    fetch(apiUrl("/api/connections/sync"), { headers: { Authorization: `Bearer ${session.access_token}` } })
      .then((res) => res.json())
      .then((data) => setSyncCount(typeof data.count === "number" ? data.count : null))
      .catch(() => {});
  };
  useEffect(loadSyncCount, [session]);

  async function syncNow() {
    if (!session) return;
    setSyncing(true);
    setSyncError("");
    try {
      const res = await fetch(apiUrl("/api/connections/sync"), { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSyncError(data.error ?? "Sync failed.");
        return;
      }
      if (typeof data.count === "number") setSyncCount(data.count);
      onSynced();
    } catch {
      setSyncError("Could not reach the server.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="section-view">
      <div className="view-heading">
        <div><SectionEyebrow>ACCOUNTS · {visibleAccounts.length} ACTIVE</SectionEyebrow><h1>Money on hand.</h1><p>Keep every pocket of your everyday money visible and easy to reconcile.</p></div>
        <div>
          <button className="button primary" onClick={syncNow} disabled={syncing}>{syncing ? "Syncing…" : "Sync now"}</button>
          <p className="connections-meta">{syncCount !== null ? `Synced ${syncCount} time${syncCount === 1 ? "" : "s"} today` : " "}</p>
        </div>
      </div>
      {syncError && <p className="auth-error">{syncError}</p>}
      <div className="view-summary"><div><span>Total across accounts</span><strong>{formatCurrency(liquidAccountsTotal(accounts, currency))}</strong></div></div>
      {visibleAccounts.length === 0 ? (
        <p className="auth-notice">No accounts yet. Connect a bank account in Settings to start seeing real balances.</p>
      ) : (
        <div className="account-detail-list">{visibleAccounts.map((account) => <div className="account-detail" key={account.id}><AccountGlyph type={account.type} /><div className="account-main"><SectionEyebrow>{ACCOUNT_TYPE_LABELS[account.type].toUpperCase()}{account.institution ? ` · ${account.institution}` : ""}</SectionEyebrow><h3>{account.name}</h3><p>{account.type === "crypto" ? account.currency : currency} balance</p></div><AccountValue account={account} /></div>)}</div>
      )}
    </div>
  );
}

// Every bank transaction, grouped by month, with a tag on each row. A credit only counts as income
// once it has an income tag; the tag dropdown offers only the categories that fit the direction.
function TransactionsView({
  transactions,
  accounts,
  categories,
  onTag,
}: {
  transactions: TransactionRow[];
  accounts: AccountRow[];
  categories: CategoryRow[];
  onTag: (transaction: TransactionRow, categoryId: string | null) => Promise<void>;
}) {
  const { formatCurrency } = useCurrencyFormatter();
  const [accountFilter, setAccountFilter] = useState("all");
  const [directionFilter, setDirectionFilter] = useState<"all" | "credit" | "debit">("all");
  const [tagFilter, setTagFilter] = useState<"all" | "untagged" | "tagged">("all");
  const accountsById = useMemo(() => new Map(accounts.map((account) => [account.id, account])), [accounts]);
  const accountOptions = bankAccountOptions(accounts);

  // Coinbase fills are investment activity, so they stay out of this list.
  const ownTransactions = transactions.filter((transaction) => transaction.source !== "coinbase");
  const rows = ownTransactions
    .filter((transaction) => accountFilter === "all" || transaction.account_id === accountFilter)
    .filter((transaction) => directionFilter === "all" || transaction.direction === directionFilter)
    .filter((transaction) => tagFilter === "all" || (tagFilter === "untagged" ? !transaction.category_id : Boolean(transaction.category_id)))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const incomeCategoryIds = new Set(categories.filter((category) => category.type === "income").map((category) => category.id));
  const untaggedCredits = ownTransactions.filter((transaction) => transaction.direction === "credit" && !transaction.category_id && (accountFilter === "all" || transaction.account_id === accountFilter));
  const incomeInView = rows.filter((transaction) => transaction.direction === "credit" && transaction.category_id && incomeCategoryIds.has(transaction.category_id)).reduce((sum, transaction) => sum + transaction.amount, 0);

  const groups = new Map<string, { label: string; rows: TransactionRow[] }>();
  for (const transaction of rows) {
    const d = new Date(transaction.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const group = groups.get(key) ?? { label: d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }), rows: [] };
    group.rows.push(transaction);
    groups.set(key, group);
  }

  return (
    <div className="section-view">
      <div className="view-heading">
        <div>
          <SectionEyebrow>TRANSACTIONS · BANK ACTIVITY</SectionEyebrow>
          <h1>Where the money moves.</h1>
          <p>Tag each credit as income so it counts toward that month. Untagged credits, like transfers between your own accounts, don’t.</p>
        </div>
      </div>
      <div className="bill-controls">
        <div className="bill-period-nav">
          <select className="select-button" aria-label="Filter by account" value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)}>
            <option value="all">All accounts</option>
            {accountOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
          <select className="select-button" aria-label="Filter by direction" value={directionFilter} onChange={(event) => setDirectionFilter(event.target.value as "all" | "credit" | "debit")}>
            <option value="all">Money in and out</option>
            <option value="credit">Money in</option>
            <option value="debit">Money out</option>
          </select>
          <select className="select-button" aria-label="Filter by tag" value={tagFilter} onChange={(event) => setTagFilter(event.target.value as "all" | "untagged" | "tagged")}>
            <option value="all">All tags</option>
            <option value="untagged">Untagged</option>
            <option value="tagged">Tagged</option>
          </select>
        </div>
      </div>
      <div className="view-summary bills-summary">
        <div><span>Income in this list</span><strong>{formatCurrency(incomeInView, 0)}</strong></div>
        <div><span>Credits not tagged as income</span><strong>{untaggedCredits.length}</strong></div>
        <div><span>Transactions shown</span><strong>{rows.length}</strong></div>
      </div>
      {rows.length === 0 && <p className="auth-notice">No transactions match these filters.</p>}
      {Array.from(groups.entries()).map(([key, group]) => (
        <section key={key} className="panel bills-panel standalone">
          <div className="panel-heading"><div><SectionEyebrow>{group.label.toUpperCase()}</SectionEyebrow></div></div>
          <div className="bill-list">
            {group.rows.map((transaction) => {
              const credit = transaction.direction === "credit";
              const date = new Date(transaction.date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
              const accountName = (transaction.account_id && accountsById.get(transaction.account_id)?.name) || "No account";
              return (
                <div key={transaction.id} className="bill-row">
                  <div className="bill-main">
                    <div className="bill-name">{transaction.description || "No description"}</div>
                    <div className="bill-meta">{date} <span>·</span> {accountName}</div>
                  </div>
                  <strong className={`bill-amount ${credit ? "positive-text" : "negative-text"}`}>{credit ? "+" : "−"}{formatCurrency(transaction.amount, 2)}</strong>
                  <select
                    className="select-button"
                    aria-label={`Tag for ${transaction.description || "transaction"} on ${date}`}
                    value={transaction.category_id ?? ""}
                    onChange={(event) => onTag(transaction, event.target.value || null)}
                  >
                    <option value="">{credit ? "Not income" : "Not tagged"}</option>
                    {categories.filter((category) => category.type === (credit ? "income" : "expense")).map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function BillsView({ bills, onToggleBill, onOpenBillModal, onEditBill }: { bills: BillRow[]; onToggleBill: (id: string) => void; onOpenBillModal: () => void; onEditBill: (bill: BillRow) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  const [filter, setFilter] = useState<"all" | "paid" | "unpaid">("all");
  const [view, setView] = useState<BillView>("month");
  const [selected, setSelected] = useState<YearMonth>(currentYearMonth());

  // Browsable months run from the first month with any bill to six months past the current one.
  const today = currentYearMonth();
  const firstWithBills = bills.reduce<string | null>((first, bill) => (first === null || bill.due_date < first ? bill.due_date : first), null);
  const minMonth = firstWithBills ? yearMonthOf(firstWithBills) : today;
  const maxMonth = addMonths(today, 6);
  const anchor = compareYearMonth(selected, minMonth) < 0 ? minMonth : compareYearMonth(selected, maxMonth) > 0 ? maxMonth : selected;
  const range = periodRange(view, anchor);
  const periodLabel = formatPeriodLabel(view, anchor);
  const periodBills = billsInPeriod(bills, view, anchor);
  const totalOpen = periodBills.filter((bill) => !bill.paid).reduce((sum, bill) => sum + bill.amount, 0);
  const paidBills = periodBills.filter((bill) => bill.paid);
  const paidCount = paidBills.length;
  const totalPaid = paidBills.reduce((sum, bill) => sum + bill.amount, 0);
  const visibleBills = periodBills.filter((bill) => filter === "all" || (filter === "paid" ? bill.paid : !bill.paid));
  const filterLabel = filter === "all" ? "All bills" : filter === "paid" ? "Paid" : "Unpaid";

  const previousAnchor = stepPeriod(view, anchor, -1);
  const nextAnchor = stepPeriod(view, anchor, 1);
  const canPrevious = periodOverlaps(view, previousAnchor, minMonth, maxMonth);
  const canNext = periodOverlaps(view, nextAnchor, minMonth, maxMonth);
  const periodOptions = periodStarts(view, minMonth, maxMonth);

  // Multi-month views list bills under a heading for each month that has bills.
  const monthsInPeriod: YearMonth[] = [];
  for (let cursor = range.start; compareYearMonth(cursor, range.end) <= 0; cursor = addMonths(cursor, 1)) monthsInPeriod.push(cursor);
  const monthGroups = monthsInPeriod
    .map((month) => ({ month, bills: visibleBills.filter((bill) => compareYearMonth(yearMonthOf(bill.due_date), month) === 0) }))
    .filter((group) => group.bills.length > 0);
  const renderBill = (bill: BillRow) => <BillRowItem key={bill.id} bill={bill} onToggle={onToggleBill} onEdit={onEditBill} />;
  return (
    <div className="section-view">
      <div className="view-heading">
        <div>
          <SectionEyebrow>BILLS · {periodLabel.toUpperCase()}</SectionEyebrow>
          <h1>Nothing slips through.</h1>
          <p>Upcoming commitments, clearly marked. Paid or pending, there’s a next step.</p>
        </div>
        <button className="button primary" onClick={onOpenBillModal}><Plus size={16} /> Add bill</button>
      </div>
      <div className="bill-controls">
        <div className="bill-view-tabs" role="group" aria-label="Bills view">
          {BILL_VIEWS.map((option) => (
            <button key={option.view} type="button" className={option.view === view ? "active" : ""} aria-pressed={option.view === view} onClick={() => setView(option.view)}>
              {option.label}
            </button>
          ))}
        </div>
        <div className="bill-period-nav">
          <button type="button" className="button secondary compact" disabled={!canPrevious} onClick={() => setSelected(previousAnchor)}>← {BILL_STEP_LABELS[view].previous}</button>
          <select className="select-button" aria-label="Choose period" value={yearMonthToIso(range.start)} onChange={(event) => setSelected(yearMonthOf(event.target.value))}>
            {periodOptions.map((start) => (
              <option key={yearMonthToIso(start)} value={yearMonthToIso(start)}>{formatPeriodLabel(view, start)}</option>
            ))}
          </select>
          <button type="button" className="button secondary compact" disabled={!canNext} onClick={() => setSelected(nextAnchor)}>{BILL_STEP_LABELS[view].next} →</button>
        </div>
      </div>
      <div className="view-summary bills-summary">
        <div><span>Open in {periodLabel}</span><strong>{formatCurrency(totalOpen, 0)}</strong></div>
        <div><span>Paid in {periodLabel}</span><strong>{paidCount} of {periodBills.length}</strong></div>
        <div><span>Total paid in {periodLabel}</span><strong>{formatCurrency(totalPaid, 0)}</strong></div>
      </div>
      <section className="panel bills-panel standalone">
        <div className="panel-heading">
          <div><SectionEyebrow>{periodLabel}</SectionEyebrow><h2>Your recurring rhythm</h2></div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button className="select-button" type="button">{filterLabel} <ChevronDown size={14} /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setFilter("all")}>All bills</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilter("unpaid")}>Unpaid</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setFilter("paid")}>Paid</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="bill-list">
          {view === "month" && visibleBills.map(renderBill)}
          {view !== "month" && monthGroups.map((group) => (
            <div key={yearMonthToIso(group.month)} className="bill-month-group">
              <h3 className="bill-month-heading">{formatPeriodLabel("month", group.month)}</h3>
              {group.bills.map(renderBill)}
            </div>
          ))}
          {visibleBills.length === 0 && <p className="auth-notice">No {filterLabel.toLowerCase()} bills in {periodLabel}.</p>}
        </div>
      </section>
    </div>
  );
}

function InvestmentsView({
  accounts,
  investments,
  onNotice,
  onOpenInvestmentModal,
  onEditInvestment,
  onSynced,
}: {
  accounts: AccountRow[];
  investments: InvestmentRow[];
  onNotice: (message: string) => void;
  onOpenInvestmentModal: () => void;
  onEditInvestment: (investment: InvestmentRow) => void;
  onSynced: () => void;
}) {
  const { session } = useAuth();
  const { formatCurrency, formatInCurrency, currency } = useCurrencyFormatter();
  // Crypto accounts (synced from Coinbase) are "an investment" too, same as a manually-tracked
  // stock/crypto position - they just don't carry a cost basis, so there's no gain/loss for them
  // specifically, only a current value that folds into the portfolio total.
  const cryptoAccounts = accounts.filter((account) => account.type === "crypto" && account.current_balance !== 0);
  const cryptoValue = cryptoAccounts.reduce((sum, account) => sum + accountDisplayValue(account, currency), 0);
  // Each investment has its own currency, so totals are converted into the display currency.
  const totalValue = investmentsTotalValue(investments, currency) + cryptoValue;
  const totalGain = investmentsTotalValue(investments, currency) - investmentsTotalCost(investments, currency);
  const positionCount = investments.length + cryptoAccounts.length;
  const [syncing, setSyncing] = useState(false);

  // Refreshes both halves of this page at once: manual positions' current_price (stock/crypto, via
  // api/_lib/prices.ts) and synced crypto accounts' balances/exchange rates (the same sync the
  // Accounts page's button triggers) - otherwise clicking "Sync now" here would silently leave half
  // the numbers on the page stale.
  async function syncNow() {
    if (!session) return;
    setSyncing(true);
    try {
      const [pricesRes, accountsRes] = await Promise.all([
        fetch(apiUrl("/api/connections/prices"), { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } }),
        fetch(apiUrl("/api/connections/sync"), { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } }),
      ]);
      if (!pricesRes.ok && !accountsRes.ok) {
        onNotice("Sync failed. Try again in a moment.");
        return;
      }
      onSynced();
      onNotice("Prices updated");
    } catch {
      onNotice("Could not reach the server.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="section-view">
      <div className="view-heading">
        <div>
          <SectionEyebrow>INVESTMENTS · {positionCount} POSITIONS</SectionEyebrow>
          <h1>Play the long game.</h1>
          <p>Separate the HODL conviction from the active watch. Both belong in one clear picture.</p>
        </div>
        <div className="view-heading-actions">
          <button className="button secondary" onClick={syncNow} disabled={syncing}>{syncing ? "Syncing…" : "Sync now"}</button>
          <button className="button primary" onClick={onOpenInvestmentModal}><Plus size={16} /> Add investment</button>
        </div>
      </div>
      <div className="view-summary investment-summary">
        <div><span>Portfolio value</span><strong>{formatCurrency(totalValue, 0)}</strong></div>
        <div><span>Unrealized gain</span><strong className={totalGain >= 0 ? "positive-text" : "negative-text"}>{totalGain >= 0 ? "+" : "−"}{formatCurrency(Math.abs(totalGain), 0)}</strong></div>
      </div>
      {positionCount === 0 ? (
        <p className="auth-notice">No investments tracked yet.</p>
      ) : (
        <div className="investment-detail-list">
          {cryptoAccounts.map((account) => {
            const hasRate = typeof account.reference_prices?.[COINBASE_CRYPTO_CURRENCY] === "number";
            return (
              <div className="investment-detail" key={account.id}>
                <InvestmentBadge symbol={account.currency} type="crypto" />
                <div className="investment-main">
                  <div className="investment-name-row"><h3>{ASSET_NAMES[account.currency] ?? account.currency}</h3></div>
                  <p>{formatCryptoQuantity(account.current_balance)} {account.currency} · Synced from Coinbase (read-only)</p>
                </div>
                <div className="investment-price">
                  <strong>{hasRate ? formatInCurrency(accountDisplayValue(account, COINBASE_CRYPTO_CURRENCY), COINBASE_CRYPTO_CURRENCY, 0) : "Price pending"}</strong>
                  <span>No cost basis tracked</span>
                </div>
              </div>
            );
          })}
          {investments.map((investment) => {
            // Shown in the investment's own currency; the converted value is added beside it when
            // that differs from the display currency.
            const value = investmentValue(investment);
            const gain = value - investmentCost(investment);
            const own = (amount: number, decimals = 2) => formatInCurrency(amount, investment.currency, decimals);
            const convertedNote = investment.currency !== currency ? " · ≈ " + formatCurrency(investmentValue(investment, currency), 0) : "";
            const name = ASSET_NAMES[investment.asset_symbol] ?? investment.asset_symbol;
            const gainPct = investment.purchase_price > 0 ? (gain / investmentCost(investment)) * 100 : 0;
            return (
              <div className="investment-detail" key={investment.id}>
                <InvestmentBadge symbol={investment.asset_symbol} type={investment.asset_type} />
                <div className="investment-main">
                  <div className="investment-name-row"><h3>{name}</h3></div>
                  <p>{investment.quantity} {investment.asset_symbol} · Avg. {own(investment.purchase_price)}{investment.platform ? ` · ${investment.platform}` : ""}</p>
                </div>
                <div className="investment-price">
                  <strong>{own(value, 0)}</strong>
                  <span>Price {own(investment.current_price, 2)}{convertedNote}</span>
                </div>
                <div className="investment-gain">
                  <strong className={gain >= 0 ? "positive-text" : "negative-text"}>{gain >= 0 ? "+" : "−"}{own(Math.abs(gain), 0)}</strong>
                  <span>{gain >= 0 ? "+" : "−"}{Math.abs(gainPct).toFixed(1)}% overall</span>
                </div>
                <button className="icon-button subtle" aria-label={`Edit ${name}`} title="Edit" onClick={() => onEditInvestment(investment)}><Pencil size={17} /></button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TipsView({ investments, unreadCount, onMarkAllRead, onSelectSection }: { investments: InvestmentRow[]; unreadCount: number; onMarkAllRead: () => void; onSelectSection: (section: string) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  const btcInvestment = investments.find((investment) => investment.asset_symbol === "BTC");
  const btcGainPercentage = btcInvestment ? ((btcInvestment.current_price - btcInvestment.purchase_price) / btcInvestment.purchase_price) * 100 : 0;

  return <div className="section-view"><div className="view-heading"><div><SectionEyebrow>FINANCIAL TIPS · {unreadCount > 0 ? `${unreadCount} UNREAD` : "ALL CAUGHT UP"}</SectionEyebrow><h1>Small signals, better decisions.</h1><p>Observations based on your current spending, upcoming bills, and investment rules.</p></div><button className="button secondary" onClick={onMarkAllRead} disabled={unreadCount === 0}><Bell size={16} /> Mark all read</button></div><div className="tips-layout"><div className="tips-list">{btcInvestment && <article className="tip-card"><div className="tip-icon lime"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · BTC STRATEGY</SectionEyebrow><h3>Your HODL rule is in range.</h3><p>Bitcoin is {btcGainPercentage >= 0 ? "up" : "down"} {Math.abs(btcGainPercentage).toFixed(1)}% since purchase.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>}{investments.length === 0 && <article className="tip-card"><div className="tip-icon blue"><Gauge size={17} /></div><div><SectionEyebrow>GETTING STARTED</SectionEyebrow><h3>No tips yet.</h3><p>Add accounts, bills, and investments to start seeing personalized observations here.</p></div></article>}</div><aside className="tips-aside"><SectionEyebrow>THE Morrow METHOD</SectionEyebrow><h2>Notice first.<br /><em>Decide second.</em></h2><p>Tips are here to give context, not commands. You stay in charge of the move.</p></aside></div></div>;
}

// Shows the shape of the dashboard while the data loads, so the page does not jump when it arrives.
function DashboardLoading() {
  return (
    <div className="dashboard-loading" role="status" aria-label="Loading your dashboard">
      <Skeleton className="h-10 w-2/5 mb-6" />
      <div className="metric-strip">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64 mt-4" />
    </div>
  );
}

export default function Home() {
  const { user, session } = useAuth();
  const { currency } = useCurrencyFormatter();
  const financeData = useFinanceData();
  const { accounts, bills, transactions, investments, categories, householdId, loading, loadedAt, error, refetch, setAccounts, setBills, setTransactions, setInvestments } = financeData;

  // The active tab lives in the URL (not just component state) so a refresh, bookmark, or back-
  // button stays on the same tab instead of always landing back on Overview.
  const [location, setLocation] = useLocation();
  const activeSection = location === "/" ? "overview" : location.slice(1);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [investmentModalOpen, setInvestmentModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<InvestmentRow | null>(null);
  const [editingBill, setEditingBill] = useState<BillRow | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<TransactionRow | null>(null);
  const [notice, setNotice] = useState("");
  const [unreadTips, setUnreadTips] = useState(0);

  const pageTitle = useMemo(
    () => navItems.find((item) => item.section === activeSection)?.label ?? EXTRA_PAGE_TITLES[activeSection] ?? "Overview",
    [activeSection],
  );

  const selectSection = (section: string) => {
    setLocation(section === "overview" ? "/" : `/${section}`);
    setMobileNavOpen(false);
  };

  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };

  // Enable Banking redirects the browser straight back to "/settings" after consent (see
  // api/connections/[action].ts) - pick that up here, surface it, then clean the URL so a reload
  // doesn't re-show the same toast. The URL already puts us on the right tab, so this only needs
  // to show the toast and strip the query string, not navigate anywhere.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const success = params.get("connection");
    const connectionError = params.get("connection_error");
    if (!success && !connectionError) return;

    if (success) {
      notify("Bank connected");
      refetch();
    } else if (connectionError) {
      notify(connectionError);
    }
    window.history.replaceState({}, "", window.location.pathname);
    // Only ever needs to run once, right after the redirect lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetches today's price (and FX rates) for tracked investments right after an add/edit, so the
  // new numbers show up now instead of at the next cron run. Best-effort: the add/edit itself has
  // already succeeded, so a failure here just leaves the previous price in place.
  const refreshPricesNow = async () => {
    if (!session) return;
    try {
      await fetch(apiUrl("/api/connections/prices"), { method: "POST", headers: { Authorization: `Bearer ${session.access_token}` } });
      await refetch();
    } catch {
      // See comment above.
    }
  };

  // An investment with no exchange rates yet (added before currencies existed) would be totalled
  // unconverted - e.g. USD counted as if it were SEK - and one that has never been priced is still
  // sitting at its purchase price. Refresh once per page load instead of waiting for the next
  // scheduled run.
  const autoRefreshedPrices = useRef(false);
  useEffect(() => {
    if (loading || !session || autoRefreshedPrices.current) return;
    if (investments.some((investment) => !investment.reference_rates || !investment.last_price_update)) {
      autoRefreshedPrices.current = true;
      void refreshPricesNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, session, investments]);

  // Time is optional - purchase_date is a timestamptz either way, so a date-only value (no time
  // given) is still valid, just less precise (interpreted as midnight).
  const purchaseTimestamp = (input: InvestmentFormInput) => (input.purchaseTime ? `${input.purchaseDate}T${input.purchaseTime}:00` : input.purchaseDate);

  const addInvestment = async (input: InvestmentFormInput) => {
    if (!user || !householdId) return;
    try {
      const investment = await createInvestment({
        user_id: user.id,
        household_id: householdId,
        asset_type: input.assetType,
        asset_symbol: input.symbol,
        quantity: input.quantity,
        purchase_price: input.purchasePrice,
        purchase_date: purchaseTimestamp(input),
        currency: input.currency,
        platform: input.platform,
        // Starts at the purchase price (0 gain) rather than the DB's default of 0, which would
        // render as an immediate, nonsensical -100% loss, until the price refresh below lands.
        current_price: input.purchasePrice,
      });
      setInvestments((current) => [...current, investment]);
      setInvestmentModalOpen(false);
      notify("Investment added");
      void refreshPricesNow();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't add that investment");
    }
  };

  const saveInvestmentEdit = async (original: InvestmentRow, input: InvestmentFormInput) => {
    try {
      const identityChanged = original.asset_symbol !== input.symbol || original.asset_type !== input.assetType || original.currency !== input.currency;
      const updated = await updateInvestment(original.id, {
        asset_type: input.assetType,
        asset_symbol: input.symbol,
        quantity: input.quantity,
        purchase_price: input.purchasePrice,
        purchase_date: purchaseTimestamp(input),
        currency: input.currency,
        platform: input.platform,
        // The stored current price belongs to the old symbol/currency, so it would be wrong
        // (not just stale) after changing either - fall back to the purchase price until refreshed.
        ...(identityChanged ? { current_price: input.purchasePrice } : {}),
      });
      setInvestments((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      setEditingInvestment(null);
      notify("Investment updated");
      void refreshPricesNow();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't save that investment");
    }
  };

  const saveBillEdit = async (original: BillRow, input: BillFormInput) => {
    try {
      await updateBill(original.id, {
        name: input.name,
        category: input.category,
        amount: input.amount,
        frequency: input.frequency,
        due_date: input.dueDate,
        account_id: input.accountId,
      });
      // Reload so future occurrences of a bill newly tagged monthly, quarterly or yearly appear.
      setBills(await listBills());
      setEditingBill(null);
      notify("Bill updated");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't save that bill");
    }
  };

  const addBill = async (input: BillFormInput) => {
    if (!user || !householdId) return;
    try {
      await createBill({
        user_id: user.id,
        household_id: householdId,
        name: input.name,
        category: input.category,
        amount: input.amount,
        frequency: input.frequency,
        due_date: input.dueDate,
        account_id: input.accountId,
      });
      // Reload rather than append: listBills also adds the future occurrences of a monthly,
      // quarterly or yearly bill, which the new row alone does not have.
      setBills(await listBills());
      setBillModalOpen(false);
      notify("Bill added");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't add that bill");
    }
  };

  const tagTransaction = async (transaction: TransactionRow, categoryId: string | null) => {
    try {
      const updated = await updateTransaction(transaction.id, { category_id: categoryId });
      setTransactions((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't update that transaction");
    }
  };

  const markAllTipsRead = () => {
    setUnreadTips(0);
    notify("All tips marked as read");
  };

  // How much an entry moves its account's balance: income adds, an expense subtracts.
  const balanceEffect = (direction: "credit" | "debit", amount: number) => (direction === "credit" ? amount : -amount);

  const saveTransactionEdit = async (original: TransactionRow, input: EntryFormInput) => {
    try {
      const updated = await updateTransaction(original.id, {
        account_id: input.accountId,
        category_id: input.categoryId,
        amount: input.amount,
        direction: input.direction,
        description: input.description,
      });
      setTransactions((current) => current.map((item) => (item.id === updated.id ? updated : item)));

      // Undo the old entry's effect on its account and apply the new one's, so moving an entry to
      // another bank (or paying one that had no bank yet) leaves every balance consistent.
      const deltas = new Map<string, number>();
      if (original.account_id) deltas.set(original.account_id, -balanceEffect(original.direction, original.amount));
      if (input.accountId) deltas.set(input.accountId, (deltas.get(input.accountId) ?? 0) + balanceEffect(input.direction, input.amount));
      for (const [accountId, delta] of Array.from(deltas.entries())) {
        const account = accounts.find((item) => item.id === accountId);
        if (!account || delta === 0) continue;
        const nextBalance = account.current_balance + delta;
        await updateAccountBalance(accountId, nextBalance);
        setAccounts((current) => current.map((item) => (item.id === accountId ? { ...item, current_balance: nextBalance } : item)));
      }

      setEditingTransaction(null);
      notify("Entry updated");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't save that entry");
    }
  };

  const addTransaction = async (input: EntryFormInput) => {
    if (!user || !householdId) return;
    try {
      const transaction = await createTransaction({
        user_id: user.id,
        household_id: householdId,
        account_id: input.accountId,
        category_id: input.categoryId,
        amount: input.amount,
        direction: input.direction,
        description: input.description,
      });
      setTransactions((current) => [transaction, ...current]);

      const account = accounts.find((item) => item.id === input.accountId);
      if (account) {
        const nextBalance = account.current_balance + (input.direction === "credit" ? input.amount : -input.amount);
        await updateAccountBalance(account.id, nextBalance);
        setAccounts((current) => current.map((item) => (item.id === account.id ? { ...item, current_balance: nextBalance } : item)));
      }

      setModalOpen(false);
      notify("Entry added to your ledger");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't add that entry");
    }
  };

  const toggleBill = async (id: string) => {
    const bill = bills.find((item) => item.id === id);
    if (!bill) return;
    try {
      await setBillPaid(id, !bill.paid);
      setBills((current) => current.map((item) => (item.id === id ? { ...item, paid: !item.paid } : item)));
      notify("Bill status updated");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Couldn't update that bill");
    }
  };


  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-top"><BrandMark /><button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation"><X size={18} /></button></div>
        <nav className="main-nav" aria-label="Main navigation">
          <span className="nav-caption">YOUR MONEY</span>
          {navItems.map((item) => { const Icon = item.icon; return <button key={item.section} className={`nav-item ${activeSection === item.section ? "active" : ""}`} onClick={() => selectSection(item.section)}><Icon size={18} strokeWidth={activeSection === item.section ? 2.2 : 1.8} /><span>{item.label}</span>{item.section === "bills" && <span className="nav-count">{bills.filter((bill) => !bill.paid).length}</span>}</button>; })}
          <button className={`nav-item ${activeSection === "tips" ? "active" : ""}`} onClick={() => selectSection("tips")}><Lightbulb size={18} /><span>Financial tips</span>{unreadTips > 0 && <span className="nav-count lime-count">{unreadTips}</span>}</button>
          <span className="nav-caption second">TOOLS</span>
          <button className="nav-item" onClick={() => notify("Search is coming in a future release")}><Search size={18} /><span>Search ledger</span><kbd>⌘ K</kbd></button>
        </nav>
        <div className="sidebar-bottom"><div className="sync-status"><span className="sync-icon"><Database size={15} /></span><div><strong>Data loaded</strong><span>{loading ? "Loading…" : loadedAt ? formatClock(loadedAt) : "Not loaded"}</span></div><span className="sync-pulse" /></div><InvitesBell /><ProfileMenu onSelectSection={selectSection} /></div>
      </aside>

      {mobileNavOpen && <button className="mobile-scrim" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation overlay" />}
      <main className="main-content">
        <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={20} /></button><span className="breadcrumb">Morrow <span>/</span> {pageTitle}</span></div><div className="topbar-actions"><button className="icon-button notification-button" aria-label="Notifications" onClick={() => selectSection("tips")}><Bell size={18} /><span /></button><button className="button primary compact" onClick={() => setModalOpen(true)}><Plus size={16} /> Add entry</button></div></header>
        <div className="page-content">
          {loading ? <DashboardLoading /> : error ? (
            <div className="auth-notice" style={{ padding: "2rem" }}>
              <p>{error}</p>
              <button className="button secondary" onClick={() => refetch()}>Retry</button>
            </div>
          ) : (
            <>
              {activeSection === "overview" && <Overview accounts={accounts} bills={bills} transactions={transactions} investments={investments} categories={categories} onOpenModal={() => setModalOpen(true)} onToggleBill={toggleBill} onEditBill={setEditingBill} onEditTransaction={setEditingTransaction} onSelectSection={selectSection} onNotice={notify} loadedAt={loadedAt} />}
              {activeSection === "accounts" && <AccountsView accounts={accounts} onSynced={refetch} />}
              {activeSection === "transactions" && <TransactionsView transactions={transactions} accounts={accounts} categories={categories} onTag={tagTransaction} />}
              {activeSection === "bills" && <BillsView bills={bills} onToggleBill={toggleBill} onOpenBillModal={() => setBillModalOpen(true)} onEditBill={setEditingBill} />}
              {activeSection === "investments" && <InvestmentsView accounts={accounts} investments={investments} onNotice={notify} onOpenInvestmentModal={() => setInvestmentModalOpen(true)} onEditInvestment={setEditingInvestment} onSynced={refetch} />}
              {activeSection === "tips" && <TipsView investments={investments} unreadCount={unreadTips} onMarkAllRead={markAllTipsRead} onSelectSection={selectSection} />}
              {activeSection === "settings" && <SettingsView />}
              {activeSection === "admin" && <AdminView />}
            </>
          )}
        </div>
      </main>
      {modalOpen && <Modal accounts={accounts} categories={categories} onClose={() => setModalOpen(false)} onSave={addTransaction} />}
      {editingTransaction && <Modal key={editingTransaction.id} accounts={accounts} categories={categories} transaction={editingTransaction} onClose={() => setEditingTransaction(null)} onSave={(input) => saveTransactionEdit(editingTransaction, input)} />}
      {billModalOpen && <BillModal accounts={accounts} onClose={() => setBillModalOpen(false)} onSave={addBill} />}
      {editingBill && <BillModal key={editingBill.id} accounts={accounts} bill={editingBill} onClose={() => setEditingBill(null)} onSave={(input) => saveBillEdit(editingBill, input)} />}
      {investmentModalOpen && <InvestmentModal onClose={() => setInvestmentModalOpen(false)} onSave={addInvestment} />}
      {editingInvestment && <InvestmentModal key={editingInvestment.id} investment={editingInvestment} onClose={() => setEditingInvestment(null)} onSave={(input) => saveInvestmentEdit(editingInvestment, input)} />}
      {notice && <div className="toast" role="status"><span><Check size={15} /></span>{notice}</div>}
    </div>
  );
}
