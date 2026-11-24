-- Lets any signed-in user look up other users' emails, to pick who to share their household
-- with and to show who sent/received a pending invite. auth.users isn't otherwise queryable by
-- the authenticated role, so this has to be a SECURITY DEFINER function. Reasonable for this
-- app's scale: a small, closed set of admin-created accounts, not a public multi-tenant app.
create or replace function public.list_other_users()
returns table(id uuid, email text)
language sql
security definer
stable
set search_path = public
as $$
  select au.id, au.email from auth.users au where au.id <> auth.uid();
$$;

revoke execute on function public.list_other_users() from public, anon;
grant execute on function public.list_other_users() to authenticated;
