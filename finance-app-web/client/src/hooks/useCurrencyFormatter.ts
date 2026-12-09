import { useMoneyVisibility } from "@/contexts/MoneyVisibilityContext";
import { useProfile } from "@/contexts/ProfileContext";
import { currencySymbol, formatMoney, maskIfHidden, type CurrencyCode } from "@/lib/currency";

// Every formatter returns the mask instead of the amount while money values are hidden, so screens
// using these never show a real figure by accident.
export function useCurrencyFormatter() {
  const { currency } = useProfile();
  const { revealed } = useMoneyVisibility();
  const show = (text: string) => maskIfHidden(text, revealed);
  return {
    currency,
    revealed,
    symbol: currencySymbol(currency),
    formatCurrency: (value: number, decimals = 2) => show(formatMoney(value, currency, decimals)),
    formatCompact: (value: number) => show(formatMoney(value, currency, 0)),
    // For an amount in a currency other than the display currency (e.g. Coinbase's USD values).
    formatInCurrency: (value: number, code: CurrencyCode, decimals = 2) => show(formatMoney(value, code, decimals)),
  };
}
