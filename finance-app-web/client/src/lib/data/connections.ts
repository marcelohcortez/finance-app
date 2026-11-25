import { supabase } from "@/lib/supabase";

export type ConnectionProvider = "enablebanking" | "coinbase";
export type ConnectionStatus = "pending" | "active" | "expired" | "revoked";

export type ConnectionRow = {
  id: string;
  provider: ConnectionProvider;
  institution_name: string | null;
  status: ConnectionStatus;
  consent_expires_at: string | null;
  created_at: string;
};

// Deliberately never selects provider_session_id_encrypted - the client has no business reading
// that even though RLS would allow it, since there's no legitimate reason for it to ever leave
// the server (see api/_lib/secretBox.ts).
export async function listConnections(): Promise<ConnectionRow[]> {
  const { data, error } = await supabase
    .from("external_connections")
    .select("id, provider, institution_name, status, consent_expires_at, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}
