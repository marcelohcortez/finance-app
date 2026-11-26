import { describe, expect, it } from "vitest";
import {
  billsInPeriod,
  periodOverlaps,
  periodRange,
  periodStarts,
  stepPeriod,
  yearMonthToIso,
} from "./billPeriods";

const ym = (year: number, month: number) => ({ year, month });

describe("periodRange", () => {
  it("covers the calendar month", () => {
    expect(periodRange("month", ym(2026, 11))).toEqual({ start: ym(2026, 11), end: ym(2026, 11) });
  });

  it("covers the calendar quarter containing the anchor", () => {
    expect(periodRange("quarter", ym(2026, 5))).toEqual({ start: ym(2026, 4), end: ym(2026, 6) });
    expect(periodRange("quarter", ym(2026, 12))).toEqual({ start: ym(2026, 10), end: ym(2026, 12) });
  });

  it("covers the half-year containing the anchor", () => {
    expect(periodRange("halfYear", ym(2026, 3))).toEqual({ start: ym(2026, 1), end: ym(2026, 6) });
    expect(periodRange("halfYear", ym(2026, 11))).toEqual({ start: ym(2026, 7), end: ym(2026, 12) });
  });

  it("covers the calendar year", () => {
    expect(periodRange("year", ym(2026, 9))).toEqual({ start: ym(2026, 1), end: ym(2026, 12) });
  });
});

describe("stepPeriod", () => {
  it("moves by one period of the chosen size, across year boundaries", () => {
    expect(stepPeriod("month", ym(2026, 1), -1)).toEqual(ym(2025, 12));
    expect(stepPeriod("quarter", ym(2026, 11), 1)).toEqual(ym(2027, 1));
    expect(stepPeriod("halfYear", ym(2026, 7), -1)).toEqual(ym(2026, 1));
    expect(stepPeriod("year", ym(2026, 5), 1)).toEqual(ym(2027, 1));
  });
});

describe("periodOverlaps", () => {
  it("allows a period that only partly overlaps the allowed range", () => {
    // Q3 2025 contains Sep 2025, the first month with bills.
    expect(periodOverlaps("quarter", ym(2025, 7), ym(2025, 9), ym(2027, 5))).toBe(true);
  });

  it("rejects a period entirely before the first month with bills", () => {
    expect(periodOverlaps("month", ym(2025, 8), ym(2025, 9), ym(2027, 5))).toBe(false);
  });
});

describe("periodStarts", () => {
  it("lists each period from the first month to the last, for the picker", () => {
    expect(periodStarts("quarter", ym(2025, 9), ym(2026, 2))).toEqual([ym(2025, 7), ym(2025, 10), ym(2026, 1)]);
  });
});

describe("billsInPeriod", () => {
  const bills = [
    { id: "a", due_date: "2026-03-01" },
    { id: "b", due_date: "2026-04-01" },
    { id: "c", due_date: "2026-06-01" },
    { id: "d", due_date: "2026-07-01" },
  ];

  it("returns only bills due inside the period", () => {
    expect(billsInPeriod(bills, "quarter", ym(2026, 5)).map((bill) => bill.id)).toEqual(["b", "c"]);
    expect(billsInPeriod(bills, "month", ym(2026, 3)).map((bill) => bill.id)).toEqual(["a"]);
    expect(billsInPeriod(bills, "year", ym(2026, 12)).map((bill) => bill.id)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("yearMonthToIso", () => {
  it("returns the first day of the month", () => {
    expect(yearMonthToIso(ym(2027, 5))).toBe("2027-05-01");
  });
});
