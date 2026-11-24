import { useProfile } from "@/contexts/ProfileContext";
import { currencySymbol, formatMoney } from "@/lib/currency";

export function useCurrencyFormatter() {
  const { currency } = useProfile();
  return {
    currency,
    symbol: currencySymbol(currency),
    formatCurrency: (value: number, decimals = 2) => formatMoney(value, currency, decimals),
    formatCompact: (value: number) => formatMoney(value, currency, 0),
  };
}
