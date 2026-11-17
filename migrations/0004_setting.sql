create table setting (
  person_id uuid not null references person(id),
  name text not null,
  value jsonb,
  version integer not null,
  updated_at timestamptz not null default now(),
  primary key (person_id, name)
);
