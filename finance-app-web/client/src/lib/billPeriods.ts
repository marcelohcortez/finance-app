// Period maths for the Bills view. Periods are calendar-aligned: a quarter is Jan-Mar, Apr-Jun,
// etc.; a bi-quarterly period is six months (Jan-Jun or Jul-Dec); a year is Jan-Dec.

export type BillView = "month" | "quarter" | "halfYear" | "year";

export type YearMonth = { year: number; month: number }; // month is 1-12

export const BILL_VIEWS: { view: BillView; label: string }[] = [
  { view: "month", label: "Monthly" },
  { view: "quarter", label: "Quarterly" },
  { view: "halfYear", label: "Bi-quarterly" },
  { view: "year", label: "Yearly" },
];

const MONTHS_PER_UNIT: Record<BillView, number> = { month: 1, quarter: 3, halfYear: 6, year: 12 };

// Button labels for stepping between periods. They name the unit, so "Previous quarter" reads
// the same way wherever it appears.
export const BILL_STEP_LABELS: Record<BillView, { previous: string; next: string }> = {
  month: { previous: "Previous month", next: "Next month" },
  quarter: { previous: "Previous quarter", next: "Next quarter" },
  halfYear: { previous: "Previous 6 months", next: "Next 6 months" },
  year: { previous: "Previous year", next: "Next year" },
};

const toIndex = ({ year, month }: YearMonth) => year * 12 + (month - 1);
const fromIndex = (index: number): YearMonth => ({ year: Math.floor(index / 12), month: (index % 12) + 1 });

export const yearMonthOf = (isoDate: string): YearMonth => ({ year: Number(isoDate.slice(0, 4)), month: Number(isoDate.slice(5, 7)) });

export const yearMonthToIso = ({ year, month }: YearMonth) => `${year}-${String(month).padStart(2, "0")}-01`;

export const compareYearMonth = (a: YearMonth, b: YearMonth) => toIndex(a) - toIndex(b);

export const currentYearMonth = (now = new Date()): YearMonth => ({ year: now.getFullYear(), month: now.getMonth() + 1 });

export const addMonths = (ym: YearMonth, months: number): YearMonth => fromIndex(toIndex(ym) + months);

// The first and last month a period covers. `anchor` can be any month inside the period.
export function periodRange(view: BillView, anchor: YearMonth): { start: YearMonth; end: YearMonth } {
  const size = MONTHS_PER_UNIT[view];
  const zeroBased = anchor.month - 1;
  const startZeroBased = view === "year" ? 0 : Math.floor(zeroBased / size) * size;
  const start = { year: anchor.year, month: startZeroBased + 1 };
  return { start, end: addMonths(start, size - 1) };
}

// The period that comes `steps` periods after (or before, when negative) the one containing anchor.
export function stepPeriod(view: BillView, anchor: YearMonth, steps: number): YearMonth {
  return addMonths(periodRange(view, anchor).start, steps * MONTHS_PER_UNIT[view]);
}

// Whether the period containing `anchor` overlaps [min, max].
export function periodOverlaps(view: BillView, anchor: YearMonth, min: YearMonth, max: YearMonth): boolean {
  const { start, end } = periodRange(view, anchor);
  return compareYearMonth(end, min) >= 0 && compareYearMonth(start, max) <= 0;
}

export function formatPeriodLabel(view: BillView, anchor: YearMonth): string {
  const { start, end } = periodRange(view, anchor);
  if (view === "month") return new Date(start.year, start.month - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  if (view === "quarter") return `Q${Math.floor((start.month - 1) / 3) + 1} ${start.year}`;
  if (view === "halfYear") {
    const first = new Date(start.year, start.month - 1, 1).toLocaleDateString("en-GB", { month: "short" });
    const last = new Date(end.year, end.month - 1, 1).toLocaleDateString("en-GB", { month: "short" });
    return `${first}–${last} ${start.year}`;
  }
  return String(start.year);
}

// Every period from the one containing `min` up to the one containing `max`, as their start months.
// Used to fill the period picker, so only periods that could hold bills are offered.
export function periodStarts(view: BillView, min: YearMonth, max: YearMonth): YearMonth[] {
  const starts: YearMonth[] = [];
  let cursor = periodRange(view, min).start;
  while (compareYearMonth(cursor, max) <= 0) {
    starts.push(cursor);
    cursor = addMonths(cursor, MONTHS_PER_UNIT[view]);
  }
  return starts;
}

// Bills whose due month falls inside the period containing `anchor`.
export function billsInPeriod<T extends { due_date: string }>(bills: T[], view: BillView, anchor: YearMonth): T[] {
  const { start, end } = periodRange(view, anchor);
  return bills.filter((bill) => {
    const due = yearMonthOf(bill.due_date);
    return compareYearMonth(due, start) >= 0 && compareYearMonth(due, end) <= 0;
  });
}

// Formats an ISO date (YYYY-MM-DD) for display, e.g. "27 Nov 2026".
export function formatShortDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
