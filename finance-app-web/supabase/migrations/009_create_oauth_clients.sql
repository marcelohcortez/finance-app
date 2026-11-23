-- OAuth clients that have dynamically registered to connect to the MCP server (e.g. claude.ai).
-- Registering alone grants no data access: a user must still approve on the consent page.
create table if not exists oauth_clients (
  client_id text primary key,
  client_name text not null,
  redirect_uris text[] not null,
  created_at timestamptz not null default now()
);

-- No policies: only the service-role key (used exclusively by the api/ server routes) can
-- read or write this table. Regular users, even signed in, have no direct access to it.
alter table oauth_clients enable row level security;
