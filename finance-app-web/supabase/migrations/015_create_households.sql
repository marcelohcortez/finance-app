-- Account sharing: a household is the unit that owns finance data. Every user belongs to exactly
-- one household at a time (their own personal one, or one they've joined by accepting a share
-- invite). user_id on the finance tables stays as creator metadata; household_id is what access
-- is actually scoped to from here on.
create table if not exists households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table if not exists household_members (
  household_id uuid not null references households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id),
  unique (user_id)
);

-- Share invites, requiring acceptance (not immediate merge). A pending invite for the same
-- household + invitee can't be duplicated.
create table if not exists household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households (id) on delete cascade,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  invitee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create unique index household_invites_pending_pair_idx on household_invites (household_id, invitee_id)
  where status = 'pending';

alter table households enable row level security;
alter table household_members enable row level security;
alter table household_invites enable row level security;

-- Returns the caller's own household id. SECURITY DEFINER so its internal lookup bypasses RLS -
-- without that, a select policy on household_members that subqueries household_members itself
-- would recurse into the same policy indefinitely ("infinite recursion detected in policy").
create or replace function public.my_household_id()
returns uuid
language sql
security definer
stable
set search_path = public
as $$
  select household_id from household_members where user_id = auth.uid();
$$;

revoke execute on function public.my_household_id() from public, anon;
grant execute on function public.my_household_id() to authenticated;

create policy "Households are member-scoped select" on households
  for select using (id = my_household_id());

create policy "Household members can see their household's members" on household_members
  for select using (household_id = my_household_id());

create policy "Household invites are visible to both parties" on household_invites
  for select using (auth.uid() = inviter_id or auth.uid() = invitee_id);

-- Checks whether the calling user belongs to the given household. Used by every finance table's
-- RLS below instead of a plain user_id match.
create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
stable
as $$
  select hid = my_household_id();
$$;

-- ---------- migrate the 7 finance tables from user_id-scoped to household_id-scoped RLS ----------

do $$
declare
  t text;
begin
  foreach t in array array['accounts', 'categories', 'transactions', 'bills', 'investments', 'strategy_profiles', 'financial_tips']
  loop
    execute format('alter table %I add column if not exists household_id uuid references households (id) on delete cascade', t);
  end loop;
end;
$$;

-- One household per existing user, owning all of that user's existing rows across every table.
do $$
declare
  u record;
  hid uuid;
begin
  for u in select id from auth.users loop
    insert into households default values returning id into hid;
    insert into household_members (household_id, user_id, role) values (hid, u.id, 'owner');

    update accounts set household_id = hid where user_id = u.id;
    update categories set household_id = hid where user_id = u.id;
    update transactions set household_id = hid where user_id = u.id;
    update bills set household_id = hid where user_id = u.id;
    update investments set household_id = hid where user_id = u.id;
    update strategy_profiles set household_id = hid where user_id = u.id;
    update financial_tips set household_id = hid where user_id = u.id;
  end loop;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['accounts', 'categories', 'transactions', 'bills', 'investments', 'strategy_profiles', 'financial_tips']
  loop
    execute format('alter table %I alter column household_id set not null', t);
    execute format('create index if not exists %I_household_id_idx on %I (household_id)', t, t);
  end loop;
end;
$$;

-- Policy names are spelled out per table (not reconstructed from the table name) because
-- initcap() turns underscores into capitalized word breaks ("strategy_profiles" ->
-- "Strategy_Profiles"), which would not match the original "Strategy profiles ..." policy names
-- from migrations 006/007 - a DROP POLICY IF EXISTS that silently fails to match would leave the
-- old, laxer user_id-only policy active alongside the new one (OR'd together by Postgres RLS),
-- letting a row's household_id go unchecked on insert. Spelling each one out avoids that.
drop policy if exists "Accounts are owner-scoped select" on accounts;
drop policy if exists "Accounts are owner-scoped insert" on accounts;
drop policy if exists "Accounts are owner-scoped update" on accounts;
drop policy if exists "Accounts are owner-scoped delete" on accounts;
create policy "Accounts are household-scoped select" on accounts for select using (is_household_member(household_id));
create policy "Accounts are household-scoped insert" on accounts for insert with check (user_id = auth.uid() and is_household_member(household_id));
create policy "Accounts are household-scoped update" on accounts for update using (is_household_member(household_id));
create policy "Accounts are household-scoped delete" on accounts for delete using (is_household_member(household_id));

drop policy if exists "Categories are owner-scoped select" on categories;
drop policy if exists "Categories are owner-scoped insert" on categories;
drop policy if exists "Categories are owner-scoped update" on categories;
drop policy if exists "Categories are owner-scoped delete" on categories;
create policy "Categories are household-scoped select" on categories for select using (is_household_member(household_id));
create policy "Categories are household-scoped insert" on categories for insert with check (user_id = auth.uid() and is_household_member(household_id));
create policy "Categories are household-scoped update" on categories for update using (is_household_member(household_id));
create policy "Categories are household-scoped delete" on categories for delete using (is_household_member(household_id));

drop policy if exists "Transactions are owner-scoped select" on transactions;
drop policy if exists "Transactions are owner-scoped insert" on transactions;
drop policy if exists "Transactions are owner-scoped update" on transactions;
drop policy if exists "Transactions are owner-scoped delete" on transactions;
create policy "Transactions are household-scoped select" on transactions for select using (is_household_member(household_id));
create policy "Transactions are household-scoped insert" on transactions for insert with check (user_id = auth.uid() and is_household_member(household_id));
create policy "Transactions are household-scoped update" on transactions for update using (is_household_member(household_id));
create policy "Transactions are household-scoped delete" on transactions for delete using (is_household_member(household_id));

drop policy if exists "Bills are owner-scoped select" on bills;
drop policy if exists "Bills are owner-scoped insert" on bills;
drop policy if exists "Bills are owner-scoped update" on bills;
drop policy if exists "Bills are owner-scoped delete" on bills;
create policy "Bills are household-scoped select" on bills for select using (is_household_member(household_id));
create policy "Bills are household-scoped insert" on bills for insert with check (user_id = auth.uid() and is_household_member(household_id));
create policy "Bills are household-scoped update" on bills for update using (is_household_member(household_id));
create policy "Bills are household-scoped delete" on bills for delete using (is_household_member(household_id));

drop policy if exists "Investments are owner-scoped select" on investments;
drop policy if exists "Investments are owner-scoped insert" on investments;
drop policy if exists "Investments are owner-scoped update" on investments;
drop policy if exists "Investments are owner-scoped delete" on investments;
create policy "Investments are household-scoped select" on investments for select using (is_household_member(household_id));
create policy "Investments are household-scoped insert" on investments for insert with check (user_id = auth.uid() and is_household_member(household_id));
create policy "Investments are household-scoped update" on investments for update using (is_household_member(household_id));
create policy "Investments are household-scoped delete" on investments for delete using (is_household_member(household_id));

drop policy if exists "Strategy profiles are owner-scoped select" on strategy_profiles;
drop policy if exists "Strategy profiles are owner-scoped insert" on strategy_profiles;
drop policy if exists "Strategy profiles are owner-scoped update" on strategy_profiles;
drop policy if exists "Strategy profiles are owner-scoped delete" on strategy_profiles;
create policy "Strategy profiles are household-scoped select" on strategy_profiles for select using (is_household_member(household_id));
create policy "Strategy profiles are household-scoped insert" on strategy_profiles for insert with check (user_id = auth.uid() and is_household_member(household_id));
create policy "Strategy profiles are household-scoped update" on strategy_profiles for update using (is_household_member(household_id));
create policy "Strategy profiles are household-scoped delete" on strategy_profiles for delete using (is_household_member(household_id));

drop policy if exists "Financial tips are owner-scoped select" on financial_tips;
drop policy if exists "Financial tips are owner-scoped insert" on financial_tips;
drop policy if exists "Financial tips are owner-scoped update" on financial_tips;
drop policy if exists "Financial tips are owner-scoped delete" on financial_tips;
create policy "Financial tips are household-scoped select" on financial_tips for select using (is_household_member(household_id));
create policy "Financial tips are household-scoped insert" on financial_tips for insert with check (user_id = auth.uid() and is_household_member(household_id));
create policy "Financial tips are household-scoped update" on financial_tips for update using (is_household_member(household_id));
create policy "Financial tips are household-scoped delete" on financial_tips for delete using (is_household_member(household_id));

-- ---------- signup: give every new user their own personal household ----------

create or replace function public.handle_new_user_categories()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  hid uuid;
begin
  insert into households default values returning id into hid;
  insert into household_members (household_id, user_id, role) values (hid, new.id, 'owner');

  insert into categories (user_id, household_id, name, type) values
    (new.id, hid, 'Housing', 'expense'),
    (new.id, hid, 'Groceries', 'expense'),
    (new.id, hid, 'Transport', 'expense'),
    (new.id, hid, 'Utilities', 'expense'),
    (new.id, hid, 'Healthcare', 'expense'),
    (new.id, hid, 'Leisure', 'expense'),
    (new.id, hid, 'Study', 'expense'),
    (new.id, hid, 'Savings', 'expense'),
    (new.id, hid, 'Other', 'expense'),
    (new.id, hid, 'Salary', 'income'),
    (new.id, hid, 'Freelance', 'income'),
    (new.id, hid, 'Other income', 'income')
  on conflict (user_id, name) do nothing;
  return new;
end;
$$;

-- ---------- invite lifecycle: create / accept / decline, all SECURITY DEFINER with their own checks ----------

create or replace function public.create_household_invite(invitee_email text)
returns household_invites
language plpgsql
security definer
set search_path = public
as $$
declare
  my_household uuid;
  target_user_id uuid;
  invite household_invites;
begin
  select household_id into my_household from household_members where user_id = auth.uid();
  if my_household is null then
    raise exception 'You do not belong to a household';
  end if;

  select id into target_user_id from auth.users where email = invitee_email;
  if target_user_id is null then
    raise exception 'No user with that email';
  end if;
  if target_user_id = auth.uid() then
    raise exception 'You cannot invite yourself';
  end if;
  if exists (select 1 from household_members where household_id = my_household and user_id = target_user_id) then
    raise exception 'That user is already in your household';
  end if;

  insert into household_invites (household_id, inviter_id, invitee_id)
  values (my_household, auth.uid(), target_user_id)
  returning * into invite;
  return invite;
end;
$$;

create or replace function public.accept_household_invite(invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  inv household_invites;
  old_household uuid;
  t text;
begin
  select * into inv from household_invites where id = invite_id;
  if inv is null or inv.invitee_id <> auth.uid() or inv.status <> 'pending' then
    raise exception 'No pending invite found';
  end if;

  select household_id into old_household from household_members where user_id = auth.uid();

  update household_members set household_id = inv.household_id, role = 'member' where user_id = auth.uid();

  if old_household is not null and old_household <> inv.household_id then
    foreach t in array array['accounts', 'categories', 'transactions', 'bills', 'investments', 'strategy_profiles', 'financial_tips']
    loop
      execute format('update %I set household_id = $1 where household_id = $2', t) using inv.household_id, old_household;
    end loop;
  end if;

  update household_invites set status = 'accepted', responded_at = now() where id = invite_id;
end;
$$;

create or replace function public.decline_household_invite(invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update household_invites
  set status = 'declined', responded_at = now()
  where id = invite_id and invitee_id = auth.uid() and status = 'pending';
end;
$$;

revoke execute on function public.create_household_invite(text) from public, anon;
revoke execute on function public.accept_household_invite(uuid) from public, anon;
revoke execute on function public.decline_household_invite(uuid) from public, anon;
grant execute on function public.create_household_invite(text) to authenticated;
grant execute on function public.accept_household_invite(uuid) to authenticated;
grant execute on function public.decline_household_invite(uuid) to authenticated;
