create table app_slug_hold (
  slug text primary key,
  person_id uuid not null references person(id),
  held_until timestamptz not null
);

alter table app_report add column app_id uuid;
