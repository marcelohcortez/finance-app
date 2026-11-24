-- Enable Banking's own session id, needed later to close/renew a connection (GET/DELETE
-- /sessions/{session_id}). Not foreseen in migration 019 until the actual API contract was
-- confirmed - account uid alone (stored on external_account_links) isn't enough for session-level
-- operations.
alter table external_connections add column if not exists provider_session_id text;
