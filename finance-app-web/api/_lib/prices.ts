import { supabaseAdmin } from "./supabaseAdmin.js";

// Live current-price lookups for manually-tracked investments (client/src/pages/Home.tsx's "Add
// investment" flow), so gain/loss % reflects today's price instead of staying frozen at the
// purchase price forever. Two free, keyless public data sources - no API key to manage, no paid
// tier:
//   - crypto: CoinGecko's /simple/price endpoint (quoted in USD)
//   - stock: Yahoo Finance's chart endpoint (quoted in the stock's own currency, which it reports)
// Yahoo's endpoint is unofficial/undocumented, so it could change without notice - a miss just
// leaves the previous price in place. (Stooq was used first, but it now blocks scripted requests
// behind a JavaScript check, so no stock price ever came back from it.)
// Each investment has its own currency (investments.currency), so a fetched price is converted
// into that currency with Coinbase's public exchange-rates endpoint (the same one the
// crypto-account sync already uses), and the same endpoint supplies the reference_rates that let
// the dashboard total investments held in different currencies.

export type Quote = { price: number; currency: string };

// Common tickers only, not exhaustive - CoinGecko's ids don't match tickers (bitcoin, not BTC), so
// an unmapped symbol is skipped (not fetched) rather than guessed at or crashing the whole refresh.
const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  DOGE: "dogecoin",
  ADA: "cardano",
  XRP: "ripple",
  LTC: "litecoin",
  BNB: "binancecoin",
  USDT: "tether",
  USDC: "usd-coin",
  MATIC: "matic-network",
  DOT: "polkadot",
  AVAX: "avalanche-2",
  LINK: "chainlink",
};

export async function getCryptoPrice(symbol: string): Promise<Quote | null> {
  const id = COINGECKO_IDS[symbol.toUpperCase()];
  if (!id) return null;

  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`);
  if (!res.ok) return null;
  const data = (await res.json()) as Record<string, { usd?: number }>;
  const price = data[id]?.usd;
  return typeof price === "number" ? { price, currency: "USD" } : null;
}

// Plain tickers work for US listings (NOW, ANT); other exchanges need Yahoo's suffix as part of the
// symbol (e.g. "ERIC-B.ST") - there's no way to infer the exchange from a bare ticker alone.
export async function getStockPrice(symbol: string): Promise<Quote | null> {
  try {
    const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { chart?: { result?: { meta?: { regularMarketPrice?: number; currency?: string } }[] } };
    const meta = data.chart?.result?.[0]?.meta;
    if (typeof meta?.regularMarketPrice !== "number" || typeof meta.currency !== "string") return null;
    return { price: meta.regularMarketPrice, currency: meta.currency };
  } catch {
    return null;
  }
}

export async function getCurrentPrice(assetType: "crypto" | "stock", symbol: string): Promise<Quote | null> {
  return assetType === "crypto" ? getCryptoPrice(symbol) : getStockPrice(symbol);
}

const SUPPORTED_CURRENCIES = ["SEK", "BRL", "EUR", "USD"] as const;

// Value of 1 unit of `currency` in each supported currency, e.g. getFiatRates("SEK") ->
// { SEK: 1, USD: 0.1, ... }. Public Coinbase market-data endpoint, no key. Null on any failure so
// one FX hiccup skips that currency's conversion instead of failing the whole refresh.
export async function getFiatRates(currency: string): Promise<Record<string, number> | null> {
  try {
    const res = await fetch(`https://api.coinbase.com/v2/exchange-rates?currency=${encodeURIComponent(currency)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: { rates?: Record<string, string> } };
    const raw = data.data?.rates;
    if (!raw) return null;
    const rates: Record<string, number> = {};
    for (const code of SUPPORTED_CURRENCIES) {
      const value = Number(raw[code]);
      if (raw[code] !== undefined && !Number.isNaN(value)) rates[code] = value;
    }
    rates[currency] = 1;
    return rates;
  } catch {
    return null;
  }
}

type InvestmentPriceRow = { id: string; asset_type: "crypto" | "stock"; asset_symbol: string; currency: string };

// Refreshes current_price (in each investment's own currency) and reference_rates for every
// manually-tracked investment. One price lookup per unique (asset_type, asset_symbol), one FX
// lookup per currency, shared across rows. Best-effort per symbol/currency: a provider miss skips
// just those rows rather than failing the whole run, same spirit as syncAllConnections's
// per-connection error isolation.
export async function refreshInvestmentPrices(): Promise<{ updated: number; skipped: string[] }> {
  const { data, error } = await supabaseAdmin.from("investments").select("id, asset_type, asset_symbol, currency");
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as InvestmentPriceRow[];

  const ratesByCurrency = new Map<string, Record<string, number> | null>();
  const ratesFor = async (currency: string) => {
    if (!ratesByCurrency.has(currency)) ratesByCurrency.set(currency, await getFiatRates(currency));
    return ratesByCurrency.get(currency) ?? null;
  };

  // reference_rates don't depend on the price lookup, so refresh them for every currency in use
  // even when a symbol has no public price (e.g. a private asset kept at its manual price).
  const idsByCurrency = new Map<string, string[]>();
  for (const row of rows) idsByCurrency.set(row.currency, [...(idsByCurrency.get(row.currency) ?? []), row.id]);
  for (const [currency, ids] of Array.from(idsByCurrency.entries())) {
    const rates = await ratesFor(currency);
    if (rates) await supabaseAdmin.from("investments").update({ reference_rates: rates }).in("id", ids);
  }

  const bySymbol = new Map<string, { assetType: "crypto" | "stock"; symbol: string; rows: InvestmentPriceRow[] }>();
  for (const row of rows) {
    const key = `${row.asset_type}:${row.asset_symbol}`;
    const entry = bySymbol.get(key) ?? { assetType: row.asset_type, symbol: row.asset_symbol, rows: [] as InvestmentPriceRow[] };
    entry.rows.push(row);
    bySymbol.set(key, entry);
  }

  let updated = 0;
  const skipped: string[] = [];
  for (const { assetType, symbol, rows: symbolRows } of Array.from(bySymbol.values())) {
    try {
      const quote = await getCurrentPrice(assetType, symbol);
      if (quote === null) {
        skipped.push(symbol);
        continue;
      }
      for (const currency of Array.from(new Set(symbolRows.map((row) => row.currency)))) {
        // 1 unit of the quote's own currency is worth nativeRates[currency] of the investment's.
        const nativeRates = await ratesFor(quote.currency);
        const factor = nativeRates?.[currency];
        if (factor === undefined) {
          skipped.push(`${symbol} (${currency})`);
          continue;
        }
        const ids = symbolRows.filter((row) => row.currency === currency).map((row) => row.id);
        const { error: updateError } = await supabaseAdmin
          .from("investments")
          .update({ current_price: quote.price * factor, last_price_update: new Date().toISOString() })
          .in("id", ids);
        if (updateError) throw new Error(updateError.message);
        updated += ids.length;
      }
    } catch {
      skipped.push(symbol);
    }
  }

  return { updated, skipped };
}
