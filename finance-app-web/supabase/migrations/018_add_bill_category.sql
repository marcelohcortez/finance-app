-- The dashboard groups/filters bills by category (Housing, Utilities, Health, Protection, Other),
-- same categories the UI already collects in the "Add a bill" form - this was only ever stored in
-- client-side mock data until now. Color is derived client-side from the category name instead of
-- stored, same approach as transaction category colors.
alter table bills add column if not exists category text not null default 'Other';
