import { supabase } from "@/lib/supabase";

export type AccountType = "bank" | "wallet" | "cash" | "crypto" | "credit_card" | "loan";

export type AccountRow = {
  id: string;
  user_id: string;
  household_id: string;
  name: string;
  type: AccountType;
  currency: string;
  current_balance: number;
  institution: string | null;
  reference_prices: Record<string, number> | null;
  created_at: string;
};

export type NewAccount = {
  user_id: string;
  household_id: string;
  name: string;
  type: AccountType;
  currency?: string;
  current_balance?: number;
  institution?: string | null;
};

export async function listAccounts(): Promise<AccountRow[]> {
  const { data, error } = await supabase.from("accounts").select("*").order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createAccount(input: NewAccount): Promise<AccountRow> {
  const { data, error } = await supabase.from("accounts").insert(input).select().single();
  if (error) throw error;
  return data;
}

export async function updateAccountBalance(id: string, currentBalance: number): Promise<void> {
  const { error } = await supabase.from("accounts").update({ current_balance: currentBalance }).eq("id", id);
  if (error) throw error;
}

export async function deleteAccount(id: string): Promise<void> {
  const { error } = await supabase.from("accounts").delete().eq("id", id);
  if (error) throw error;
}
