-- Short-lived authorization codes (OAuth 2.1 + PKCE). A code is deleted as soon as it is
-- exchanged for a token, so it can never be replayed even if the exchange later fails a check.
create table if not exists oauth_codes (
  code_hash text primary key,
  client_id text not null references oauth_clients (client_id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  expires_at timestamptz not null
);

alter table oauth_codes enable row level security;

create index if not exists oauth_codes_expires_at_idx on oauth_codes (expires_at);
