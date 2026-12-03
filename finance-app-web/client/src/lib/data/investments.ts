import type { CurrencyCode } from "@/lib/currency";
import { supabase } from "@/lib/supabase";

export type AssetType = "crypto" | "stock";

export type InvestmentRow = {
  id: string;
  user_id: string;
  household_id: string;
  account_id: string | null;
  asset_type: AssetType;
  asset_symbol: string;
  quantity: number;
  purchase_price: number;
  purchase_date: string;
  current_price: number;
  last_price_update: string | null;
  created_at: string;
  currency: CurrencyCode;
  // Value of 1 unit of `currency` in each supported display currency, refreshed by the price job -
  // null until its first run.
  reference_rates: Record<string, number> | null;
  // Where it was bought (Nordnet, Revolut, Coinbase, or any name typed in). Null when not given.
  platform: string | null;
};

export type NewInvestment = {
  user_id: string;
  household_id: string;
  account_id?: string | null;
  asset_type: AssetType;
  asset_symbol: string;
  quantity: number;
  purchase_price: number;
  purchase_date: string;
  current_price?: number;
  currency: CurrencyCode;
  platform?: string | null;
};

export type InvestmentEdit = Partial<Pick<NewInvestment, "asset_type" | "asset_symbol" | "quantity" | "purchase_price" | "purchase_date" | "currency" | "current_price" | "platform">>;

export async function listInvestments(): Promise<InvestmentRow[]> {
  const { data, error } = await supabase.from("investments").select("*").order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createInvestment(input: NewInvestment): Promise<InvestmentRow> {
  const { data, error } = await supabase.from("investments").insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function updateInvestment(id: string, changes: InvestmentEdit): Promise<InvestmentRow> {
  const { data, error } = await supabase.from("investments").update(changes).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function updateInvestmentPrice(id: string, currentPrice: number): Promise<void> {
  const { error } = await supabase
    .from("investments")
    .update({ current_price: currentPrice, last_price_update: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteInvestment(id: string): Promise<void> {
  const { error } = await supabase.from("investments").delete().eq("id", id);
  if (error) throw error;
}

export const investmentValue = (investment: InvestmentRow) => investment.quantity * investment.current_price;
export const investmentCost = (investment: InvestmentRow) => investment.quantity * investment.purchase_price;
