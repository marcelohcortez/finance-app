-- Seed default categories for every new user on signup
create or replace function public.handle_new_user_categories()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into categories (user_id, name, type) values
    (new.id, 'Housing', 'expense'),
    (new.id, 'Groceries', 'expense'),
    (new.id, 'Transport', 'expense'),
    (new.id, 'Utilities', 'expense'),
    (new.id, 'Healthcare', 'expense'),
    (new.id, 'Leisure', 'expense'),
    (new.id, 'Study', 'expense'),
    (new.id, 'Savings', 'expense'),
    (new.id, 'Other', 'expense'),
    (new.id, 'Salary', 'income'),
    (new.id, 'Freelance', 'income'),
    (new.id, 'Other income', 'income')
  on conflict (user_id, name) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_seed_categories
  after insert on auth.users
  for each row execute function public.handle_new_user_categories();
