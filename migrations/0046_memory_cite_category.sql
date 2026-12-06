alter table memory add column if not exists cite boolean not null default true;

alter table memory add column if not exists category text;

alter table memory drop constraint if exists memory_category_known;

alter table memory
  add constraint memory_category_known
  check (category in ('preference', 'work-rule', 'habit'));
