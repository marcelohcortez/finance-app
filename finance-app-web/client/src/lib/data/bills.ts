import { supabase } from "@/lib/supabase";

export type BillFrequency = "weekly" | "monthly" | "yearly";

export type BillRow = {
  id: string;
  user_id: string;
  household_id: string;
  account_id: string | null;
  name: string;
  category: string;
  amount: number;
  frequency: BillFrequency;
  due_date: string;
  paid: boolean;
  paid_date: string | null;
  rolled_over_amount: number;
  next_due_date: string | null;
  created_at: string;
};

export type NewBill = {
  user_id: string;
  household_id: string;
  account_id?: string | null;
  name: string;
  category: string;
  amount: number;
  frequency: BillFrequency;
  due_date: string;
};

export async function listBills(): Promise<BillRow[]> {
  const { data, error } = await supabase.from("bills").select("*").order("due_date", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function createBill(input: NewBill): Promise<BillRow> {
  const { data, error } = await supabase.from("bills").insert(input).select().single();
  if (error) throw error;
  return data;
}

export type BillEdit = Partial<Pick<NewBill, "account_id" | "name" | "category" | "amount" | "frequency" | "due_date">>;

export async function updateBill(id: string, changes: BillEdit): Promise<BillRow> {
  const { data, error } = await supabase.from("bills").update(changes).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function setBillPaid(id: string, paid: boolean): Promise<void> {
  const { error } = await supabase
    .from("bills")
    .update({ paid, paid_date: paid ? new Date().toISOString().slice(0, 10) : null })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteBill(id: string): Promise<void> {
  const { error } = await supabase.from("bills").delete().eq("id", id);
  if (error) throw error;
}
