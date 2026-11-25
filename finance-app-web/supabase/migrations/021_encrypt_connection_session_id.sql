-- Renamed (not just documented) so the column's own name forces the point: this must never hold
-- a plaintext session id. The app encrypts with AES-256-GCM before insert and decrypts only in
-- memory server-side (api/_lib/secretBox.ts) - the key lives in Vercel's CONNECTION_SECRETS_KEY
-- env var, never in Supabase, so a database-only compromise yields ciphertext, not something
-- usable against Enable Banking/Coinbase.
alter table external_connections rename column provider_session_id to provider_session_id_encrypted;
