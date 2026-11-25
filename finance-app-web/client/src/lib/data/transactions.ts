import { supabase } from "@/lib/supabase";

export type TransactionDirection = "credit" | "debit";

export type TransactionRow = {
  id: string;
  user_id: string;
  household_id: string;
  // null for an entry that has not been paid from a tracked account yet.
  account_id: string | null;
  category_id: string | null;
  amount: number;
  direction: TransactionDirection;
  description: string | null;
  date: string;
  synced: boolean;
  // Only manual entries can be edited - synced ones belong to the bank/exchange they came from.
  source: "manual" | "enablebanking" | "coinbase";
  created_at: string;
};

export type NewTransaction = {
  user_id: string;
  household_id: string;
  account_id?: string | null;
  category_id?: string | null;
  amount: number;
  direction: TransactionDirection;
  description?: string | null;
  date?: string;
};

export async function listTransactions(limit = 50): Promise<TransactionRow[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .order("date", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function createTransaction(input: NewTransaction): Promise<TransactionRow> {
  const { data, error } = await supabase.from("transactions").insert(input).select().single();
  if (error) throw error;
  return data;
}

export type TransactionEdit = Partial<Pick<NewTransaction, "account_id" | "category_id" | "amount" | "direction" | "description">>;

export async function updateTransaction(id: string, changes: TransactionEdit): Promise<TransactionRow> {
  const { data, error } = await supabase.from("transactions").update(changes).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase.from("transactions").delete().eq("id", id);
  if (error) throw error;
}
