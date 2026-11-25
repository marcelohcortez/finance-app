import { afterEach, describe, expect, it, vi } from "vitest";

// Same reasoning as syncAccounts.test.ts: only the pure/fetch-driven lookups are unit tested here,
// not refreshInvestmentPrices (the supabaseAdmin DB orchestration) - that's exercised against a
// real Supabase project, same as the rest of this app's sync code.
vi.mock("./supabaseAdmin", () => ({ supabaseAdmin: {} }));

const { getCryptoPrice, getStockPrice, getCurrentPrice, getFiatRates } = await import("./prices");

afterEach(() => {
  vi.unstubAllGlobals();
});

const yahooResponse = (meta: Record<string, unknown>) => ({ ok: true, json: async () => ({ chart: { result: [{ meta }] } }) });

describe("getCryptoPrice", () => {
  it("returns the USD price for a known symbol", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ bitcoin: { usd: 65000.5 } }) }));
    expect(await getCryptoPrice("btc")).toEqual({ price: 65000.5, currency: "USD" });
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
  it("returns the market price and the stock's own currency", async () => {
    const fetchMock = vi.fn().mockResolvedValue(yahooResponse({ regularMarketPrice: 92.44, currency: "USD" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getStockPrice("NOW")).toEqual({ price: 92.44, currency: "USD" });
    expect(fetchMock.mock.calls[0][0]).toContain("/chart/NOW");
  });

  it("keeps an exchange suffix in the symbol and reports a non-USD currency", async () => {
    const fetchMock = vi.fn().mockResolvedValue(yahooResponse({ regularMarketPrice: 80.2, currency: "SEK" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await getStockPrice("ERIC-B.ST")).toEqual({ price: 80.2, currency: "SEK" });
    expect(fetchMock.mock.calls[0][0]).toContain("ERIC-B.ST");
  });

  it("returns null when the response has no price or currency", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(yahooResponse({ currency: "USD" })));
    expect(await getStockPrice("BOGUS")).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ chart: { result: null } }) }));
    expect(await getStockPrice("BOGUS")).toBeNull();
  });

  it("returns null when the request fails or throws", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    expect(await getStockPrice("NOW")).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    expect(await getStockPrice("NOW")).toBeNull();
  });
});

describe("getCurrentPrice", () => {
  it("dispatches to getCryptoPrice for crypto", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ethereum: { usd: 3000 } }) }));
    expect(await getCurrentPrice("crypto", "ETH")).toEqual({ price: 3000, currency: "USD" });
  });

  it("dispatches to getStockPrice for stock", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(yahooResponse({ regularMarketPrice: 84.66, currency: "USD" })));
    expect(await getCurrentPrice("stock", "ANT")).toEqual({ price: 84.66, currency: "USD" });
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
