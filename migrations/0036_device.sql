create table device (
  person_id uuid not null references person(id),
  id uuid not null,
  name text not null,
  platform text not null,
  exec boolean not null default false,
  secret_hash text not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  primary key (person_id, id),
  constraint device_platform_known check (platform in ('mac', 'windows', 'linux'))
);

create table environment (
  person_id uuid not null references person(id),
  scope text not null,
  target text not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (person_id, scope)
);

insert into environment (person_id, scope, target)
  select person_id, scope, 'cloud' from workspace
  on conflict (person_id, scope) do nothing;
