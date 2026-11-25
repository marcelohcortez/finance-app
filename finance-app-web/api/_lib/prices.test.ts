import { afterEach, describe, expect, it, vi } from "vitest";

// Same reasoning as syncAccounts.test.ts: only the pure/fetch-driven lookups are unit tested here,
// not refreshInvestmentPrices (the supabaseAdmin DB orchestration) - that's exercised against a
// real Supabase project, same as the rest of this app's sync code.
vi.mock("./supabaseAdmin", () => ({ supabaseAdmin: {} }));

const { getCryptoPrice, getStockPrice, getCurrentPrice, getFiatRates } = await import("./prices");

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getCryptoPrice", () => {
  it("returns the USD price for a known symbol", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ bitcoin: { usd: 65000.5 } }) }),
    );
    expect(await getCryptoPrice("btc")).toBe(65000.5);
  });

  it("returns null for a symbol with no known CoinGecko id, without calling fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await getCryptoPrice("NOT_A_REAL_COIN")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns null when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    expect(await getCryptoPrice("BTC")).toBeNull();
  });
});

describe("getStockPrice", () => {
  it("parses the close price from Stooq's CSV response, defaulting to the .US market", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "Symbol,Date,Time,Open,High,Low,Close,Volume\nAAPL.US,2026-11-25,22:00:00,270,272,269,271.5,5000000\n",
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await getStockPrice("AAPL")).toBe(271.5);
    expect(fetchMock.mock.calls[0][0]).toContain("aapl.us");
  });

  it("keeps an explicit market suffix instead of appending .US again", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "Symbol,Date,Time,Open,High,Low,Close,Volume\nERIC-B.ST,2026-11-25,17:30:00,80,81,79,80.2,100000\n",
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await getStockPrice("ERIC-B.ST")).toBe(80.2);
    expect(fetchMock.mock.calls[0][0]).toContain("eric-b.st");
  });

  it("returns null when Stooq has no data for the symbol (N/D close)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "Symbol,Date,Time,Open,High,Low,Close,Volume\nBOGUS.US,N/D,N/D,N/D,N/D,N/D,N/D,N/D\n",
    }));
    expect(await getStockPrice("BOGUS")).toBeNull();
  });

  it("returns null when the request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    expect(await getStockPrice("AAPL")).toBeNull();
  });
});

describe("getCurrentPrice", () => {
  it("dispatches to getCryptoPrice for crypto", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ethereum: { usd: 3000 } }) }));
    expect(await getCurrentPrice("crypto", "ETH")).toBe(3000);
  });

  it("dispatches to getStockPrice for stock", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "Symbol,Date,Time,Open,High,Low,Close,Volume\nSNOW.US,2026-11-25,22:00:00,150,152,149,151.2,1000000\n",
    }));
    expect(await getCurrentPrice("stock", "SNOW")).toBe(151.2);
  });
});

describe("getFiatRates", () => {
  it("keeps only the supported currencies, as numbers, and always includes the base at 1", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { rates: { SEK: "10.5", EUR: "0.92", BRL: "5.4", JPY: "150", USD: "1" } } }),
    }));
    expect(await getFiatRates("USD")).toEqual({ SEK: 10.5, EUR: 0.92, BRL: 5.4, USD: 1 });
  });

  it("returns null when the request fails or throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    expect(await getFiatRates("USD")).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    expect(await getFiatRates("USD")).toBeNull();
  });
});
