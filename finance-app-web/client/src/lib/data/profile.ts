import { supabase } from "@/lib/supabase";

export type CurrencyCode = "SEK" | "BRL" | "EUR" | "USD";

export type ProfileRow = {
  user_id: string;
  display_name: string | null;
  currency: CurrencyCode;
  created_at: string;
};

export type ProfileUpdate = {
  display_name?: string | null;
  currency?: CurrencyCode;
};

export async function getProfile(): Promise<ProfileRow> {
  const { data, error } = await supabase.from("profiles").select("*").single();
  if (error) throw error;
  return data;
}

// No .eq() filter needed: RLS already scopes every row in `profiles` to auth.uid(), so an
// unfiltered update can only ever touch the signed-in user's own single row.
export async function updateProfile(input: ProfileUpdate): Promise<void> {
  const { error } = await supabase.from("profiles").update(input);
  if (error) throw error;
}
