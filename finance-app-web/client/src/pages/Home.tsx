/* Ledger Garden dashboard: editorial asymmetry, parchment surfaces, pine ink, and chartreuse action cues. */

import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { LucideIcon } from "lucide-react";
import AdminView from "@/components/AdminView";
import InvitesBell from "@/components/InvitesBell";
import ProfileMenu from "@/components/ProfileMenu";
import SectionEyebrow from "@/components/SectionEyebrow";
import SettingsView from "@/components/SettingsView";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useCurrencyFormatter } from "@/hooks/useCurrencyFormatter";
import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Bitcoin,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  CreditCard,
  Database,
  Ellipsis,
  Euro,
  Gamepad2,
  Gauge,
  Grid2X2,
  Landmark,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  ShoppingBasket,
  Sparkles,
  TrainFront,
  TrendingUp,
  WalletCards,
  X,
  Zap,
} from "lucide-react";
import {
  accounts,
  bills as seedBills,
  investmentCost,
  investmentValue,
  investments,
  monthlyCashflow,
  monthlyIncome,
  monthlySpending,
  spendingBreakdown,
  totalAssets,
  totalGain,
  transactions as seedTransactions,
  type Bill,
  type Transaction,
} from "@/lib/finance";

const assetUrls = {
  mark: "/manus-storage/morrow-mark_48927cb0.png",
  orbit: "/manus-storage/ledger-orbit_46b60922.png",
  tips: "/manus-storage/tip-collage_b24ed9bb.png",
  stillLife: "/manus-storage/growth-still-life_09045748.png",
};

const navItems: { label: string; icon: LucideIcon; section: string }[] = [
  { label: "Overview", icon: LayoutDashboard, section: "overview" },
  { label: "Accounts", icon: WalletCards, section: "accounts" },
  { label: "Bills", icon: CalendarDays, section: "bills" },
  { label: "Investments", icon: TrendingUp, section: "investments" },
];

const transactionIconMap: Record<string, LucideIcon> = {
  "arrow-down-left": ArrowDownLeft,
  "shopping-basket": ShoppingBasket,
  "train-front": TrainFront,
  "gamepad-2": Gamepad2,
  sparkles: Sparkles,
};

function BrandMark() {
  return (
    <div className="brand-lockup" aria-label="Morrow home">
      <img src={assetUrls.mark} alt="" className="brand-mark" />
      <span className="brand-wordmark">morrow</span>
    </div>
  );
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

function CashflowChart() {
  const { formatCompact, symbol } = useCurrencyFormatter();
  const maxValue = Math.max(...monthlyCashflow.flatMap((item) => [item.income, item.spending]));
  return (
    <div className="cashflow-chart" role="img" aria-label="Income and spending chart for the last six months">
      <div className="chart-y-axis">
        <span>{symbol}4k</span><span>{symbol}3k</span><span>{symbol}2k</span><span>{symbol}1k</span><span>{symbol}0</span>
      </div>
      <div className="bars-area">
        <div className="chart-guides"><span /><span /><span /><span /><span /></div>
        <div className="bars-row">
          {monthlyCashflow.map((item, index) => (
            <div className="bar-group" key={item.month}>
              <div className="bars">
                <span className="bar income" style={{ height: `${(item.income / maxValue) * 100}%` }} title={`${formatCompact(item.income)} income`} />
                <span className="bar spending" style={{ height: `${(item.spending / maxValue) * 100}%` }} title={`${formatCompact(item.spending)} spending`} />
              </div>
              <span className={index === monthlyCashflow.length - 1 ? "bar-label selected" : "bar-label"}>{item.month}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DonutChart() {
  const { formatCompact } = useCurrencyFormatter();
  const total = spendingBreakdown.reduce((sum, item) => sum + item.value, 0);
  let start = 0;
  const gradient = spendingBreakdown.map((item) => {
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
        {spendingBreakdown.map((item) => (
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
      {type === "crypto" ? <Bitcoin size={17} strokeWidth={2.1} /> : <span className="snow-mark">S</span>}
      <span>{symbol}</span>
    </div>
  );
}

function BillRow({ bill, onToggle, onNotice }: { bill: Bill; onToggle: (id: string) => void; onNotice: (message: string) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  const due = bill.id === "rent" ? "Tomorrow" : bill.paid ? "Paid 2 days ago" : `In ${Math.max(1, new Date(`${bill.dueDate}T12:00:00`).getDate() - 31 + 30)} days`;
  return (
    <div className={`bill-row ${bill.paid ? "is-paid" : ""}`}>
      <div className={`bill-color ${bill.color}`} />
      <div className="bill-main">
        <div className="bill-name">{bill.name}</div>
        <div className="bill-meta">{bill.category} <span>·</span> {due}</div>
      </div>
      <strong className="bill-amount">{formatCurrency(bill.amount, 0)}</strong>
      <button className={`bill-status ${bill.paid ? "paid" : "due"}`} onClick={() => onToggle(bill.id)} aria-label={`${bill.paid ? "Mark" : "Mark"} ${bill.name} as ${bill.paid ? "unpaid" : "paid"}`}>
        {bill.paid ? <Check size={14} strokeWidth={3} /> : "Mark paid"}
      </button>
      <button className="icon-button subtle" aria-label={`More options for ${bill.name}`} onClick={() => onNotice(`More options for ${bill.name} are coming in a future release`)}><Ellipsis size={17} /></button>
    </div>
  );
}

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const { formatCurrency } = useCurrencyFormatter();
  const Icon = transactionIconMap[transaction.icon] ?? CircleHelp;
  const isCredit = transaction.direction === "credit";
  return (
    <div className="transaction-row">
      <div className={`transaction-icon ${transaction.color}`}><Icon size={16} strokeWidth={2} /></div>
      <div className="transaction-main"><strong>{transaction.merchant}</strong><span>{transaction.category} <i>·</i> {transaction.account}</span></div>
      <span className="transaction-date">{transaction.date}</span>
      <strong className={`transaction-amount ${isCredit ? "credit" : "debit"}`}>{isCredit ? "+" : "−"}{formatCurrency(transaction.amount)}</strong>
    </div>
  );
}

function Modal({ onClose, onAdd }: { onClose: () => void; onAdd: (transaction: Transaction) => void }) {
  const [direction, setDirection] = useState<"debit" | "credit">("debit");
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Groceries");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!merchant.trim() || !amount || Number(amount) <= 0) return;
    onAdd({ id: `new-${Date.now()}`, merchant: merchant.trim(), category, account: "Nordea", amount: Number(amount), direction, date: "Today", icon: direction === "credit" ? "arrow-down-left" : "shopping-basket", color: direction === "credit" ? "lime" : "blue" });
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="entry-title">
        <div className="modal-head"><div><SectionEyebrow>New ledger line</SectionEyebrow><h2 id="entry-title">Add an entry</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
        <div className="entry-tabs"><button className={direction === "debit" ? "active" : ""} onClick={() => setDirection("debit")}>Expense</button><button className={direction === "credit" ? "active" : ""} onClick={() => setDirection("credit")}>Income</button></div>
        <form onSubmit={submit}>
          <label>Merchant or description<input autoFocus value={merchant} onChange={(event) => setMerchant(event.target.value)} placeholder="e.g. Friday groceries" /></label>
          <div className="form-grid"><label>Amount<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /></label><label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Groceries</option><option>Housing</option><option>Transport</option><option>Leisure</option><option>Income</option><option>Other</option></select></label></div>
          <label>Account<select defaultValue="Nordea"><option>Nordea</option><option>Revolut</option><option>Cash reserve</option></select></label>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary"><Plus size={16} /> Add to ledger</button></div>
        </form>
      </div>
    </div>
  );
}

function BillModal({ onClose, onAdd }: { onClose: () => void; onAdd: (bill: Bill) => void }) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Housing");
  const [frequency, setFrequency] = useState<Bill["frequency"]>("monthly");
  const [dueDate, setDueDate] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !amount || Number(amount) <= 0 || !dueDate) return;
    onAdd({
      id: `bill-${Date.now()}`,
      name: name.trim(),
      category,
      amount: Number(amount),
      dueDate,
      frequency,
      paid: false,
      color: "blue",
    });
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="bill-title">
        <div className="modal-head"><div><SectionEyebrow>New recurring bill</SectionEyebrow><h2 id="bill-title">Add a bill</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
        <form onSubmit={submit}>
          <label>Bill name<input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Home internet" /></label>
          <div className="form-grid">
            <label>Amount<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /></label>
            <label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Housing</option><option>Utilities</option><option>Health</option><option>Protection</option><option>Other</option></select></label>
          </div>
          <div className="form-grid">
            <label>Frequency<select value={frequency} onChange={(event) => setFrequency(event.target.value as Bill["frequency"])}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
            <label>Due date<input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
          </div>
          <div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button type="submit" className="button primary"><Plus size={16} /> Add bill</button></div>
        </form>
      </div>
    </div>
  );
}

function Overview({ onOpenModal, bills, onToggleBill, transactions, onSelectSection, onNotice }: { onOpenModal: () => void; bills: Bill[]; onToggleBill: (id: string) => void; transactions: Transaction[]; onSelectSection: (section: string) => void; onNotice: (message: string) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  const unpaidBills = bills.filter((bill) => !bill.paid);
  return (
    <>
      <section className="portfolio-hero">
        <div className="hero-copy"><SectionEyebrow>Tuesday, 31 August 2026 <span className="live-dot" /> Live snapshot</SectionEyebrow><h1>Your money,<br /><em>in better focus.</em></h1><p>One calm view across today’s cash flow and tomorrow’s plans.</p><div className="hero-actions"><button className="button primary" onClick={onOpenModal}><Plus size={16} /> Add entry</button><button className="text-button" onClick={() => onSelectSection("bills")}>Review monthly plan <ArrowUpRight size={15} /></button></div></div>
        <div className="hero-art"><img src={assetUrls.orbit} alt="Abstract ledger lines and a growing leaf" /></div>
        <div className="portfolio-total"><span className="mono-label">TOTAL PORTFOLIO</span><strong>{formatCurrency(totalAssets, 0)}</strong><span className="gain-line"><span className="gain-pill">+{formatCurrency(totalGain, 0)}</span> all time <span className="tiny-up">↗</span></span><div className="hero-chart"><TrendLine /><div className="chart-range"><span>Mar</span><span>Now</span></div></div></div>
      </section>

      <section className="metric-strip" aria-label="Monthly summary">
        <div className="metric-card"><span className="metric-label">MONTHLY INCOME</span><strong>{formatCurrency(monthlyIncome, 0)}</strong><span className="metric-trend positive"><ArrowUpRight size={13} /> 7.4% <small>vs last month</small></span></div>
        <div className="metric-card"><span className="metric-label">MONTHLY SPENDING</span><strong>{formatCurrency(monthlySpending, 0)}</strong><span className="metric-trend positive"><ArrowDownRight size={13} /> 11.2% <small>vs last month</small></span></div>
        <div className="metric-card accent-card"><span className="metric-label">LEFT TO PLAN</span><strong>{formatCurrency(monthlyIncome - monthlySpending - unpaidBills.reduce((sum, bill) => sum + bill.amount, 0), 0)}</strong><span className="metric-trend"><Gauge size={13} /> 68% of budget <small>on track</small></span></div>
      </section>

      <div className="content-grid top-grid">
        <section className="panel cashflow-panel"><div className="panel-heading"><div><SectionEyebrow>CASH FLOW · LAST 6 MONTHS</SectionEyebrow><h2>Room to breathe</h2></div><button className="select-button" onClick={() => onNotice("Weekly and yearly breakdowns are coming in a future release")}>Monthly <ChevronDown size={14} /></button></div><CashflowChart /><div className="chart-key"><span><i className="key-dot income" /> Income</span><span><i className="key-dot spending" /> Spending</span><span className="chart-note">August is your strongest month yet.</span></div></section>
        <section className="panel spending-panel"><div className="panel-heading"><div><SectionEyebrow>SPENDING MIX</SectionEyebrow><h2>Where it goes</h2></div><button className="icon-button subtle" aria-label="Spending options" onClick={() => onNotice("Spending breakdown options are coming in a future release")}><Ellipsis size={18} /></button></div><DonutChart /><button className="panel-link" onClick={() => onNotice("A full category view is coming in a future release")}>View all categories <ArrowUpRight size={14} /></button></section>
      </div>

      <section className="panel bills-panel"><div className="panel-heading"><div><SectionEyebrow>UP NEXT · {unpaidBills.length} OPEN</SectionEyebrow><h2>Bills to keep in sight</h2></div><button className="panel-link" onClick={() => onSelectSection("bills")}>Manage bills <ArrowUpRight size={14} /></button></div><div className="bill-list">{bills.map((bill) => <BillRow key={bill.id} bill={bill} onToggle={onToggleBill} onNotice={onNotice} />)}</div></section>

      <div className="content-grid lower-grid">
        <section className="panel accounts-panel"><div className="panel-heading"><div><SectionEyebrow>YOUR ACCOUNTS</SectionEyebrow><h2>Money on hand</h2></div></div><div className="account-list">{accounts.map((account) => <div className="account-row" key={account.id}><AccountGlyph type={account.type} /><div className="account-main"><strong>{account.name}</strong><span>{account.institution}</span></div><strong className="account-value">{formatCurrency(account.balance)}</strong><span className={`account-accent ${account.accent}`} /></div>)}</div><div className="account-total"><span>Available across accounts</span><strong>{formatCurrency(accounts.reduce((sum, account) => sum + account.balance, 0))}</strong></div></section>
        <section className="panel transactions-panel"><div className="panel-heading"><div><SectionEyebrow>RECENT ACTIVITY</SectionEyebrow><h2>Latest entries</h2></div><button className="panel-link" onClick={() => onNotice("A full ledger view is coming in a future release")}>See ledger <ArrowUpRight size={14} /></button></div><div className="transaction-list">{transactions.slice(0, 4).map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} />)}</div></section>
      </div>

      <section className="investment-callout"><div className="callout-copy"><SectionEyebrow>LONG-TERM VIEW · INVESTMENTS</SectionEyebrow><h2>Let the quiet compounding do some work.</h2><p>Your portfolio is up <strong>{formatCurrency(totalGain, 0)}</strong> from purchase value. The patience is visible.</p><button className="text-button light" onClick={() => onSelectSection("investments")}>Open investment view <ArrowUpRight size={15} /></button></div><img src={assetUrls.stillLife} alt="Ledger, leaf, and plotted investment line" /><div className="callout-number">+{Math.round((totalGain / (totalAssets - totalGain)) * 100)}<span>%</span><small>since purchase</small></div></section>
    </>
  );
}

function AccountsView() {
  const { formatCurrency, currency } = useCurrencyFormatter();
  return <div className="section-view"><div className="view-heading"><div><SectionEyebrow>ACCOUNTS · 3 ACTIVE</SectionEyebrow><h1>Money on hand.</h1><p>Keep every pocket of your everyday money visible and easy to reconcile.</p></div></div><div className="view-summary"><div><span>Total across accounts</span><strong>{formatCurrency(accounts.reduce((sum, account) => sum + account.balance, 0))}</strong></div><div><span>Largest account</span><strong>Nordea · 78%</strong></div><div><span>Last reconciled</span><strong>Today, 09:42</strong></div></div><div className="account-detail-list">{accounts.map((account) => <div className="account-detail" key={account.id}><AccountGlyph type={account.type} /><div className="account-main"><SectionEyebrow>{account.type.toUpperCase()} · {account.institution}</SectionEyebrow><h3>{account.name}</h3><p>Updated today · {currency} balance</p></div><strong>{formatCurrency(account.balance)}</strong></div>)}</div></div>;
}

function BillsView({ bills, onToggleBill, onOpenBillModal, onNotice }: { bills: Bill[]; onToggleBill: (id: string) => void; onOpenBillModal: () => void; onNotice: (message: string) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  const [filter, setFilter] = useState<"all" | "paid" | "unpaid">("all");
  const totalOpen = bills.filter((bill) => !bill.paid).reduce((sum, bill) => sum + bill.amount, 0);
  const visibleBills = bills.filter((bill) => filter === "all" || (filter === "paid" ? bill.paid : !bill.paid));
  const filterLabel = filter === "all" ? "All bills" : filter === "paid" ? "Paid" : "Unpaid";
  return <div className="section-view"><div className="view-heading"><div><SectionEyebrow>BILLS · SEPTEMBER PLAN</SectionEyebrow><h1>Nothing slips through.</h1><p>Upcoming commitments, clearly marked. Paid or pending, there’s a next step.</p></div><button className="button primary" onClick={onOpenBillModal}><Plus size={16} /> Add bill</button></div><div className="view-summary bills-summary"><div><span>Open commitments</span><strong>{formatCurrency(totalOpen, 0)}</strong></div><div><span>Due next</span><strong>Home rent · tomorrow</strong></div><div><span>Paid this month</span><strong>{bills.filter((bill) => bill.paid).length} of {bills.length}</strong></div></div><section className="panel bills-panel standalone"><div className="panel-heading"><div><SectionEyebrow>SEPTEMBER 2026</SectionEyebrow><h2>Your recurring rhythm</h2></div><DropdownMenu><DropdownMenuTrigger asChild><button className="select-button" type="button">{filterLabel} <ChevronDown size={14} /></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => setFilter("all")}>All bills</DropdownMenuItem><DropdownMenuItem onClick={() => setFilter("unpaid")}>Unpaid</DropdownMenuItem><DropdownMenuItem onClick={() => setFilter("paid")}>Paid</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div><div className="bill-list">{visibleBills.map((bill) => <BillRow key={bill.id} bill={bill} onToggle={onToggleBill} onNotice={onNotice} />)}{visibleBills.length === 0 && <p className="auth-notice">No {filterLabel.toLowerCase()} bills.</p>}</div></section><div className="rolled-over"><div className="rolled-icon"><Zap size={17} /></div><div><strong>Unpaid amounts roll forward automatically.</strong><p>We’ll keep the month honest by carrying anything open into your next snapshot.</p></div></div></div>;
}

function InvestmentsView({ onNotice }: { onNotice: (message: string) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  return <div className="section-view"><div className="view-heading"><div><SectionEyebrow>INVESTMENTS · 3 POSITIONS</SectionEyebrow><h1>Play the long game.</h1><p>Separate the HODL conviction from the active watch. Both belong in one clear picture.</p></div></div><div className="view-summary investment-summary"><div><span>Portfolio value</span><strong>{formatCurrency(investments.reduce((sum, item) => sum + investmentValue(item), 0), 0)}</strong></div><div><span>Unrealized gain</span><strong className="positive-text">+{formatCurrency(totalGain, 0)}</strong></div><div><span>Last price update</span><strong>Just now · live</strong></div></div><div className="investment-detail-list">{investments.map((investment) => { const value = investmentValue(investment); const gain = value - investmentCost(investment); return <div className="investment-detail" key={investment.id}><InvestmentBadge symbol={investment.symbol} type={investment.type} /><div className="investment-main"><div className="investment-name-row"><h3>{investment.name}</h3><span className={`strategy-tag ${investment.type}`}>{investment.note}</span></div><p>{investment.quantity} {investment.symbol} · Avg. {formatCurrency(investment.purchasePrice)}</p></div><div className="investment-price"><strong>{formatCurrency(value, 0)}</strong><span>Price {formatCurrency(investment.currentPrice, 2)}</span></div><div className="investment-gain"><strong className="positive-text">+{formatCurrency(gain, 0)}</strong><span>+{investment.change}% today</span></div><button className="icon-button subtle" aria-label={`More options for ${investment.name}`} onClick={() => onNotice(`More options for ${investment.name} are coming in a future release`)}><Ellipsis size={18} /></button></div>})}</div><section className="investment-strategy-card"><img src={assetUrls.tips} alt="A collage of a calendar, home, groceries, and a growing plant" /><div><SectionEyebrow>STRATEGY NOTE · HODL</SectionEyebrow><h2>BTC is doing what you asked it to do.</h2><p>At +162% from your average purchase price, the plan is working. Your current rule is to hold through short-term noise and revisit at a 10% move.</p><button className="text-button" onClick={() => onNotice("Editing strategy rules is coming in a future release")}>Review strategy <ArrowUpRight size={15} /></button></div><div className="strategy-rule"><span>ACTIVE RULE</span><strong>Sell 5%</strong><small>when BTC moves +10%</small></div></section></div>;
}

function TipsView({ unreadCount, onMarkAllRead, onSelectSection, onNotice }: { unreadCount: number; onMarkAllRead: () => void; onSelectSection: (section: string) => void; onNotice: (message: string) => void }) {
  const { formatCurrency } = useCurrencyFormatter();
  // Determine if ServiceNow has significant gains for a recommendation
  const snowInvestment = investments.find(investment => investment.symbol === "SNOW");
  const snowGainPercentage = snowInvestment ? (snowInvestment.currentPrice - snowInvestment.purchasePrice) / snowInvestment.purchasePrice * 100 : 0;
  
  // Determine Bitcoin gain percentage for existing tip
  const btcInvestment = investments.find(investment => investment.symbol === "BTC");
  const btcGainPercentage = btcInvestment ? (btcInvestment.currentPrice - btcInvestment.purchasePrice) / btcInvestment.purchasePrice * 100 : 0;
  
  // Determine if Ethereum has significant gains for a recommendation
  const ethInvestment = investments.find(investment => investment.symbol === "ETH");
  const ethGainPercentage = ethInvestment ? (ethInvestment.currentPrice - ethInvestment.purchasePrice) / ethInvestment.purchasePrice * 100 : 0;
  
  return <div className="section-view"><div className="view-heading"><div><SectionEyebrow>FINANCIAL TIPS · {unreadCount > 0 ? `${unreadCount} UNREAD` : "ALL CAUGHT UP"}</SectionEyebrow><h1>Small signals, better decisions.</h1><p>Observations based on your current spending, upcoming bills, and investment rules.</p></div><button className="button secondary" onClick={onMarkAllRead} disabled={unreadCount === 0}><Bell size={16} /> Mark all read</button></div><div className="tips-layout"><div className="tips-list"><article className="tip-card high"><div className="tip-icon"><Bell size={17} /></div><div><SectionEyebrow>HIGH PRIORITY · BILL REMINDER</SectionEyebrow><h3>Home rent is due tomorrow.</h3><p>{formatCurrency(980, 0)} is open in your September plan. Your Nordea balance covers it with room left over.</p><button className="text-button" onClick={() => onSelectSection("bills")}>Open bills <ArrowUpRight size={14} /></button></div></article><article className="tip-card"><div className="tip-icon lime"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · BTC STRATEGY</SectionEyebrow><h3>Your HODL rule is in range.</h3><p>Bitcoin is up {btcGainPercentage.toFixed(1)}% today and sits close to the +10% review threshold you set.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>{snowGainPercentage >= 30 && <article className="tip-card"><div className="tip-icon blue"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · SNOW STRATEGY</SectionEyebrow><h3>ServiceNow shows exceptional gains.</h3><p>Your SNOW position has gained {snowGainPercentage.toFixed(1)}% - this exceeds the standard profit-taking threshold. Consider reviewing for potential full or partial exit strategy.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>}{snowGainPercentage >= 20 && snowGainPercentage < 30 && <article className="tip-card"><div className="tip-icon blue"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · SNOW STRATEGY</SectionEyebrow><h3>ServiceNow shows strong gains.</h3><p>Your SNOW position has gained {snowGainPercentage.toFixed(1)}% - consider reviewing for potential profit-taking opportunities.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>}{snowGainPercentage >= 10 && snowGainPercentage < 20 && <article className="tip-card"><div className="tip-icon blue"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · SNOW STRATEGY</SectionEyebrow><h3>ServiceNow showing positive momentum.</h3><p>Your SNOW position is performing well with {snowGainPercentage.toFixed(1)}% gain. Continue monitoring for opportunities.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>}{snowGainPercentage < 10 && snowGainPercentage >= 0 && <article className="tip-card"><div className="tip-icon blue"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · SNOW STRATEGY</SectionEyebrow><h3>ServiceNow under active watch.</h3><p>Your SNOW position is performing in line with expectations. Continue to monitor price movements and potential buying opportunities.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>}{snowGainPercentage < 0 && <article className="tip-card"><div className="tip-icon blue"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · SNOW STRATEGY</SectionEyebrow><h3>ServiceNow underperforming.</h3><p>Your SNOW position has experienced a {Math.abs(snowGainPercentage).toFixed(1)}% loss. Consider reviewing your strategy or looking for entry points for additional purchase.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>}{ethGainPercentage >= 20 && <article className="tip-card"><div className="tip-icon blue"><TrendingUp size={17} /></div><div><SectionEyebrow>INVESTMENT · ETH STRATEGY</SectionEyebrow><h3>Ethereum showing strong momentum.</h3><p>Your ETH position has gained {ethGainPercentage.toFixed(1)}% - this represents a significant move in line with your HODL approach. Keep monitoring market conditions.</p><button className="text-button" onClick={() => onSelectSection("investments")}>Review position <ArrowUpRight size={14} /></button></div></article>}<article className="tip-card"><div className="tip-icon blue"><Gauge size={17} /></div><div><SectionEyebrow>SPENDING · THIS MONTH</SectionEyebrow><h3>Leisure is 18% below your average.</h3><p>You have {formatCurrency(174, 0)} in leisure spending this month, giving your plan a little more breathing room.</p><button className="text-button" onClick={() => onNotice("A full category view is coming in a future release")}>See categories <ArrowUpRight size={14} /></button></div></article></div><aside className="tips-aside"><img src={assetUrls.tips} alt="Editorial collage of a home, calendar, and growing plant" /><SectionEyebrow>THE Morrow METHOD</SectionEyebrow><h2>Notice first.<br /><em>Decide second.</em></h2><p>Tips are here to give context, not commands. You stay in charge of the move.</p></aside></div></div>;
}

export default function Home() {
  const [activeSection, setActiveSection] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [bills, setBills] = useState(seedBills);
  const [transactions, setTransactions] = useState(seedTransactions);
  const [notice, setNotice] = useState("");
  const [unreadTips, setUnreadTips] = useState(3);
  // Defaults to the most recent month in the cashflow data, which is this mock dataset's "current" month.
  const [selectedMonth, setSelectedMonth] = useState(() => monthlyCashflow[monthlyCashflow.length - 1].month);

  const pageTitle = useMemo(() => navItems.find((item) => item.section === activeSection)?.label ?? "Overview", [activeSection]);

  const selectSection = (section: string) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  const notify = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2600);
  };

  const addBill = (bill: Bill) => {
    setBills((current) => [...current, bill]);
    setBillModalOpen(false);
    notify("Bill added");
  };

  const markAllTipsRead = () => {
    setUnreadTips(0);
    notify("All tips marked as read");
  };

  const addTransaction = (transaction: Transaction) => {
    setTransactions((current) => [transaction, ...current]);
    setModalOpen(false);
    notify("Entry added to your ledger");
  };

  const toggleBill = (id: string) => {
    setBills((current) => current.map((bill) => bill.id === id ? { ...bill, paid: !bill.paid } : bill));
    notify("Bill status updated");
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-top"><BrandMark /><button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation"><X size={18} /></button></div>
        <nav className="main-nav" aria-label="Main navigation">
          <span className="nav-caption">YOUR MONEY</span>
          {navItems.map((item) => { const Icon = item.icon; return <button key={item.section} className={`nav-item ${activeSection === item.section ? "active" : ""}`} onClick={() => selectSection(item.section)}><Icon size={18} strokeWidth={activeSection === item.section ? 2.2 : 1.8} /><span>{item.label}</span>{item.section === "bills" && <span className="nav-count">{bills.filter((bill) => !bill.paid).length}</span>}</button>; })}
          <button className={`nav-item ${activeSection === "tips" ? "active" : ""}`} onClick={() => selectSection("tips")}><Sparkles size={18} /><span>Financial tips</span>{unreadTips > 0 && <span className="nav-count lime-count">{unreadTips}</span>}</button>
          <span className="nav-caption second">TOOLS</span>
          <button className="nav-item" onClick={() => notify("Search is coming in a future release")}><Search size={18} /><span>Search ledger</span><kbd>⌘ K</kbd></button>
        </nav>
        <div className="sidebar-bottom"><div className="sync-status"><span className="sync-icon"><Database size={15} /></span><div><strong>Local mode</strong><span>Synced just now</span></div><span className="sync-pulse" /></div><InvitesBell /><ProfileMenu onSelectSection={selectSection} /></div>
      </aside>

      {mobileNavOpen && <button className="mobile-scrim" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation overlay" />}
      <main className="main-content">
        <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={20} /></button><span className="breadcrumb">Morrow <span>/</span> {pageTitle}</span></div><div className="topbar-actions"><DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="date-chip" type="button"><CalendarDays size={15} /><span>{selectedMonth} 2026</span><ChevronDown size={14} /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {monthlyCashflow.map((item) => (
                <DropdownMenuItem key={item.month} onClick={() => setSelectedMonth(item.month)}>
                  {item.month} 2026
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu><button className="icon-button notification-button" aria-label="Notifications" onClick={() => selectSection("tips")}><Bell size={18} /><span /></button><button className="button primary compact" onClick={() => setModalOpen(true)}><Plus size={16} /> Add entry</button></div></header>
        <div className="page-content">{activeSection === "overview" && <Overview onOpenModal={() => setModalOpen(true)} bills={bills} onToggleBill={toggleBill} transactions={transactions} onSelectSection={selectSection} onNotice={notify} />}{activeSection === "accounts" && <AccountsView />}{activeSection === "bills" && <BillsView bills={bills} onToggleBill={toggleBill} onOpenBillModal={() => setBillModalOpen(true)} onNotice={notify} />}{activeSection === "investments" && <InvestmentsView onNotice={notify} />}{activeSection === "tips" && <TipsView unreadCount={unreadTips} onMarkAllRead={markAllTipsRead} onSelectSection={selectSection} onNotice={notify} />}{activeSection === "settings" && <SettingsView />}{activeSection === "admin" && <AdminView />}</div>
      </main>
      {modalOpen && <Modal onClose={() => setModalOpen(false)} onAdd={addTransaction} />}
      {billModalOpen && <BillModal onClose={() => setBillModalOpen(false)} onAdd={addBill} />}
      {notice && <div className="toast" role="status"><span><Check size={15} /></span>{notice}</div>}
    </div>
  );
}
