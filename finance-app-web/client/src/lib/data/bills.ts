import { supabase } from "@/lib/supabase";
import { addMonths, currentYearMonth, yearMonthToIso } from "@/lib/billPeriods";

export type BillFrequency = "once" | "weekly" | "monthly" | "quarterly" | "yearly";

// Monthly bills are copied forward this many months past the current one, so the Bills view can
// show up to six months ahead.
const MONTHS_AHEAD = 6;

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

// Adds the missing occurrences of monthly bills (see migration 032), then returns every bill.
export async function listBills(): Promise<BillRow[]> {
  const until = yearMonthToIso(addMonths(currentYearMonth(), MONTHS_AHEAD));
  const { error: materializeError } = await supabase.rpc("materialize_monthly_bills", { p_until: until });
  if (materializeError) throw materializeError;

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
