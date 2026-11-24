-- Pin search_path (the advisor flags any function without one, even SECURITY INVOKER ones).
create or replace function public.is_household_member(hid uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select hid = my_household_id();
$$;
