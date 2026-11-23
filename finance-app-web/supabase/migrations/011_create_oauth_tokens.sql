-- Access tokens issued to OAuth clients after the user approves the consent screen.
-- Stored as a hash only - the plaintext token is never persisted, only returned once at issuance.
create table if not exists oauth_tokens (
  token_hash text primary key,
  client_id text not null references oauth_clients (client_id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

alter table oauth_tokens enable row level security;

create index if not exists oauth_tokens_user_id_idx on oauth_tokens (user_id);
create index if not exists oauth_tokens_expires_at_idx on oauth_tokens (expires_at);
