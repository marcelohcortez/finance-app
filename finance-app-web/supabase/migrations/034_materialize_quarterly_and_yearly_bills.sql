-- Automatic occurrences for quarterly and yearly bills, in addition to monthly ones (see 032).
-- Each series steps forward by its own length: monthly every 1 month, quarterly every 3 months,
-- yearly every 12 months. A yearly bill's next occurrence only appears once it falls inside the
-- window up to p_until. Weekly bills are not copied forward.

create or replace function materialize_monthly_bills(p_until date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_household uuid;
  v_inserted integer := 0;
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
      date_trunc('month', p_until)::date,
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

revoke all on function materialize_monthly_bills(date) from public;
grant execute on function materialize_monthly_bills(date) to authenticated;
