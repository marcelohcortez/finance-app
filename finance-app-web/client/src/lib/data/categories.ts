import { supabase } from "@/lib/supabase";

export type CategoryType = "expense" | "income";

export type CategoryRow = {
  id: string;
  user_id: string;
  household_id: string;
  name: string;
  icon: string | null;
  color: string | null;
  type: CategoryType;
  created_at: string;
};

export async function listCategories(): Promise<CategoryRow[]> {
  const { data, error } = await supabase.from("categories").select("*").order("name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}
