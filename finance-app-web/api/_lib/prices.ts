import { supabaseAdmin } from "./supabaseAdmin.js";

// Live current-price lookups for manually-tracked investments (client/src/pages/Home.tsx's "Add
// investment" flow), so gain/loss % reflects today's price instead of staying frozen at the
// purchase price forever. Two free, keyless public data sources - no API key to manage, no paid
// tier:
//   - crypto: CoinGecko's /simple/price endpoint
//   - stock: Stooq's CSV quote endpoint
// Both are quoted in USD. There's no per-household currency conversion here (same simplification
// the rest of the investments table already makes - purchase_price has no currency column either;
// an entry like ServiceNow's $144.87/share is just entered and stored as a bare number, implicitly
// USD) - current_price follows the same convention rather than inventing a new one.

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

export async function getCryptoPrice(symbol: string): Promise<number | null> {
  const id = COINGECKO_IDS[symbol.toUpperCase()];
  if (!id) return null;

  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd`);
  if (!res.ok) return null;
  const data = (await res.json()) as Record<string, { usd?: number }>;
  const price = data[id]?.usd;
  return typeof price === "number" ? price : null;
}

// Stooq needs a market suffix (.US, .UK, .ST, ...) - defaults to .US (the common case: ServiceNow
// and most individually-tracked US tickers) when the symbol doesn't already have one. A stock on
// another exchange needs its suffix entered as part of the symbol (e.g. "ERIC-B.ST") for this to
// find the right one - there's no way to infer the exchange from a bare ticker alone.
export async function getStockPrice(symbol: string): Promise<number | null> {
  const stooqSymbol = symbol.includes(".") ? symbol : `${symbol}.US`;
  const res = await fetch(`https://stooq.com/q/l/?s=${encodeURIComponent(stooqSymbol.toLowerCase())}&f=sd2t2ohlcv&h&e=csv`);
  if (!res.ok) return null;

  const text = await res.text();
  const [, dataLine] = text.trim().split("\n");
  if (!dataLine) return null;
  // Columns per f=sd2t2ohlcv: Symbol,Date,Time,Open,High,Low,Close,Volume
  const close = dataLine.split(",")[6];
  if (!close || close === "N/D") return null;
  const price = Number(close);
  return Number.isNaN(price) ? null : price;
}

export async function getCurrentPrice(assetType: "crypto" | "stock", symbol: string): Promise<number | null> {
  return assetType === "crypto" ? getCryptoPrice(symbol) : getStockPrice(symbol);
}

// Refreshes current_price for every manually-tracked investment, one price lookup per unique
// (asset_type, asset_symbol) pair rather than per row - several rows (e.g. two households each
// tracking BTC) share the same lookup. Best-effort per symbol: a provider miss or network error
// skips just that symbol's rows rather than failing the whole run, same spirit as
// syncAllConnections's per-connection error isolation.
export async function refreshInvestmentPrices(): Promise<{ updated: number; skipped: string[] }> {
  const { data: investments, error } = await supabaseAdmin.from("investments").select("id, asset_type, asset_symbol");
  if (error) throw new Error(error.message);

  const bySymbol = new Map<string, { assetType: "crypto" | "stock"; symbol: string; ids: string[] }>();
  for (const investment of investments ?? []) {
    const key = `${investment.asset_type}:${investment.asset_symbol}`;
    const entry = bySymbol.get(key) ?? { assetType: investment.asset_type, symbol: investment.asset_symbol, ids: [] as string[] };
    entry.ids.push(investment.id);
    bySymbol.set(key, entry);
  }

  let updated = 0;
  const skipped: string[] = [];
  for (const { assetType, symbol, ids } of Array.from(bySymbol.values())) {
    try {
      const price = await getCurrentPrice(assetType, symbol);
      if (price === null) {
        skipped.push(symbol);
        continue;
      }
      const { error: updateError } = await supabaseAdmin
        .from("investments")
        .update({ current_price: price, last_price_update: new Date().toISOString() })
        .in("id", ids);
      if (updateError) throw new Error(updateError.message);
      updated += ids.length;
    } catch {
      skipped.push(symbol);
    }
  }

  return { updated, skipped };
}
