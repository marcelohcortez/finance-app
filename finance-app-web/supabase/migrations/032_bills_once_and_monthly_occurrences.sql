-- Bills: a 'once' frequency for one-off bills, and automatic occurrences for monthly bills.
--
-- A bill tagged 'monthly' is one occurrence per month with the same name and amount. The
-- function below adds the missing months, from the latest occurrence up to p_until, so monthly
-- bills show up in future months without anyone re-entering them. It runs for the caller's own
-- household only; the membership check is explicit because it is SECURITY DEFINER.

alter table bills drop constraint if exists bills_frequency_check;
alter table bills add constraint bills_frequency_check
  check (frequency in ('once', 'weekly', 'monthly', 'yearly'));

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
    select distinct on (name, amount) name, amount, category, user_id, due_date
    from bills
    where household_id = v_household and frequency = 'monthly'
    order by name, amount, due_date desc
  ),
  wanted as (
    select l.name, l.amount, l.category, l.user_id, gs::date as due_date
    from latest l
    cross join lateral generate_series(
      (date_trunc('month', l.due_date) + interval '1 month')::date,
      date_trunc('month', p_until)::date,
      interval '1 month'
    ) as gs
  )
  insert into bills (user_id, household_id, name, category, amount, frequency, due_date, paid)
  select w.user_id, v_household, w.name, w.category, w.amount, 'monthly', w.due_date, false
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
