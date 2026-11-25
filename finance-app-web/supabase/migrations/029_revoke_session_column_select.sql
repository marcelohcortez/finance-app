-- Defense-in-depth: RLS is row-scoped, not column-scoped, so a household member's RLS access to
-- external_connections still technically permits selecting provider_session_id_encrypted if a
-- future client-side query mistakenly did `select("*")` instead of the explicit column list
-- lib/data/connections.ts uses today. The value is AES-256-GCM ciphertext and the decryption key
-- never leaves Vercel, so this wouldn't expose anything usable even if read - but there's no
-- legitimate client-side reason to ever read it, so block it at the column-privilege level too,
-- not just by convention in application code.
revoke select (provider_session_id_encrypted) on external_connections from anon, authenticated;
