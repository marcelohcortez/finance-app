export type CurrencyCode = "SEK" | "BRL" | "EUR" | "USD";

export const CURRENCIES: { code: CurrencyCode; label: string; locale: string }[] = [
  { code: "SEK", label: "Swedish krona (SEK)", locale: "sv-SE" },
  { code: "BRL", label: "Brazilian real (BRL)", locale: "pt-BR" },
  { code: "EUR", label: "Euro (EUR)", locale: "en-IE" },
  { code: "USD", label: "US dollar (USD)", locale: "en-US" },
];

const localeFor = (currency: CurrencyCode) => CURRENCIES.find((c) => c.code === currency)?.locale ?? "en-US";

// Formats a plain number in the given currency. This is a display preference only - it does not
// convert between currencies, since the app doesn't have a live exchange-rate feed (see
// SUPABASE_SETUP.md's "what's not built yet").
export const formatMoney = (value: number, currency: CurrencyCode, decimals = 2) =>
  new Intl.NumberFormat(localeFor(currency), {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);

// Shown in place of any amount while the user has hidden money values.
export const MONEY_MASK = "***";

// The one rule for hidden amounts: the real text when revealed, the mask otherwise.
export const maskIfHidden = (text: string, revealed: boolean) => (revealed ? text : MONEY_MASK);

export const currencySymbol = (currency: CurrencyCode) =>
  new Intl.NumberFormat(localeFor(currency), { style: "currency", currency, maximumFractionDigits: 0 })
    .formatToParts(0)
    .find((part) => part.type === "currency")?.value ?? currency;
