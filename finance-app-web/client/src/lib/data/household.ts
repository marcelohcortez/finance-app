import { supabase } from "@/lib/supabase";

export type HouseholdMember = {
  household_id: string;
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
};

export type OtherUser = { id: string; email: string };

export type InviteStatus = "pending" | "accepted" | "declined";

export type HouseholdInvite = {
  id: string;
  household_id: string;
  inviter_id: string;
  invitee_id: string;
  status: InviteStatus;
  created_at: string;
  responded_at: string | null;
};

// SECURITY DEFINER function (migration 015) - its internal lookup bypasses RLS, which is what
// lets it resolve the caller's household id without a chicken-and-egg select on household_members.
export async function getMyHouseholdId(): Promise<string> {
  const { data, error } = await supabase.rpc("my_household_id");
  if (error) throw error;
  return data;
}

export async function listHouseholdMembers(): Promise<HouseholdMember[]> {
  const { data, error } = await supabase.from("household_members").select("*");
  if (error) throw error;
  return data ?? [];
}

// auth.users isn't directly queryable by clients - this calls a SECURITY DEFINER function that
// reads it on the caller's behalf, scoped to this app's small, admin-created set of accounts.
export async function listOtherUsers(): Promise<OtherUser[]> {
  const { data, error } = await supabase.rpc("list_other_users");
  if (error) throw error;
  return data ?? [];
}

// RLS on household_invites already limits this to invites where the caller is the inviter or
// the invitee, so no explicit filter is needed here.
export async function listMyInvites(): Promise<HouseholdInvite[]> {
  const { data, error } = await supabase.from("household_invites").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function inviteUserByEmail(email: string): Promise<HouseholdInvite> {
  const { data, error } = await supabase.rpc("create_household_invite", { invitee_email: email });
  if (error) throw error;
  return data;
}

export async function acceptInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc("accept_household_invite", { invite_id: inviteId });
  if (error) throw error;
}

export async function declineInvite(inviteId: string): Promise<void> {
  const { error } = await supabase.rpc("decline_household_invite", { invite_id: inviteId });
  if (error) throw error;
}
