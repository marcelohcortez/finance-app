-- Hardens materialize_monthly_bills (see 032 and 034):
--  1. Signed-out callers (the anon role) could execute it. It did nothing for them, because auth.uid()
--     is null and it returns 0 before writing, but it should not be callable at all. 034 only revoked
--     it from PUBLIC; Supabase also grants EXECUTE to anon explicitly.
--  2. p_until had no upper limit, so a signed-in user could ask for bills decades ahead and fill their
--     own household with thousands of rows. It is now capped at 5 years from today.

create or replace function materialize_monthly_bills(p_until date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household uuid;
  v_inserted integer := 0;
  v_until date := least(p_until, (current_date + interval '5 years')::date);
begin
  select household_id into v_household
  from household_members
  where user_id = auth.uid()
  limit 1;

  if v_household is null then
    return 0;
  end if;

  with latest as (
    select distinct on (name, amount, frequency) name, amount, category, user_id, frequency, due_date
    from bills
    where household_id = v_household and frequency in ('monthly', 'quarterly', 'yearly')
    order by name, amount, frequency, due_date desc
  ),
  stepped as (
    select l.*,
      case l.frequency when 'monthly' then 1 when 'quarterly' then 3 else 12 end as step_months
    from latest l
  ),
  wanted as (
    select s.name, s.amount, s.category, s.user_id, s.frequency, gs::date as due_date
    from stepped s
    cross join lateral generate_series(
      date_trunc('month', s.due_date) + make_interval(months => s.step_months),
      date_trunc('month', v_until)::date,
      make_interval(months => s.step_months)
    ) as gs
  )
  insert into bills (user_id, household_id, name, category, amount, frequency, due_date, paid)
  select w.user_id, v_household, w.name, w.category, w.amount, w.frequency, w.due_date, false
  from wanted w
  where not exists (
    select 1 from bills b
    where b.household_id = v_household
      and b.name = w.name
      and b.amount = w.amount
      and b.due_date = w.due_date
  );

  get diagnostics v_inserted = row_count;
  return v_inserted;
end;
$$;

revoke all on function materialize_monthly_bills(date) from public, anon;
grant execute on function materialize_monthly_bills(date) to authenticated;
